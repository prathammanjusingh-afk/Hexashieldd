# HexaShield — Premium Report Redesign Report

Date: 2025-12-04 · Route: `/report/[id]` · File: `src/app/report/[id]/page.tsx`

## What changed

The report was restructured from a flat stack of cards into a **numbered document workspace** — a single-scroll "assessment document" with sticky table of contents, section numbering, and document-grade section headers (`SecHead`: cyan section number + title + hairline rule).

### New document structure (top → bottom)

1. **Cover** — HexShield brand lockup, "SECURITY ASSESSMENT REPORT" eyebrow, domain headline, CONFIDENTIAL chip, 4-cell metadata grid (reference ID, assessment date, duration, risk classification), mode-aware provenance line ("Live scan telemetry" vs "Simulated demonstration scan").
2. **§01 Executive summary** — data-driven narrative built from `scan.summary`/`scan.findings` (score, grade, risk classification, severity counts, conditional prioritization sentence), 5-cell severity count strip, "Findings by category" distribution bars computed from real findings.
3. **§02 Scope & methodology** — scope (target, assessment type, checks executed, data source) + methodology/limitations (passive-only, no exploitation, single-origin coverage, point-in-time). Explicit simulated-data disclosure for `scan_mode === "simulated"`.
4. **§03 Security posture & risk** — existing header card retained (ScoreRing, severity counts, per-category score bars).
5. **§04 Vulnerability findings** — existing finding cards retained, now with **reference chips** (CVE/CWE/OWASP from `finding.references`) and severity filter preserved.
6. **§05 Technical appendix** — existing TLS/DNS/headers/cookies/stack grid retained.
7. **§06 Remediation roadmap** — NEW: findings grouped by severity with timeframe labels (Immediate 0–7d / Short term 1–4w / Medium term 1–3m / Long term), each row shows finding ID, title, remediation text, and honest "Open · verify after fix" status — no false closure claims.
8. **§07 Conclusion & metadata** — NEW: closing narrative + report metadata grid (ID, generated date, mode, checks passed) + end-of-report line.

### Viewer chrome

- **Sticky TOC sidebar** (xl+): numbered anchor links to all 8 sections + persistent "DEMONSTRATION DATA" warning card.
- All sections use `scroll-mt-24` for clean anchor jumps under the sticky header.
- AppShell header unchanged: Back link + **Export PDF** (`exportScanReportPdf`) preserved.

## Data accuracy

- Every number traces to `scan.*` fields — no invented metrics.
- Simulated scans carry disclosure in cover, scope section, TOC card, and footer.
- Roadmap statuses are uniformly "Open · verify after fix" — consistent with no verification data existing.

## Preserved functionality

PDF export, severity filter, copy-snippet buttons, all technical telemetry sections, not-found/loading states, auth shell, transitions.

## Verification

- `next lint`: clean (1 pre-existing warning).
- `next build`: pass.

## Limitations (honest)

- **PDF export unchanged** — `pdf-export.ts` still renders its own simplified layout, NOT this document design. Upgrading jsPDF output to match (cover page, sections, charts-as-tables) is a separate task; current export remains functional but visually simpler than the on-screen report.
- No true pagination — it's a continuous scroll document, not fixed pages (per "adapt dynamically" allowance).
- No print-specific CSS (`@media print`) added; browser print will include app chrome.
- TOC has no scroll-spy highlighting.
- Findings keep the existing card layout — per-finding "distinct visual treatments" by severity are limited to the existing `SeverityBadge` colors.
- Report history is the existing `/history` route — not embedded in the viewer.
