from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone
import time
import uuid
import httpx

from models.schemas import (
    ScanRequest,
    ScanResult,
    ScanSummary,
    CategoryScore,
    Finding,
    Severity,
    Category,
)
from engine.url_validator import validate_and_resolve_target

app = FastAPI(title="HexShield Security API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3001", "http://127.0.0.1:3001"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "hexshield-backend"}


@app.post("/api/scan", response_model=ScanResult)
async def scan_target(payload: ScanRequest):
    if not payload.authorized_confirmation:
        raise HTTPException(status_code=400, detail="Authorized non-invasive confirmation required.")

    is_valid, normalized_url, resolved_ip, err = validate_and_resolve_target(payload.url)
    if not is_valid:
        raise HTTPException(status_code=400, detail=err or "Invalid target URL.")

    started = time.monotonic()
    findings: list[Finding] = []
    headers_detected: dict[str, str] = {}

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=8.0) as client:
            resp = await client.get(
                normalized_url,
                headers={"User-Agent": "HexShield-Defensive-Scanner/1.0"},
            )
            headers_detected = {k.lower(): v for k, v in resp.headers.items()}
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to inspect target: {exc}")

    required_headers = [
        ("strict-transport-security", "Missing Strict-Transport-Security (HSTS)", Severity.MEDIUM),
        ("content-security-policy", "Missing Content-Security-Policy (CSP)", Severity.HIGH),
        ("x-content-type-options", "Missing X-Content-Type-Options", Severity.LOW),
        ("referrer-policy", "Missing Referrer-Policy", Severity.LOW),
    ]

    for key, title, severity in required_headers:
        if key not in headers_detected:
            findings.append(
                Finding(
                    id=f"hdr-{key}",
                    category=Category.HEADERS,
                    severity=severity,
                    title=title,
                    description=f"The response omitted the {key} defensive header.",
                    impact="Increases browser-side misconfiguration exposure.",
                    remediation=f"Configure {key} at your web server or edge proxy.",
                )
            )

    score = max(25, 100 - len(findings) * 12)
    grade = "A" if score >= 85 else "B" if score >= 70 else "C" if score >= 55 else "D"
    duration_ms = int((time.monotonic() - started) * 1000)

    return ScanResult(
        scan_id=f"py-{uuid.uuid4().hex[:10]}",
        target_url=payload.url,
        normalized_url=normalized_url,
        domain=normalized_url.split("//", 1)[-1].split("/", 1)[0],
        ip_address=resolved_ip,
        timestamp=datetime.now(timezone.utc).isoformat(),
        duration_ms=duration_ms,
        overall_score=score,
        overall_grade=grade,
        summary=ScanSummary(
            total_checks=len(required_headers),
            passed_checks=len(required_headers) - len(findings),
            failed_checks=len(findings),
            critical_count=sum(1 for f in findings if f.severity == Severity.CRITICAL),
            high_count=sum(1 for f in findings if f.severity == Severity.HIGH),
            medium_count=sum(1 for f in findings if f.severity == Severity.MEDIUM),
            low_count=sum(1 for f in findings if f.severity == Severity.LOW),
            info_count=0,
        ),
        categories={
            "HTTP Security Headers": CategoryScore(
                name="HTTP Security Headers",
                score=score,
                grade=grade,
                passed=len(required_headers) - len(findings),
                failed=len(findings),
                findings=findings,
            )
        },
        findings=findings,
        headers_detected=headers_detected,
    )
