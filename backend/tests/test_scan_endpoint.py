"""Route-level tests for POST /api/scan.

Network-facing collaborators (URL validation, outbound HTTP, DNS, TLS) are
monkeypatched so the tests are hermetic and deterministic.
"""
import threading
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

import main
from engine.rate_limiter import TokenBucketLimiter, ConcurrencyGuard
from engine.url_validator import TargetValidation
from engine.safe_fetch import FetchResult
from models.schemas import DNSRecordSummary, SSLDetails


def _fake_target(url="https://example.com/"):
    return TargetValidation(
        ok=True, url=url, hostname="example.com", port=443,
        scheme="https", ips=["93.184.216.34"],
    )


async def _fake_fetch(url, timeout_s, max_redirects=5, headers=None, body=b"<html><body>ok</body></html>", status=200):
    return FetchResult(
        status_code=status,
        headers=headers or {"content-type": "text/html", "server": "nginx"},
        body=body,
        final_url=url,
        redirect_count=0,
    )


def _setup_patches(monkeypatch, dns_impl=None, fetch_kwargs=None):
    """Patch all network boundaries. Returns a dict tracking inspector calls."""
    calls = {"dns": [], "ssl": [], "fetch": []}
    lock = threading.Lock()
    fk = fetch_kwargs or {}

    async def tracking_fetch(url, timeout_s, max_redirects=5):
        with lock:
            calls["fetch"].append(url)
        return await _fake_fetch(url, timeout_s, max_redirects, **fk)

    monkeypatch.setattr(main, "validate_scan_url", lambda url: _fake_target(url))
    monkeypatch.setattr(main, "safe_fetch", tracking_fetch)
    # Keep abuse controls out of the way for functional tests.
    monkeypatch.setattr(main, "scan_rate_limiter",
                        TokenBucketLimiter(rate_per_minute=100000, burst=100000))
    monkeypatch.setattr(main, "scan_concurrency_guard", ConcurrencyGuard(100))
    monkeypatch.setattr(
        main,
        "inspect_ssl_certificate",
        lambda hostname, port=443: calls["ssl"].append((hostname, port)) or SSLDetails(valid=True, protocol="TLSv1.3"),
    )

    def fake_dns(hostname):
        with lock:
            calls["dns"].append(hostname)
        if dns_impl is not None:
            return dns_impl(hostname)
        return DNSRecordSummary(a=["93.184.216.34"], spf_present=True, dmarc_present=True)

    monkeypatch.setattr(main, "inspect_dns", fake_dns)
    return calls


@pytest.fixture
def patched(monkeypatch):
    return _setup_patches(monkeypatch)


def test_include_dns_false_skips_dns(patched):
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["dns_details"] is None
    assert patched["dns"] == []          # DNS inspector never invoked
    assert len(patched["ssl"]) == 1      # SSL inspector ran exactly once


def test_include_dns_true_runs_dns_once(patched):
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": True, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["dns_details"] is not None
    assert body["dns_details"]["spf_present"] is True
    assert body["dns_details"]["dmarc_present"] is True
    assert len(patched["dns"]) == 1      # exactly one DNS inspection per scan
    assert len(patched["ssl"]) == 1      # no duplicate SSL inspection


def test_dns_lookup_failure_returns_partial_result(monkeypatch):
    # Simulate total DNS failure: every record lookup comes back empty.
    _setup_patches(monkeypatch, dns_impl=lambda hostname: DNSRecordSummary())
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": True, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["dns_details"] is not None
    assert body["dns_details"]["a"] == []
    assert body["ssl_details"]["valid"] is True
    assert body["http_status"] == 200


def test_dns_findings_flow_into_response(monkeypatch):
    good_dns = DNSRecordSummary(
        a=["93.184.216.34"],
        mx=[{"exchange": "mail.example.com", "priority": 10}],
        txt=["v=spf1 +all"],
        ns=["ns1.example.com", "ns2.example.com"],
        spf_present=True,
        dmarc_present=False,
        caa_present=False,
        dmarc_records=[],
        lookup_status={"a": "ok", "aaaa": "nodata", "mx": "ok", "txt": "ok",
                       "ns": "ok", "dmarc": "nodata", "caa": "nodata"},
    )
    _setup_patches(monkeypatch, dns_impl=lambda hostname: good_dns)
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": True, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "DNS & Domain Posture" in body["categories"]
    dns_cat = body["categories"]["DNS & Domain Posture"]
    assert dns_cat["failed"] == 3   # +all SPF, missing DMARC, missing CAA
    assert dns_cat["passed"] == 3   # SPF present, NS redundancy, A record
    dns_findings = [f for f in body["findings"] if f["category"] == "DNS & Domain Posture"]
    assert {f["id"] for f in dns_findings} == {"dns-spf-all", "dns-dmarc-missing", "dns-caa-missing"}
    assert body["summary"]["total_checks"] > 0
    assert body["summary"]["failed_checks"] == body["summary"]["total_checks"] - body["summary"]["passed_checks"]


def test_dns_unavailable_produces_no_dns_category(monkeypatch):
    dead_dns = DNSRecordSummary(
        lookup_status={"a": "error", "aaaa": "error", "mx": "error", "txt": "error",
                       "ns": "error", "dmarc": "error", "caa": "error"},
    )
    _setup_patches(monkeypatch, dns_impl=lambda hostname: dead_dns)
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": True, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "DNS & Domain Posture" not in body["categories"]
    assert not any(f["category"] == "DNS & Domain Posture" for f in body["findings"])
    assert body["summary"]["skipped_checks"] >= 6


def test_repeated_scans_each_inspect_once(patched):
    client = TestClient(main.app)
    for _ in range(3):
        resp = client.post(
            "/api/scan",
            json={"url": "https://example.com", "include_dns": True, "timeout_ms": 5000},
        )
        assert resp.status_code == 200
    assert len(patched["dns"]) == 3
    assert len(patched["ssl"]) == 3


def test_concurrent_scans(monkeypatch):
    calls = _setup_patches(monkeypatch)

    def hit(i):
        c = TestClient(main.app)
        return c.post(
            "/api/scan",
            json={
                "url": "https://example.com",
                "include_dns": i % 2 == 0,
                "timeout_ms": 5000,
            },
        )

    with ThreadPoolExecutor(max_workers=4) as ex:
        resps = list(ex.map(hit, range(4)))

    assert all(r.status_code == 200 for r in resps)
    assert len(calls["dns"]) == 2   # only the include_dns=True scans
    assert len(calls["ssl"]) == 4   # SSL runs once per scan regardless


def test_security_configuration_and_clickjacking_findings(monkeypatch):
    """Ported frontend-engine checks: Permissions-Policy, clickjacking,
    X-Powered-By disclosure, wildcard CORS."""
    _setup_patches(monkeypatch, fetch_kwargs={"headers": {
        "content-type": "text/html",
        "x-powered-by": "Express",
        "access-control-allow-origin": "*",
    }})
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()

    finding_ids = {f["id"] for f in body["findings"]}
    assert "hdr-clickjacking" in finding_ids
    assert "cfg-xpoweredby" in finding_ids
    assert "cfg-cors-wildcard" in finding_ids
    assert "permissions-policy" in {h.lower() for h in body["missing_headers"]}
    assert "X-Frame-Options" in body["missing_headers"]

    assert "Security Configuration" in body["categories"]
    cfg = body["categories"]["Security Configuration"]
    assert cfg["failed"] == 2   # x-powered-by + wildcard CORS
    assert cfg["passed"] == 0

    hdr = body["categories"]["HTTP Security Headers"]
    assert hdr["failed"] == 6   # 5 missing headers + clickjacking


def test_cleartext_http_produces_critical_ssl_finding(monkeypatch):
    _setup_patches(monkeypatch)
    http_target = TargetValidation(
        ok=True, url="http://example.com/", hostname="example.com",
        port=80, scheme="http", ips=["93.184.216.34"],
    )
    monkeypatch.setattr(main, "validate_scan_url", lambda url: http_target)
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "http://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["https_enforced"] is False
    cleartext = [f for f in body["findings"] if f["id"] == "tls-cleartext"]
    assert len(cleartext) == 1
    assert cleartext[0]["severity"] == "CRITICAL"
    assert cleartext[0]["category"] == "SSL / TLS Encryption"


def test_expired_certificate_is_critical(monkeypatch):
    _setup_patches(monkeypatch)
    monkeypatch.setattr(
        main, "inspect_ssl_certificate",
        lambda hostname, port=443: SSLDetails(valid=False, is_expired=True, error="certificate expired"),
    )
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    tls = [f for f in body["findings"] if f["id"] == "tls-invalid"]
    assert len(tls) == 1
    assert tls[0]["severity"] == "CRITICAL"
    assert tls[0]["title"] == "TLS Certificate Expired"


def test_weak_header_values_flagged(monkeypatch):
    """Present-but-weak security headers must not pass silently."""
    _setup_patches(monkeypatch, fetch_kwargs={"headers": {
        "content-type": "text/html",
        "strict-transport-security": "max-age=0",
        "content-security-policy": "script-src 'self'",   # no default-src
        "x-content-type-options": "yes",
        "x-frame-options": "ALLOWALL",                      # invalid value
        "referrer-policy": "no-referrer",
        "permissions-policy": "camera=()",
    }})
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    ids = {f["id"] for f in body["findings"]}
    assert "hdr-hsts-weak" in ids
    assert "hdr-csp-no-default-src" in ids
    assert "hdr-xcto-invalid" in ids
    assert "hdr-clickjacking" in ids   # ALLOWALL is not valid protection
    # Presence findings for those headers must NOT fire (they exist)
    assert "hdr-strict-transport-security" not in ids
    assert "hdr-content-security-policy" not in ids
    assert "hdr-x-content-type-options" not in ids


def test_strong_header_values_pass_value_checks(monkeypatch):
    _setup_patches(monkeypatch, fetch_kwargs={"headers": {
        "content-type": "text/html",
        "strict-transport-security": "max-age=31536000; includeSubDomains",
        "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
        "referrer-policy": "strict-origin-when-cross-origin",
        "permissions-policy": "camera=()",
    }})
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    ids = {f["id"] for f in body["findings"]}
    assert not ({"hdr-hsts-weak", "hdr-csp-no-default-src", "hdr-xcto-invalid", "hdr-clickjacking"} & ids)
    hdr = body["categories"]["HTTP Security Headers"]
    assert hdr["failed"] == 0


def test_cookie_finding_severity_high_when_flags_missing(monkeypatch):
    _setup_patches(monkeypatch, fetch_kwargs={"headers": {
        "content-type": "text/html",
        "set-cookie": "session=abc; Path=/",   # no Secure/HttpOnly/SameSite
    }})
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    cookie_findings = [f for f in body["findings"] if f["category"] == "Cookie Security"]
    assert cookie_findings and all(f["severity"] == "HIGH" for f in cookie_findings)


def test_multiple_set_cookie_headers_all_parsed(monkeypatch):
    """Regression (audit B6): multiple Set-Cookie headers must each be
    analyzed — the collapsed headers dict previously kept only the last."""
    _setup_patches(monkeypatch)

    async def multi_cookie_fetch(url, timeout_s, max_redirects=5):
        return FetchResult(
            status_code=200,
            headers={"content-type": "text/html"},
            body=b"ok",
            final_url=url,
            redirect_count=0,
            set_cookie_headers=[
                "session=abc; Secure; HttpOnly; SameSite=Lax; Path=/",
                "tracker=xyz; Path=/",   # missing Secure/HttpOnly/SameSite
            ],
        )

    monkeypatch.setattr(main, "safe_fetch", multi_cookie_fetch)
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["cookies_detected"]) == 2
    names = {c["name"] for c in body["cookies_detected"]}
    assert names == {"session", "tracker"}
    # Only the insecure cookie should produce a finding
    cookie_findings = [f for f in body["findings"] if f["category"] == "Cookie Security"]
    assert len(cookie_findings) == 1
    assert "tracker" in cookie_findings[0]["id"]


def test_untrusted_cert_chain_produces_finding(monkeypatch):
    """Audit B7: self-signed/untrusted CA is reported distinctly from expiry."""
    _setup_patches(monkeypatch)
    monkeypatch.setattr(
        main, "inspect_ssl_certificate",
        lambda hostname, port=443: SSLDetails(
            valid=True, trusted=False, issuer="CN=Self-Signed",
            protocol="TLSv1.3", days_remaining=365,
        ),
    )
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    untrusted = [f for f in body["findings"] if f["id"] == "tls-untrusted"]
    assert len(untrusted) == 1
    assert untrusted[0]["severity"] == "MEDIUM"
    assert body["ssl_details"]["trusted"] is False


def test_trusted_cert_chain_no_untrusted_finding(monkeypatch):
    _setup_patches(monkeypatch)
    monkeypatch.setattr(
        main, "inspect_ssl_certificate",
        lambda hostname, port=443: SSLDetails(valid=True, trusted=True, days_remaining=365),
    )
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert not any(f["id"] == "tls-untrusted" for f in body["findings"])
    assert body["ssl_details"]["trusted"] is True


def test_expired_cert_does_not_double_report_untrusted(monkeypatch):
    """Expired certs already produce a CRITICAL finding; no duplicate
    MEDIUM untrusted finding should be added."""
    _setup_patches(monkeypatch)
    monkeypatch.setattr(
        main, "inspect_ssl_certificate",
        lambda hostname, port=443: SSLDetails(
            valid=False, trusted=False, is_expired=True,
            error="certificate expired", days_remaining=-5,
        ),
    )
    client = TestClient(main.app)
    resp = client.post(
        "/api/scan",
        json={"url": "https://example.com", "include_dns": False, "timeout_ms": 5000},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert not any(f["id"] == "tls-untrusted" for f in body["findings"])
    assert any(f["id"] == "tls-invalid" for f in body["findings"])
