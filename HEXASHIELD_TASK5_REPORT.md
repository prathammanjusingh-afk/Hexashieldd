# HexaShield — Task 5 Report: Scanner Engine Consolidation

**Date:** 2026-12-07
**Scope:** Feature-parity audit of the dead frontend `runLiveDefensiveScan`, porting missing checks to FastAPI, verified removal of the dead engine. `buildSimulatedScan` (live code path for `mode:"simulated"`) preserved verbatim.

---

## 1. Feature-Parity Inventory

Frontend `runLiveDefensiveScan` (`scanner-engine.ts`, ~480 lines, **zero importers**) vs FastAPI:

| # | Frontend check | FastAPI before Task 5 | Action |
|---|---|---|---|
| 1 | HTTPS enforcement on final URL → CRITICAL `live-https-missing` | Field `https_enforced` emitted; **no check/finding** | **Ported** → `tls-cleartext` CRITICAL + SSL check outcome |
| 2 | TLS trust verification (`socket.authorized`), expired→CRITICAL, else HIGH | `valid = not is_expired` only (CERT_NONE), generic HIGH | **Ported severity logic** (expired→CRITICAL "TLS Certificate Expired"); trust-chain verification remains deferred (B7) |
| 3 | TLS expiry <21d → MEDIUM | Present (Task 3) | Kept |
| 4 | Headers: HSTS, CSP, XCTO, Referrer-Policy | Present | Kept |
| 5 | **Permissions-Policy** header → LOW | **Missing** | **Ported** (5th header check) |
| 6 | **Clickjacking**: X-Frame-Options OR CSP `frame-ancestors` → MEDIUM | **Missing** | **Ported** (6th header outcome + `hdr-clickjacking`) |
| 7 | Cookies: HIGH if !Secure/!HttpOnly else MEDIUM | Always MEDIUM | **Ported** severity rule |
| 8 | DNS: SPF/DMARC/CAA presence only | **Superset** — 9 checks incl. SPF `all` mechanism, DMARC `p=`/`rua=`, NS redundancy, lookup-status skip logic | FastAPI kept (strictly better) |
| 9 | **X-Powered-By disclosure** → LOW, "Technology Exposure" | tech_inspector detected tech but **no finding** | **Ported** → `cfg-xpoweredby` LOW under Security Configuration |
| 10 | **CORS wildcard** `ACAO:*` → INFO | **Missing** | **Ported** → `cfg-cors-wildcard` INFO |
| 11 | 5 categories incl. "Security Configuration" (weighted 32/30/16/12/10) | 4 categories, unweighted mean of deduction scores | **CONFIG category added**; backend deduction scoring kept (internally consistent since Task 3; switching would regress real check tallies) |
| 12 | `isPrivateIp` + `dns.lookup` first-IP SSRF check | **Superseded** by Task 4 validator (all IPs, pinned connect, redirect re-validation) | Not ported — obsolete/inferior |
| 13 | Frontend TLS via `tls.connect` CERT rejectUnauthorized:false | Backend `ssl_inspector` (CERT_NONE) | Equivalent posture; backend version pinned post-Task-4 |

**Deliberately not ported:** the frontend engine's weighted pass-ratio scoring (conflicts with Task 3's real-outcome tally model), its first-IP-only SSRF check, and its unbounded `fetch` redirect-following — all inferior to the hardened backend.

## 2. Features Ported (Phase 2)

All in `backend/main.py`; severities and finding shapes match the frontend engine:

- `tls-cleartext` — CRITICAL when final URL is plain HTTP (uses post-redirect `final_url`)
- TLS invalid → CRITICAL when `is_expired`, else HIGH (was always HIGH)
- `hdr-permissions-policy` — 5th header check, LOW, added to `missing_headers`
- `hdr-clickjacking` — MEDIUM when neither `X-Frame-Options` nor CSP `frame-ancestors`
- Cookie findings → HIGH when `Secure` or `HttpOnly` missing, else MEDIUM
- `cfg-xpoweredby` — LOW disclosure finding
- `cfg-cors-wildcard` — INFO finding
- New `Category.CONFIG` ("Security Configuration") check outcomes → live scans now emit **5 categories**, matching the frontend engine's category set

## 3. Files Modified / Deleted

| File | Change |
|---|---|
| `backend/main.py` | +HTTPS-enforcement check, +expired-cert severity, +Permissions-Policy, +clickjacking, +cookie severity, +CONFIG checks & category |
| `backend/tests/test_scan_endpoint.py` | +4 parity tests (config/clickjacking findings, cleartext CRITICAL, expired CRITICAL, cookie HIGH); fetch mock made customizable |
| `frontend/src/lib/scanner-engine.ts` | **962 → 209 lines.** Deleted `runLiveDefensiveScan` + private helpers `isPrivateIp`, `inspectTlsCertificate`, `inspectDns`, `parseSetCookieHeaders`, `detectTechnologies`, and unused `dns`/`net`/`tls` imports + 4 unused type imports. `buildSimulatedScan` preserved **byte-for-byte** |

**No dependencies removed** — `dns`/`net`/`tls` are Node builtins, not packages. `privacy-engine.ts` has its own independent `isPrivateIp`/fetch logic (per-redirect validation) — untouched, still used by `/api/privacy-scan`.

## 4. Phase 3–5 Verification

| Check | Result |
|---|---|
| Feature parity | All 10 frontend checks now have backend equivalents (inventory §1) |
| `pytest tests/` | **137/137 pass** (was 133; +4 parity tests) |
| Live `POST /api/scan https://example.com` | 200 — **5 categories** incl. Security Configuration (score 91); clickjacking + permissions-policy findings fire; 2 DNS findings intact |
| Live SSRF probe `http://127.0.0.1` | **400** (Task 4 intact) |
| `include_dns=false` | 200, DNS category absent (Tasks 2–3 intact) |
| `npx tsc --noEmit` | Clean |
| `npm run build` | Passes — 29 routes, same single pre-existing ESLint warning |
| Dead-code grep | `runLiveDefensiveScan` → **zero references**; only `buildSimulatedScan` imported by `api/scan/route.ts` |

## 5. Final Architecture

```
Scanner page ──► /api/scan (Next route)
                   ├─ mode=simulated → buildSimulatedScan()   [frontend, demo data]
                   └─ mode=live      → FastAPI POST /api/scan [sole live engine]
                                        ├─ validate_scan_url  (SSRF: schemes/hosts/ports/all IPs)
                                        ├─ safe_fetch         (pinned IP, ≤5 re-validated redirects, 1 MiB cap)
                                        ├─ inspect_ssl_certificate (pinned TLS)
                                        ├─ inspect_dns + analyze_dns_security (9 checks, skip-aware)
                                        ├─ parse_set_cookie_headers
                        ├─ detect_technologies
                        └─ check_outcomes → real tallies → 5 category scores → ScanResult
```

One live engine (FastAPI), one simulated engine (frontend demo), one passive observer (`privacy-engine`, separate feature). No duplicated live-scan logic remains.

## 6. Remaining Technical Debt

- `ssl_inspector` still uses `CERT_NONE` — `valid` reflects expiry, not chain trust (audit B7; porting frontend's `socket.authorized` semantics would require real chain verification — future task).
- Scoring models differ between live (backend deduction/mean) and simulated (frontend weighted) modes — cosmetic inconsistency, both internally consistent.
- `Set-Cookie` multi-header collapse (B6) still open.
- Live scans now always include "Security Configuration" category (2 checks) — intentional parity.
- `Category.METADATA` enum value remains unused.
- Demo-only ops pages still read `DEMO_*` data (out of scope).
