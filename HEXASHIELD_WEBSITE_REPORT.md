# HexaShield — Complete Website & Codebase Report

**Date:** 2025-12-04 · **Method:** Direct inspection of all source files, routes, APIs, and the existing `HEXASHIELD_HANDOVER.md` (verified against disk). Nothing modified.

---

## 1. Executive Summary

**HexaShield** (branded internally as "HexShield" — a naming inconsistency that persists throughout the codebase) is a **passive, non-invasive web security posture inspection platform**. Given a URL, it performs externally observable checks — TLS certificate inspection, HTTP security headers, cookie attributes, DNS/email anti-spoofing records, and basic technology disclosure — then produces a weighted 0–100 security score, graded findings with copy-ready remediation snippets, historical tracking, and PDF/JSON export.

**Target users:** web developers, security engineers, DevOps/platform engineers, SOC analysts.

**Current stage:** Hackathon/demo-stage frontend product. The live scanning path is **real** (Node.js TLS/DNS/HTTP inspection inside Next.js route handlers). Everything else — threat intelligence reputation, asset inventory, vulnerability management, automation, compliance, team, activity, copilot, privacy intelligence, reports library — runs on **clearly-labelled simulated data** via a mock service layer. There is **no database, no real authentication, no AI backend**.

**Bottom line:** A visually polished demo with one genuinely working security capability (passive scanning) and an honestly-labelled simulated shell around it.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14.2.35 (App Router), React 18, TypeScript, Tailwind CSS + tailwindcss-animate, Framer Motion, Recharts, jsPDF, Lucide icons, raw Three.js (2 canvases) |
| Backend (live path) | **None external** — scanning executes inside Next.js Route Handlers (`src/app/api/scan`, `api/threat-check`) using Node `dns/promises`, `tls`, `fetch` |
| Backend (scaffold) | Python FastAPI (`backend/main.py`, ~100 lines) — checks only 4 headers; **never called by the frontend** (dead code) |
| Database | **None** — `localStorage` (`hexshield_scans_v2`, `hexshield_user_v1`, `hexshield_prefs_v1`) |
| Auth | Client-side only: `/login` `/register` validate format and set localStorage state; no server verification |
| AI | **None** — copilot is a rule-based keyword matcher, honestly labelled |
| PDF | jsPDF client-side (`lib/pdf-export.ts`) |
| Fonts | next/font: Sora (display), Plus Jakarta Sans (sans), Space Mono (mono) |
| Deploy | Vercel-style Next.js; no CI/CD config found |

---

## 3. Architecture

```
hexshield/
├── backend/                  # FastAPI scaffold — UNUSED by frontend
│   ├── main.py               # /api/health, /api/scan (4 header checks only)
│   ├── models/schemas.py     # Pydantic scan models
│   └── engine/url_validator.py
├── frontend/
│   └── src/
│       ├── app/              # 25 routes (see §4)
│       │   ├── api/scan/route.ts        # POST: live scan | simulated scan
│       │   └── api/threat-check/route.ts# POST: DNS-based reputation
│       ├── lib/
│       │   ├── scanner-engine.ts        # 892-line REAL inspection engine
│       │   ├── hexshield-context.tsx    # scans/user/prefs + localStorage
│       │   ├── services.ts              # async MOCK service layer
│       │   ├── ops-data.ts              # DEMO_* datasets (assets, tasks…)
│       │   ├── demo-data.ts             # DEMO_SCANS, threat intel samples
│       │   ├── pdf-export.ts            # jsPDF report generator
│       │   └── url-validation.ts        # SSRF guardrails
│       ├── components/       # layout (AppShell, Sidebar, CommandPalette),
│       │                     # home (landing), three/ (2 three.js scenes),
│       │                     # assets/ (4 new intel components), ui/
│       └── types/security.ts # ScanResult, Finding, Severity, etc.
```

**Data flow:** Scanner page → `POST /api/scan` → `validateTargetUrl` (SSRF guard: scheme allowlist, private-IP/metadata blocking) → `runLiveDefensiveScan` (TLS handshake, HTTP GET, DNS A/AAAA/MX/TXT/NS/CAA/DMARC) or `buildSimulatedScan` → `ScanResult` → saved to localStorage → rendered in report/history/dashboard. All other modules read from `services.ts` mocks over `ops-data.ts`/`demo-data.ts`.

---

## 4. Page-by-Page Audit

| Route | Purpose | Status | Notes |
|---|---|---|---|
| `/` | Marketing landing | **Complete (visual)** | 3D "Security Intelligence Landscape" hero (raw three.js), Run Live Demo simulation, capability sections. No real product claims — demo-labelled. |
| `/about`, `/features`, `/resources` | Marketing/info pages | Complete | Static editorial content. |
| `/login`, `/register` | Auth UI | **UI only** | Format validation → localStorage. No credential check, no session token. |
| `/dashboard` | Operations Center | Partial | Posture score, severity distribution, recent scans/findings from real scan data. Card-grid layout (not the command-center IA the design brief envisioned). |
| `/scanner` | Scan workspace | **Complete (real)** | URL input, live/simulated mode, progress, calls real `/api/scan`. |
| `/history` | Scan history | Complete | localStorage-backed list → `/report/[id]`. |
| `/report/[id]` | Report viewer | Complete | Document-style report (cover→exec→scope→findings→appendix→roadmap→conclusion), TOC sidebar, severity filter, copy snippets, **Export PDF**. |
| `/threat-intelligence` | Indicator lookup | Partial | Real `/api/threat-check` for domain reputation (DNS records) + simulated indicator DB. No IP/URL reputation, no history. |
| `/vulnerabilities` | Vuln management | Partial | Derived from scan findings; status/assignee edits are local-only, reset on reload. No sort/pagination/saved filters. |
| `/assets` | Attack Surface | Partial→Good UI | New intel workspace: metrics, donut, relationship map (SVG, simulated topology), grid/list inventory, filters/sort, detail panel. Asset type/env are heuristics; add-asset validates but doesn't persist. |
| `/privacy` | Privacy Intelligence | **UI + simulated data** | Investigation console w/ staged animation → hardcoded demo result (10 data categories w/ Observed/Declared/Inferred, journey list, policy score). No actual page crawling — cannot observe anything real. |
| `/copilot` | AI Copilot | **Simulated** | Rule-based keyword responses over latest scan; honestly labelled. No LLM, no history, no persistence. |
| `/remediation` | Remediation center | Partial | Tasks from `ops-data` + vuln linkage; status edits local-only. |
| `/automation` | Automation center | UI only | Schedules/alerts/activity from demo data; "new schedule" is a stub; explicitly states nothing runs. |
| `/compliance` | Compliance center | UI only | Hand-authored control mappings; no evidence collection. |
| `/reports` | Report library | Partial | Lists scans + demo entries; links to real `/report/[id]`. |
| `/team` | Team workspace | UI only | Static `DEMO_TEAM`. |
| `/activity` | Activity logs | UI only | Seed `DEMO_ACTIVITY`; nothing emits real events. |
| `/settings` | Settings | Complete | Scan prefs (mode, DNS/cookie toggles, auto-save, reduced motion) persisted to localStorage. |

**Bugs/weaknesses observed:** none blocking — all 25 routes compile and return 200. Minor: `/automation` "Alerts" nav item points to same route; dead `HexShieldHeroCanvas` retained; `components.json` shadcn registry bleed at workspace root (unrelated).

---

## 5. Feature-by-Feature Audit

| Feature | Status | Frontend | Backend | Real/Sim | Problems |
|---|---|---|---|---|---|
| Passive web scan | ✅ Works | ✅ | ✅ Node engine | **Real** | Single-origin only; no subdomain enum |
| TLS inspection | ✅ | ✅ | ✅ `tls.connect` | Real | — |
| Header/cookie checks | ✅ | ✅ | ✅ | Real | Cookie flags only via Set-Cookie |
| DNS/SPF/DMARC/CAA | ✅ | ✅ | ✅ `dns.*` | Real | — |
| Tech fingerprinting | ✅ basic | ✅ | ✅ headers/DOM | Real | Banner-level only |
| Threat reputation | Partial | ✅ | ✅ `/api/threat-check` | Real DNS + sim DB | No IP/URL intel, no feeds |
| Asset inventory | Partial | ✅ rich UI | ❌ mock | Sim | No persistence, heuristic typing |
| Vuln management | Partial | ✅ | ❌ mock | Sim-derived | State resets on reload |
| Remediation tasks | Partial | ✅ | ❌ mock | Sim | Generic steps, no per-vuln config |
| Automation/schedules | UI only | ✅ | ❌ | Sim | Nothing executes |
| Compliance | UI only | ✅ | ❌ | Sim | No evidence pipeline |
| Copilot | Partial | ✅ | ❌ rule engine | Sim | No LLM, no history |
| Privacy investigation | UI only | ✅ polished | ❌ | **Sim** | Zero real observation |
| Attack path visualizer | ❌ | — | — | — | Not implemented |
| Proof-of-fix / verification | ❌ | — | — | — | Not implemented |
| Evidence center | ❌ | — | — | — | Not implemented |
| Reports library | Partial | ✅ | ❌ | Mixed | PDF = simplified layout, not doc design |
| PDF export | ✅ | ✅ jsPDF | — | Real gen | Doesn't match on-screen report |
| Auth | UI only | ✅ | ❌ | Sim | No server, no sessions |
| Command palette (⌘K) | ✅ | ✅ | — | Real nav | — |
| Page transitions | ✅ | ✅ | — | Real | 9 variants |
| 3D landing visuals | ✅ | ✅ three.js | — | Real render | Decorative only |

---n
## 6. Cybersecurity Capabilities — Honest Assessment

| Capability | Verdict |
|---|---|
| Asset discovery | **Simulated** — static `DEMO_ASSETS`; no crawling/discovery engine |
| Subdomain discovery | **Not implemented** |
| Technology fingerprinting | **Real but shallow** — response headers, DNS NS, basic DOM markers |
| Vulnerability detection | **Real for config posture** (headers/TLS/cookies/DNS); **no CVE/CVSS lookup, no exploit detection** |
| CVE/CVSS integration | **Absent** — references exist on findings but aren't enriched from NVD |
| Attack Path Visualizer | **Not implemented** |
| Recommendations | Real — per-finding remediation text + copyable snippets |
| Evidence collection | Partial — observed headers/records stored in scan; no screenshots/logs |
| Remediation | Simulated workflow only |
| Verification | **Not implemented** — no re-scan verification loop |

The scanner's SSRF guardrails (scheme allowlist, private-IP/metadata blocking, DNS resolution check) are genuinely well-implemented.

---

## 7. Privacy Intelligence — What It Can Actually Observe

**Nothing live.** `/privacy` renders a hardcoded `DEMO_RESULT`: 10 data categories, a 6-node journey, and a policy-transparency score — all static. The "Investigate" button runs a timed animation then reveals the same dataset regardless of input (any valid domain produces identical results).

- **Observed:** nothing — no HTTP requests, no script analysis, no cookie inspection occurs.
- **Declared/Inferred/Simulated:** the UI *labels* observations correctly (Observed/Declared/Inferred badges), which is good design honesty, but the underlying data is 100% fabricated demo content.
- **Cannot access:** backend databases, server-side processing, authenticated areas — and correctly never claims to.

---

## 8. AI Integration

**None.** `/copilot` is a client-side rule-based responder: keyword matching against the latest scan's findings, canned remediation templates, severity-aware canned summaries. No LLM API, no prompt architecture, no streaming, no conversation persistence. Labelled "simulated" in UI. Missing entirely: real model integration, investigation history, evidence-grounded answers.

---

## 9. UI/UX Audit

- **Landing:** Strong — original three.js "Security Intelligence Landscape," interactive demo, editorial layout. Best-in-class visually.
- **Typography:** Sora/Plus Jakarta Sans/Space Mono system; consistent scale.
- **Palette:** Graphite `#080A0C` + amber `#E9AE55` accent, semantic colors; cohesive across all 25 routes.
- **Shell:** Custom collapsible sidebar (6 groups, amber active state), breadcrumbs, ⌘K palette, mobile drawer.
- **Data views:** Assets page has genuinely good IA (metrics/donut/map/filters/grid+list/inspector). Report viewer is document-grade with TOC.
- **Weaknesses:** Most module pages share similar card-grid layouts; dashboard lacks command-center density; no skeleton/empty-state consistency everywhere; notification center and profile menu absent from header; mobile tables rely on horizontal scroll.

---

## 10. Verdict & Priority Gaps

**Strengths:** Real passive scanner with solid SSRF guardrails; honest demo-data labeling throughout; cohesive premium design system; working PDF export; good information architecture on newer pages.

**Critical gaps for a "real product" claim:**
1. No persistence layer (localStorage only) — everything resets.
2. No authentication backend.
3. No AI integration (copilot is canned).
4. Privacy/attack-path/proof-of-fix/verification/evidence features are absent or pure simulation.
5. Dead FastAPI backend should be removed or wired.
6. PDF export doesn't match the redesigned report.

**Recommended next builds (impact order):** persistence+auth → wire FastAPI or delete it → privacy crawler (real fetch+script analysis) → verification re-scan loop → attack-path graph → LLM copilot.
