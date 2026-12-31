# HexaShield — Devin Technical Audit

**Date:** 2026-12-07
**Scope:** Full read-only audit of `hexshield/` (backend + frontend). No source files were modified. All findings were verified against source code and, where noted, against a live running instance.
**Method:** Static code review + live verification (backend pytest suite, `tsc --noEmit`, `next build`, live `/api/scan` calls against `https://example.com` and SSRF probe targets).

---

## 1. Project Architecture

HexaShield is a **non-invasive, passive web security posture scanner**: given a public domain it checks TLS certificates, HTTP security headers, cookie flags, DNS/SPF/DMARC/CAA records, and technology disclosure, then produces a scored report.

### Stack

| Layer | Technology | Location |
|---|---|---|
| Frontend | Next.js 14.2.35 (App Router, TypeScript, React 18), Tailwind, Framer Motion, Recharts, Three.js, jsPDF | `frontend/` (dev port 3001) |
| Backend | FastAPI + Uvicorn, httpx, dnspython, cryptography, pydantic v2 | `backend/` (port 8000) |
| Persistence | **None.** All state lives in browser `localStorage` | — |
| Auth | **None real.** Client-side flags only | — |

### Structure

```
hexshield/
├── backend/
│   ├── main.py                  # Single FastAPI app; only /api/health and /api/scan
│   ├── models/schemas.py        # Pydantic models (ScanRequest/ScanResult/Finding/...)
│   ├── engine/
│   │   ├── url_validator.py     # SSRF guard (scheme + resolved-IP blocklist)
│   │   ├── ssl_inspector.py     # TLS cert fetch via ssl+socket+cryptography
│   │   ├── dns_inspector.py     # A/AAAA/MX/TXT/NS/SPF/DMARC/CAA via dnspython
│   │   ├── cookie_inspector.py  # Set-Cookie attribute parser
│   │   ├── tech_inspector.py    # Server/X-Powered-By/Next.js/Route53 detection
│   │   ├── scoring.py           # Deduction-based category scoring (flawed)
│   │   └── utils.py             # score→grade / score→risk mappings
│   ├── tests/                   # 3 test files, 4 tests
│   └── debug_scan.py            # Leftover manual debug script
├── frontend/
│   └── src/
│       ├── app/                 # 26 routes (pages + 3 API route handlers)
│       ├── components/          # layout, ui, assets, home, three (WebGL), brand
│       └── lib/                 # scanner-engine, privacy-engine, services,
│                                # ops-store, demo-data, ops-data, context, pdf-export
├── e2e_verify.py                # Manual two-server smoke script (not wired to CI)
└── *.md                         # Several prior progress/audit/handover reports
```

### Major modules

- **Scan pipeline (live):** `scanner/page.tsx` → `POST /api/scan` (`frontend/src/app/api/scan/route.ts`) → validates URL → proxies to FastAPI `POST /api/scan` → returns `ScanResult` → stored in `localStorage` via `hexashield-context`.
- **Scan pipeline (simulated):** same route, `mode: "simulated"` → `buildSimulatedScan()` in `frontend/src/lib/scanner-engine.ts` — deterministic fake findings seeded by hostname.
- **Privacy Intelligence:** `privacy/page.tsx` → `POST /api/privacy-scan` → `runPrivacyScan()` in `frontend/src/lib/privacy-engine.ts` — a genuinely functional passive observer (fetches HTML, parses cookies/third-party trackers/forms/policy pages).
- **Threat check:** `threat-intelligence/page.tsx` → `POST /api/threat-check` → live DNS A/MX/TXT/DMARC lookups via `dns/promises`.
- **Ops/demo layer:** `services.ts` + `ops-data.ts` + `ops-store.ts` + `demo-data.ts` — a mock service layer over `DEMO_SCANS`/`DEMO_ASSETS`/etc., persisted to `localStorage` (`hexshield_ops_v1`, `hexshield_scans_v2`, `hexshield_user_v1`, `hexshield_prefs_v1`).

---

## 2. Frontend Audit

### Pages — functional vs. demo

| Route | Status | Notes |
|---|---|---|
| `/` (landing), `/about`, `/features`, `/resources` | Functional (marketing) | Static content, Three.js hero |
| `/scanner` | **Functional** | Live → FastAPI; simulated → local engine. Stage animation, telemetry log, PDF export all work |
| `/dashboard` | Functional (reads localStorage scans + demo baseline) | Radar, timeline, posture metrics |
| `/history` | Functional | Filter/sort/compare/delete scans from localStorage. **Not in sidebar nav** (orphaned unless linked elsewhere) |
| `/reports`, `/report/[id]` | Functional for demo/simulated scans; **broken for live scans** (see §4) | PDF export via jsPDF |
| `/privacy` | **Functional** | Real passive scan engine — the most complete feature in the app |
| `/threat-intelligence` | Partially functional | Live DNS reputation check works; advisories/indicators/category chart are hardcoded demo data (`THREAT_*` in `demo-data.ts`) |
| `/login`, `/register` | **UI-only** | No backend; any email + password ≥6 chars "authenticates" into localStorage |
| `/settings` | Functional | Preferences persist to localStorage |
| `/assets` | Demo + local adds | `addAsset` persists user-added assets locally; scan linkage is demo-only |
| `/vulnerabilities`, `/attack-path`, `/remediation`, `/proof-of-fix`, `/verification`, `/automation`, `/activity`, `/team`, `/compliance`, `/evidence`, `/copilot` | **Demo-only** | All read `DEMO_*` data via `services.ts`; labeled with `<DemoTag/>`. **Live scan findings never reach these modules** — `listVulnerabilities()` iterates `DEMO_SCANS` only |

### Notable frontend issues

1. **Dead code:** `runLiveDefensiveScan()` in `scanner-engine.ts` (lines 481–962, ~480 lines) is a complete second live-scan engine — richer than the FastAPI one (clickjacking check, CORS check, cert-expiry finding, weighted 5-category scoring, DNS findings) — but is **never imported anywhere**. The `/api/scan` route proxies to FastAPI instead. This is the single biggest source of divergence: two engines implement the same feature with different check sets and different scoring.
2. **Schema drift (see §4)** causes the live-scan report page to crash.
3. `/compliance` exists but has no sidebar entry; `/history` likewise is absent from `Sidebar.tsx` nav groups.
4. `loginWithCredentials` accepts any credentials — no verification, no session token, no route protection (`AppShell` does not gate on `isAuthenticated`).
5. `services.ts` `delay()` artificial latency (150–900 ms) on every mock call.
6. No frontend tests of any kind (no Jest/Vitest/Playwright config).

---

## 3. Backend Audit (`backend/`)

Single-file FastAPI app. Endpoints: `GET /api/health`, `POST /api/scan`. **No other routes, no persistence, no auth, no threat-intel module.**

### Verified live behavior

- `POST /api/scan {"url":"https://example.com"}` → 200, score 90/A, 4 findings, but response **lacks `missing_headers`, `https_enforced`, `http_status`** and findings use `remediation_snippet` (snake) while cookies use `http_only`/`same_site`.
- `POST /api/scan {"url":"http://127.0.0.1"}` → 400 blocked. `http://169.254.169.254/...` → 400 blocked. Basic SSRF literal-IP blocking works.
- `POST /api/scan {"url":"https://example.com","include_dns":false}` → **500 Internal Server Error** (verified).
- `pytest tests/` → **4 passed** (includes a live `google.com` TLS test — network-dependent).

### Bugs (confirmed)

| # | Severity | Issue | Location |
|---|---|---|---|
| B1 | **Critical** | `include_dns=false` → 500 crash. `dns_info` is `None` but passed unconditionally to `detect_technologies()` which dereferences `dns_info.ns` | `main.py:91`, `tech_inspector.py:16` |
| B2 | High | Dead duplicate work: `dns_task`/`ssl_task` are invoked **synchronously inside the async handler** (blocking the event loop for up to ~6 s), then the same inspections run again via `asyncio.to_thread`. Results of the first calls are discarded | `main.py:45-46, 59-60` |
| B3 | High | DNS findings never generated: SPF/DMARC/CAA are resolved into `dns_details` but **no `Finding` is ever created for them** and `Category.DNS` is absent from `categories` — only HEADERS/SSL/COOKIES are scored | `main.py:96-100` |
| B4 | High | Response schema drift vs. frontend contract (see §4) | `main.py:106-125` |
| B5 | Medium | `summarize_scan` hardcodes `total_checks=20`; `passed_checks = 20 - len(findings)` can go negative; `CategoryScore.passed` hardcoded `0` | `scoring.py:30,37-38` |
| B6 | Medium | Cookie extraction collapses all `Set-Cookie` headers into one dict value, then splits on `", "` — breaks on `Expires=Wed, 21 Oct...` commas and drops all but the last cookie header | `main.py:51,83-85` |
| B7 | Medium | SSL inspector uses `CERT_NONE` and reports `valid = not is_expired` — a self-signed/forged chain reports "valid". `valid` never reflects trust-chain verification | `ssl_inspector.py:11-13,36` |
| B8 | Medium | HTTP targets still get a port-443 TLS probe; there is **no cleartext-HTTP finding** (the dead frontend engine had a CRITICAL one) | `main.py:46`, `ssl_inspector.py` |
| B9 | Medium | Hostname derived by string-splitting (`split("//")…split("/")`) keeps ports/userinfo — `https://example.com:8443` fails DNS resolution → 422 | `main.py:42` |
| B10 | Low | `traceback.print_exc()` + raw `str(exc)` returned to client (info disclosure, log noise) | `main.py:54-56` |
| B11 | Low | `timeout_ms` unbounded — a client can request arbitrarily long scans (DoS amplification); `authorized_confirmation` defaults `True` and is never enforced | `schemas.py:107-112` |
| B12 | Low | Grade scales inconsistent: category scores use A–F (`scoring.py:20-24`) while overall uses A+–F (`utils.py`) — same "grade" concept, two scales | `scoring.py` vs `utils.py` |

### SSRF protection assessment (`url_validator.py`)

**What works:** scheme allowlist (http/https), hostname presence, `getaddrinfo` resolution, blocklist covering loopback, RFC-1918, link-local/metadata (169.254.0.0/16), multicast, reserved, and IPv6 local ranges. Verified blocking `127.0.0.1` and `169.254.169.254`.

**Gaps (verified by code inspection):**

1. **Only `addr_info[0]` is checked** (`url_validator.py:57`). A domain with multiple A records — first public, second `10.x`/`169.254.x` — passes validation; httpx may connect to any of them.
2. **Redirects are followed without re-validation** (`main.py:48` `follow_redirects=True`). A public URL returning `302 → http://169.254.169.254/` bypasses the guard entirely — classic SSRF-via-redirect. (The frontend `privacy-engine.ts` does per-redirect IP checks; the FastAPI path does not.)
3. **TOCTOU/DNS rebinding:** resolution happens at validation time; the actual connection re-resolves. No pinning of `resolved_ip`.
4. **No port restriction** — arbitrary ports on public IPs are probed.
5. IPv6-mapped IPv4 (`::ffff:127.0.0.1`) is not in the blocklist — `ipaddress.ip_address` parses it as IPv6 and it won't match `127.0.0.0/8`.

### Engine module notes

- `ssl_inspector.py`: functional; sync/blocking (correctly wrapped in `to_thread`, though see B2). No hostname/IP pinning.
- `dns_inspector.py`: functional, 2 s timeouts, broad `except: pass` swallowing all errors (acceptable for posture scan, hides NXDOMAIN vs timeout distinction).
- `cookie_inspector.py`: logic fine; input already corrupted upstream (B6).
- `tech_inspector.py`: minimal (5 signatures); crashes on `dns_info=None` (B1).
- `scoring.py`: deduction model is simple but `passed` counts and `total_checks` are fabricated.
- `reportlab` in `requirements.txt` is **unused** (PDFs are generated client-side with jsPDF).

---

## 4. API Integration (Next.js ↔ FastAPI)

`frontend/src/app/api/scan/route.ts` is the only FastAPI consumer. `FASTAPI_BASE_URL` defaults to `http://127.0.0.1:8000` (`.env.local` contains only this var — no secrets in repo).

### Confirmed contract mismatches (live-verified)

| Backend emits | Frontend `types/security.ts` expects | Consequence |
|---|---|---|
| `findings[].remediation_snippet` | `remediationSnippet` | Copy-snippet UI never appears for live findings |
| `cookies_detected[].http_only`, `.same_site` | `.httpOnly`, `.sameSite` | Cookie table renders `undefined`; insecure-cookie counts wrong in `evidence/page.tsx:73` |
| *(absent)* `missing_headers` | `missing_headers: string[]` (required) | **`report/[id]/page.tsx:576` `scan.missing_headers.length` → TypeError → error boundary for every live-scan report** |
| *(absent)* `https_enforced`, `http_status` | required / optional | Report shows "HTTPS enforced: No" incorrectly; status badge missing |
| `categories` = 3 entries | UI expects up to 5 | DNS & Security Configuration sections empty for live scans |
| `scan_mode: "live"` | ok | — |
| `duration_ms` int | ok | — |

Note the frontend's own engines (`scanner-engine.ts`) emit the camelCase/extended shape — i.e., the **dead** `runLiveDefensiveScan` was written to the frontend contract, while the FastAPI backend was written to a different one. Neither side reconciles them.

### Other integration notes

- `/api/privacy-scan` and `/api/threat-check` are self-contained Next.js engines — they work without FastAPI.
- `e2e_verify.py` expects `{result: ...}`/`{error: ...}` envelopes — the scan route does return `{result}` on success but FastAPI errors surface as `{error: detail}` only for non-OK responses; a 422 returns `{error}` correctly, but malformed-body 400s return FastAPI's `{detail}` shape which the route does map. Partially consistent.
- No request signing, API keys, or auth between Next and FastAPI — fine for localhost dev, not for deployment.
- CORS on FastAPI allows only `localhost:3001`/`127.0.0.1:3001` — correct for current setup, will break if frontend port changes.

---

## 5. Database / Persistence

**No database exists.**

- Backend keeps zero state — scans are computed and returned, never stored. There is no `GET /api/scans`, no history endpoint, no user model.
- Frontend persists everything to `localStorage`: scans (`hexshield_scans_v2`), ops overrides (`hexshield_ops_v1`), user profile (`hexshield_user_v1`), preferences (`hexshield_prefs_v1`).
- Consequences: history/reports are per-browser only; live scans vanish on cache clear; no multi-user, no sharing, no server-side audit trail; `localStorage` is also used for the (fake) authenticated profile — trivially forgeable.
- `ops-store.ts` is a well-structured versioned store (`v:1` schema) — a good foundation to port to a real API later.

---

## 6. Testing

| Suite | Result |
|---|---|
| `backend/tests/` (pytest) | **4/4 pass** (3.7 s). Covers cookie parser, scoring math, and a **live** `google.com` TLS inspection (network-dependent — will fail offline/CI) |
| Frontend | **No tests** — no Jest/Vitest/Playwright/Testing Library config or spec files |
| `e2e_verify.py` | Manual script; requires both servers running; not automated |
| `npx tsc --noEmit` | **Clean** |
| `npm run build` (Next 14.2.35) | **Passes** — 29 routes, one ESLint warning (`react-hooks/exhaustive-deps` in `HexaShieldHeroCanvas.tsx:390`) |

Coverage gaps: no tests for `url_validator` (the most security-critical module), `dns_inspector`, `main.py` routes, the Next API routes, `privacy-engine`, or any UI. No test caught B1 (the `include_dns` 500) or the schema drift.

---

## 7. Security Audit

### Vulnerabilities / weaknesses

1. **SSRF — partial mitigation with bypasses** (backend): multi-record DNS, redirect-to-internal, DNS rebinding, IPv6-mapped IPv4, arbitrary ports. Severity: **High** for a public-facing deployment; moderate on localhost.
2. **Unauthenticated scan proxy** — anyone who can reach port 8000 (or the Next `/api/scan` route) can make the server issue requests to arbitrary public hosts (open proxy / abuse vector), with unbounded `timeout_ms`. No rate limiting. Severity: **High** if exposed beyond localhost.
3. **Crash on `include_dns=false`** (B1) — trivial remote DoS of the scan endpoint. Severity: Medium.
4. **Information disclosure:** raw exception strings returned in 422/500 details; TLS inspector runs `CERT_NONE` so "valid" certs may be untrusted chains presented as valid. Severity: Low–Medium.
5. **Fake auth:** login/register/set localStorage flags; `isAuthenticated` gates nothing. Anyone can "log in". Severity: High *if* auth is claimed; currently cosmetic.
6. **Frontend SSRF posture is better** (`privacy-engine.ts` re-validates every redirect hop and checks resolved IPs) — but `scanner-engine.ts`'s dead `runLiveDefensiveScan` only checks `dns.lookup` first address and follows redirects unchecked, same weaknesses as backend.
7. **No secrets committed** — `.env.local` holds only `FASTAPI_BASE_URL`. Good.
8. **No `dangerouslySetInnerHTML`/`eval`** anywhere in `src/`. Good.
9. Dependencies: Next 14.2.35 is post-CVE-2025-29927; React 18.3.1, three 0.187 OK. Recommend `npm audit` + `pip-audit` as a routine gate (not run as part of this audit to avoid installs).
10. `e2e_verify.py`, `debug_scan.py` — dev leftovers; harmless but should not ship.

### Production readiness: **Not ready.** Suitable for local demo/development only.

---

## 8. Completion Report (honest estimate)

| Area | Completion | Rationale |
|---|---|---|
| **Frontend** | ~70% | Polished, complete-looking UI across 26 routes; build clean. But ~12 of 17 ops pages are demo-data-backed, auth is fake, and live-scan reports crash |
| **Backend** | ~45% | Core scan works for the happy path (verified live), but crashes on `include_dns=false`, never emits DNS findings, has dead duplicated work, and no persistence/auth/extra endpoints |
| **API integration** | ~50% | Proxy works, but response schema drift breaks the report page for live scans and drops remediation snippets/cookie flags |
| **Security engine** | ~50% | Checks exist for headers/TLS/cookies/DNS, but scoring is inconsistent (two engines, two scales, fabricated totals), DNS results unused, cookie parsing lossy, and the richer engine is dead code |
| **Testing** | ~15% | 4 backend tests pass; zero frontend tests; no route/validator/SSRF tests; no CI |
| **Overall** | **~50%** | A convincing demo with a real (if fragile) live-scan path. The gap to a real product is: fix the contract, wire DNS findings, harden SSRF, add persistence + auth, and replace demo modules or label them honestly |

---

## 9. Prioritized Roadmap

### Critical bugs (fix first)

1. **B1 — `include_dns=false` 500** (`backend/main.py:91` + `tech_inspector.py:16`): guard `dns_info` or default an empty `DNSRecordSummary`.
2. **Report page crash on live scans** (`frontend/src/app/report/[id]/page.tsx:576` + missing `missing_headers`/`https_enforced`/`http_status` in FastAPI response): either emit these fields from FastAPI or make the page defensive (`scan.missing_headers ?? []`).
3. **Schema drift:** align `remediation_snippet`→`remediationSnippet`, `http_only`→`httpOnly`, `same_site`→`sameSite` (pick one convention — the frontend's camelCase — and update `models/schemas.py` + any consumers).

### High-priority backend tasks

4. Remove dead `dns_task`/`ssl_task` calls in `main.py` (B2) — they're blocking and duplicated.
5. Generate findings + a DNS category score from already-collected SPF/DMARC/CAA data (B3) — the data is fetched then thrown away.
6. Fix `summarize_scan`/`calculate_category_score` fabricated counts (B5) and unify grade scales (B12).
7. Fix `Set-Cookie` handling: use `resp.headers.get_list("set-cookie")` and parse per-header, not `split(", ")` (B6).
8. Harden SSRF: check **all** resolved IPs, re-validate on every redirect (or disable redirects + manual hop validation), consider IP pinning, block IPv6-mapped IPv4, restrict ports.
9. Bound `timeout_ms` (e.g. `Field(ge=1000, le=30000)`) and actually enforce `authorized_confirmation`.
10. Return generic error messages; drop `traceback.print_exc()`.

### Medium-priority improvements

11. Decide the fate of `runLiveDefensiveScan` — either delete it or make it the single engine (it has better checks: clickjacking, CORS, cert expiry, DNS findings, weighted scoring). Having two divergent engines is the root cause of the contract drift.
12. Fix SSL `valid` semantics (verify chain, not just expiry) or rename the field; add a cleartext-HTTP finding for `http://` targets.
13. Fix hostname extraction to use `urlparse().hostname` (handles ports/userinfo).
14. Add persistence: minimal SQLite/JSON store + `GET /api/scans` so history/reports survive across browsers; or explicitly scope the product as single-user localStorage.
15. Real auth or remove login/register UI.
16. Add `/compliance` and `/history` to sidebar nav (or remove the pages).
17. Feed live-scan findings into vulnerabilities/attack-path (currently `DEMO_SCANS`-only).
18. Add route tests for `/api/scan` (success, invalid URL, private IP, `include_dns=false`) and unit tests for `url_validator`.

### Optional enhancements

19. Rate limiting / API keys on `/api/scan`; request auditing.
20. Scheduled rescans (the Automation UI is already built — needs a real scheduler).
21. Real threat intel feed (OTX/ABUSE.ch) behind `/api/threat-check`.
22. CI pipeline (pytest + tsc + next build + npm audit).
23. Subdomain/port scanning opt-ins, HTTP→HTTPS redirect verification, TLS protocol/cipher grading (data partially captured already).
24. Remove `reportlab` dep, `debug_scan.py`, `e2e_verify.py` or wire into CI.

---

## 10. Next Five Tasks

1. **Fix the live-scan contract end-to-end.**
   - `backend/models/schemas.py`: rename `remediation_snippet`→`remediationSnippet`; `CookieDetail.http_only`→`httpOnly`, `same_site`→`sameSite`; add `http_status`, `https_enforced`, `missing_headers` to `ScanResult`.
   - `backend/main.py`: populate them (headers dict already collected; `resp.status_code`; scheme check).
   - `frontend/src/app/report/[id]/page.tsx`: add `?? []`/`?? false` fallbacks regardless.
   - *Depends on:* nothing. *Verify:* live scan of example.com → open `/report/<id>` → no crash, snippets render.

2. **Fix `include_dns=false` crash + remove dead inspector calls.**
   - `backend/main.py`: delete lines 45–46 (`dns_task`/`ssl_task`); pass `dns_info or DNSRecordSummary()` to `detect_technologies`; guard tech detection.
   - *Depends on:* task 1 optional. *Verify:* `pytest` + manual `include_dns=false` call returns 200.

3. **Emit DNS findings and a DNS category score.**
   - `backend/main.py` + `engine/scoring.py`: after `inspect_dns`, append findings for missing SPF (LOW), missing/`p=none` DMARC (MEDIUM), missing CAA (INFO); add `Category.DNS` to `categories`; fix `summarize_scan` totals and `passed` counts; unify grade mapping with `utils.scoreToGrade`.
   - *Depends on:* task 2. *Verify:* scan a domain without DMARC → finding + DNS category appear.

4. **Harden SSRF on the FastAPI path.**
   - `backend/engine/url_validator.py` + `main.py`: validate **all** `getaddrinfo` results; replace `follow_redirects=True` with manual redirect loop that re-validates each hop (mirror `frontend/src/lib/privacy-engine.ts:153-199`); block `::ffff:0:0/96` mapped addresses; clamp `timeout_ms` via pydantic `Field(ge=1000, le=30000)`.
   - *Depends on:* nothing. *Verify:* new pytest cases — multi-A record domain, redirect-to-169.254.169.254, `::ffff:127.0.0.1`.

5. **Choose one scanner engine and delete the other.**
   - Recommended: port the richer checks from `frontend/src/lib/scanner-engine.ts:runLiveDefensiveScan` (clickjacking, CORS wildcard, cert-expiry, cleartext-HTTP, weighted scoring) into the FastAPI backend, then delete the dead function (or vice-versa, but backend is the live path). Update `types/security.ts` to match whichever survives.
   - *Depends on:* tasks 1–3. *Verify:* live and simulated scans produce the same category set; `grep runLiveDefensiveScan` returns only its definition (then remove it).

---

*Audit performed read-only. Files created: this report only. Servers/tests run: backend pytest (4 pass), `tsc --noEmit` (clean), `next build` (pass), live `/api/scan` probes (example.com, 127.0.0.1, 169.254.169.254, include_dns=false).*
