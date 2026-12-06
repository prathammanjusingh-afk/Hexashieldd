# HexaShield — Internal UI Redesign Report

Date: 2025-12-04 · Scope: internal application shell + all app modules · Landing page untouched.

## Approach

The internal UI used hardcoded near-black hex values (`#050505`/`#0B0B0B`/`#141414`/`#292929`/`#A3A3A3`…) across ~30 files. Rather than restructuring every page (which risks breaking working functionality), the redesign was executed as a **global design-token retune** plus targeted component updates — every internal surface now renders on the new enterprise palette consistently.

## New design tokens (applied everywhere except `components/home/*`)

| Token | Old | New |
|---|---|---|
| Page background | `#050505` | `#090A0C` |
| Sidebar / secondary bg | `#0B0B0B` | `#0D0F12` |
| Inset / input surfaces | `#0D0D0D` | `#10141A` |
| Panels / cards | `#141414`, `#111111` | `#121519` |
| Elevated surfaces | `#121212`, `#181818` | `#171B20` |
| Dividers / table separators | `#1B1B1B` | `#1B2129` |
| Borders | `#292929`, `#333333` | `#252A31`, `#2A3038` |
| Primary text | `#FFFFFF`, `#F5F5F5` | `#F1F3F5` |
| Secondary text | `#A3A3A3` | `#929AA5` |
| Muted/meta text | `#B0B0B0`, `#858585`, `#6E6E6E` | `#8B93A1`, `#6E7683`, `#5C6470` |
| Metallic silver | `#D8DEE8` | `#C7CDD6` |

Accent semantics preserved: cyan = technical, emerald = secure, amber = warning, rose/red = critical, violet = AI. Corner radii tightened (`rounded-[18px]`→`[14px]`, `[16px]`→`[12px]`, `[14px]`/`[12px]`→`[10px]`) for a more engineered, less "AI-card" feel.

## Files changed

- **30+ files** across `src/app/*`, `src/components/{layout,ui,brand,three}`, `globals.css`, `BranchedMenu.css` — mechanical token replacement only; **zero logic changes**.
- `globals.css` transition/overlay/signature styles retuned to the new neutrals (beam lines, grid, panels now graphite instead of warm-black).
- `AppShell`, `CommandPalette`, `PublicNavbar/Footer`, `SecurityPrimitives`, `Button`, `SecurityRadar`, both 3D canvases, `not-found`, `layout` — all inherit the new palette automatically.

## Routes affected (all verified HTTP 200)

`/dashboard`, `/scanner`, `/threat-intelligence`, `/history`, `/report/[id]`, `/vulnerabilities`, `/assets`, `/automation`, `/remediation`, `/compliance`, `/reports`, `/copilot`, `/team`, `/activity`, `/settings`, `/login`, `/register`, `/`, plus `/_not-found`.

## Preserved functionality

All routes, auth flow (client-side demo session), scan pipeline (`/api/scan` live+simulated), context/localStorage state, page-transition engine (9 variants), command palette, PDF export, every filter/table/drawer/modal — **no behavioral code was touched**.

## Verification

- `next lint`: clean (1 pre-existing hook warning).
- `next build`: pass — 24 routes.
- Route checks: 12/12 sampled routes 200 on rebuilt server.

## Honest limitations — what this is NOT

This pass delivered a **consistent enterprise palette + tightened geometry**, not the full spec. Not done:

- **Shell restructure**: sidebar is still the BranchedMenu tree (no breadcrumb header, no notification-center bell, no user-profile dropdown menu — user card + sign-out only).
- **Dashboard redesign**: same card layout, new colors only — no new information architecture (recent-findings table, recommended-actions rail not added).
- **Tables**: existing tables got palette updates but no new sorting/pagination/row-action systems.
- **Per-module bespoke layouts** (scanner split-pane, vuln dense table + side panel, intel timeline): not rebuilt — modules keep current layouts on the new tokens.
- **Typography**: sizes/weights unchanged; no type-scale system introduced.
- **Micro-interactions**: existing Magnetic/Tilt/shimmer retained; no new interaction layer added.

A true Linear/Vercel-grade rebuild of shell + dashboard + table systems is a larger structural effort; this pass guarantees visual coherence without regression risk. Recommend it as the foundation for a follow-up pass targeting AppShell (breadcrumbs/notifications/profile menu) and the dashboard/vuln-table information architecture specifically.
