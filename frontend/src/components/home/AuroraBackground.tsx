"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Midnight Aurora backdrop — layered CSS-only environment:
 * deep navy base, drifting aurora light formations, perspective grid,
 * floating particles and a soft vignette. No WebGL, no images.
 * Render inside a `relative overflow-hidden` parent.
 */
export function AuroraBackground({ className }: { className?: string }) {
  return (
    <div
      className={cn("absolute inset-0 overflow-hidden pointer-events-none", className)}
      aria-hidden="true"
    >
      {/* deep navy base + vertical atmosphere */}
      <div className="absolute inset-0 aur-base" />

      {/* aurora formations — large soft radial light masses drifting */}
      <div className="aur-blob aur-blob-1" />
      <div className="aur-blob aur-blob-2" />
      <div className="aur-blob aur-blob-3" />
      <div className="aur-blob aur-blob-4" />

      {/* cyan + violet accent glows pinned to edges */}
      <div className="aur-glow aur-glow-cyan" />
      <div className="aur-glow aur-glow-violet" />
      <div className="aur-glow aur-glow-blue" />

      {/* perspective floor grid */}
      <div className="aur-grid" />

      {/* floating particles — deterministic positions */}
      <div className="aur-particles">
        {AURORA_PARTICLES.map((p, i) => (
          <span
            key={i}
            className="aur-p"
            style={
              {
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: p.s,
                height: p.s,
                animationDuration: `${p.d}s`,
                animationDelay: `${p.dl}s`,
                "--dx": `${p.dx}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* distant network nodes — faint, twinkling */}
      <svg className="aur-nodes" viewBox="0 0 100 100" preserveAspectRatio="none">
        {AURORA_NODES.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} className="aur-node" style={{ animationDelay: `${i * 0.7}s` }} />
        ))}
      </svg>

      {/* vignette — keeps edges cinematic */}
      <div className="aur-vignette" />
    </div>
  );
}

const AURORA_PARTICLES = [
  { x: 8, y: 22, s: 2, d: 7.5, dl: 0.2, dx: -10 },
  { x: 16, y: 64, s: 1.5, d: 9.0, dl: 1.1, dx: 6 },
  { x: 24, y: 38, s: 1, d: 6.4, dl: 2.0, dx: -4 },
  { x: 33, y: 78, s: 2, d: 8.2, dl: 0.6, dx: 9 },
  { x: 41, y: 15, s: 1.5, d: 7.0, dl: 1.6, dx: -7 },
  { x: 52, y: 55, s: 1, d: 8.8, dl: 0.9, dx: 5 },
  { x: 60, y: 30, s: 2, d: 6.8, dl: 2.4, dx: -9 },
  { x: 68, y: 70, s: 1.5, d: 7.8, dl: 1.3, dx: 7 },
  { x: 76, y: 20, s: 1, d: 9.4, dl: 0.4, dx: -5 },
  { x: 84, y: 48, s: 2, d: 7.2, dl: 2.1, dx: 8 },
  { x: 91, y: 74, s: 1.5, d: 8.5, dl: 1.8, dx: -6 },
  { x: 12, y: 88, s: 1, d: 6.2, dl: 3.0, dx: 4 },
  { x: 46, y: 90, s: 1.5, d: 8.0, dl: 0.8, dx: -8 },
  { x: 57, y: 10, s: 1, d: 7.4, dl: 1.5, dx: 6 },
  { x: 72, y: 88, s: 2, d: 9.2, dl: 2.8, dx: -4 },
  { x: 95, y: 30, s: 1, d: 6.6, dl: 0.1, dx: 5 },
];

const AURORA_NODES: [number, number, number][] = [
  [12, 30, 0.5], [22, 58, 0.35], [31, 24, 0.4], [44, 66, 0.3],
  [55, 42, 0.45], [63, 74, 0.3], [71, 22, 0.4], [82, 52, 0.35],
  [88, 80, 0.4], [18, 82, 0.3], [50, 88, 0.35], [93, 14, 0.4],
];
