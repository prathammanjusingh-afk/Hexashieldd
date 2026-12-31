# HexaShield — Task 3 Report: DNS Security Findings & Real Check Scoring

**Date:** 2026-12-07
**Scope:** DNS findings generation, genuine DNS category scoring, and replacement of fabricated check counts. Task 1/2 contract and behavior preserved.

---

## 1. DNS Checks Implemented

All checks are driven exclusively by real `DNSRecordSummary` data — no invented findings. Each failed check emits exactly one `Finding` (category `DNS & Domain Posture`) and one failed check-outcome; passed checks emit outcomes only.

| # | Check | Fail condition | Severity |
|---|---|---|---|
| 1 | SPF presence | No `v=spf1` TXT record | MEDIUM if MX exists, else LOW |
| 2 | SPF multiplicity | >1 `v=spf1` records (RFC 7208 PermError) | MEDIUM |
| 3 | SPF policy | `+all`/bare `all` → HIGH; `?all` → MEDIUM; missing `all` mechanism (defaults to +all) → MEDIUM; `~all`/`-all` → pass | HIGH/MEDIUM |
| 4 | DMARC presence | No `v=DMARC1` at `_dmarc.<host>` | MEDIUM if MX exists, else LOW |
| 5 | DMARC policy | `p=none` → MEDIUM; `p=quarantine` → LOW; `p=reject` → pass; missing/invalid `p=` → MEDIUM | LOW–MEDIUM |
| 6 | DMARC reporting | No `rua=` tag | LOW |
| 7 | CAA presence | No CAA records | INFO |
| 8 | NS redundancy | 1 NS → LOW; 0 NS → LOW; ≥2 → pass | LOW |
| 9 | Address records | No A and no AAAA (both lookups completed) | INFO |

Checks 5–6 run only when a DMARC record exists; check 3 only when exactly one SPF record exists (avoids double-counting — a missing/multiple-SPF failure does not also fail the policy check).

## 2. Finding Generation Logic

- New `analyze_dns_security(hostname, dns_info)` in `backend/engine/dns_inspector.py` returns `(findings, outcomes)` where `outcomes` is `List[Optional[bool]]` — `True`=pass, `False`=fail, `None`=skipped.
- **Unavailable ≠ insecure:** each record type now records a `lookup_status` of `ok` / `nodata` (confirmed absence) / `error` (timeout/resolver failure). Any check whose lookup status is `error` is skipped (`None`) — it produces no finding and no pass/fail.
- If *all* DNS lookups error, every outcome is `None` → zero executed checks → the DNS category is omitted entirely (not scored as secure).
- `dmarc_records` (raw TXT strings) was added to `DNSRecordSummary` so `p=`/`rua=` tags can actually be parsed — previously only a boolean was stored.
- Missing-SPF/DMARC severity is contextual: MEDIUM when the domain accepts mail (MX records present), LOW otherwise.

## 3. Scoring Methodology

- **Category score:** unchanged deterministic deduction model (`calculate_category_score`): 100 − 25/CRITICAL − 15/HIGH − 8/MEDIUM − 3/LOW, clamped 0–100, A–F grade. DNS findings therefore deduct from the DNS category score identically to other categories.
- **Overall score:** mean of all *executed* category scores. `include_dns=false` → DNS category absent → no DNS weight or penalty. `include_dns=true` with unreachable DNS → DNS category omitted → no penalty.
- **Check counts (replaces fabrication):** every inspection now appends an explicit outcome per check —
  - HEADERS: 4 checks (one per security header)
  - SSL: 1 validity check + 1 expiry check (only when `days_remaining` is known; skipped on handshake failure)
  - COOKIES: 1 check per emitted cookie, or 1 pass when no `Set-Cookie` headers; category omitted when `include_cookies=false`
  - DNS: up to 9 checks per §1, minus skipped
- `ScanSummary` is now computed from tallies: `total_checks` = executed checks, `passed_checks` = passes, `failed_checks` = total − passed, `skipped_checks` = new additive field (excluded from totals — never counted as passed).
- `CategoryScore.passed`/`failed` are populated from real tallies via new optional `checks_total`/`checks_passed` params (backward-compatible defaults preserve existing test behavior).
- Cookie findings were consolidated to **one finding per insecure cookie** (previously one per attribute issue) so failed-check count == finding count.

## 4. Files Changed

| File | Change |
|---|---|
| `backend/engine/dns_inspector.py` | Rewritten: per-query `lookup_status` tracking, `dmarc_records` capture, new `analyze_dns_security()` |
| `backend/engine/scoring.py` | `calculate_category_score` accepts optional check tallies; `summarize_scan` takes real totals + `skipped_checks` (no more hardcoded 20) |
| `backend/models/schemas.py` | `DNSRecordSummary` += `dmarc_records`, `lookup_status`; `ScanSummary` += `skipped_checks` (both additive — frontend ignores unknown keys) |
| `backend/main.py` | `check_outcomes` tally per category; SSL expiry check + finding; cookie outcome tracking; DNS analysis wired in; categories built only from executed checks; real `summarize_scan` call |
| `backend/tests/test_scoring.py` | Updated `summarize_scan` test to real-count semantics; added check-count test |
| `backend/tests/test_dns_inspector.py` | **New** — 12 unit tests with mocked `DNSRecordSummary` |
| `backend/tests/test_scan_endpoint.py` | +2 route tests: DNS findings in response; unavailable DNS → no DNS category |

**No frontend files changed** — `report/[id]` renders `Object.values(scan.categories)` and findings generically; the new `DNS & Domain Posture` category and findings display automatically.

## 5. Test Results

| Suite | Result |
|---|---|
| `pytest tests/` | **24/24 pass** (was 9; +12 DNS unit, +2 route, +1 scoring) |
| Live `POST /api/scan` example.com (include_dns=true) | 200 — **4 categories** incl. `DNS & Domain Posture` (score 97, 6 pass / 2 fail); DNS findings `dns-dmarc-noreport` + `dns-caa-missing` (accurate: example.com's DMARC has `p=reject` but no `rua=`); summary total=15 passed=9 failed=6 skipped=0 |
| Live `include_dns=false, include_cookies=false` | 200 — only HEADERS+SSL categories, 6 checks, **0 DNS findings/penalties** |
| `npx tsc --noEmit` | Clean |
| `npm run build` | Passes — 29 routes, same single pre-existing ESLint warning |

## 6. Remaining Limitations

- MX presence is used only to modulate SPF/DMARC severity — no standalone MX check (absence of MX is not a weakness).
- No DNSSEC (DS/DNSKEY), CAA content validation, or NS reachability testing — record types not collected by `inspect_dns`.
- SPF `include:`/`redirect=` depth and DMARC `sp=`/`pct=` subdomain policy not evaluated.
- `lookup_status` distinguishes error vs. confirmed-empty but not NXDOMAIN-vs-NODATA per record beyond the two states.
- DNS category uses the same deduction scoring as other categories rather than the pass-ratio model the dead frontend engine used — internally consistent, but overall score is an unweighted mean.
- Set-Cookie multi-header collapse (audit B6) still unresolved.
