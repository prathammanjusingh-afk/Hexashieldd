# HexaShield — Attack Surface Page Redesign Report

Date: 2025-12-04 · Route: `/assets` (Attack Surface Intelligence)

## What changed

The page was rebuilt from a repetitive card grid into a layered asset-intelligence workspace using the spec palette (`#080A0D`-family surfaces via existing tokens, `#32C5F4`/`#20D6A0`/`#F4B942`/`#FF647C`/`#A78BFA` accents).

### New components (`src/components/assets/`)

| File | Purpose |
|---|---|
| `AssetOverview.tsx` | 5 compact metric cards (Total / Monitored / Critical exposure / Unscanned / Posture), Recharts donut for risk distribution, environment exposure segmented bar, activity timeline. Also exports `assetType`, `assetEnv`, `RISK_COLORS`, `AssetTypeIcon`. |
| `AssetInventory.tsx` | Filter bar (search, type, environment, risk band, monitoring) + sort (risk/scan/name) + reset + **working grid/list toggle**. Grid = rich asset cards; list = dense table with per-row Report/Scan links. Live "N of M assets" count and empty state. |
| `AssetDetailPanel.tsx` | Slide-over inspector: posture ring, identity (type/env/project/owner/dates), exposure panel (internet-facing, monitoring, CT subscription, data classification), tags, action links. All exposure fields labeled simulated. |
| `AssetRelationshipMap.tsx` | Custom SVG topology: Internet-perimeter root → asset nodes → deterministic service children. **Pan (drag), zoom (wheel + buttons), node select with connection highlighting**, "Inspect asset →" deep-links into the detail panel. Labeled simulated topology. |

### Page (`app/assets/page.tsx`)

- Header: title/subtitle per spec + DEMO ENVIRONMENT badge, last-updated timestamp, working **Refresh** (re-fetches + spinner), **Export** (honest alert — not backend-wired), **Add Asset** (existing modal preserved).
- Layout order: metric strip → relationship map → inventory.
- Real derived data: risk scores via existing `assetRiskScore(asset, scans)`; scan/findings counts matched to scans by domain root; all demo data still flows through `listAssets()` service.

## Functionality preserved

- `listAssets` / `addAsset` service calls unchanged; add-asset modal + validation + demo-persistence note intact.
- Report/Scan links per asset intact (grid cards + table rows).
- Route, AppShell title/actions contract, auth context untouched.
- No new dependencies (recharts + lucide already installed).

## Verification

- `next lint`: clean (1 pre-existing warning in unused `HexShieldHeroCanvas`).
- `next build`: pass — `/assets` chunk 12.6 kB.
- Type fix during build: `Array.from(new Set(...))` for ES5 target.

## Limitations

- Asset "type"/"environment" are **derived heuristics** from tags/domain (Asset has no such fields) — documented, deterministic.
- Relationship map topology is generated, not discovered — labeled simulated.
- Export button alerts rather than generating a file (no export service exists for assets).
- Detail panel exposure/CT fields are illustrative demo data, clearly labeled.
- Not visually verified headlessly — worth a browser pass on the map interactions and panel slide-over.
