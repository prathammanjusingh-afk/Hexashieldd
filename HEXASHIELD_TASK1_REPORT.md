# HexaShield — Task 1 Report: FastAPI ↔ Frontend Response Contract Fix

**Date:** 2026-12-07
**Scope:** Align the FastAPI `/api/scan` response with the frontend `ScanResult` TypeScript contract. No UI redesign, no scanner logic changes, no mock data introduced.

---

## 1. Root Causes

The frontend (`frontend/src/types/security.ts`) and backend (`backend/models/schemas.py`) were written against two different contracts:

1. **Field naming:** the frontend contract is mixed-case — mostly `snake_case` (`scan_id`, `ssl_details`, `dns_details`, `headers_detected`, `cookies_detected`) but camelCase for `remediationSnippet`, `httpOnly`, `sameSite`. The backend emitted pure snake_case (`remediation_snippet`, `http_only`, `same_site`).
2. **Missing fields:** the frontend `ScanResult` requires `http_status`, `https_enforced`, and `missing_headers`; the backend never populated them. `missing_headers` is dereferenced unconditionally in `report/[id]/page.tsx` → runtime `TypeError` → error boundary for every live-scan report.
3. **No shared schema source:** the contract existed only as two hand-maintained definitions (Pydantic models vs. TS interfaces), with no serialization layer reconciling them.

## 2. Files Changed

| File | Change |
|---|---|
| `backend/models/schemas.py` | Added `serialization_alias` to `Finding.remediation_snippet` → `remediationSnippet`; `CookieDetail.http_only` → `httpOnly`; `CookieDetail.same_site` → `sameSite`. Added `http_status`, `https_enforced`, `missing_headers` to `ScanResult`. |
| `backend/main.py` | Capture `http_status` (`resp.status_code`) and `final_url` (`resp.request.url`, post-redirect) from the HTTP response; build `missing_headers` label list during the header-check loop; populate `scan_mode="live"`, `http_status`, `https_enforced`, `missing_headers` in the `ScanResult`. Removed `traceback.print_exc()` noise on the request path. |
| `frontend/src/app/report/[id]/page.tsx` | Defensive `?? []` fallbacks on `scan.missing_headers` (lines ~576–578). |
| `frontend/src/app/evidence/page.tsx` | Defensive `?? []` on `scan.missing_headers` (line 60). |

**Unchanged:** `frontend/src/app/api/scan/route.ts` (already a transparent proxy — no changes needed), `frontend/src/types/security.ts` (the contract target), all scanner/inspection logic, `url_validator.py`, engine modules.

## 3. Contract Resolution Approach

- **Python internals stay snake_case**; Pydantic `serialization_alias` emits camelCase on the wire only where the frontend expects it (`remediationSnippet`, `httpOnly`, `sameSite`). FastAPI serializes response models `by_alias=True` by default, so no route changes were required.
- New `ScanResult` fields use snake_case names matching the frontend (`http_status`, `https_enforced`, `missing_headers`) — consistent with the dominant contract style.
- Request schema verified compatible: frontend sends `url`, `authorized_confirmation`, `timeout_ms`, `include_dns`, `include_cookies` → matches `ScanRequest` exactly.
- Error envelope verified consistent: all failures surface as `{ "error": "..." }` from the Next route (both client-side validation and proxied FastAPI `detail` errors).

## 4. Tests Executed & Results

| Test | Result |
|---|---|
| `pytest tests/` (backend) | **4/4 pass** (1.7 s) |
| `npx tsc --noEmit` (frontend) | **Clean, 0 errors** |
| `npm run build` (Next.js) | **Passes** — 29 routes; only pre-existing ESLint warning (`react-hooks/exhaustive-deps` in `HexaShieldHeroCanvas.tsx:390`) |
| Live `POST /api/scan` → FastAPI (example.com) | 200; response now includes `http_status=200`, `https_enforced=true`, `missing_headers=[4 items]`; findings emit `remediationSnippet` |
| End-to-end `POST http://127.0.0.1:3001/api/scan` (Next proxy → FastAPI) | `{result: {...}}` envelope intact; all new fields present |
| Error path `POST /api/scan` `http://127.0.0.1` | `400 {"error":"Security policy: scanning local, loopback, or internal hostnames (127.0.0.1) is restricted."}` — consistent envelope |
| `model_dump(by_alias=True)` spot check | `CookieDetail` → `httpOnly`/`sameSite`; `Finding` → `remediationSnippet` |

## 5. Remaining Issues (out of scope for Task 1)

- **`include_dns=false` → 500** (audit bug B1): `detect_technologies()` dereferences `dns_info=None`. Scheduled for Task 2.
- **Duplicate blocking inspector calls** in `main.py:45-46` (audit bug B2). Task 2.
- **DNS findings never emitted**; only 3 categories scored (audit bug B3). Task 3.
- **SSRF gaps**: multi-record DNS, redirect re-validation, IPv6-mapped addresses, unbounded `timeout_ms` (audit §3). Task 4.
- **Dead `runLiveDefensiveScan`** in `scanner-engine.ts` — divergent second engine. Task 5.
- Cookie `Set-Cookie` collapsing/splitting issue (B6) still present — header dict keeps only the last `set-cookie` value and splits on `", "`. Not contract-related; flagged for a later task.
- Live scans still produce only HEADERS/SSL/COOKIES categories until Task 3 lands — expected.
- No live target with `Set-Cookie` was available to exercise the cookie alias over HTTP; serialization was verified at the model layer and is identical to the confirmed `remediationSnippet` path.
