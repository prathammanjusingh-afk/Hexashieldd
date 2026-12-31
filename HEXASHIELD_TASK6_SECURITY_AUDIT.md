# HexaShield Task 6 — Independent Security & Implementation Audit

**Date:** 2026-12-07 (updated same day after remediation pass)
**Type:** Read-only audit. No application files modified; only this report created.
**Remediation update:** F-1, F-3 and the F-7 test gaps were subsequently fixed (see §3 status notes and `HEXASHIELD_OVERNIGHT_PROGRESS_REPORT.md`). This document preserves the original findings for traceability.
**Scope:** API rate limiting (`backend/engine/rate_limiter.py`, `backend/main.py`, `frontend/src/lib/rate-limit.ts`, `client-ip.ts`, three Next API routes) and scan concurrency protection.
**Method:** Static code review + full test-suite re-run + live wire-level verification against a real uvicorn instance (`HEXASHIELD_SCAN_RATE_PER_MINUTE=6`, `BURST=2`, `MAX_CONCURRENT=1`).

---

## 1. Verified Findings (what works)

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| V1 | Rate limits cannot be bypassed via spoofed IP headers | **Partially** — safe by default, bypassable under documented config (see F-1) | `resolve_client_ip` honors XFF only from `HEXASHIELD_TRUSTED_PROXIES` peers; unit test `test_spoofed_xff_cannot_evade_limit` passes; live test confirmed rotation works *only* from trusted peers |
| V2 | Trusted proxy config behaves correctly | **Yes, with caveat** | Env read per-call; empty/unset-safe; default `127.0.0.1,::1` matches the same-host Next.js proxy. Caveat: leftmost-XFF trust (F-1) |
| V3 | Concurrent scans never exceed limit | **Yes (per process)** | `ConcurrencyGuard.try_acquire` is check+increment with no `await` between → atomic on the single event loop; live test: 4 parallel scans → `200, 503, 429, 429`, never >1 active |
| V4 | Locks released on exceptions/cancellations | **Yes** | `try/finally: release()` in `main.py:58-61` covers success, exception, and `CancelledError`. Test `test_concurrency_slot_released_on_error` confirms release after `FetchError`. Minor caveat F-4 |
| V5 | HTTP 429/503 correctness | **Yes** | Live: `429` + `Retry-After: 10` on bucket exhaustion; `503` + `Retry-After: 2` + `{"detail":"Scanner is at capacity. Retry shortly."}` on saturation. Next.js routes return `{error}` + `Retry-After` on 429 |
| V6 | Frontend↔backend limiting works together | **Yes** | Next.js per-IP bucket (default 20/min) runs first; forwards real client IP via `X-Forwarded-For`; FastAPI independently limits (30/min, burst 10) and caps concurrency at 4 — defense in depth even if :3001 is bypassed |
| V7 | API contracts & SSRF intact | **Yes** | 152/152 backend tests pass (was 137 pre-Task-6 + 15 new/updated); `safe_fetch`, `url_validator`, scoring untouched; `ScanResult` contract unchanged; `npm run build` passes, `tsc --noEmit` clean |
| V8 | Tests cover real enforcement | **Mostly** | Limiter/guard are real objects in tests — only network collaborators (fetch/DNS/SSL) are mocked. Endpoint tests invoke the real handler. Gaps noted in F-7 |

## 2. Live Verification Performed (this audit)

Against `uvicorn main:app` with `RATE_PER_MINUTE=6, BURST=2, MAX_CONCURRENT=1`:

- 6 sequential `POST /api/scan` (SSRF-rejected URL, tokens still consumed):
  `400, 400, 429, 429, 429, 429` — `Retry-After: 10` header present on all 429s. ✔
- 6 requests with rotating `X-Forwarded-For` from localhost: all `400`, **no 429** — confirms F-1 (trusted-peer XFF spoofing works as coded). ✔
- 4 parallel real scans (`https://example.com`, shared XFF identity):
  `503 (Retry-After: 2)`, `429 (Retry-After: 9)` ×2, `200` — exactly one scan ran; excess rejected, none queued. ✔

## 3. Findings

### F-1 — Medium: Rate-limit bypass via `X-Forwarded-For` under trusted-proxy configuration — **FIXED**

> **Status (post-audit):** Fixed. Both layers now select the XFF entry `*_HOPS` positions from the right (default 1 = rightmost, the value the nearest trusted proxy observed) instead of the client-claimable leftmost entry. New env vars: `TRUST_PROXY_HOPS` (Next.js) and `HEXASHIELD_TRUSTED_PROXY_HOPS` (FastAPI). Regression tests added on both layers. Residual caveat: enabling proxy trust without a sanitizing proxy, or any local process hitting :8000, can still influence the key — documented limitation.

**Where:** `frontend/src/lib/client-ip.ts:16` (takes `xff.split(",")[0]` — leftmost hop), `frontend/src/app/api/scan/route.ts:54` (forwards it), `backend/engine/rate_limiter.py:126-131`.

**Issue:** When `TRUST_PROXY_HEADERS=1` (the documented production path), the client controls the leftmost XFF entry unless the edge proxy *overwrites* (not appends) the header. The spoofed value is then forwarded to FastAPI, which trusts it because the peer is the local Next.js server. Result: unlimited fresh buckets per request → complete rate-limit bypass on `/api/scan`, `/api/privacy-scan` (the unauthenticated server-side fetch proxy), and `/api/threat-check`.

Independently, **any local process** can hit `:8000` directly with arbitrary XFF (peer `127.0.0.1` is trusted by default) — live-verified above.

**Severity:** Medium. Requires either a misconfigured/absent sanitizing proxy or local access; but the env-var path is the recommended deployment configuration, and `/api/privacy-scan` has *no* backend-side limiter as a second layer.

**Recommended fix:** Take the rightmost untrusted XFF hop (or the value appended by your own proxy), have the reverse proxy set/overwrite XFF, and document that `TRUST_PROXY_HEADERS=1` is only safe behind such a proxy. Consider adding a backend limiter for privacy-scan if it ever moves to FastAPI.

### F-2 — Low: All clients collapse into one `"local"` bucket without `req.ip`

**Where:** `client-ip.ts:21` — `req.ip ?? "local"`.

**Issue:** In self-hosted Next.js, `req.ip` is frequently `undefined` outside platform environments, so every client shares a single 20/min bucket (and FastAPI sees one `"local"` bucket at 30/min). Fail-safe direction (over-limiting, not bypass) but a self-inflicted availability ceiling for multi-user deployments.

**Recommended fix:** Document the requirement for `TRUST_PROXY_HEADERS=1` + proxy, or key on a platform-provided header/socket IP.

### F-3 — Low: `Retry-After` not propagated through the Next.js proxy — **FIXED**

> **Status (post-audit):** Fixed. `frontend/src/app/api/scan/route.ts` now forwards the backend `Retry-After` header on non-OK responses.

**Where:** `frontend/src/app/api/scan/route.ts:65-70`.

**Issue:** When FastAPI returns 429/503, the route maps it to `{error}` with the same status but drops the `Retry-After` header, so clients can't honor backend backoff.

**Recommended fix:** Forward `Retry-After` (and ideally `response.headers.get("retry-after")`) in the error response.

### F-4 — Low: Transient concurrency overshoot on request cancellation

**Where:** `main.py:58-89`.

**Issue:** `asyncio.to_thread` SSL/DNS work is not cancelled when the request task is cancelled; the `finally` releases the slot while the thread keeps running. Overshoot is bounded by thread completion and rare in practice.

**Recommended fix:** Acceptable as-is; if strictness is needed, track in-flight threads or await their completion with a bounded grace period.

### F-5 — Informational: Concurrency rejection uses 503, not 429

Task language asked for 429 on exceeded limits; implementation returns **503 + Retry-After** for capacity and **429** for rate. This is semantically defensible (capacity vs. rate) and documented in the task-6 report — flagged only for spec-alignment awareness.

### F-6 — Informational: Ordering and parse-before-limit

- FastAPI checks rate limit *before* concurrency acquire, so 503-rejected requests still consume a token (self-limiting; documented).
- Next.js routes parse `req.json()` before the rate check — unauthenticated clients can force body parsing; trivial cost.
- `threat-check` validates the domain *before* rate limiting (invalid requests don't consume tokens) — inconsistent ordering vs. `scan`, but harmless.

### F-7 — Informational: Test coverage gaps — **PARTIALLY FIXED**

> **Status (post-audit):** Added `TestClient` wire-level 429 and 503 tests, an `asyncio.CancelledError` slot-release test, and frontend `client-ip` unit tests. Frontend route-level 429 tests remain a gap.

- No `TestClient` wire-level test asserting the serialized 429 body/`Retry-After` header — endpoint tests call `main.scan_target` directly. (This audit's live check covers the gap.)
- No explicit `asyncio.CancelledError` release test — only the exception path is tested; `finally` structurally covers cancellation.
- Frontend tests cover the limiter algorithm only; no route-level test asserts a route returns 429.
- `test_scan_endpoint.py::test_concurrent_scans` patches the guard to limit=100 — it verifies correctness under parallelism, not enforcement (enforcement is covered in `test_rate_limit.py`).

### F-8 — Informational: Per-process limits only

Both limiters are in-memory per process. Multi-worker uvicorn or multi-instance Next.js multiplies effective limits by instance count. Already documented in `HEXASHIELD_TASK6_REPORT.md`; requires distributed limiting (e.g., Redis) for horizontal scale.

## 4. Test Results (executed during this audit)

| Suite | Result |
|---|---|
| `pytest backend/tests` (run from `backend/`) | **152 passed**, 0 failed (~5s) |
| `node --test frontend/tests/rate-limit.test.ts` | **5 passed**, 0 failed |
| `npx tsc --noEmit` | Clean (verified in prior session, unchanged files) |
| `npm run build` | Passes — 29 routes, one pre-existing ESLint warning |
| Live uvicorn 429/503/XFF checks | All behaved as analyzed above |

## 5. Overall Assessment

The implementation is **sound for the stated single-process deployment model**: algorithm is correct, limits are enforced on both layers, concurrency cannot be exceeded within a process, resources release reliably, error contracts are preserved, and SSRF/scoring are untouched. No critical or high-severity vulnerabilities found.

The one substantive risk is **F-1**: the combination of leftmost-XFF trust and unconditional XFF forwarding means the rate limiter — the only abuse control on the unauthenticated fetch proxies — can be trivially bypassed if `TRUST_PROXY_HEADERS` is enabled without a proxy that sanitizes inbound XFF, or by any local process. Recommend addressing before any non-localhost exposure, along with F-3 (Retry-After propagation) as a cheap correctness fix.

## 6. Recommended Fix Priority

1. **F-1** — rightmost-XFF / proxy-sanitization + documentation before deployment.
2. **F-3** — forward `Retry-After` through the Next.js scan proxy.
3. **F-7** — add one `TestClient` 429 wire test and one cancellation-release test.
4. **F-2/F-4/F-8** — document or defer; acceptable for current scope.
