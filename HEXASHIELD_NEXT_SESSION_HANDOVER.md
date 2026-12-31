# HexaShield — Next Session Handover

**Date:** 2026-12-07
**State:** Working tree uncommitted (accumulated Tasks 1–6 + this session's changes + unrelated prior frontend edits). All tests green.

---

## Exact stopping point

Session ended after completing:
1. Task 6 security verification → fixed F-1 (XFF spoofing), F-3 (Retry-After), F-7 (test gaps).
2. Audit item #4 (Set-Cookie, B6) — fixed.
3. Audit item #5 (TLS trust, B7) — fixed.
4. Audit item #6 (header value validation) — fixed.
5. Audit item #2 milestone — **backend SQLite persistence** (`/api/scans` CRUD) done, tested, live-verified. Frontend does NOT consume it yet.
6. Audit item #9 partial — request logging + `X-Request-ID`, env-configurable CORS, removed dead deps.

## Test baseline (verified this session)

- `cd backend && .venv/Scripts/python.exe -m pytest tests -q` → **172 passed**
- `cd frontend && node --test tests/rate-limit.test.ts tests/client-ip.test.ts` → **10 passed**
- `cd frontend && npx tsc --noEmit` → clean; `npm run build` → passes (29 routes)

## Restart commands

```powershell
# Backend (from repo root)
cd backend
$env:HEXASHIELD_DB_PATH="$PWD\hexashield.db"   # optional; default is backend/hexashield.db
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000

# Frontend (new terminal)
cd frontend
npm run dev    # serves on :3000; .env.local FASTAPI_BASE_URL may need :3001 or proxy port
```

Note: frontend `FASTAPI_BASE_URL` lives in `frontend/.env.local`
(`http://127.0.0.1:8000`). CORS on the backend defaults to :3001 origins —
set `HEXASHIELD_CORS_ORIGINS` if the frontend runs elsewhere.

## New configuration surface (env vars)

| Var | Layer | Default | Purpose |
|---|---|---|---|
| `HEXASHIELD_TRUSTED_PROXY_HOPS` | FastAPI | `1` | XFF entries to skip from right |
| `TRUST_PROXY_HOPS` | Next.js | `1` | same, inbound side |
| `TRUST_PROXY_HEADERS` | Next.js | unset | enable XFF trust at all |
| `HEXASHIELD_CORS_ORIGINS` | FastAPI | localhost:3001 origins | CORS allowlist |
| `HEXASHIELD_DB_PATH` | FastAPI | `backend/hexashield.db` | SQLite path |
| `HEXASHIELD_SCAN_*`, `HEXASHIELD_RATE_LIMIT_MAX_KEYS`, `HEXASHIELD_TRUSTED_PROXIES` | FastAPI | see Task 6 report | rate/concurrency |
| `RATE_LIMIT_*_PER_MINUTE` | Next.js | 20/20/60 | per-route limits |

## Unfinished tasks (priority order)

1. **Real authentication + authorization** (audit #1, R-1/R-2) — the dominant
   remaining gap. Requires: password hashing (stdlib `hashlib.pbkdf2` or add
   `pwdlib`), session tokens, protected routes, frontend login rewiring, and
   gating `/api/scans` + `/api/scan` behind it. Largest single task.
2. **Frontend adoption of `/api/scans`** — replace/augment localStorage
   `hexshield_scans_v2` history with the new API (or dual-write).
3. **Backend limiter for privacy-scan/threat-check equivalents** or move
   them behind FastAPI (R-3).
4. **Distributed rate limiting** if deploying multi-instance (R-4).
5. Frontend test framework (Vitest) + route-level 429 tests; backend coverage
   for `tech_inspector`, `utils`, cookie edge cases.
6. Deployment package: Dockerfile, CI (pytest + tsc + build), structured
   logging sink, health/readiness detail.
7. Product honesty pass on ~12 demo-data ops pages (audit #10).
8. Sanitize raw exception strings in 422 details (R-8).

## Blockers

None technical. Auth requires a product decision (session vs JWT, user
model scope) — recommend confirming approach before implementing.

## Warnings

- Do NOT expose :8000 or :3001 beyond localhost until auth exists —
  `/api/scans` is an open read/write store and `/api/scan` +
  `/api/privacy-scan` are unauthenticated fetch proxies (SSRF-guarded).
- Git tree is dirty with mixed prior work; review `git status` before
  committing — no checkpoint commit was made this session.
