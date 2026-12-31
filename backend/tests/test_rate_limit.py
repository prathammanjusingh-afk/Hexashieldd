"""Rate limiting & concurrency-guard tests — deterministic, mocked.

Covers the token-bucket algorithm (controlled clock), bounded key
tracking, per-client independence, trusted-proxy IP resolution, endpoint
429/503 behavior, Retry-After, and slot release on success/error.
"""
import asyncio

import pytest
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient

import main
from engine.rate_limiter import (
    TokenBucketLimiter, ConcurrencyGuard, resolve_client_ip,
)
from engine.safe_fetch import FetchResult
from engine.url_validator import TargetValidation
from models.schemas import DNSRecordSummary, SSLDetails, ScanRequest


# ---------------------------------------------------------------------------
# TokenBucketLimiter — algorithm
# ---------------------------------------------------------------------------

class FakeClock:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t

    def advance(self, seconds):
        self.t += seconds


def test_burst_then_reject():
    clock = FakeClock()
    lim = TokenBucketLimiter(rate_per_minute=60, burst=3, clock=clock)
    assert [lim.allow("a")[0] for _ in range(3)] == [True, True, True]
    ok, retry = lim.allow("a")
    assert ok is False
    assert retry >= 1


def test_refill_over_time():
    clock = FakeClock()
    lim = TokenBucketLimiter(rate_per_minute=60, burst=2, clock=clock)  # 1 token/sec
    lim.allow("a"); lim.allow("a")
    assert lim.allow("a")[0] is False
    clock.advance(2.0)  # +2 tokens, capped at burst=2
    assert lim.allow("a")[0] is True
    assert lim.allow("a")[0] is True
    assert lim.allow("a")[0] is False


def test_independent_keys():
    lim = TokenBucketLimiter(rate_per_minute=60, burst=1)
    assert lim.allow("ip-1")[0] is True
    assert lim.allow("ip-1")[0] is False
    assert lim.allow("ip-2")[0] is True   # separate bucket


def test_retry_after_is_positive_int():
    lim = TokenBucketLimiter(rate_per_minute=30, burst=1)
    lim.allow("k")
    ok, retry = lim.allow("k")
    assert ok is False and isinstance(retry, int) and retry >= 1


def test_tracked_keys_bounded():
    lim = TokenBucketLimiter(rate_per_minute=60, burst=1, max_keys=10)
    for i in range(100):
        lim.allow(f"key-{i}")
    assert lim.tracked_keys <= 11  # evicts when exceeding max_keys


# ---------------------------------------------------------------------------
# ConcurrencyGuard
# ---------------------------------------------------------------------------

def test_concurrency_guard_limit_and_release():
    g = ConcurrencyGuard(2)
    assert g.try_acquire() is True
    assert g.try_acquire() is True
    assert g.try_acquire() is False      # at capacity -> reject, no queue
    g.release()
    assert g.try_acquire() is True
    g.release(); g.release()
    assert g.active == 0


# ---------------------------------------------------------------------------
# resolve_client_ip — trusted proxy behavior
# ---------------------------------------------------------------------------

def _fake_request(peer="9.9.9.9", xff=None):
    class C: pass
    req = C()
    req.client = type("Client", (), {"host": peer})()
    req.headers = {"x-forwarded-for": xff} if xff else {}
    return req


def test_xff_honored_only_from_trusted_proxy(monkeypatch):
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXIES", "127.0.0.1")
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXY_HOPS", "1")
    # Trusted proxy peer -> rightmost XFF entry wins (what the proxy observed)
    assert resolve_client_ip(_fake_request("127.0.0.1", "8.8.8.8, 10.0.0.1")) == "10.0.0.1"
    # Untrusted peer -> XFF ignored, cannot spoof
    assert resolve_client_ip(_fake_request("6.6.6.6", "1.2.3.4")) == "6.6.6.6"
    # Trusted peer without XFF -> falls back to peer
    assert resolve_client_ip(_fake_request("127.0.0.1")) == "127.0.0.1"


def test_xff_leftmost_spoof_cannot_rotate_bucket(monkeypatch):
    """Regression: client-supplied leftmost XFF entries must not change the
    rate-limit identity — only the trusted-proxy-observed (rightmost) hop counts."""
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXIES", "127.0.0.1")
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXY_HOPS", "1")
    # Same observed client ("10.0.0.1"), rotating spoofed prefixes -> same key
    assert resolve_client_ip(_fake_request("127.0.0.1", "1.1.1.1, 10.0.0.1")) == "10.0.0.1"
    assert resolve_client_ip(_fake_request("127.0.0.1", "2.2.2.2, 10.0.0.1")) == "10.0.0.1"
    # Different observed client -> different key
    assert resolve_client_ip(_fake_request("127.0.0.1", "1.1.1.1, 10.0.0.2")) == "10.0.0.2"


def test_xff_hops_configurable(monkeypatch):
    """TRUSTED_PROXY_HOPS=2 trusts two proxy entries; client is two from right."""
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXIES", "127.0.0.1")
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXY_HOPS", "2")
    # chain: client -> proxyA -> proxyB(=peer) ; XFF "client, proxyA"
    assert resolve_client_ip(_fake_request("127.0.0.1", "9.9.9.9, 10.0.0.1")) == "9.9.9.9"
    # chain shorter than configured hops -> fall back to peer (fail-safe)
    assert resolve_client_ip(_fake_request("127.0.0.1", "9.9.9.9")) == "127.0.0.1"


def test_xff_ignored_when_proxy_not_configured(monkeypatch):
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXIES", "10.0.0.1")
    assert resolve_client_ip(_fake_request("127.0.0.1", "8.8.8.8")) == "127.0.0.1"


# ---------------------------------------------------------------------------
# Endpoint-level tests
# ---------------------------------------------------------------------------

def _starlette_request(client="testclient", xff=None):
    headers = [(b"x-forwarded-for", xff.encode())] if xff else []
    scope = {
        "type": "http", "method": "POST", "path": "/api/scan",
        "headers": headers, "client": (client, 12345),
    }
    return Request(scope)


def _payload(**kw):
    return ScanRequest(url="https://example.com", timeout_ms=5000, **kw)


async def _fake_fetch(url, timeout_s, max_redirects=5):
    return FetchResult(
        status_code=200,
        headers={"content-type": "text/html"},
        body=b"ok",
        final_url=url,
        redirect_count=0,
    )


def _patch_all(monkeypatch, limiter=None, guard=None):
    monkeypatch.setattr(main, "validate_scan_url",
                        lambda url: TargetValidation(True, url, "example.com", 443, "https", ["93.184.216.34"]))
    monkeypatch.setattr(main, "safe_fetch", _fake_fetch)
    monkeypatch.setattr(main, "inspect_ssl_certificate",
                        lambda hostname, port=443: SSLDetails(valid=True))
    monkeypatch.setattr(main, "inspect_dns", lambda hostname: DNSRecordSummary())
    monkeypatch.setattr(main, "detect_technologies", lambda *a, **k: [])
    monkeypatch.setattr(main, "scan_rate_limiter",
                        limiter or TokenBucketLimiter(rate_per_minute=100000, burst=100000))
    monkeypatch.setattr(main, "scan_concurrency_guard",
                        guard or ConcurrencyGuard(100))


@pytest.mark.anyio
async def test_scan_within_limits_succeeds(monkeypatch):
    _patch_all(monkeypatch)
    result = await main.scan_target(_starlette_request(), _payload())
    assert result.http_status == 200


@pytest.mark.anyio
async def test_rate_limit_exceeded_returns_429_with_retry_after(monkeypatch):
    _patch_all(monkeypatch, limiter=TokenBucketLimiter(rate_per_minute=60, burst=2))
    req = _starlette_request()
    await main.scan_target(req, _payload())
    await main.scan_target(req, _payload())
    with pytest.raises(HTTPException) as exc:
        await main.scan_target(req, _payload())
    assert exc.value.status_code == 429
    assert int(exc.value.headers["Retry-After"]) >= 1


@pytest.mark.anyio
async def test_rate_limit_keys_are_per_client(monkeypatch):
    _patch_all(monkeypatch, limiter=TokenBucketLimiter(rate_per_minute=60, burst=1))
    await main.scan_target(_starlette_request(client="1.1.1.1"), _payload())
    with pytest.raises(HTTPException):
        await main.scan_target(_starlette_request(client="1.1.1.1"), _payload())
    # Different client IP has its own bucket -> still allowed
    result = await main.scan_target(_starlette_request(client="2.2.2.2"), _payload())
    assert result.http_status == 200


@pytest.mark.anyio
async def test_spoofed_xff_cannot_evade_limit(monkeypatch):
    """Direct (untrusted) clients cannot rotate XFF to reset their bucket."""
    _patch_all(monkeypatch, limiter=TokenBucketLimiter(rate_per_minute=60, burst=1))
    await main.scan_target(_starlette_request(client="6.6.6.6", xff="9.9.9.9"), _payload())
    with pytest.raises(HTTPException) as exc:
        await main.scan_target(_starlette_request(client="6.6.6.6", xff="8.8.8.8"), _payload())
    assert exc.value.status_code == 429


@pytest.mark.anyio
async def test_xff_honored_from_trusted_proxy(monkeypatch):
    monkeypatch.setenv("HEXASHIELD_TRUSTED_PROXIES", "testclient")
    _patch_all(monkeypatch, limiter=TokenBucketLimiter(rate_per_minute=60, burst=1))
    await main.scan_target(_starlette_request(client="testclient", xff="5.5.5.5"), _payload())
    with pytest.raises(HTTPException):
        await main.scan_target(_starlette_request(client="testclient", xff="5.5.5.5"), _payload())
    # Different real client IP behind the same proxy -> independent bucket
    result = await main.scan_target(_starlette_request(client="testclient", xff="7.7.7.7"), _payload())
    assert result.http_status == 200


@pytest.mark.anyio
async def test_concurrency_limit_rejects_excess(monkeypatch):
    _patch_all(monkeypatch, guard=ConcurrencyGuard(1))
    entered = asyncio.Event()
    release = asyncio.Event()

    async def blocking_fetch(url, timeout_s, max_redirects=5):
        entered.set()
        await release.wait()
        return await _fake_fetch(url, timeout_s, max_redirects)

    monkeypatch.setattr(main, "safe_fetch", blocking_fetch)

    first = asyncio.create_task(main.scan_target(_starlette_request(), _payload()))
    await entered.wait()
    try:
        with pytest.raises(HTTPException) as exc:
            await main.scan_target(_starlette_request(), _payload())
        assert exc.value.status_code == 503
        assert "Retry-After" in exc.value.headers
    finally:
        release.set()
    result = await first
    assert result.http_status == 200

    # Slot released after completion -> next scan proceeds
    result2 = await main.scan_target(_starlette_request(), _payload())
    assert result2.http_status == 200


@pytest.mark.anyio
async def test_concurrency_slot_released_on_error(monkeypatch):
    _patch_all(monkeypatch, guard=ConcurrencyGuard(1))

    from engine.safe_fetch import FetchError

    async def real_fail(url, timeout_s, max_redirects=5):
        raise FetchError("network down")

    monkeypatch.setattr(main, "safe_fetch", real_fail)
    with pytest.raises(HTTPException) as exc:
        await main.scan_target(_starlette_request(), _payload())
    assert exc.value.status_code == 422

    # Guard slot must be free again
    assert main.scan_concurrency_guard.active == 0

    monkeypatch.setattr(main, "safe_fetch", _fake_fetch)
    result = await main.scan_target(_starlette_request(), _payload())
    assert result.http_status == 200


# ---------------------------------------------------------------------------
# Wire-level enforcement (real HTTP through TestClient)
# ---------------------------------------------------------------------------

def test_http_429_serialization_over_the_wire(monkeypatch):
    """End-to-end: exhausted bucket -> HTTP 429 with Retry-After header."""
    _patch_all(monkeypatch, limiter=TokenBucketLimiter(rate_per_minute=60, burst=1))
    client = TestClient(main.app)
    body = {"url": "https://example.com", "timeout_ms": 5000}
    r1 = client.post("/api/scan", json=body)
    assert r1.status_code == 200
    r2 = client.post("/api/scan", json=body)
    assert r2.status_code == 429
    assert int(r2.headers["retry-after"]) >= 1
    assert "Rate limit" in r2.json()["detail"]


def test_http_503_when_concurrency_saturated(monkeypatch):
    """End-to-end: guard at capacity -> HTTP 503 with Retry-After.

    Uses threading.Events + separate TestClient portals (each portal runs its
    own event loop); the module-level guard is shared, so saturation is real.
    """
    import threading

    _patch_all(monkeypatch, guard=ConcurrencyGuard(1))
    entered = threading.Event()
    release = threading.Event()

    async def blocking_fetch(url, timeout_s, max_redirects=5):
        entered.set()
        await asyncio.to_thread(release.wait, 10)
        return await _fake_fetch(url, timeout_s, max_redirects)

    monkeypatch.setattr(main, "safe_fetch", blocking_fetch)
    body = {"url": "https://example.com", "timeout_ms": 5000}
    result_holder = {}

    def run_first():
        result_holder["r"] = TestClient(main.app).post("/api/scan", json=body)

    t = threading.Thread(target=run_first)
    t.start()
    assert entered.wait(timeout=10), "first scan never reached safe_fetch"
    try:
        r2 = TestClient(main.app).post("/api/scan", json=body)
        assert r2.status_code == 503
        assert "retry-after" in {k.lower() for k in r2.headers}
    finally:
        release.set()
        t.join(timeout=15)
    assert result_holder["r"].status_code == 200


@pytest.mark.anyio
async def test_concurrency_slot_released_on_cancellation(monkeypatch):
    """Cancelling a scan mid-flight must still release the guard slot."""
    _patch_all(monkeypatch, guard=ConcurrencyGuard(1))
    entered = asyncio.Event()

    async def blocking_fetch(url, timeout_s, max_redirects=5):
        entered.set()
        await asyncio.sleep(60)
        return await _fake_fetch(url, timeout_s, max_redirects)

    monkeypatch.setattr(main, "safe_fetch", blocking_fetch)
    task = asyncio.create_task(main.scan_target(_starlette_request(), _payload()))
    await entered.wait()
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert main.scan_concurrency_guard.active == 0

    monkeypatch.setattr(main, "safe_fetch", _fake_fetch)
    result = await main.scan_target(_starlette_request(), _payload())
    assert result.http_status == 200
