"""SSRF hardening tests — deterministic, fully mocked (no real network).

Covers: IP range blocking (v4/v6/transition mechanisms), all-resolved-IP
validation, scheme/hostname/port/credential rejection, manual redirect
re-validation, DNS-rebinding pinning, timeouts, and response size limits.
"""
import socket

import pytest

from engine import url_validator as uv
from engine import safe_fetch as sf
from engine import ssl_inspector


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _addrinfo(ips, port=0):
    """Build a fake getaddrinfo result for the given IP strings."""
    return [
        (socket.AF_INET6 if ":" in ip else socket.AF_INET,
         socket.SOCK_STREAM, 6, "", (ip, port, 0, 0) if ":" in ip else (ip, port))
        for ip in ips
    ]


def _patch_dns(monkeypatch, mapping):
    """Patch socket.getaddrinfo used by url_validator.

    ``mapping``: hostname -> list of IP strings, or an Exception to raise.
    """
    def fake_getaddrinfo(host, port, *args, **kwargs):
        entry = mapping.get(host)
        if entry is None:
            raise socket.gaierror(f"name or service not known: {host}")
        if isinstance(entry, Exception):
            raise entry
        return _addrinfo(entry, port or 0)

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)


# ---------------------------------------------------------------------------
# 1. IP literal classification
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("ip", [
    "8.8.8.8", "1.1.1.1", "93.184.216.34", "2606:4700:4700::1111",
])
def test_public_ips_allowed(ip):
    assert uv.is_blocked_ip(ip) is False


@pytest.mark.parametrize("ip", [
    "0.0.0.0", "0.1.2.3",                 # unspecified / this-net
    "10.0.0.1", "10.255.255.255",         # RFC1918
    "100.64.0.1", "100.127.255.254",      # CGNAT
    "127.0.0.1", "127.53.0.1",            # loopback
    "169.254.169.254", "169.254.0.1",     # link-local / metadata
    "172.16.0.1", "172.31.255.255",       # RFC1918
    "192.168.1.1", "192.168.0.1",         # RFC1918
    "192.0.0.1", "192.0.2.1",             # IETF / TEST-NET-1
    "192.88.99.1",                        # 6to4 relay
    "198.18.0.1", "198.19.255.1",         # benchmarking
    "198.51.100.1", "203.0.113.1",        # TEST-NET-2/3
    "224.0.0.1", "239.1.1.1",             # multicast
    "240.0.0.1", "255.255.255.255",       # reserved / broadcast
])
def test_blocked_ipv4(ip):
    assert uv.is_blocked_ip(ip) is True


@pytest.mark.parametrize("ip", [
    "::",                                # unspecified
    "::1",                               # loopback
    "fc00::1", "fd12:3456::1",           # unique local
    "fe80::1", "febf::ffff",             # link-local
    "fec0::1",                           # site-local (deprecated)
    "ff02::1", "ff05::1234",             # multicast
    "2001:db8::1",                       # documentation
    "100::1",                            # discard-only
    "64:ff9b:1::1",                      # NAT64 local-use
])
def test_blocked_ipv6(ip):
    assert uv.is_blocked_ip(ip) is True


@pytest.mark.parametrize("ip", [
    "::ffff:127.0.0.1",                  # IPv4-mapped loopback
    "::ffff:10.0.0.1",                   # IPv4-mapped private
    "::ffff:169.254.169.254",            # IPv4-mapped metadata
    "::ffff:0a00:0001",                  # mapped, hex form
    "2002:0a00:0001::1",                 # 6to4 embedding 10.0.0.1
    "2002:a9fe:a9fe::1",                 # 6to4 embedding 169.254.169.254
    "2001:0000:4136:e378:8000:63bf:3fff:fdd2",  # Teredo w/ private client
    "64:ff9b::a9fe:a9fe",                # NAT64 embedding 169.254.169.254
    "64:ff9b::7f00:0001",                # NAT64 embedding 127.0.0.1
])
def test_blocked_ipv6_transition_mechanisms(ip):
    assert uv.is_blocked_ip(ip) is True


@pytest.mark.parametrize("ip", [
    "::ffff:8.8.8.8",                    # mapped public -> allowed
    "2002:0808:0808::1",                 # 6to4 embedding 8.8.8.8 -> allowed
    "64:ff9b::808:808",                  # NAT64 embedding 8.8.8.8 -> allowed
])
def test_public_ipv6_transition_mechanisms_allowed(ip):
    assert uv.is_blocked_ip(ip) is False


def test_unparseable_ip_treated_as_blocked():
    assert uv.is_blocked_ip("not-an-ip") is True


# ---------------------------------------------------------------------------
# 2. resolve_validated_ips — all records checked
# ---------------------------------------------------------------------------

def test_resolve_all_public_ok(monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34", "93.184.216.35"]})
    assert uv.resolve_validated_ips("example.com", 443) == ["93.184.216.34", "93.184.216.35"]


def test_resolve_mixed_public_private_rejected(monkeypatch):
    _patch_dns(monkeypatch, {"sneaky.example": ["93.184.216.34", "10.0.0.5"]})
    with pytest.raises(uv.SSRFValidationError):
        uv.resolve_validated_ips("sneaky.example", 443)


def test_resolve_private_rejected(monkeypatch):
    _patch_dns(monkeypatch, {"internal.example.com": ["192.168.1.10"]})
    with pytest.raises(uv.SSRFValidationError):
        uv.resolve_validated_ips("internal.example.com", 443)


def test_resolve_ipv6_private_rejected(monkeypatch):
    _patch_dns(monkeypatch, {"v6.internal": ["fd00::1"]})
    with pytest.raises(uv.SSRFValidationError):
        uv.resolve_validated_ips("v6.internal", 443)


def test_resolve_failure_raises(monkeypatch):
    _patch_dns(monkeypatch, {"dead.example": socket.gaierror("nx")})
    with pytest.raises(uv.SSRFValidationError):
        uv.resolve_validated_ips("dead.example", 443)


def test_resolve_ip_literal_no_dns(monkeypatch):
    def boom(*a, **k):
        raise AssertionError("getaddrinfo must not be called for IP literals")
    monkeypatch.setattr(socket, "getaddrinfo", boom)
    assert uv.resolve_validated_ips("8.8.8.8", 443) == ["8.8.8.8"]
    with pytest.raises(uv.SSRFValidationError):
        uv.resolve_validated_ips("127.0.0.1", 443)
    with pytest.raises(uv.SSRFValidationError):
        uv.resolve_validated_ips("::ffff:127.0.0.1", 443)


# ---------------------------------------------------------------------------
# 3. validate_scan_url — scheme/host/port/credentials
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("url", [
    "file:///etc/passwd",
    "ftp://example.com/x",
    "gopher://example.com/",
    "dict://example.com/",
    "javascript:alert(1)",
])
def test_unsafe_schemes_rejected(url, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    target = uv.validate_scan_url(url)
    assert target.ok is False


@pytest.mark.parametrize("url", [
    "http://localhost/",
    "http://localhost:3000/",
    "https://app.internal/",
    "https://printer.lan/",
    "https://nas.home.arpa/",
    "https://host.corp/",
    "https://foo.test/",
])
def test_internal_hostnames_rejected(url, monkeypatch):
    _patch_dns(monkeypatch, {"localhost": ["127.0.0.1"], "app.internal": ["10.0.0.2"]})
    target = uv.validate_scan_url(url)
    assert target.ok is False


@pytest.mark.parametrize("url", [
    "http://127.0.0.1/",
    "http://127.1/",
    "http://10.0.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[fd00::1]/",
])
def test_ip_literal_targets_rejected(url, monkeypatch):
    _patch_dns(monkeypatch, {})
    target = uv.validate_scan_url(url)
    assert target.ok is False


def test_public_ip_literal_allowed(monkeypatch):
    _patch_dns(monkeypatch, {})
    target = uv.validate_scan_url("http://8.8.8.8/")
    assert target.ok is True
    assert target.ips == ["8.8.8.8"]


@pytest.mark.parametrize("url", [
    "http://example.com:22/",
    "http://example.com:25/",
    "http://example.com:6379/",
    "http://example.com:12345/",
])
def test_disallowed_ports_rejected(url, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    assert uv.validate_scan_url(url).ok is False


@pytest.mark.parametrize("url", [
    "http://example.com:80/",
    "https://example.com:443/",
    "http://example.com:8080/",
    "https://example.com:8443/",
])
def test_allowed_ports_accepted(url, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    assert uv.validate_scan_url(url).ok is True


def test_embedded_credentials_rejected(monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    assert uv.validate_scan_url("http://user:pass@example.com/").ok is False
    assert uv.validate_scan_url("http://user@example.com/").ok is False


def test_public_domain_accepted_and_normalized(monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    target = uv.validate_scan_url("example.com")
    assert target.ok is True
    assert target.url == "https://example.com/"
    assert target.hostname == "example.com"
    assert target.port == 443
    assert target.ips == ["93.184.216.34"]


def test_hostname_with_port_and_path(monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    target = uv.validate_scan_url("http://example.com:8080/a/b?x=1")
    assert target.ok is True
    assert target.port == 8080
    assert target.url == "http://example.com:8080/a/b?x=1"


def test_mixed_resolution_rejected_at_url_level(monkeypatch):
    _patch_dns(monkeypatch, {"mixed.example.com": ["93.184.216.34", "169.254.169.254"]})
    assert uv.validate_scan_url("https://mixed.example.com/").ok is False


# ---------------------------------------------------------------------------
# 4. safe_fetch — pinned requests, redirects, rebinding, limits
# ---------------------------------------------------------------------------

class _FakeStreamResponse:
    def __init__(self, status_code=200, headers=None, body=b"ok", chunks=None):
        self.status_code = status_code
        self.headers = headers or {}
        self._chunks = chunks if chunks is not None else [body]

    async def aiter_bytes(self):
        for c in self._chunks:
            yield c


class _FakeStream:
    def __init__(self, response):
        self._response = response

    async def __aenter__(self):
        return self._response

    async def __aexit__(self, *args):
        return False


class _FakeAsyncClient:
    """Scriptable stand-in for httpx.AsyncClient inside safe_fetch."""

    script = []          # list of _FakeStreamResponse or Exceptions
    calls = []           # recorded (method, url, kwargs)

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    def stream(self, method, url, **kwargs):
        type(self).calls.append((method, url, kwargs))
        item = type(self).script.pop(0) if type(self).script else _FakeStreamResponse()
        if isinstance(item, Exception):
            raise item
        return _FakeStream(item)


@pytest.fixture
def fake_client(monkeypatch):
    _FakeAsyncClient.script = []
    _FakeAsyncClient.calls = []
    monkeypatch.setattr(sf.httpx, "AsyncClient", _FakeAsyncClient)
    return _FakeAsyncClient


@pytest.mark.anyio
async def test_fetch_pins_to_validated_ip(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34", "93.184.216.35"]})
    _FakeAsyncClient.script = [_FakeStreamResponse(body=b"<html>hi</html>")]

    result = await sf.safe_fetch("https://example.com/", timeout_s=5)

    assert result.status_code == 200
    assert result.body == b"<html>hi</html>"
    assert result.redirect_count == 0

    method, url, kwargs = _FakeAsyncClient.calls[0]
    # Connection is pinned to a validated IP literal, not the hostname.
    assert url.startswith("https://93.184.216.34/")
    # Host header and TLS SNI still use the real hostname.
    assert kwargs["headers"]["Host"] == "example.com"
    assert kwargs["extensions"]["sni_hostname"] == "example.com"


@pytest.mark.anyio
async def test_fetch_tries_each_validated_ip(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34", "93.184.216.35"]})
    _FakeAsyncClient.script = [
        sf.httpx.ConnectError("refused"),
        _FakeStreamResponse(body=b"ok"),
    ]
    result = await sf.safe_fetch("https://example.com/", timeout_s=5)
    assert result.status_code == 200
    assert len(_FakeAsyncClient.calls) == 2
    assert "93.184.216.35" in _FakeAsyncClient.calls[1][1]


@pytest.mark.anyio
async def test_redirect_to_private_blocked(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {
        "example.com": ["93.184.216.34"],
        "internal.example.com": ["10.1.2.3"],
    })
    _FakeAsyncClient.script = [
        _FakeStreamResponse(status_code=302, headers={"location": "http://internal.example.com/"}),
    ]
    with pytest.raises(sf.FetchError, match="prohibited|internal"):
        await sf.safe_fetch("https://example.com/", timeout_s=5)
    # The redirect target was never requested.
    assert len(_FakeAsyncClient.calls) == 1


@pytest.mark.anyio
async def test_redirect_to_metadata_ip_blocked(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    _FakeAsyncClient.script = [
        _FakeStreamResponse(status_code=301, headers={"location": "http://169.254.169.254/latest/meta-data"}),
    ]
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://example.com/", timeout_s=5)
    assert len(_FakeAsyncClient.calls) == 1


@pytest.mark.anyio
async def test_redirect_unsafe_scheme_blocked(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    _FakeAsyncClient.script = [
        _FakeStreamResponse(status_code=302, headers={"location": "file:///etc/passwd"}),
    ]
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://example.com/", timeout_s=5)
    assert len(_FakeAsyncClient.calls) == 1


@pytest.mark.anyio
async def test_redirect_chain_followed_and_revalidated(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {
        "a.example.com": ["93.184.216.34"],
        "b.example.com": ["93.184.216.35"],
    })
    _FakeAsyncClient.script = [
        _FakeStreamResponse(status_code=301, headers={"location": "https://b.example.com/x"}),
        _FakeStreamResponse(status_code=200, headers={}, body=b"final"),
    ]
    result = await sf.safe_fetch("https://a.example.com/", timeout_s=5)
    assert result.status_code == 200
    assert result.body == b"final"
    assert result.redirect_count == 1
    assert result.final_url == "https://b.example.com/x"
    # Both hops were pinned to their own validated IPs.
    assert "93.184.216.34" in _FakeAsyncClient.calls[0][1]
    assert "93.184.216.35" in _FakeAsyncClient.calls[1][1]
    assert _FakeAsyncClient.calls[1][2]["headers"]["Host"] == "b.example.com"


@pytest.mark.anyio
async def test_redirect_loop_hits_limit(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    _FakeAsyncClient.script = [
        _FakeStreamResponse(status_code=302, headers={"location": "/next"})
        for _ in range(10)
    ]
    with pytest.raises(sf.FetchError, match="redirect"):
        await sf.safe_fetch("https://example.com/", timeout_s=30)
    # initial request + MAX_REDIRECTS followed = 6 requests max
    assert len(_FakeAsyncClient.calls) <= sf.MAX_REDIRECTS + 1


@pytest.mark.anyio
async def test_dns_rebinding_between_hops_blocked(fake_client, monkeypatch):
    """First hop resolves public; redirect hop resolves private -> blocked."""
    resolutions = {"example.com": ["93.184.216.34"], "evil.example.com": ["10.9.9.9"]}
    _patch_dns(monkeypatch, resolutions)
    _FakeAsyncClient.script = [
        _FakeStreamResponse(status_code=302, headers={"location": "https://evil.example.com/"}),
    ]
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://example.com/", timeout_s=5)


@pytest.mark.anyio
async def test_rebinding_during_resolution_is_revalidated(fake_client, monkeypatch):
    """If DNS flips to a private IP at connect time, the pin is refused."""
    calls = {"n": 0}

    def flipping_dns(host, port, *a, **k):
        calls["n"] += 1
        # validate_scan_url's resolution sees public; the pin resolution sees private
        ip = "93.184.216.34" if calls["n"] <= 1 else "10.66.6.6"
        return _addrinfo([ip], port or 0)

    monkeypatch.setattr(socket, "getaddrinfo", flipping_dns)
    _FakeAsyncClient.script = [_FakeStreamResponse(body=b"ok")]
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://example.com/", timeout_s=5)
    assert _FakeAsyncClient.calls == []  # never connected


@pytest.mark.anyio
async def test_mixed_resolution_blocked_before_connect(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"mixed.example.com": ["93.184.216.34", "192.168.0.1"]})
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://mixed.example.com/", timeout_s=5)
    assert _FakeAsyncClient.calls == []


@pytest.mark.anyio
async def test_initial_url_blocked(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"internal.example.com": ["172.16.0.1"]})
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://internal.example.com/", timeout_s=5)
    assert _FakeAsyncClient.calls == []


@pytest.mark.anyio
async def test_timeout_raises_fetch_error(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"slow.example.com": ["93.184.216.34"]})
    _FakeAsyncClient.script = [sf.httpx.ReadTimeout("slow")]
    with pytest.raises(sf.FetchError):
        await sf.safe_fetch("https://slow.example.com/", timeout_s=5)


@pytest.mark.anyio
async def test_zero_budget_times_out_immediately(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})
    with pytest.raises(sf.FetchError, match="timed out"):
        await sf.safe_fetch("https://example.com/", timeout_s=0)
    assert _FakeAsyncClient.calls == []


@pytest.mark.anyio
async def test_response_size_capped(fake_client, monkeypatch):
    _patch_dns(monkeypatch, {"big.example.com": ["93.184.216.34"]})
    big = b"x" * (sf.MAX_RESPONSE_BYTES + 5000)
    _FakeAsyncClient.script = [
        _FakeStreamResponse(body=big, chunks=[big[i:i + 65536] for i in range(0, len(big), 65536)])
    ]
    result = await sf.safe_fetch("https://big.example.com/", timeout_s=30)
    assert result.truncated is True
    assert len(result.body) == sf.MAX_RESPONSE_BYTES


# ---------------------------------------------------------------------------
# 5. ssl_inspector — pinned socket connection
# ---------------------------------------------------------------------------

def test_ssl_connect_pinned_to_validated_ip(monkeypatch):
    monkeypatch.setattr(ssl_inspector, "resolve_validated_ips",
                        lambda host, port=0: ["93.184.216.34"])
    seen = {}

    class _Sock:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    def fake_create_connection(addr, timeout=None):
        seen["addr"] = addr
        return _Sock()

    monkeypatch.setattr(ssl_inspector.socket, "create_connection", fake_create_connection)
    sock = ssl_inspector._connect_validated("example.com", 443, 5)
    assert seen["addr"] == ("93.184.216.34", 443)  # IP literal, not hostname


def test_ssl_connect_falls_back_to_next_ip(monkeypatch):
    monkeypatch.setattr(ssl_inspector, "resolve_validated_ips",
                        lambda host, port=0: ["10.0.0.1", "93.184.216.34"])
    tried = []

    def fake_create_connection(addr, timeout=None):
        tried.append(addr[0])
        if addr[0] == "10.0.0.1":
            raise OSError("refused")
        return object()

    monkeypatch.setattr(ssl_inspector.socket, "create_connection", fake_create_connection)
    ssl_inspector._connect_validated("example.com", 443, 5)
    assert tried == ["10.0.0.1", "93.184.216.34"]


def test_ssl_blocked_target_returns_invalid(monkeypatch):
    def fake_getaddrinfo(host, port, *a, **k):
        return _addrinfo(["127.0.0.1"], port or 0)
    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)
    details = ssl_inspector.inspect_ssl_certificate("internal.example.com", 443, timeout=2)
    assert details.valid is False
    assert "prohibited" in (details.error or "")
