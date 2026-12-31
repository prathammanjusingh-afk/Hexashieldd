# HexaShield — Task 4 Report: Comprehensive SSRF Hardening

**Date:** 2026-12-07
**Scope:** All outbound network paths in the FastAPI engine (`main.py`, `engine/`). No frontend changes.

---

## 1. Vulnerabilities Identified (pre-fix)

| # | Vulnerability | Location | Severity |
|---|---|---|---|
| V1 | Only `getaddrinfo()[0]` validated — mixed public/private DNS answers bypassed the blocklist | `url_validator.py:57` | High |
| V2 | `follow_redirects=True` — public URL could 302 to `169.254.169.254`/RFC-1918 with zero re-validation | `main.py:44` | High |
| V3 | DNS rebinding TOCTOU — validation-time resolution ≠ connect-time resolution | validator + httpx/socket | High |
| V4 | `ssl_inspector` opened a raw socket to the hostname with **no IP validation at all** | `ssl_inspector.py:15` | High |
| V5 | IPv4-mapped IPv6 (`::ffff:127.0.0.1`), 6to4, Teredo, NAT64 embeddings not detected | `url_validator.py` | Medium |
| V6 | No port restriction — arbitrary ports probed | `url_validator.py` | Medium |
| V7 | No hostname blocklist — `localhost`, `*.internal`, `*.lan` etc. allowed if DNS resolved | `url_validator.py` | Medium |
| V8 | `timeout_ms` unbounded; `authorized_confirmation` never enforced | `schemas.py`, `main.py` | Low |
| V9 | No response size limit | `main.py` | Low |
| V10 | Credentials-in-URL (`user:pass@host`) silently accepted | `url_validator.py` | Low |

## 2. Security Controls Implemented

### Centralized validation — `engine/url_validator.py` (rewritten)

- **`is_blocked_ip()`** — IPv4 blocklist expanded to 15 networks (added CGNAT `100.64/10`, IETF `192.0.0/24`, documentation ranges, benchmarking `198.18/15`, 6to4 relay `192.88.99/24`); IPv6 blocklist covers unspecified, loopback, ULA, link-local, site-local, multicast, discard, documentation, NAT64 local-use. IPv6 transition forms are **unwrapped and their embedded IPv4 validated**: `::ffff:0:0/96` mapped, `2002::/16` 6to4, `2001::/32` Teredo (both server+client), `64:ff9b::/96` NAT64.
- **`resolve_validated_ips()`** — resolves via `getaddrinfo`, dedupes, and validates **every** A/AAAA result; a single prohibited IP rejects the whole target. IP literals short-circuit without DNS.
- **`validate_scan_url()`** — enforces scheme allowlist (http/https only; `file://`, `ftp://`, `javascript:` rejected), hostname blocklist (`localhost`, `*.local`, `*.internal`, `*.lan`, `*.corp`, `*.home.arpa`, `*.test`, `*.example`, `*.invalid`, …), credential rejection, port allowlist `{80, 443, 8080, 8443}`, IDNA normalization, trailing-dot stripping, returns all validated IPs.
- **`validate_redirect_target()`** — every redirect hop re-runs full validation.

### Pinned, manual-redirect fetch — `engine/safe_fetch.py` (new)

- **IP pinning / anti-rebinding:** the request URL is rewritten to the validated IP literal while `Host` header and TLS `sni_hostname` extension keep the real hostname — the TCP/TLS connection can never reach an IP that wasn't validated at connect time. Each validated IP is tried in order.
- **Manual redirects:** `follow_redirects=False`; up to `MAX_REDIRECTS=5` hops, each fully re-validated (scheme + all resolved IPs). Unsafe schemes and blocked targets abort the chain.
- **Limits:** response body capped at 1 MiB (`truncated` flag); one monotonic deadline bounds the entire redirect chain (`timeout_ms`, now clamped 500–30000 ms).
- `FetchError` → HTTP 422 with a safe message; initial-target rejection stays HTTP 400.

### SSL inspector — `engine/ssl_inspector.py`

- Now resolves via `resolve_validated_ips` and connects to IP literals with `server_hostname=hostname` — same pinning guarantee; tries each validated IP in order.

### `main.py` / `schemas.py`

- Scan flow: `validate_scan_url` → `safe_fetch` (replaces raw `httpx.AsyncClient(follow_redirects=True)`).
- Hostname now comes from `urlparse` (fixes port/userinfo parsing bug B9 as a side effect).
- SSL probe uses the target's effective port for `https://` URLs.
- `authorized_confirmation=false` → 400; `timeout_ms` bounded via `Field(ge=500, le=30000)`.

## 3. Outbound Request Paths Audited

| Path | Status |
|---|---|
| `main.py` → `safe_fetch` (HTTP GET) | Fully pinned + per-hop validated |
| `ssl_inspector.py` → `socket.create_connection` | Now pinned to validated IPs |
| `dns_inspector.py` → dnspython resolver | Queries go to the **system resolver** (resolv.conf), not user-controlled destinations — inherent to DNS inspection; not an SSRF vector. Documented, unchanged. |
| `debug_scan.py`, `e2e_verify.py` | Dev-only scripts hitting the local API — not scan-engine paths |

## 4. Files Modified

- `backend/engine/url_validator.py` — rewritten (all controls above)
- `backend/engine/safe_fetch.py` — **new**
- `backend/engine/ssl_inspector.py` — pinned connections
- `backend/main.py` — new fetch/validation flow, port-aware SSL probe, auth flag
- `backend/models/schemas.py` — `timeout_ms` bounds
- `backend/tests/test_ssrf.py` — **new**, 60+ cases
- `backend/tests/test_scan_endpoint.py` — updated mocks for new boundaries

## 5. Test Results

| Suite | Result |
|---|---|
| `pytest tests/` | **133/133 pass** (was 24; +~60 SSRF cases, async via anyio) |
| Coverage | public/private/loopback/link-local/multicast/reserved v4; v6 loopback/ULA/link-local/multicast/doc; IPv4-mapped, 6to4, Teredo, NAT64 embeddings; mixed A+AAAA rejection; file/ftp/gopher/javascript schemes; localhost/*.internal/*.lan/*.corp/*.test/*.example hostnames; IP literals incl. `[::ffff:127.0.0.1]`; port allowlist; credential URLs; pinned-URL + Host/SNI assertions; per-IP failover; redirect→private/metadata/unsafe-scheme blocked before second request; redirect chain re-validation; redirect loop cap; DNS flip between validation and pin (rebinding) refused before connect; connect/read timeout → FetchError; zero budget; 1 MiB cap + truncation; SSL pinning order/fallback/block |
| Live `POST /api/scan https://example.com` | 200 — score 92, all 4 categories, real pinned connection (resolved IPv6) |
| Live SSRF probes | `127.0.0.1`, `169.254.169.254`, `[::ffff:127.0.0.1]`, `localhost:8000`, `file://`, `:22`, `:6379` → **all HTTP 400** |
| Live `http://github.com` | 302→HTTPS followed manually, `https_enforced=true`, 200 |
| `include_dns=false` | 200, 3 categories, `dns_details=null` (Tasks 2–3 intact) |
| `timeout_ms=40000` | 422 (bounded); `authorized_confirmation=false` → 400 |

## 6. Remaining Limitations

- **DNS inspector** still uses the system resolver — appropriate for DNS record lookups; a hostile resolver could lie about records, but no TCP connection is made to resolved IPs.
- **Port allowlist** `{80,443,8080,8443}` means exotic-port targets are rejected by design.
- **HTTP redirect bodies** are discarded; only headers/status of intermediate hops matter.
- **`CERT_NONE`** in ssl_inspector unchanged (audit B7 — `valid` reflects expiry only, not chain trust); out of scope.
- **Cookie `Set-Cookie` collapse** (B6) unchanged.
- No rate limiting / API auth on `/api/scan` itself — the endpoint is still an unauthenticated proxy to *public* hosts only; recommend a reverse-proxy/rate-limit layer for any non-localhost deployment.
- `.local`/`.internal` hostname suffixes blocked by name — a public domain literally ending in those suffixes (essentially impossible via public DNS) would be refused.
