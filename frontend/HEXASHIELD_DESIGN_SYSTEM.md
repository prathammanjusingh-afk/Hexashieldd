# HexaShield Design System

Hybrid editorial-enterprise + security-operations identity. Implemented via CSS variables (`src/app/globals.css`), Tailwind config, `next/font` in `src/app/layout.tsx`, and hardcoded tokens across `src/`.

## Colour tokens

| Role | Token | Value |
|---|---|---|
| Background | `--bg-primary` / page bg | `#080A0C` |
| Secondary bg / sidebar | `--bg-secondary` | `#0D1115` |
| Surface / panels | `--bg-card` | `#12171C` |
| Elevated / hover | `--bg-elevated` | `#181F25` |
| Border | `--border-color` | `#29323A` |
| Subtle border / dividers | — | `#20282E` |
| Primary text | `--text-primary` | `#F1F4F6` |
| Secondary text | `--text-secondary` | `#9AA5AE` |
| Muted text | `--text-muted` | `#68747E` / `#55616B` (dim) |
| **Primary accent (brand)** | `--accent-amber` | `#E9AE55` (hover `#F2BF73`, muted `rgba(233,174,85,.12)`) |
| Success / verified | `--accent-success` | `#43BE91` |
| Critical | `--accent-danger` | `#E87570` |
| Information / technical | `--accent-cyan` | `#51B9D6` |
| AI features | — | `#9D91DB` (violet, sparing) |
| Warning | `--accent-warn` | `#E9AE55` |

**Accent rules**: amber = active nav, important actions, selected states; emerald = verified/secure; coral = critical; cyan = informational/technical data; violet only for AI surfaces. No purple-blue gradients, no glow-everything.

## Typography

| Family | CSS var | Usage |
|---|---|---|
| Space Grotesk | `--font-display` (`font-display`) | Hero headings, page/section titles, display numbers |
| Inter* | `--font-sans` (`font-sans`, body default) | Body, nav, buttons, tables, forms |
| IBM Plex Mono | `--font-mono` (`font-mono`) | CVEs, URLs, IPs, logs, timestamps, code, metadata |

\* Spec asked for Geist Sans — unavailable in this Next.js version's `next/font/google` list; Inter retained as the neutral sans (closest system-equivalent). IBM Plex Mono replaced JetBrains Mono successfully.

Scale: hero 56–68px · page headings 34–42px · section 22–26px · panel 16–19px · body 14–16px · supporting 13–14px · technical labels 11–12px. Mono labels use `uppercase tracking-[0.14em–0.3em]` at 9–11px.

## Component conventions

- Panels: `rounded-[10px] border border-[#29323A] bg-[#12171C]`, inner surfaces `#0D1115`/`#181F25`.
- Active nav: amber left-edge bar + amber icon (`Sidebar.tsx`).
- Buttons (`ui/Button.tsx`): primary = silver fill `#F1F4F6`/`#080A0C`; secondary/outlined = graphite; danger = coral outline.
- Severity mapping: CRITICAL `#E87570` · HIGH `#F1F4F6`/`#E9AE55` · MEDIUM `#E9AE55` · LOW `#9AA5AE`.
- Demo data always carries `DemoTag` or explicit "simulated" copy.
