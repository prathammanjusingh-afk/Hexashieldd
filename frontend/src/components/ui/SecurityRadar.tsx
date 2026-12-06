"use client";

import React from "react";
import { useReducedMotion } from "framer-motion";
import { Severity } from "@/types/security";
import { cn } from "@/lib/utils";

export interface RadarNode {
  id: string;
  label: string;
  /** Worst finding severity for this target — drives node color. */
  severity: Severity;
  /** Optional secondary line shown in the hover title. */
  detail?: string;
}

const SEVERITY_COLOR: Record<Severity, string> = {
  CRITICAL: "#E87570",
  HIGH: "#E87570",
  MEDIUM: "#E9AE55",
  LOW: "#9AA5AE",
  INFO: "#68747E",
};

/** Deterministic string hash → stable node placement per target. */
function hashPlacement(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const angle = (h % 360) * (Math.PI / 180);
  const radius = 0.34 + ((h >> 9) % 100) / 100 * 0.52; // 34%–86% of max radius
  return { angle, radius };
}

/**
 * Security radar — concentric range rings, a rotating silver sweep and
 * interactive nodes positioned deterministically from real scan data.
 * Pure SVG rings + one CSS-rotated conic sweep; no canvas, no WebGL.
 */
export function SecurityRadar({
  nodes,
  size = 220,
  className,
}: {
  nodes: RadarNode[];
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const c = size / 2;
  const maxR = c - 14;

  return (
    <div
      className={cn("relative mx-auto", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Security radar showing ${nodes.length} tracked targets`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {/* range rings */}
        {[0.33, 0.66, 1].map((f) => (
          <circle
            key={f}
            cx={c}
            cy={c}
            r={maxR * f}
            fill="none"
            stroke="#29323A"
            strokeWidth="1"
          />
        ))}
        {/* crosshair */}
        <line x1={c} y1={c - maxR} x2={c} y2={c + maxR} stroke="#1d1d1d" strokeWidth="1" />
        <line x1={c - maxR} y1={c} x2={c + maxR} y2={c} stroke="#1d1d1d" strokeWidth="1" />

        {/* threat nodes — real scan targets */}
        {nodes.slice(0, 12).map((n) => {
          const { angle, radius } = hashPlacement(n.id);
          const x = c + Math.cos(angle) * maxR * radius;
          const y = c + Math.sin(angle) * maxR * radius;
          const color = SEVERITY_COLOR[n.severity] ?? "#68747E";
          return (
            <g key={n.id}>
              <circle cx={x} cy={y} r="7" fill={color} opacity="0.14" className="hr-node-ping" />
              <circle cx={x} cy={y} r="3" fill={color} className="hr-node">
                <title>{`${n.label}${n.detail ? ` — ${n.detail}` : ""}`}</title>
              </circle>
            </g>
          );
        })}

        {/* center core */}
        <circle cx={c} cy={c} r="4" fill="none" stroke="#9AA5AE" strokeWidth="1" opacity="0.8" />
        <circle cx={c} cy={c} r="1.6" fill="#F1F4F6" />
      </svg>

      {/* Rotating sweep — conic wedge clipped to the disc. Skipped entirely
          for reduced-motion (static rings remain). */}
      {!reduce && (
        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
          <div
            className="absolute inset-0"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(255,255,255,0.16) 0deg, rgba(255,255,255,0.05) 24deg, transparent 64deg)",
              animation: "hr-sweep-rot 3.8s linear infinite",
            }}
          />
          {/* bright leading edge */}
          <div
            className="absolute left-1/2 top-0 bottom-0 w-px origin-center"
            style={{
              background: "linear-gradient(to bottom, transparent, rgba(255,255,255,0.65) 30%, rgba(255,255,255,0.65) 70%, transparent)",
              animation: "hr-sweep-rot 3.8s linear infinite",
            }}
          />
        </div>
      )}
    </div>
  );
}
