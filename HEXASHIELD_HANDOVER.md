# HexaShield (HexShield) — Comprehensive Technical & Product Handover

> **Document Purpose:** Complete technical, architectural, and product handover for transferring development from **Antigravity** to **Claude Code**. Every statement below is grounded strictly in direct inspection of the actual codebase on disk (`2026-12-04`). Unverified runtime paths, inferred intent, and planned capabilities are explicitly labeled.
>
> **Workspace Placement Note:** The active Antigravity workspace (`c:\Users\asus\Downloads\New folder`) hosts an older, unrelated project (`skillswap-ai`) at the top level alongside the `hexshield/` directory (`backend/` + `frontend/`). Identical copies of this handover document are placed at both the workspace root (`HEXASHIELD_HANDOVER.md`) and the HexaShield application root (`hexshield/HEXASHIELD_HANDOVER.md`) so Claude Code has full context regardless of which directory is opened.

---

## 0. Critical Orientation for Claude Code (Read First)

Before writing or modifying code, note these four structural facts verified in the repository:

1. **Product Name Variance (`HexaShield` vs. `HexShield`):**
   - Your transfer prompt refers to the project as **HexaShield**.
   - **100% of the actual codebase**—directory name (`hexshield/`), package name (`hexshield-frontend`), FastAPI title (`HexShield Security API`), branding component (`HexShieldLogo`), React Context (`HexShieldProvider` / `useHexShield`), localStorage keys (`hexshield_*`), PDF report header (`HEXSHIELD SECURITY INTELLIGENCE REPORT`), and all UI copy—uses **`HexShield`** (without the `a`).
   - **Action required:** Confirm with the user before globally renaming `HexShield` to `HexaShield` or keeping `HexShield`.
2. **Workspace Nesting & Unrelated Root Files:**
   - The parent directory (`c:\Users\asus\Downloads\New folder\`) contains an earlier Next.js + Supabase project named **`skillswap-ai`** (`package.json`, `src/`, `supabase/`, `PROJECT_SUMMARY.md`, `SKILLSWAP_AI_COMPLETE_PROJECT_STATUS.md`, `PHASE_10_*.md`, `.env.example`, `.env.local`), plus a cloned `get-shit-done/` directory.
   - **All HexShield source code resides exclusively inside `hexshield/`** (`hexshield/frontend/` and `hexshield/backend/`).
   - **Accidental Root Bleed:** Root `components.json` has a modified `@react-bits` registry entry (`git status` shows `M components.json`) and root `src/components/LineSpiral.jsx` + `src/components/LineSpiral.css` are untracked duplicates (byte-for-byte identical to `hexshield/frontend/src/components/LineSpiral.*`) created on `2026-12-01 21:44` during component registry installation. Do **not** confuse root `src/` or root `package.json` with HexShield.
   - **Git State:** `hexshield/` is currently **untracked** in the parent `.git` repository and has **no `.git` directory of its own**.
3. **Two Disconnected Backends (Next.js Node Engine Is Active; Python FastAPI Is Unused Scaffold):**
   - Live scanning currently runs inside **Next.js App Router Route Handlers** (`hexshield/frontend/src/app/api/scan/route.ts` and `api/threat-check/route.ts`) using Node.js native `dns/promises`, `tls`, `net`, and `fetch`.
   - `hexshield/backend/` contains a **Python FastAPI scaffold** (`main.py`, `models/schemas.py`, `engine/url_validator.py`) that checks only 4 HTTP headers and is **never called** by `hexshield/frontend/`. Zero references to FastAPI or port `8000` exist in `hexshield/frontend/`.
4. **No Database & No Real Auth Yet:**
   - All scan history, analyst profile, and scan preferences live in browser **`localStorage`** (`hexshield_scans_v2`, `hexshield_user_v1`, `hexshield_prefs_v1`).
   - `/login` and `/register` validate input format client-side and update `localStorage` state without calling any backend authentication server.

---

## 1. Project Identity

### What Exactly Is HexShield?
HexShield is a **non-invasive, passive web security posture inspection platform** built primarily with Next.js 14 (App Router + TypeScript) and a Node.js server-side inspection engine, accompanied by a minimal FastAPI/Python backend scaffold. Given any authorized public HTTP/HTTPS URL or domain, it inspects externally observable security signals:
- **SSL / TLS certificates & handshakes** (validity, expiration window, protocol, cipher, issuer, subject, Subject Alternative Names)
- **HTTP defensive response headers** (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` / CSP `frame-ancestors`, wildcard CORS)
- **Session & cookie security attributes** (`Secure`, `HttpOnly`, `SameSite`, `Path` via `Set-Cookie`)
- **DNS & email anti-spoofing posture** (`A`, `AAAA`, `MX`, `TXT`, `NS`, SPF `v=spf1`, DMARC `v=dmarc1` on `_dmarc.<host>`, `CAA`)
- **Basic technology & version banner disclosure** (`Server`, `X-Powered-By`, Cloudflare `CF-RAY`, Vercel `x-vercel-id`, Next.js DOM markers, AWS Route 53 NS records)

### What Problem Does It Solve?
Per `hexshield/frontend/src/app/about/page.tsx`:
- Modern web applications deploy rapidly across CDNs, reverse proxies, and cloud platforms, frequently shipping subtle posture gaps (absent CSP, short HSTS `max-age`, unflagged cookies, `p=none` or absent DMARC, verbose server headers) that go unnoticed until an incident occurs.
- Traditional vulnerability scanners are often intrusive/destructive (fuzzing, brute forcing, active exploit payloads unsuitable for production) or overwhelm developers with noisy raw logs instead of concrete configuration fixes.

### Target Users
Evidenced by `UserProfile` defaults (`"Security Engineer"`, `"Security Analyst"`, `"Lead Security Architect"`), `/about` team framing, and remediation snippets (NGINX, Next.js, Apache/PHP `php.ini`, DNS zone records):
- Web & full-stack developers auditing pre-production or production deployments
- Security engineers, DevOps/platform engineers, and security architects
- SOC / security analysts evaluating external domain hygiene and generating executive PDF summaries

### What Makes It Different from Existing Cybersecurity Platforms?
1. **Strictly Passive & Non-Destructive:** Performs only standard DNS lookups, a single TLS handshake, and a single HTTP `GET` request (`User-Agent: HexShield-Defensive-Scanner/1.0 (+non-invasive posture check)`). Never runs port sweeps, brute force, or injection payloads.
2. **SSRF Guardrails Built In:** Enforces `http:`/`https:` scheme allowlists, rejects private/local hostnames, and resolves IP addresses to block loopback, RFC 1918 private subnets, cloud metadata (`169.254.0.0/16`), multicast, and IPv6 local ranges before making HTTP requests. *(See Section 5 for known SSRF edge cases to harden.)*
3. **Explicit Live vs. Simulated Transparency:** Every scan, UI badge (`Live verified` vs. `Simulated demo`), report banner, and PDF export strictly distinguishes real network telemetry from deterministic demo/simulation data.
4. **Actionable Copy-Ready Fixes:** Pairs each finding with security impact, human-readable remediation, observed evidence, and copyable server/DNS configuration snippets (`remediationSnippet`), plus client-side PDF brief generation.

### Primary Objective
Make external web application posture transparent, verifiable, and immediately fixable through rapid passive checks, weighted scoring (`0–100`, grade `A+`–`F`, 5 risk classifications), historical delta comparison, and one-click PDF/JSON reporting.

---

## 2. Features and Functionality

### Implementation Status Legend
- **Implemented (Real):** Backed by live network inspection, real computation, or real browser persistence.
- **Implemented (Simulated / Static Sample):** Functional UI backed by deterministic mock generation or curated hardcoded datasets (explicitly labeled as sample/simulated in the UI).
- **Scaffolded / Partial / Unconnected:** Present in types, dependencies, or files, but incomplete or not wired end-to-end.

### Complete Page-by-Page Breakdown (`hexshield/frontend/src/app/`)

| Route | File | Layout | Status | Purpose & Functionality |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `src/app/page.tsx` → `LandingView.tsx` | Public (`PublicNavbar` + `PublicFooter`) | **Implemented** | Marketing landing page, hero quick-scan form, rising live-style preview of `DEMO_SCANS[0]`, 6 module cards, interactive 4-stage pipeline explorer (`#how-it-works`), interactive 4-layer Surface Matrix (`SURFACE_LAYERS`), sample report preview (`portal.novapay-fintech.demo`), principles, and CTAs. |
| `/scanner` | `src/app/scanner/page.tsx` | Workspace (`AppShell`) | **Implemented (Real + Sim)** | Core scan workbench. Target URL input, `Live check` vs. `Demo simulation` toggle, authorization checkbox, 3 quick presets (`example.com`, `github.com`, `portal.novapay-fintech.demo`), URL param autostart (`?url=...&mode=...&autostart=1`), 5-stage analysis progress list + console log, summary cards, top 4 risks, link to `/report/[id]`, and `Download PDF brief`. |
| `/dashboard` | `src/app/dashboard/page.tsx` | Workspace (`AppShell`) | **Implemented (Local Store)** | Portfolio overview. Quick scan bar (redirects to `/scanner` with `autostart=1`), 4 animated KPI cards (`Portfolio score`, `Critical & high`, `Medium findings`, `Low & advisory`), Recharts `AreaChart` (`Posture score timeline`, last 10 chronological scans), `Lowest posture targets` (top 5 worst-scoring domains), and `Recent scan activity` table (latest 8 scans with PDF export & report links). |
| `/report/[id]` | `src/app/report/[id]/page.tsx` | Workspace (`AppShell`) | **Implemented (Local Store)** | Detailed inspection report for a `scan_id`. Executive header (`ScoreRing`, mode badge, risk tier, HTTP status, IP, duration, HTTPS status, checks passed, 5 category score bars), severity-filterable Findings (`ALL`, `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`) with evidence & one-click clipboard copy for `remediationSnippet`, plus 4 technical breakdown cards: SSL/TLS, DNS & mail, Headers (missing + detected), Cookies & Detected technologies, and header `Export PDF` action. |
| `/history` | `src/app/history/page.tsx` | Workspace (`AppShell`) | **Implemented (Local Store)** | Scan archive & comparator. Search by domain/URL, filter by `RiskClassification` and `ScanMode`, sort toggle (`Newest`, `Score high`, `Score low`), checkbox selection of any 2 scans to render `Side-by-side comparison` (`Baseline A` vs `Target B`, score delta, findings delta), PDF export, report link, and `deleteScan`. |
| `/threat-intelligence` | `src/app/threat-intelligence/page.tsx` | Public | **Hybrid (Real DNS + Sample Feeds)** | **Real:** Domain reputation & DNS anti-spoofing lookup (`POST /api/threat-check`) showing live `A`, `MX`, SPF, and DMARC status. **Sample/Static:** Recharts horizontal `BarChart` (`THREAT_CATEGORY_STATS`), 3 Security Briefings cards, 4 Curated Security Advisories (`THREAT_ADVISORIES`), and 4 Suspicious Indicators (`THREAT_INDICATORS`). |
| `/features` | `src/app/features/page.tsx` | Public | **Implemented (Static + Interactive Sim)** | Interactive **HTTP Security Header Simulator** with 3 presets (`Hardened Edge`, `Baseline SaaS`, `Unprotected Origin`) calculating policy pass percentage (`%`) across 5 headers, plus 6 capability deep-dive cards. |
| `/resources` | `src/app/resources/page.tsx` | Public | **Implemented (Local Component State)** | Filterable **Security Guides** (`ARTICLES`: 4 articles with code snippets), interactive **Production Launch Hardening Checklist** (7 checkboxes in React component state—resets on reload), and 4-item **FAQ** accordion. |
| `/about` | `src/app/about/page.tsx` | Public (RSC) | **Implemented (Static)** | Static overview of vision, problem statement, passive approach, technology stack, objectives, and 3 fictional/demo team profiles (`Aria Vance`, `Devon Kurosawa`, `Nadia Al-Mansoor`). |
| `/login` | `src/app/login/page.tsx` | PublicNavbar only | **Implemented (Mock Client Auth)** | Demo 1-click sign-in (`Continue as demo analyst` → `"Aria Vance"`) or client-validated email/password form (`email.includes("@")`, `password.length >= 6`). Stores `UserProfile` in `localStorage` and navigates to `/dashboard`. **No backend auth.** |
| `/register` | `src/app/register/page.tsx` | PublicNavbar only | **Implemented (Mock Client Auth)** | Client-validated onboarding form (name, organization, email, password >= 6 chars). Calls `loginWithCredentials` in `localStorage` and navigates to `/dashboard`. **No backend persistence.** |
| `/settings` | `src/app/settings/page.tsx` | Workspace (`AppShell`) | **Implemented (Local Store)** | Analyst profile editor (`name`, `email`, `role`, `organization`), scan/display toggles (`defaultMode`, `includeDnsChecks`, `includeCookieAudit`, `autoSaveHistory`, `reducedMotionOverride`), and report retention controls (`Export JSON`, `Restore sample reports`, `Clear custom scans`). |
| `404` | `src/app/not-found.tsx` | Standalone | **Implemented** | Branded 404 screen (`Target endpoint unavailable`) linking to `/` and `/dashboard`. |

### Complete User Journey
1. **Entry & Quick Scan (`/`):** User lands on `/`, reviews capabilities/Surface Matrix/sample fintech report, types a domain (e.g., `example.com`) or clicks a preset, selects `Live` or `Demo`, and submits. `LandingView` runs `validateTargetUrl()` and routes to `/scanner?url=...&mode=...&autostart=1`.
2. **Execution (`/scanner`):** Page auto-triggers `POST /api/scan`. Client displays 5 progressive stages and live timestamped log messages, then renders score ring, SSL/findings/DNS summary cards, and top 4 findings. If `autoSaveHistory` is enabled (default `true`), `addScan()` saves the `ScanResult` to `localStorage`.
3. **Deep Inspection & Export (`/report/[id]`):** User opens the full report, filters findings by severity, copies NGINX/Next.js/DNS config snippets, inspects TLS/DNS/Header/Cookie/Tech telemetry, and exports a multi-page A4 PDF brief via `jsPDF`.
4. **Portfolio Monitoring & Diffing (`/dashboard`, `/history`):** User views aggregate portfolio score, chronological Recharts area timeline, lowest-scoring domains, searches/filters history, and compares any two scans side-by-side for score & finding deltas.
5. **Domain Reputation & Hardening (`/threat-intelligence`, `/resources`, `/settings`):** User checks live domain SPF/DMARC records via `/api/threat-check`, checks hardening guides, adjusts default scan mode/checks in `/settings`, or exports/resets local scan JSON.

### Implemented vs. Planned / Incomplete Feature Matrix

| Capability | Current Reality | Classification |
| :--- | :--- | :--- |
| Live TLS, HTTP headers, cookie flags, DNS (`A`/`AAAA`/`MX`/`TXT`/`NS`/`SPF`/`DMARC`/`CAA`), CORS, tech detection | Executed server-side in Next.js Node.js runtime (`scanner-engine.ts`) | **Implemented (Real)** |
| SSRF hostname & IP blocking | Implemented in `url-validation.ts`, `scanner-engine.ts`, and `backend/engine/url_validator.py` | **Implemented (Real, with redirect/multi-IP gaps)** |
| Deterministic demo scan mode (`.demo` or `simulated`) | Generates deterministic findings/telemetry via `buildSimulatedScan()` | **Implemented (Simulated)** |
| Portfolio analytics, scan archive, side-by-side comparison | Computed from `localStorage` (`hexshield_scans_v2`) seeded with 3 `DEMO_SCANS` | **Implemented (Client Persistence)** |
| Client-side PDF & JSON export | PDF via `jspdf` (`pdf-export.ts`); JSON download in `/settings` | **Implemented (Real, Client-side)** |
| Live domain DNS reputation lookup (`/threat-intelligence`) | Calls `POST /api/threat-check` for real DNS `A`, `MX`, SPF, DMARC | **Implemented (Real)** |
| Threat advisories, IoC table, exposure category stats | Hardcoded arrays in `src/lib/demo-data.ts` | **Implemented (Static Sample)** |
| Authentication & multi-user accounts | Client-only `localStorage` profile (`loginDemo` / `loginWithCredentials`) | **Mock / Incomplete** |
| Python FastAPI backend (`hexshield/backend`) | Only 4 HTTP headers checked; no TLS/DNS/cookies/PDF/history; disconnected from frontend | **Scaffold / Incomplete** |
| `compactTelemetry` & `reducedMotionOverride` preferences | `compactTelemetry` unused anywhere; `reducedMotionOverride` only wired to orphaned `HexShieldHeroCanvas.tsx` | **Partial / Unwired** |
| Automated testing & linting | No tests in `hexshield/`; `eslint` & `eslint-config-next` missing from `package.json` | **Not Implemented** |

---

## 3. Frontend Architecture

### Framework, Libraries, and Dependencies (`hexshield/frontend/package.json`)
- **Core:** `next` `^14.2.18` (App Router), `react` `^18.3.1`, `react-dom` `^18.3.1`, `typescript` `^5.6.3` (`strict: true`, path alias `@/*` → `./src/*`)
- **Styling & UI Utilities:** `tailwindcss` `^3.4.14`, `tailwindcss-animate` `^1.0.7`, `postcss` `^8.4.47`, `autoprefixer` `^10.4.20`, `class-variance-authority` `^0.7.0`, `clsx` `^2.1.1`, `tailwind-merge` `^2.5.4`
- **Icons:** `lucide-react` `^0.453.0` (used across pages/shell/components), `@hugeicons/react` `^1.1.10` + `@hugeicons/core-free-icons` `^4.4.0` (used solely as default fallback icons in `BranchedMenu.jsx`)
- **Charts & Export:** `recharts` `^2.13.0` (`AreaChart` in `/dashboard`, `BarChart` in `/threat-intelligence`), `jspdf` `^4.2.1` (`exportScanReportPdf`)
- **Installed but Unused / Orphaned in Active Routes:**
  - `framer-motion` `^11.11.9` (0 imports found in `hexshield/frontend/src`)
  - `three` `^0.187.0` and `@types/three` `^0.187.0` (only imported by orphaned `HexShieldHeroCanvas.tsx`)
- **Missing DevDependencies:** `eslint` and `eslint-config-next` are absent despite `.eslintrc.json` (`{"extends": "next/core-web-vitals"}`) and `"lint": "next lint"`.

### Complete `hexshield/` Folder & File Structure
```text
hexshield/
├── backend/
│   ├── engine/
│   │   └── url_validator.py          # SSRF CIDR blocklist & DNS resolution (Python)
│   ├── models/
│   │   └── schemas.py                # Pydantic v2 models (Severity, Category, ScanResult, SSLDetails, HistoryItem, etc.)
│   ├── reports/                      # Empty directory (intended for reportlab PDFs)
│   ├── main.py                       # FastAPI app (health + basic 4-header /api/scan, unused by frontend)
│   └── requirements.txt              # fastapi, uvicorn, pydantic, httpx, cryptography, reportlab, python-multipart
└── frontend/
    ├── .eslintrc.json                # Extends next/core-web-vitals
    ├── components.json               # shadcn config (new-york, @react-bits registry)
    ├── next.config.mjs               # reactStrictMode: true, poweredByHeader: false
    ├── package.json                  # "hexshield-frontend", dev/start on port 3001
    ├── package-lock.json
    ├── postcss.config.mjs
    ├── tailwind.config.ts            # ink/accent tokens, fonts, ease-unslop
    ├── tsconfig.json                 # Strict TS, @/* -> ./src/*
    ├── public/
    │   └── images/
    │       └── hero-optics.jpg       # Static dark optical prism hero image (321,471 B)
    └── src/
        ├── app/
        │   ├── globals.css           # CSS vars, flat .hex-panel/.hex-card, gradient text keyframes, reduced-motion
        │   ├── icon.svg              # Legacy cyan/crimson SVG favicon
        │   ├── layout.tsx            # RootLayout: dark class, Onest + JetBrains_Mono fonts, HexShieldProvider
        │   ├── not-found.tsx         # 404 route
        │   ├── page.tsx              # Home route -> LandingView
        │   ├── api/
        │   │   ├── scan/route.ts         # POST /api/scan (Node.js runtime)
        │   │   └── threat-check/route.ts # POST /api/threat-check (Node.js runtime)
        │   ├── about/page.tsx
        │   ├── dashboard/page.tsx
        │   ├── features/page.tsx
        │   ├── history/page.tsx
        │   ├── login/page.tsx
        │   ├── register/page.tsx
        │   ├── report/[id]/page.tsx
        │   ├── resources/page.tsx
        │   ├── scanner/page.tsx
        │   ├── settings/page.tsx
        │   └── threat-intelligence/page.tsx
        ├── components/
        │   ├── BranchedMenu.css      # Tree-branched accordion menu styles & SVG draw animations
        │   ├── BranchedMenu.d.ts
        │   ├── BranchedMenu.jsx      # React Bits tree navigation used in AppShell & PublicNavbar mobile drawer
        │   ├── LineSpiral.css        # Unused WebGL2 shader styles
        │   ├── LineSpiral.d.ts
        │   ├── LineSpiral.jsx        # Unused 938-line WebGL2 spiral canvas component
        │   ├── brand/
        │   │   └── HexShieldLogo.tsx # Double-hexagon SVG mark + wordmark
        │   ├── home/
        │   │   └── LandingView.tsx   # Complete landing experience
        │   ├── layout/
        │   │   ├── AppShell.tsx      # Workspace shell: sticky sidebar (BranchedMenu), mobile drawer, top bar
        │   │   ├── PublicFooter.tsx  # 4-column footer
        │   │   └── PublicNavbar.tsx  # Fixed scroll-aware topbar + mobile BranchedMenu drawer
        │   ├── three/
        │   │   └── HexShieldHeroCanvas.tsx # Unused Three.js 3D hex shield scene (legacy cyan/crimson palette)
        │   └── ui/
        │       ├── AnimatedGradientText.tsx # Lime-to-orange CSS text sweep
        │       ├── Button.tsx               # CVA Button, buttonStyles, IconButton, control*Class helpers
        │       └── SecurityPrimitives.tsx   # SeverityBadge, ScanModeBadge, AnimatedCounter, ScoreRing
        ├── lib/
        │   ├── demo-data.ts          # 3 DEMO_SCANS, buildPostureTimeline, THREAT_ADVISORIES, THREAT_INDICATORS, THREAT_CATEGORY_STATS
        │   ├── hexshield-context.tsx # HexShieldProvider & useHexShield (localStorage persistence + auth state)
        │   ├── pdf-export.ts         # jsPDF A4 report generator
        │   ├── scanner-engine.ts     # runLiveDefensiveScan & buildSimulatedScan
        │   ├── url-validation.ts     # validateTargetUrl, normalizeUrlInput, scoreToGrade, scoreToRisk
        │   └── utils.ts              # cn() clsx + tailwind-merge helper
        └── types/
            └── security.ts           # All TypeScript domain interfaces
```

### Routing and Navigation
Two distinct layout wrappers separate public marketing/intel routes from workspace routes:
1. **Public Routes (`PublicNavbar` + `PublicFooter`):** `/`, `/features`, `/threat-intelligence`, `/resources`, `/about` (and `PublicNavbar` alone on `/login`, `/register`).
   - Desktop nav links: `Dashboard` (`/dashboard`), `Features` (`/features`), `How it works` (`/#how-it-works`), `Threat intel` (`/threat-intelligence`), `Resources` (`/resources`), `About` (`/about`), plus `Sign in` / user's first name and `Start scan` CTA.
   - Mobile nav drawer: Uses `BranchedMenu` grouped into `Platform` and `Operations`.
2. **Workspace Routes (`AppShell`):** `/dashboard`, `/scanner`, `/history`, `/report/[id]`, `/settings`.
   - Desktop sticky sidebar (`w-60`) + mobile slide-over drawer (`w-64`) powered by `BranchedMenu` across 3 sections:
     - `Operations`: Dashboard, Website Scanner, Threat Intel
     - `Security Reports`: Active Report (links dynamically to `scans[0]?.scan_id || "demo-novapay"`), Scan History
     - `Workspace`: Settings, Security Guides (`/resources`), Landing Page (`/`)
   - Bottom sidebar user card shows hydration-safe user name/email, status badge (`Demo`, `Active`, `Guest`), and `Sign out` or `Sign in` + `Demo SOC` quick actions.

### Design System, Typography, Colors & UI Components
- **Visual Direction ("Enterprise Architectural Graphite + Lime"):** Flat layered dark graphite surfaces with `1px` crisp borders, intentionally **avoiding card glows or noisy gradients** (`globals.css` comment: `/* Flat architectural surfaces — no glows, no gradients */`).
- **Typography (`src/app/layout.tsx` & `tailwind.config.ts`):**
  - Sans: `Onest` (`--font-onest`)
  - Mono: `JetBrains_Mono` (`--font-mono`) + `.tabular-nums` (`font-variant-numeric: tabular-nums`) on metrics, durations, timestamps, and scores
- **Color Palette (`globals.css` & `tailwind.config.ts`):**
  - **Surfaces (`ink`):** Base `#080908` (`--bg-base`), Secondary `#10120F` (`--bg-secondary`), Card `#171A16` (`--bg-card`), Raised `#1F231D` (`--bg-raised`), Border `#292E27` (`--border-subtle`).
  - **Typography Colors:** Primary `#F5F5F0`, Muted `#A3AA9E`, Subtle `#737B6E`.
  - **Accents & Status:** Primary Lime `#C6F36B` (hover `#D3F787`, active `#B5E359`), Secondary Gradient Lime/Orange `#B7F34A` → `#FF963B`, OK `#6FD48B`, Warn `#E5B45B` (text `#EED09D`), Danger `#E5534B` (text `#F2918B`).
  - **Legacy Palette Remnants (Design Debt):** `HexShieldHeroCanvas.tsx`, `src/app/icon.svg`, and `src/lib/pdf-export.ts` still use an earlier cyan/crimson palette (`#05070A`, `#0A0E14`, `#36D9FF`, `#E0231C`).
- **UI Primitives:**
  - `Button` / `buttonStyles` (`src/components/ui/Button.tsx`): CVA component enforcing 6px radius (`rounded-[6px]`), `36–42px` heights (`sm: h-9`, `md: h-10`, `lg: h-[42px]`, `inline`), and 6 variants (`primary`, `secondary`, `outlined`, `outlinedLime`, `tertiary`, `dangerOutlined`), plus `IconButton` (`36×36px`) and shared `controlInputClass`, `controlSelectClass`, `controlCheckboxClass`.
  - `ScoreRing`: SVG circular progress gauge colored lime (`>=82`), amber (`>=60`), or red (`<60`).
  - `SeverityBadge` & `ScanModeBadge`: Compact mono pills with status dots.

### Animations, Transitions, Interactive Elements & Visual Effects
- **Custom Easing:** `ease-unslop: cubic-bezier(0.22, 1, 0.36, 1)` across buttons, inputs, cards (`.hex-card` 140ms border hover), navbar scroll transition (150ms), and `ScoreRing` (`500ms` `stroke-dashoffset`).
- **`BranchedMenu`:** CSS Grid height collapse (`grid-template-rows: 0fr -> 1fr`, `180ms`), SVG path branch stroke animation (`stroke-dashoffset`, `220ms`), and `ResizeObserver`-backed vertical active-section marker gliding (`180ms`).
- **`AnimatedGradientText`:** CSS `background-position` sweep (`hex-gradient-sweep`, `300%` width, `9.6 / speed` seconds infinite linear) across focal labels in Hero, Scanner, and Dashboard.
- **`AnimatedCounter`:** 24-frame `requestAnimationFrame` cubic ease-out counter (respects OS `prefers-reduced-motion`).
- **Reduced Motion:** Global `@media (prefers-reduced-motion: reduce)` rule in `globals.css` collapses CSS animation/transition durations to `0.01ms` and disables smooth scrolling.
- **Orphaned Visual Components on Disk (Unmounted):**
  - `HexShieldHeroCanvas.tsx`: Three.js WebGL scene (hexagonal rings, octahedron core, 3 rotating toruses, connected node graph, particle cloud, pointer parallax, scroll-reactive camera, `IntersectionObserver` pause, fallback div referencing undefined `.hex-grid-bg`).
  - `LineSpiral.jsx`: 938-line WebGL2 GLSL shader with multi-layer logarithmic spiral, 4-level bloom downsample/upsample, ACES tone mapping, film grain, and pointer drag/click-burst pulses.
  - Active landing hero instead renders `/images/hero-optics.jpg` with CSS radial lime highlight and dark gradient fades.

### Responsive Design Implementation
- Mobile-first Tailwind grids (`grid-cols-1` escalating at `sm:`, `md:`, `lg:`, `xl:`), `max-w-[1440px]` inside `AppShell` and `max-w-7xl` on public pages, `overflow-x-hidden` on `body`, horizontal scroll wrappers (`overflow-x-auto`) around tables, off-canvas sidebar drawer (`lg:hidden`) in `AppShell`, and responsive mobile drawer in `PublicNavbar`.

---

## 4. Backend and Integrations

### Backend Architecture and APIs
There are **two separate backend implementations**, only one of which is live-connected:

1. **Active Backend — Next.js App Router API Routes (`runtime = "nodejs"`, `dynamic = "force-dynamic"`):**
   - **`POST /api/scan` (`hexshield/frontend/src/app/api/scan/route.ts`):**
     - Expects JSON `{ url: string, mode?: "live" | "simulated", authorized?: boolean, timeoutMs?: number, includeDns?: boolean, includeCookies?: boolean }`.
     - Rejects if `authorized === false` (`400`) or `validateTargetUrl(url)` fails (`400`).
     - If `mode === "simulated"`, returns `{ result: buildSimulatedScan(url) }` (`200`).
     - Otherwise invokes `await runLiveDefensiveScan(url, { timeoutMs, includeDns, includeCookies })` (`200` on success, `422` on catch).
   - **`POST /api/threat-check` (`hexshield/frontend/src/app/api/threat-check/route.ts`):**
     - Expects JSON `{ domain: string }`. Validates via `validateTargetUrl`.
     - If `.demo` or `.invalid` suffix, returns simulated reputation JSON.
     - Otherwise runs `Promise.allSettled` for `dns.resolve4`, `dns.resolveMx`, `dns.resolveTxt(hostname)`, and `dns.resolveTxt(_dmarc.<hostname>)` to return `{ reputation: { domain, source, status, aRecords, mxRecords, spfConfigured, dmarcConfigured, notes } }`.

2. **Dormant Backend — Python FastAPI (`hexshield/backend/`):**
   - `main.py` initializes `FastAPI(title="HexShield Security API", version="1.0.0")` with CORS allowing `http://localhost:3001` and `http://127.0.0.1:3001` (`GET`, `POST`).
   - `GET /api/health` → `{"status": "ok", "service": "hexshield-backend"}`.
   - `POST /api/scan` → accepts `ScanRequest(url, authorized_confirmation)`, validates with `validate_and_resolve_target` (note: only checks the first `addr_info[0][4][0]` IP), fetches via `httpx.AsyncClient(follow_redirects=True, timeout=8.0)`, checks **only 4 headers** (`strict-transport-security`, `content-security-policy`, `x-content-type-options`, `referrer-policy`), scores `max(25, 100 - len(findings) * 12)`, and returns `ScanResult` (missing `ssl_details`, `dns_details`, cookies, tech, clickjacking, and `Permissions-Policy` checks).
   - **Never called** by the frontend; Python is not installed on the current Windows host (only Windows Store stub exists).

### Database and Authentication
- **Database:** None. Persistence relies entirely on client-side `localStorage` managed by `HexShieldProvider` (`src/lib/hexshield-context.tsx`):
  - `hexshield_scans_v2`: Array of `ScanResult` (initialized with 3 `DEMO_SCANS` if empty/missing).
  - `hexshield_user_v1`: `UserProfile` object (defaults to `Guest Analyst`, `isAuthenticated: false`).
  - `hexshield_prefs_v1`: `ScanPreferences` object (`defaultMode: "live"`, `includeDnsChecks: true`, `includeCookieAudit: true`, `autoSaveHistory: true`, `reducedMotionOverride: false`, `compactTelemetry: false`, `timeoutMs: 8000`).
- **Authentication:** Simulated in client memory + `localStorage` via `loginDemo()` (sets `Aria Vance`, `Lead Security Architect`) and `loginWithCredentials(name, email, organization)` (no password storage/verification, no cookies/JWT, no route protection middleware—all `/dashboard`, `/scanner`, `/history`, `/report/[id]`, `/settings` routes are accessible as Guest).

### Security Analysis Engine & Detection Logic (`src/lib/scanner-engine.ts` + `url-validation.ts`)
`runLiveDefensiveScan(rawUrl, options)` executes the following pipeline:
1. **Input & Syntax Validation (`validateTargetUrl`):** Trims input, prepends `https://` if missing, rejects spaces, restricts scheme to `http:` / `https:`, requires `.` (or `.demo`), and rejects private hostname patterns (`localhost`, `127.*`, `10.*`, `192.168.*`, `172.16-31.*`, `169.254.*`, `0.0.0.0`, `::1`, `[::1]`, `*.local`, `*.internal`).
2. **Demo Domain Short-Circuit:** Hostnames ending in `.demo` or `.invalid` immediately return `buildSimulatedScan(rawUrl)`.
3. **DNS Pre-Check & SSRF Guard:** Calls `dns.lookup(hostname)` and passes `resolvedIp` through `isPrivateIp()` (blocks IPv4 `10.0.0.0/8`, `127.0.0.0/8`, `0.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `>=224.0.0.0` and IPv6 `::1`, `::`, `fc*`, `fd*`, `fe80*`).
4. **Concurrent Passive Inspection:**
   - `inspectDns(hostname)`: `resolve4`, `resolve6`, `resolveMx`, `resolveTxt`, `resolveNs`, `resolveTxt(_dmarc.<hostname>)`, `resolveCaa`; computes `spf_present` (`v=spf1`), `dmarc_present` (`v=dmarc1`), `caa_present`.
   - `inspectTlsCertificate(hostname, 443)`: Opens `tls.connect` (`rejectUnauthorized: false`, `timeout: 6000`) to inspect `socket.authorized`, `authorizationError`, `getPeerCertificate(true)`, `getProtocol()`, `getCipher()`, `valid_to` days remaining, SANs (capped at 10), issuer, and subject.
   - `fetch(normalizedUrl, { method: "GET", redirect: "follow", signal })`: Aborts after `timeoutMs` (default `8000`); slices first 12,000 characters of HTML body for Next.js detection.
5. **Checks & Findings Generation:**
   - **SSL / TLS Encryption:** Final URL uses `https://` (`CRITICAL` if not); `sslDetails.valid` (`CRITICAL` if expired, `HIGH` if untrusted/invalid); `days_remaining < 21` (`MEDIUM`).
   - **HTTP Security Headers:** Presence checks for `Strict-Transport-Security` (`MEDIUM`), `Content-Security-Policy` (`HIGH`), `X-Content-Type-Options` (`LOW`), `Referrer-Policy` (`LOW`), `Permissions-Policy` (`LOW`), and clickjacking protection (`X-Frame-Options` or CSP `frame-ancestors`, `MEDIUM`).
   - **Cookie Security:** Parses `Set-Cookie` headers (`getSetCookie()` or fallback header), flagging missing `Secure` (`HIGH`), missing `HttpOnly` (`HIGH`), or unset `SameSite` (`MEDIUM`).
   - **DNS & Domain Posture:** Missing SPF (`LOW`), missing DMARC (`MEDIUM`), missing CAA (`INFO`).
   - **Technology Exposure & Configuration:** Disclosed `X-Powered-By` (`LOW`) and `Access-Control-Allow-Origin: *` (`INFO`).
   - **Technology Fingerprinting:** Matches `server`, `x-powered-by`, `cf-ray`, `x-vercel-id`, HTML `__NEXT_DATA__`/`/_next/static`, and `ns` `.awsdns`.
6. **Weighted Scoring Model:**
   - Category scores = `max(floor, Math.round((passed / Math.max(1, passed + failed)) * 100))` with floors: Headers `10`, SSL `10`, Cookies `20`, DNS `25`, Config `40`.
   - `overall_score = Math.round(headerScore * 0.32 + sslScore * 0.30 + cookieScore * 0.16 + dnsScore * 0.12 + configScore * 0.10)`.
   - Grades (`scoreToGrade`): `>=93 A+`, `>=85 A`, `>=78 B+`, `>=70 B`, `>=62 C+`, `>=54 C`, `>=45 D`, `<45 F`.
   - Risk (`scoreToRisk`): `>=88 Minimal Risk`, `>=74 Low Risk`, `>=58 Moderate Risk`, `>=40 High Risk`, `<40 Critical Risk`.

### External APIs & Integrations
- **None.** There are zero external third-party API integrations (no NVD, CISA, VirusTotal, Shodan, WHOIS, Supabase, Auth0, or email service). All live data comes directly from target domains over DNS/TLS/HTTP.

### Data Flow (Frontend ↔ Backend)
```text
[LandingView / Dashboard] --(router.push /scanner?url=...&autostart=1)--> [/scanner]
                                                                            |
                                                              POST /api/scan (JSON)
                                                                            v
                                                  [Next.js API Route (Node.js runtime)]
                                                    |-- simulated/.demo -> buildSimulatedScan()
                                                    |-- live -> runLiveDefensiveScan()
                                                                 |-- dns/promises
                                                                 |-- tls.connect(:443)
                                                                 |-- fetch(GET)
                                                                            |
                                                                  { result: ScanResult }
                                                                            v
[/scanner] --addScan()--> [HexShieldProvider] <---> [localStorage: hexshield_scans_v2]
                                 |
          +----------------------+----------------------+
          v                      v                      v
     [/dashboard]           [/history]           [/report/[id]]
   (Recharts + KPIs)     (Filter + Compare)    (Findings + jsPDF Export)

[/threat-intelligence] --POST /api/threat-check--> [Next.js API Route] --dns.resolve*--> [Live DNS]
```

### Real Functionality vs. Mock / Static Data Summary
- **Real:** `POST /api/scan` (`mode: "live"`), `POST /api/threat-check` (non-`.demo` domains), `exportScanReportPdf` (`jsPDF`), JSON history export (`/settings`), `localStorage` CRUD (`addScan`, `deleteScan`, `updateProfile`, `updatePreferences`), side-by-side scan comparison (`/history`), timeline aggregation (`buildPostureTimeline`).
- **Mock / Simulated / Static:** `DEMO_SCANS` (`demo-novapay`, `demo-aegis-cloud`, `demo-legacy-erp`), `buildSimulatedScan()`, `SURFACE_LAYERS` & `HERO_LEDGER` on `/`, `HEADER_PLAYGROUND_PRESETS` on `/features`, `THREAT_ADVISORIES` + `THREAT_INDICATORS` + `THREAT_CATEGORY_STATS` + briefings on `/threat-intelligence`, `TEAM` on `/about`, client-only auth (`/login`, `/register`), and hardcoded 420ms progress stage interval on `/scanner`.

---

## 5. Technical Implementation

### Core Files & Responsibilities
- **`hexshield/frontend/src/types/security.ts`:** Canonical TypeScript contracts (`Severity`, `FindingCategory`, `RiskClassification`, `ScanMode`, `Finding`, `CategoryScore`, `SSLDetails`, `DNSRecordSummary`, `CookieDetail`, `TechDetection`, `ScanResult`, `UserProfile`, `ScanPreferences`, `ThreatAdvisory`, `ThreatIndicator`). Note `"CISA Reference"` is anticipated in `ThreatAdvisory["sourceType"]` even though current entries all use `"Curated Sample Feed"`.
- **`hexshield/frontend/src/lib/hexshield-context.tsx`:** Global client state provider syncing `scans`, `user`, and `preferences` with `localStorage`; exposes `hydrated` boolean to avoid React hydration mismatches on dates/auth UI.
- **`hexshield/frontend/src/lib/scanner-engine.ts`:** Houses both `runLiveDefensiveScan()` and deterministic `buildSimulatedScan()`.
- **`hexshield/frontend/src/lib/url-validation.ts`:** Shared client/server URL normalization, hostname validation, private-hostname regex blocklist, `scoreToGrade()`, and `scoreToRisk()`.
- **`hexshield/frontend/src/lib/pdf-export.ts`:** Generates client-side A4 PDFs via `jsPDF`, drawing header banner, score box, executive telemetry, SSL summary, and finding cards.
- **`hexshield/frontend/src/lib/demo-data.ts`:** Baseline demo scans (`DEMO_SCANS`), `buildPostureTimeline()`, and static threat intelligence data.
- **`hexshield/backend/models/schemas.py` & `engine/url_validator.py` & `main.py`:** Python Pydantic schema mirror, IPv4/IPv6 CIDR SSRF validator using `ipaddress` + `socket.getaddrinfo`, and minimal FastAPI entrypoint.

### Important Configuration Files
| File | Key Details |
| :--- | :--- |
| `hexshield/frontend/package.json` | App name `hexshield-frontend`; dev & start scripts explicitly bind `-p 3001` (`next dev -p 3001`, `next start -p 3001`) to match FastAPI CORS origins. |
| `hexshield/frontend/next.config.mjs` | Sets `reactStrictMode: true` and `poweredByHeader: false`. |
| `hexshield/frontend/tailwind.config.ts` | Class-based dark mode, HSL CSS variable mappings, `ink.*` and `accent.*` hex palettes, `Onest`/`JetBrains_Mono` font vars, `unslop` timing function, `tailwindcss-animate` plugin. |
| `hexshield/frontend/tsconfig.json` | Strict TypeScript (`strict: true`, `noEmit: true`, `moduleResolution: "bundler"`, `@/*` → `./src/*`). |
| `hexshield/frontend/components.json` | `new-york` style, RSC enabled, `lucide` icon library, `@react-bits` registry URL configured. |
| `hexshield/frontend/.eslintrc.json` | Extends `next/core-web-vitals` (currently non-functional without installing `eslint` & `eslint-config-next`). |
| `hexshield/backend/requirements.txt` | Lists `fastapi>=0.115.0`, `uvicorn[standard]>=0.30.0`, `pydantic>=2.8.0`, `httpx>=0.27.0`, `cryptography>=43.0.0`, `reportlab>=4.2.0`, `python-multipart>=0.0.9`. |

### Environment Variables
- **HexShield (`hexshield/`):** Currently defines **no `.env`, `.env.local`, or `.env.example` files**, and contains **zero** `process.env`, `os.environ`, or `os.getenv` references. All configuration (port `3001`, CORS origin list, scan timeouts) is currently hardcoded or stored in `localStorage`.
- **Parent Workspace Root (`c:\Users\asus\Downloads\New folder`):** Contains `.env.example` and `.env.local` declaring `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL` (values intentionally omitted). **These belong exclusively to the unrelated `skillswap-ai` project at the root and are not used by HexShield.**

### Incomplete Integrations, Bugs, and Technical Limitations (Verified in Code)
1. **SSRF Bypass Risks in `runLiveDefensiveScan` & FastAPI `main.py`:**
   - **Redirect Following:** `fetch(normalizedUrl, { redirect: "follow" })` in `scanner-engine.ts` (and `httpx.AsyncClient(follow_redirects=True)` in `backend/main.py`) automatically follows HTTP `301`/`302`/`307`/`308` redirects **without re-validating redirect target hostnames/IPs** against private/metadata ranges (classic SSRF via open redirect).
   - **Single-IP Lookup:** `dns.lookup(hostname)` in `scanner-engine.ts` (and `addr_info[0][4][0]` in `backend/engine/url_validator.py`) checks only the first returned IP, rather than resolving `{ all: true }` and rejecting if *any* A/AAAA record is private, and `fetch()` performs its own DNS resolution (TOCTOU / DNS rebinding risk).
2. **TLS & Port Mismatch on HTTP or Custom-Port Targets:**
   - `inspectTlsCertificate(hostname, 443)` always probes port `443` regardless of whether `normalizedUrl` specifies `http://` or a custom port, and runs concurrently even when the target scheme is `http://`.
3. **Header Quality vs. Presence Checking:**
   - `scanner-engine.ts` treats any non-empty `Content-Security-Policy` or `Strict-Transport-Security` value as passing (`headerPassed++`) without inspecting weak directives (e.g., `'unsafe-inline'`, `default-src *`, or `max-age=0`).
   - `set-cookie` fallback (`headersMap["set-cookie"] ? [headersMap["set-cookie"]] : []`) assumes a single string if `Headers.getSetCookie()` is unavailable; `parseSetCookieHeaders` does not inspect `Domain`, `Expires`/`Max-Age`, or `SameSite=None` without `Secure`.
4. **Missing ESLint Packages (`npm run lint` Broken):**
   - `hexshield/frontend/package.json` omits `eslint` and `eslint-config-next`, and `node_modules/eslint` is absent, causing `npm run lint` (`next lint`) to prompt interactively / fail in automation.
5. **Unwired Preferences & Unused Dependencies:**
   - `preferences.compactTelemetry` is defined in `types/security.ts` & `hexshield-context.tsx` but unused everywhere.
   - `preferences.reducedMotionOverride` is toggled in `/settings` and accepted as a prop by orphaned `HexShieldHeroCanvas.tsx`, so it has **zero effect** on active pages.
   - `framer-motion` is installed in `package.json` with zero imports; `three` / `@types/three` are used only in orphaned `HexShieldHeroCanvas.tsx`; `@hugeicons/*` is used only for fallback demo items in `BranchedMenu.jsx`.
6. **Orphaned & Palette-Mismatched Files:**
   - `HexShieldHeroCanvas.tsx` (unused, references undefined `.hex-grid-bg` CSS class and legacy `#05070A`/`#36D9FF`/`#E0231C` palette).
   - `LineSpiral.jsx` / `.css` / `.d.ts` (unused WebGL2 component; also duplicated in root `src/components/`).
   - `src/app/icon.svg` and `src/lib/pdf-export.ts` still render the legacy cyan/crimson theme (`#0A0E14`, `#36D9FF`, `#E0231C`) instead of the current `#080908` / `#C6F36B` palette.
7. **PDF Export Truncation & Omissions (`pdf-export.ts`):**
   - Each finding renders inside a fixed `74pt`-tall rounded box and explicitly truncates `descLines.slice(0, 2)` and `remLines.slice(0, 2)`, omitting `remediationSnippet`, `dns_details`, `cookies_detected`, `headers_detected`, and `technologies`.
8. **Demo vs. Live Category Structure Inconsistency:**
   - `DEMO_SCANS` stores category scores with empty `findings: []` arrays (putting findings only in top-level `scan.findings`), whereas live/simulated engine scans populate `categories[cat].findings` as well.
9. **Backend Disconnection & Unused Python Packages:**
   - `hexshield/backend` lists `cryptography` and `reportlab` in `requirements.txt`, defines `SSLDetails` and `HistoryItem` in `models/schemas.py`, and includes an empty `reports/` folder—none of which are implemented in `main.py` or wired to the frontend.
10. **Storage Quota & Auth Limitations:**
    - `localStorage` silently catches write failures on quota exhaustion, data cannot be shared across browsers/devices, and `/login`/`/register` provide no real security boundary.

---

## 6. Current Development Status

### Completed
- Complete Next.js 14 App Router UI across 12 routes + 404 page with cohesive dark graphite/lime architectural design system (`globals.css`, `tailwind.config.ts`, `Button.tsx`, `SecurityPrimitives.tsx`, `BranchedMenu`).
- End-to-end live passive scanning inside Next.js API routes (`POST /api/scan`, `POST /api/threat-check`) covering DNS, TLS certificates, HTTP headers, cookies, CORS, and basic tech fingerprinting.
- Deterministic simulated scan generator (`buildSimulatedScan`) and 3 rich baseline `DEMO_SCANS`.
- Interactive Dashboard (`Recharts` area chart, KPIs, lowest posture ranking), Scan History (search/filter/sort/2-scan delta diff), Detailed Report view (severity filter, copyable snippets, technical panels), Settings (profile, scan options, JSON export, reset), and client-side `jsPDF` export.
- **Verified Build/Type Status (`2026-12-04`):** `.\node_modules\.bin\tsc.cmd --noEmit` inside `hexshield/frontend` exited with code **`0`** (zero TypeScript errors). *(Note: `next build` was not re-run during this read-only audit, though `hexshield/frontend/.next` exists from `2026-11-30`; `npm run lint` could not complete because `eslint` is not installed.)*

### Partially Implemented
- **Python Backend (`hexshield/backend`):** Schema and SSRF validator exist; FastAPI scan covers only 4 headers; SSL, cookies, DNS, PDF (`reportlab`), and history storage are unimplemented and unconnected.
- **User Preferences:** `defaultMode`, `includeDnsChecks`, `includeCookieAudit`, `autoSaveHistory` work; `reducedMotionOverride` and `compactTelemetry` are partially modeled but unwired in UI.
- **Threat Intelligence:** Live DNS lookup works; advisories, IoC table, and prevalence stats are static sample data.
- **Header Security Auditing:** Detects missing headers cleanly, but does not audit directive strength (e.g., `'unsafe-inline'`, weak TLS ciphers/protocols, or `SameSite=None` nuances).

### Not Implemented
- Real database persistence (PostgreSQL / Supabase / SQLite / Prisma)
- Real authentication, session management, and multi-tenant authorization
- Backend PDF generation (`reportlab`), scheduled/continuous monitoring, and webhook/email alerting
- Live external threat intelligence feeds (e.g., CISA KEV / NVD / passive DNS)
- Automated unit, integration, or E2E test suite inside `hexshield/`

### Bugs & Technical Debt Summary
- Open-redirect SSRF & single-IP DNS validation gap in `scanner-engine.ts` (`fetch(..., { redirect: "follow" })`, `dns.lookup` single IP) and `backend/engine/url_validator.py`.
- Missing `eslint` / `eslint-config-next` devDependencies breaking `npm run lint`.
- Fake `420ms` stage progress timer on `/scanner` instead of real progress streaming.
- Orphaned `HexShieldHeroCanvas.tsx` (with missing `.hex-grid-bg` CSS class) and `LineSpiral.*`, plus unused `framer-motion`/`three`/`@hugeicons` dependencies and root `src/components/LineSpiral.*` bleed.
- Visual palette drift (`icon.svg` and `pdf-export.ts` still cyan/crimson `#36D9FF`/`#E0231C` instead of `#C6F36B`).

### Recommended Roadmap for Claude Code (Next Developer)
1. **P0 — Workspace & Security Hygiene:**
   - Clarify `HexShield` vs. `HexaShield` naming and whether `hexshield/` should become its own clean Git repository (separate from `skillswap-ai` and root `LineSpiral` bleed).
   - Harden `runLiveDefensiveScan` SSRF defenses: validate all resolved IPs (`dns.lookup(host, { all: true })`) and disable automatic `redirect: "follow"` in favor of manual `redirect: "manual"` hops that re-validate every `Location` URL + IP.
   - Install `eslint` + `eslint-config-next` (or configure linting cleanly) so `npm run lint` passes non-interactively.
   - Remove or wire orphaned components/dependencies (`HexShieldHeroCanvas.tsx`, `LineSpiral.*`, `framer-motion`, `three`, `@hugeicons/*`) and align `icon.svg` + `pdf-export.ts` colors with the `#080908` / `#C6F36B` palette.
2. **P1 — Backend Architecture Decision & Persistence:**
   - Decide whether to **deprecate `hexshield/backend/`** (keeping everything unified in TypeScript/Next.js) or **complete `hexshield/backend/`** and proxy `/api/scan` to it.
   - Replace `localStorage`-only history & mock auth with a real database (e.g., PostgreSQL + Prisma/Drizzle or Supabase) and real auth/session cookies.
3. **P2 — Detection Depth & Reporting Quality:**
   - Upgrade `scanner-engine.ts` to parse CSP directives (`unsafe-inline`, `unsafe-eval`, wildcards), HSTS `max-age` thresholds, TLS 1.0/1.1 deprecation checks, and `/.well-known/security.txt`.
   - Fix `pdf-export.ts` dynamic height wrapping and include `remediationSnippet`, DNS, cookies, and technology inventory; wire `compactTelemetry` and `reducedMotionOverride` across UI components.
4. **P3 — Live Threat Feeds & Test Coverage:**
   - Replace static sample `THREAT_ADVISORIES` with real CISA KEV / NVD ingestion (cached server-side).
   - Add Vitest unit tests (scoring, URL/SSRF validator, header/cookie parsers) and Playwright E2E tests.

---

## 7. Future Vision (Planned / Inferred Roadmap)

*Note: Items below distinguish explicit codebase hints from standard product evolution and are **not implemented today**.*

- **Explicitly Hinted in Existing Codebase:**
  - **CISA / External Advisory Feeds:** `ThreatAdvisory["sourceType"]` in `types/security.ts` already defines `"Curated Sample Feed" | "CISA Reference"`.
  - **Server-Side History & PDF Storage:** `hexshield/backend/models/schemas.py` defines `HistoryItem`, and `backend/requirements.txt` + `backend/reports/` anticipate server-generated `reportlab` PDFs and historical scan persistence.
  - **Compact Telemetry Mode:** `ScanPreferences.compactTelemetry` exists in `types/security.ts` and `hexshield-context.tsx` for high-density SOC views.
- **Intended Final Product Direction (Inferred):**
  - Continuous scheduled posture monitoring for portfolio domains with regression alerts (score drops, expiring TLS certs, policy drift).
  - Real authenticated organization workspaces, role-based access control, and shareable read-only compliance reports.
  - Deep passive inspection (multi-route header consistency, TLS cipher suite grading, SRI/third-party script auditing, CVE correlation against fingerprinted stacks, CI/CD CLI or webhook gate).

---

## 8. Quick Reference for Claude Code Sessions

- **Frontend Root:** `c:\Users\asus\Downloads\New folder\hexshield\frontend`
  - Dev server: `npm run dev` → runs `next dev -p 3001` (`http://localhost:3001`)
  - Typecheck: `npx tsc --noEmit` (currently passes with exit code `0`)
  - Build: `npm run build`
- **Backend Root (Currently Dormant):** `c:\Users\asus\Downloads\New folder\hexshield\backend`
  - Requires Python 3 + `pip install -r requirements.txt` (`python` is not currently installed on this Windows host)
  - Entrypoint: `uvicorn main:app --reload --port 8000`
- **Do Not Confuse With Root Workspace:** `c:\Users\asus\Downloads\New folder\package.json` (`skillswap-ai`) and root `src/` / `supabase/` / `.env.local` are an unrelated project sharing the same Downloads parent folder.
