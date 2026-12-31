# HexaShield Task 6 — API Rate Limiting & Scan Concurrency Protection

## Objective

Protect HexaShield's public API endpoints against excessive requests and
resource exhaustion without breaking existing scanning functionality.
Closes audit finding: *"unauthenticated, unrate-limited scan proxy on
`/api/scan`, `/api/privacy-scan`, `/api/threat-check`"* (High).

## Architecture

Two layers, because client IPs only exist at the Next.js layer:

```
browser ──► Next.js API route (:3001)  ── token bucket per client IP ──► FastAPI (:8000)
                │  getClientIp() + checkRateLimit()                        │  token bucket + concurrency guard
                └── forwards X-Forwarded-For: <clientIp> ─────────────────►┘  resolve_client_ip()
```

- **Next.js layer** (`frontend/src/lib/rate-limit.ts`, `client-ip.ts`):
  per-IP token bucket on all three API routes. Differentiated limits per
  scope (scan/privacy-scan are expensive fetches; threat-check is light).
- **FastAPI layer** (`backend/engine/rate_limiter.py`): per-IP token bucket
  plus a global `ConcurrencyGuard` on `/api/scan`. This protects the engine
  even if the Next layer is bypassed (direct :8000 access).

## Algorithm

Classic **token bucket** on both layers:

- `capacity` tokens, refilled at `rate_per_second = rate_per_minute / 60`.
- Each allowed request consumes 1 token; rejected requests get
  `Retry-After = ceil((1 - tokens) / rate_per_second)` (min 1s).
- Bucket state: `Map<key, {tokens, last}>` / dict; bounded by
  `MAX_TRACKED_KEYS` (10 000). On overflow the oldest-refreshed quarter of
  buckets is evicted — memory cannot grow without bound.

## Configuration (environment variables)

### Backend (FastAPI)

| Variable | Default | Meaning |
|---|---|---|
| `HEXASHIELD_SCAN_RATE_PER_MINUTE` | `30` | Sustained scan requests/min per client IP |
| `HEXASHIELD_SCAN_RATE_BURST` | `10` | Max burst (bucket capacity) |
| `HEXASHIELD_SCAN_MAX_CONCURRENT` | `4` | Global concurrent scans |
| `HEXASHIELD_RATE_LIMIT_MAX_KEYS` | `10000` | Max tracked IP buckets |
| `HEXASHIELD_TRUSTED_PROXIES` | `127.0.0.1,::1` | Peers whose `X-Forwarded-For` is honored |

### Frontend (Next.js)

| Variable | Default | Meaning |
|---|---|---|
| `RATE_LIMIT_SCAN_PER_MINUTE` | `20` | `/api/scan` per IP per minute |
| `RATE_LIMIT_PRIVACY_PER_MINUTE` | `20` | `/api/privacy-scan` per IP per minute |
| `RATE_LIMIT_THREAT_PER_MINUTE` | `60` | `/api/threat-check` per IP per minute |
| `TRUST_PROXY_HEADERS` | unset | `1`/`true` → honor inbound `X-Forwarded-For`/`X-Real-IP` |

## IP identification & trusted-proxy behavior

- **Next.js** `getClientIp()`: honors `X-Forwarded-For`/`X-Real-IP` (first
  hop) **only** when `TRUST_PROXY_HEADERS` is explicitly enabled — i.e.
  when a trusted reverse proxy fronts the deployment. Otherwise uses
  `req.ip` (platform socket peer) or the shared `"local"` bucket. A client
  cannot spoof its rate-limit identity through headers in a direct
  deployment.
- **FastAPI** `resolve_client_ip()`: honors `X-Forwarded-For` **only** when
  the TCP peer is in `HEXASHIELD_TRUSTED_PROXIES` (default localhost —
  covers the Next.js route running on the same host). A remote client
  hitting :8000 directly has a non-trusted peer and cannot inject the
  header. First XFF hop is used, truncated to 64 chars.
- The scan route forwards `X-Forwarded-For: <clientIp>` so FastAPI keys on
  the real client, not the Next.js server.

## Rejection behavior

- Rate limit exceeded → **HTTP 429**, `{"detail": "Rate limit exceeded.
  Retry in N seconds."}`, `Retry-After: N`. Frontend routes return
  `{ error: ... }` JSON with `Retry-After` — compatible with existing
  error handling.
- Concurrency full → **HTTP 503**, `{"detail": "Scanner is at capacity.
  Retry shortly."}`, `Retry-After: 2`. Non-blocking `try_acquire` — excess
  requests are rejected immediately, never queued, so pending work cannot
  accumulate without bound.
- Slots are released in a `try/finally` — guaranteed on success,
  exception, and timeout/cancellation.
- Internal per-scan DNS/SSL `asyncio.gather` parallelism is untouched;
  the guard wraps the whole scan, not its internals.

## Files changed

**Backend**
- `backend/engine/rate_limiter.py` — **new**: `TokenBucketLimiter`,
  `ConcurrencyGuard`, `resolve_client_ip`, env-configured singletons.
- `backend/main.py` — `/api/scan` now takes `Request`, runs rate check →
  429, concurrency acquire → 503, handler body moved to `_run_scan()`.
- `backend/tests/test_rate_limit.py` — **new**, 10 tests.
- `backend/tests/test_scan_endpoint.py` — `_setup_patches` raises limiter/
  guard limits so endpoint tests aren't bucket-limited.

**Frontend**
- `frontend/src/lib/rate-limit.ts` — **new**: pure-TS token bucket,
  per-scope limiters, bounded eviction, `resetRateLimiters()` test hook.
- `frontend/src/lib/client-ip.ts` — **new**: `getClientIp()`.
- `frontend/src/app/api/scan/route.ts` — rate check + 429, forwards
  `X-Forwarded-For`.
- `frontend/src/app/api/privacy-scan/route.ts` — rate check + 429.
- `frontend/src/app/api/threat-check/route.ts` — rate check + 429.
- `frontend/tsconfig.json` — `allowImportingTsExtensions` (lets
  `node:test` import the `.ts` test file; `noEmit` already set).
- `frontend/tests/rate-limit.test.ts` — **new**, 5 `node:test` tests.

## Tests added & results

### Backend — `tests/test_rate_limit.py` (10 tests)

Limiter unit tests: within-limit allowed, over-limit denied with correct
`Retry-After`, per-key independence, refill over time (injected clock),
bounded key eviction. Endpoint tests: 429 + `Retry-After` on exhaustion,
503 when guard saturated, slot release after exception, XFF ignored from
untrusted peer / honored from trusted peer.

### Frontend — `tests/rate-limit.test.ts` (5 tests, `node:test`)

Within-limit, over-limit + `Retry-After`, per-scope independence,
bounded eviction, env-config override.

### Results

- `pytest backend/tests`: **152/152 pass** (was 137; +15 net new/updated)
- `node --test frontend/tests/rate-limit.test.ts`: **5/5 pass**
- `npx tsc --noEmit`: **clean**
- `npm run build`: **passes** (29 routes)

## Live verification

- **429**: 15 rapid `POST /api/scan` → first 10 `400` (invalid payload,
  tokens consumed), requests 11–15 → `429` with `Retry-After: 2`.
- **503**: `HEXASHIELD_SCAN_MAX_CONCURRENT=2`, 5 parallel real scans →
  `200, 503, 200, 200, 503` (staggered job start lets early finishers
  release slots — expected); immediate follow-up scan → `200`, confirming
  slots release.
- SSRF, `include_dns`, scoring, and response contract untouched — all
  137 prior tests still pass.

## Remaining limitations

- **Process-local only.** Both limiters are in-memory per process. On
  multi-worker uvicorn, multi-instance Next.js, or serverless
  deployments, each instance keeps independent counters — effective
  limits multiply by instance count. Distributed limiting (Redis etc.)
  is a future task if the deployment scales horizontally.
- **Trust boundary.** Default `HEXASHIELD_TRUSTED_PROXIES` trusts
  localhost because the Next.js route proxies on the same host. Any
  local process can set `X-Forwarded-For` and get fresh buckets; remote
  attackers cannot (their peer IP isn't trusted). Tighten via env var in
  production.
- **Ordering note.** The FastAPI rate check runs *before* the concurrency
  acquire, so requests rejected with 503 still consume a rate token.
  Harmless (self-limiting) but worth knowing under load.
- **No per-endpoint limits on FastAPI** beyond `/api/scan` —
  `/api/health` is intentionally unlimited.
- Frontend limiter keyed by `req.ip` in direct deployments may collapse
  all clients behind one bucket if the platform doesn't populate it —
  `TRUST_PROXY_HEADERS` + a real proxy is the supported production path.
