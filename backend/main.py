import asyncio
import logging
import os
import re
import sqlite3
import time
import uuid
from typing import Dict, List, Optional
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone

from models.schemas import (
    ScanRequest, ScanResult, ScanSummary, CategoryScore, Finding,
    Severity, Category, SSLDetails, CookieDetail
)
from engine.url_validator import validate_scan_url
from engine.safe_fetch import safe_fetch, FetchError
from engine.ssl_inspector import inspect_ssl_certificate
from engine.dns_inspector import inspect_dns, analyze_dns_security
from engine.cookie_inspector import parse_set_cookie_headers
from engine.tech_inspector import detect_technologies
from engine.utils import scoreToGrade, scoreToRisk
from engine.scoring import calculate_category_score, summarize_scan
from engine.rate_limiter import (
    get_rate_limiter, get_concurrency_guard, resolve_client_ip,
)
from engine import store

app = FastAPI(title="HexShield Security API", version="1.0.0")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("hexshield")


@app.middleware("http")
async def request_logging(request: Request, call_next):
    """Minimal access log: method, path, status, duration, request id.

    Query strings and bodies are never logged (targets/params may be
    sensitive). X-Request-ID is honored when supplied by a trusted proxy,
    otherwise generated.
    """
    request_id = (request.headers.get("x-request-id") or uuid.uuid4().hex[:12])[:64]
    start = time.monotonic()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception(
            "request_error method=%s path=%s rid=%s",
            request.method, request.url.path, request_id,
        )
        raise
    elapsed_ms = (time.monotonic() - start) * 1000
    logger.info(
        "request method=%s path=%s status=%s duration_ms=%.1f rid=%s",
        request.method, request.url.path, response.status_code, elapsed_ms, request_id,
    )
    response.headers["X-Request-ID"] = request_id
    return response


_cors_origins = [
    o.strip()
    for o in os.environ.get(
        "HEXASHIELD_CORS_ORIGINS",
        "http://localhost:3001,http://127.0.0.1:3001",
    ).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins or ["http://localhost:3001"],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "hexshield-backend"}

scan_rate_limiter = get_rate_limiter()
scan_concurrency_guard = get_concurrency_guard()


@app.post("/api/scan", response_model=ScanResult)
async def scan_target(request: Request, payload: ScanRequest):
    client_key = resolve_client_ip(request)
    allowed, retry_after = scan_rate_limiter.allow(client_key)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Retry in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )
    if not scan_concurrency_guard.try_acquire():
        raise HTTPException(
            status_code=503,
            detail="Scanner is at capacity. Retry shortly.",
            headers={"Retry-After": "2"},
        )
    try:
        return await _run_scan(payload)
    finally:
        scan_concurrency_guard.release()


async def _run_scan(payload: ScanRequest) -> ScanResult:
    if not payload.authorized_confirmation:
        raise HTTPException(status_code=400, detail="Scan requires authorized_confirmation=true.")

    target = validate_scan_url(payload.url)
    if not target.ok:
        raise HTTPException(status_code=400, detail=target.error or "Invalid target URL.")

    started = time.monotonic()
    hostname = target.hostname

    try:
        fetch = await safe_fetch(target.url, timeout_s=payload.timeout_ms / 1000)
    except FetchError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    headers_detected = fetch.headers
    html_snippet = fetch.body.decode("utf-8", errors="replace")[:12000]
    http_status = fetch.status_code
    final_url = fetch.final_url
    resolved_ip = target.ips[0] if target.ips else None

    ssl_port = target.port if target.scheme == "https" else 443
    ssl_details, dns_info = await asyncio.gather(
        asyncio.to_thread(inspect_ssl_certificate, hostname, ssl_port),
        asyncio.to_thread(inspect_dns, hostname) if payload.include_dns else asyncio.sleep(0, result=None),
    )

    findings: List[Finding] = []
    # Per-category check outcomes: True=pass, False=fail, None=skipped/unavailable
    check_outcomes: Dict[Category, List[Optional[bool]]] = {
        c: [] for c in (Category.HEADERS, Category.SSL, Category.COOKIES, Category.DNS, Category.CONFIG)
    }

    # Header Logic
    header_checks = [
        ("strict-transport-security", "Strict-Transport-Security", "Missing Strict-Transport-Security (HSTS)", Severity.MEDIUM),
        ("content-security-policy", "Content-Security-Policy", "Missing Content-Security-Policy (CSP)", Severity.HIGH),
        ("x-content-type-options", "X-Content-Type-Options", "Missing X-Content-Type-Options", Severity.LOW),
        ("referrer-policy", "Referrer-Policy", "Missing Referrer-Policy", Severity.LOW),
        ("permissions-policy", "Permissions-Policy", "Missing Permissions-Policy", Severity.LOW),
    ]
    missing_headers: List[str] = []
    for key, label, title, severity in header_checks:
        present = key in headers_detected
        check_outcomes[Category.HEADERS].append(present)
        if not present:
            missing_headers.append(label)
            findings.append(Finding(id=f"hdr-{key}", category=Category.HEADERS, severity=severity, title=title, description=f"Missing {key}.", impact="Exposure.", remediation=f"Configure {key}."))

    # Clickjacking: CSP frame-ancestors OR a *valid* X-Frame-Options value.
    # Header presence alone is not enough — e.g. "X-Frame-Options: ALLOWALL"
    # is present but meaningless.
    csp_value = headers_detected.get("content-security-policy", "")
    xfo_value = headers_detected.get("x-frame-options", "").strip().upper()
    xfo_valid = xfo_value in {"DENY", "SAMEORIGIN"}
    framing_ok = "frame-ancestors" in csp_value.lower() or xfo_valid
    check_outcomes[Category.HEADERS].append(framing_ok)
    if not framing_ok:
        missing_headers.append("X-Frame-Options")
        xfo_note = " has an unrecognized value" if "x-frame-options" in headers_detected else ""
        findings.append(Finding(
            id="hdr-clickjacking", category=Category.HEADERS, severity=Severity.MEDIUM,
            title="Missing Clickjacking Protection (X-Frame-Options / frame-ancestors)",
            description=f"Neither a valid X-Frame-Options{xfo_note} nor CSP frame-ancestors was detected.",
            impact="Site pages may be embedded in cross-origin iframes for UI redressing.",
            remediation="Set X-Frame-Options: DENY or CSP frame-ancestors 'none'.",
        ))

    # Header value quality — a present-but-weak header is not a pass.
    # Each check only runs when the header is present (absence is already
    # reported by the presence checks above).
    hsts = headers_detected.get("strict-transport-security", "")
    if hsts:
        m = re.search(r"max-age\s*=\s*(\d+)", hsts, re.IGNORECASE)
        hsts_ok = bool(m) and int(m.group(1)) >= 15_552_000  # >= ~6 months
        check_outcomes[Category.HEADERS].append(hsts_ok)
        if not hsts_ok:
            findings.append(Finding(
                id="hdr-hsts-weak", category=Category.HEADERS, severity=Severity.LOW,
                title="Weak Strict-Transport-Security Configuration",
                description="HSTS is present but max-age is missing or below the recommended minimum (~6 months).",
                impact="Browsers may not enforce HTTPS long enough to prevent SSL-stripping on first visits.",
                remediation="Set Strict-Transport-Security: max-age=31536000; includeSubDomains",
                evidence=hsts[:200],
            ))

    if csp_value:
        csp_ok = "default-src" in csp_value.lower()
        check_outcomes[Category.HEADERS].append(csp_ok)
        if not csp_ok:
            findings.append(Finding(
                id="hdr-csp-no-default-src", category=Category.HEADERS, severity=Severity.LOW,
                title="Content-Security-Policy Missing default-src",
                description="CSP is present but defines no default-src fallback directive.",
                impact="Resource types not explicitly covered by other directives may load unrestricted.",
                remediation="Add a default-src directive (e.g. default-src 'self') to the policy.",
                evidence=csp_value[:200],
            ))

    xcto = headers_detected.get("x-content-type-options", "")
    if xcto:
        xcto_ok = xcto.strip().lower() == "nosniff"
        check_outcomes[Category.HEADERS].append(xcto_ok)
        if not xcto_ok:
            findings.append(Finding(
                id="hdr-xcto-invalid", category=Category.HEADERS, severity=Severity.LOW,
                title="Invalid X-Content-Type-Options Value",
                description="X-Content-Type-Options is present but is not 'nosniff'.",
                impact="Browsers may MIME-sniff responses, enabling content-type confusion attacks.",
                remediation="Set X-Content-Type-Options: nosniff",
                evidence=xcto[:200],
            ))

    # SSL Logic
    https_enforced = final_url.lower().startswith("https://")
    check_outcomes[Category.SSL].append(https_enforced)
    if not https_enforced:
        findings.append(Finding(
            id="tls-cleartext", category=Category.SSL, severity=Severity.CRITICAL,
            title="Primary Response Not Served Over HTTPS",
            description=f"Final response URL ({final_url}) uses unencrypted HTTP.",
            impact="Traffic between users and the origin can be intercepted or modified in transit.",
            remediation="Redirect all HTTP traffic to HTTPS (301) and enable TLS 1.2/1.3.",
            evidence=f"Final URL: {final_url}",
            references=["OWASP Transport Layer Security"],
        ))

    ssl_valid = bool(ssl_details and ssl_details.valid)
    check_outcomes[Category.SSL].append(ssl_valid)
    if not ssl_valid:
        ssl_expired = bool(ssl_details and ssl_details.is_expired)
        findings.append(Finding(
            id="tls-invalid", category=Category.SSL,
            severity=Severity.CRITICAL if ssl_expired else Severity.HIGH,
            title="TLS Certificate Expired" if ssl_expired else "TLS Issue",
            description=ssl_details.error or "Invalid Cert",
            impact="MITM",
            remediation="Fix cert.",
        ))
    if ssl_details and ssl_details.days_remaining is not None:
        expiring_soon = 0 < ssl_details.days_remaining <= 21
        check_outcomes[Category.SSL].append(not expiring_soon)
        if expiring_soon:
            findings.append(Finding(
                id="tls-expiring", category=Category.SSL, severity=Severity.MEDIUM,
                title=f"TLS Certificate Expiring Soon ({ssl_details.days_remaining} Days)",
                description="Certificate expiration window is under 21 days.",
                impact="Imminent outage or trust warnings if renewal fails.",
                remediation="Verify certificate auto-renewal is functioning.",
                evidence=f"Expires at: {ssl_details.expires_at}",
                references=["Automated Certificate Management"],
            ))

    # TLS chain trust — distinct from expiry. Only evaluated when the
    # inspector actually completed a handshake (trusted is not None).
    if ssl_details and ssl_details.trusted is not None:
        chain_trusted = ssl_details.trusted and not ssl_details.is_expired
        check_outcomes[Category.SSL].append(chain_trusted)
        if not chain_trusted and not ssl_details.is_expired:
            findings.append(Finding(
                id="tls-untrusted", category=Category.SSL, severity=Severity.MEDIUM,
                title="TLS Certificate Chain Not Trusted",
                description="The server's certificate chain could not be verified against the system trust store (self-signed or issued by an untrusted CA).",
                impact="Visitors may see browser certificate warnings; users conditioned to bypass them are exposed to MITM risk.",
                remediation="Deploy a certificate issued by a publicly trusted certificate authority.",
                evidence=ssl_details.issuer,
                references=["OWASP Transport Layer Security"],
            ))

    # ... (header and SSL logic)

    # Cookie Logic
    cookies: List[CookieDetail] = []
    if payload.include_cookies:
        # Prefer the raw per-header Set-Cookie list (multi-header safe);
        # fall back to the collapsed headers dict for older FetchResult producers.
        if fetch.set_cookie_headers:
            cookie_list = fetch.set_cookie_headers
        elif "set-cookie" in headers_detected:
            cookie_list = headers_detected["set-cookie"].split(", ")
        else:
            cookie_list = []
        cookies = parse_set_cookie_headers(cookie_list)
        if cookies:
            for c in cookies:
                secure = len(c.issues) == 0
                check_outcomes[Category.COOKIES].append(secure)
                if not secure:
                    severity = Severity.HIGH if (not c.secure or not c.http_only) else Severity.MEDIUM
                    findings.append(Finding(
                        id=f"cookie-{c.name}", category=Category.COOKIES, severity=severity,
                        title=f"Cookie Security: {c.name}",
                        description="; ".join(c.issues),
                        impact="Session hijacking.",
                        remediation="Add Secure/HttpOnly/SameSite.",
                    ))
        else:
            check_outcomes[Category.COOKIES].append(True)  # no cookies emitted — nothing to flag

    # DNS Security Findings (only when DNS inspection ran)
    if dns_info is not None:
        dns_findings, dns_outcomes = analyze_dns_security(hostname, dns_info)
        findings.extend(dns_findings)
        check_outcomes[Category.DNS] = dns_outcomes

    # Security Configuration: technology disclosure & CORS posture
    x_powered_by = headers_detected.get("x-powered-by")
    check_outcomes[Category.CONFIG].append(not x_powered_by)
    if x_powered_by:
        findings.append(Finding(
            id="cfg-xpoweredby", category=Category.CONFIG, severity=Severity.LOW,
            title="X-Powered-By Header Discloses Stack Information",
            description=f"Server returned X-Powered-By: {x_powered_by}.",
            impact="Exposes exact runtime technology to automated scanners.",
            remediation="Disable X-Powered-By in your web framework or reverse proxy.",
            evidence=f"X-Powered-By: {x_powered_by}",
            references=["OWASP Information Exposure"],
        ))

    cors_wildcard = headers_detected.get("access-control-allow-origin") == "*"
    check_outcomes[Category.CONFIG].append(not cors_wildcard)
    if cors_wildcard:
        findings.append(Finding(
            id="cfg-cors-wildcard", category=Category.CONFIG, severity=Severity.INFO,
            title="Wildcard CORS Policy (Access-Control-Allow-Origin: *)",
            description="The endpoint permits cross-origin reads from any origin.",
            impact="Acceptable only for strictly public unauthenticated resources.",
            remediation="Ensure no user-specific or sensitive data is exposed on wildcard CORS routes.",
            evidence="Access-Control-Allow-Origin: *",
            references=["OWASP CORS Guidance"],
        ))

    # Tech Detection
    technologies = detect_technologies(headers_detected, html_snippet, dns_info)

    # Finalize result — real check tallies; skipped checks excluded
    flat_outcomes = [o for outcomes in check_outcomes.values() for o in outcomes]
    executed = [o for o in flat_outcomes if o is not None]
    total_checks = len(executed)
    passed_checks = sum(1 for o in executed if o)
    skipped_checks = len(flat_outcomes) - total_checks
    summary = summarize_scan(findings, total_checks, passed_checks, skipped_checks)

    categories = {}
    for cat in (Category.HEADERS, Category.SSL, Category.COOKIES, Category.DNS, Category.CONFIG):
        outcomes = [o for o in check_outcomes[cat] if o is not None]
        if not outcomes:
            continue  # category skipped entirely (disabled or unavailable)
        cat_total = len(outcomes)
        cat_passed = sum(1 for o in outcomes if o)
        categories[cat] = calculate_category_score(
            cat, findings, checks_total=cat_total, checks_passed=cat_passed
        )

    total_score = sum(c.score for c in categories.values())
    overall_score = int(total_score / len(categories)) if categories else 100

    return ScanResult(
        scan_id=f"py-{uuid.uuid4().hex[:10]}",
        target_url=payload.url,
        normalized_url=target.url,
        domain=hostname,
        ip_address=resolved_ip,
        timestamp=datetime.now(timezone.utc).isoformat(),
        duration_ms=int((time.monotonic() - started) * 1000),
        overall_score=overall_score,
        overall_grade=scoreToGrade(overall_score),
        risk_classification=scoreToRisk(overall_score),
        scan_mode="live",
        http_status=http_status,
        https_enforced=https_enforced,
        missing_headers=missing_headers,
        summary=summary,
        categories={c.name: c for c in categories.values()},
        findings=findings,
        ssl_details=ssl_details,
        dns_details=dns_info,
        headers_detected=headers_detected,
        cookies_detected=cookies if payload.include_cookies else [],
        technologies=technologies
    )

# ---------------------------------------------------------------------------
# Scan history persistence (SQLite)
# ---------------------------------------------------------------------------

def _store_rate_check(request: Request) -> None:
    """Light per-IP limit on writes; reads stay unthrottled."""
    client_key = resolve_client_ip(request) + ":store"
    allowed, retry_after = scan_rate_limiter.allow(client_key)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Retry in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )


@app.post("/api/scans", status_code=201)
def store_scan_result(request: Request, payload: ScanResult):
    _store_rate_check(request)
    try:
        # by_alias=True keeps camelCase keys (httpOnly, sameSite, ...) so a
        # stored-then-fetched scan matches the live /api/scan response shape.
        store.save_scan(payload.model_dump(mode="json", by_alias=True))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail="Failed to persist scan.")
    return {"stored": True, "id": payload.scan_id}


@app.get("/api/scans")
def list_stored_scans(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    return {"scans": store.list_scans(limit, offset), "count": store.count_scans()}


@app.get("/api/scans/{scan_id}")
def get_stored_scan(scan_id: str):
    scan = store.get_scan(scan_id)
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan not found.")
    return scan


@app.delete("/api/scans/{scan_id}")
def delete_stored_scan(request: Request, scan_id: str):
    _store_rate_check(request)
    if not store.delete_scan(scan_id):
        raise HTTPException(status_code=404, detail="Scan not found.")
    return {"deleted": True, "id": scan_id}
