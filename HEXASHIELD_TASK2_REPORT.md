# HexaShield — Task 2 Report: include_dns Crash Fix & Duplicate Inspector Removal

**Date:** 2026-12-07
**Scope:** Fix the `include_dns=false` HTTP 500, eliminate duplicated inspector executions, preserve the Task 1 response contract and all scan functionality.

---

## 1. Root Cause

Two defects in `backend/main.py`:

1. **500 crash (`include_dns=false`):** `dns_info` was set to `None` when DNS was disabled, then passed unconditionally to `detect_technologies()` (`engine/tech_inspector.py`), which dereferenced `dns_info.ns` → `AttributeError` → unhandled 500.
2. **Duplicated inspections:** lines 45–46 invoked `inspect_dns(hostname)` and `inspect_ssl_certificate(hostname)` **synchronously inside the async handler** — blocking the event loop for up to ~6 s — and discarded their results. The same inspections then ran a second time via `asyncio.to_thread` at lines 59–60. Every scan performed DNS resolution and the TLS handshake **twice**.

## 2. Files Modified

| File | Change |
|---|---|
| `backend/main.py` | Removed the dead synchronous `dns_task`/`ssl_task` calls. Replaced the two sequential `await asyncio.to_thread(...)` calls with a single `asyncio.gather` running SSL inspection and (conditionally) DNS inspection concurrently in worker threads. DNS is invoked only when `payload.include_dns` is true; otherwise `asyncio.sleep(0, result=None)` yields `None`. |
| `backend/engine/tech_inspector.py` | `detect_technologies()` signature widened to `Optional[DNSRecordSummary]`; the Route 53 check is now guarded by `if dns_info and ...`. |
| `backend/tests/test_scan_endpoint.py` | **New file** — 5 hermetic route tests (network boundaries monkeypatched). |

No frontend files changed. Task 1 contract fields (`http_status`, `https_enforced`, `missing_headers`, `remediationSnippet`, `httpOnly`, `sameSite`) untouched and still emitted.

## 3. Duplicate Calls Identified & Removed

| Inspector | Before | After |
|---|---|---|
| `inspect_dns` | 2× per scan when `include_dns=true` (1 blocking sync + 1 thread); result of first discarded | 1× per scan, in a worker thread, only when requested |
| `inspect_ssl_certificate` | 2× per scan (1 blocking sync + 1 thread); first discarded | 1× per scan, in a worker thread, concurrent with DNS via `asyncio.gather` |
| HTTP `GET` | 1× | 1× (unchanged) |
| `parse_set_cookie_headers`, header checks, scoring | 1× | 1× (unchanged) |

Side benefit: removing the synchronous calls eliminates event-loop blocking — concurrent requests no longer stall behind a 6-second TLS handshake.

## 4. Tests Executed & Results

| Test | Result |
|---|---|
| `pytest tests/` | **9/9 pass** (4 pre-existing + 5 new), ~3 s |
| New: `include_dns=false` | 200, `dns_details: null`, DNS inspector call count = 0, SSL ran once |
| New: `include_dns=true` | 200, `dns_details` populated (spf/dmarc true), DNS = 1 call, SSL = 1 call |
| New: DNS lookup failure (empty summary) | 200 partial result — scan succeeds with empty DNS data |
| New: repeated scans ×3 | all 200; exactly 3 DNS + 3 SSL calls (once per scan) |
| New: concurrent scans ×4 (2 with DNS, 2 without) | all 200; DNS called exactly twice, SSL exactly 4× |
| Live `POST /api/scan` `include_dns=false` (example.com) | **200** (previously 500), `dns_details=null`, score 90 |
| Live `POST /api/scan` `include_dns=true` (example.com) | 200, spf/dmarc populated, ssl valid |
| `npx tsc --noEmit` | Clean |
| `npm run build` | Passes — 29 routes, same single pre-existing ESLint warning |

*Note: one live `include_dns=true` call returned a transient 422 (target fetch failure) on first attempt; retry succeeded — unrelated to this change, it's the existing unreachable-target error path.*

## 5. Remaining Issues (out of scope)

- **SSRF gaps** (audit §3): only first resolved IP checked, redirects not re-validated, IPv6-mapped IPv4, unbounded `timeout_ms` — Task 4.
- **DNS findings never emitted**; only 3 categories scored; fabricated `total_checks`/`passed` counts — Task 3.
- **Set-Cookie collapsing**: `headers_detected` dict keeps only the last `set-cookie` header and `split(", ")` breaks on `Expires` commas (audit B6) — not addressed here.
- **SSL `valid` reflects expiry only** (`CERT_NONE`, no chain verification) — deferred.
- **Dead `runLiveDefensiveScan`** in `frontend/src/lib/scanner-engine.ts` — Task 5.
- `detect_technologies` still only detects AWS Route 53 from NS records — minimal by design.
