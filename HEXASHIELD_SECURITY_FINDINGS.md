# HexaShield — Security Findings (Consolidated)

**Date:** 2026-12-07
**Covers:** Task 6 audit findings + issues found and fixed during the
production-readiness pass. Supersedes nothing — complements
`HEXASHIELD_TASK6_SECURITY_AUDIT.md` and `HEXASHIELD_PRODUCTION_READINESS_AUDIT.md`.

---

## Fixed this session

| ID | Severity | Finding | Root cause | Fix |
|---|---|---|---|---|
| F-1 | **Medium** | Rate-limit bypass via spoofed `X-Forwarded-For` | Leftmost XFF entry is client-claimable; trusted-proxy deployments forwarded it end-to-end | Rightmost-hop selection (`TRUST_PROXY_HOPS` / `HEXASHIELD_TRUSTED_PROXY_HOPS`, default 1); short chains fail safe to peer IP. Regression tests both layers |
| F-3 | Low | `Retry-After` lost through Next.js proxy | Error path rebuilt response without backend headers | Header forwarded on non-OK backend responses |
| B6 | **Medium** | Set-Cookie multi-header collapse → wrong/missing cookie findings | Dict comprehension kept last `set-cookie` only; `split(", ")` broke on `Expires` commas | `FetchResult.set_cookie_headers` via `headers.get_list()`; parser consumes raw list |
| B7 | **Medium** | TLS `valid` ignored chain trust (self-signed reported valid) | `CERT_NONE` context used unconditionally | Two-pass handshake: verified (`CERT_REQUIRED`) then unverified fallback; new `trusted` field + `tls-untrusted` MEDIUM finding; expired certs don't double-report |
| — | Low | Weak header values passed as secure | Presence-only checks | Value checks: HSTS `max-age≥15552000`, CSP `default-src`, XCTO `=nosniff`, XFO ∈ {DENY, SAMEORIGIN} |
| — | Info | No request logging / request IDs | — | HTTP middleware: structured access log, `X-Request-ID` honored/generated, never logs query/body |
| — | Info | Unused deps (`reportlab`, `python-multipart`) | Dead requirements | Removed from `requirements.txt` |

## Previously fixed (Tasks 1–6, verified)

- SSRF: IP-pinned connections, per-hop redirect re-validation, scheme/host/port allowlists, size/time caps (60+ tests).
- Rate limiting + concurrency guard on `/api/scan` (token bucket + non-blocking guard, 429/503 + `Retry-After`).
- DNS crash / contract mismatch / scoring parity (Tasks 1–3, 5).

## Remaining vulnerabilities / risks

| ID | Severity | Issue | Notes |
|---|---|---|---|
| R-1 | **High** | No authentication or authorization anywhere | Fake login UI; every route/API public. Blocks any deployment claim. Next major task |
| R-2 | **High** | `/api/scans` persistence is unauthenticated read/write | Rate-limited writes, but anyone reaching :8000 can store/delete scans. Acceptable localhost-only; MUST gate behind auth before exposure |
| R-3 | Medium | `/api/privacy-scan` + `/api/threat-check` have no backend-side limiter | Protected only by Next.js limiter; bypassable if `TRUST_PROXY_HEADERS` misconfigured or :3001 bypassed (privacy-scan does server-side fetches) |
| R-4 | Medium | Per-process limits only | Multi-worker/multi-instance multiplies effective limits; needs Redis-style distributed limiting |
| R-5 | Low | Localhost trusted-proxy default | Any local process can set XFF against :8000 (default `HEXASHIELD_TRUSTED_PROXIES=127.0.0.1,::1`); tighten via env in production |
| R-6 | Low | `req.ip` undefined self-hosted → shared `"local"` bucket | Over-limiting (fail-safe), not bypass; set `TRUST_PROXY_HEADERS=1` behind a real proxy |
| R-7 | Low | `to_thread` SSL/DNS survives cancellation → transient overshoot beyond `MAX_CONCURRENT` | Bounded by thread completion |
| R-8 | Low | Raw exception strings in 422 details may leak internal hostnames/ports | Pre-existing; sanitize in error mapping |
| R-9 | Info | CORS env-configurable but no auth → credentials-less CORS is currently acceptable | Revisit when cookie/session auth lands (CSRF then required) |

## Verification

- Backend: **172/172 pytest pass**; frontend: **10/10 node:test pass**;
  `tsc --noEmit` clean; `next build` passes.
- Live checks earlier this session: 429+`Retry-After`, 503+`Retry-After`,
  XFF rightmost-hop behavior, `/api/scans` CRUD round-trip, `X-Request-ID`.
