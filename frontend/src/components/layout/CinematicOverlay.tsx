"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import type { DeviceTier } from "@/lib/device-tier";
import type { TransitionVariant } from "@/lib/transition-variants";

// WebGL portal is code-split — three.js only downloads on high-tier devices
// at the moment a transition actually runs.
const Portal3D = dynamic(
  () => import("./Portal3D").then((m) => m.Portal3D),
  { ssr: false }
);

/**
 * Fixed cinematic overlay driven entirely by CSS keyframes on a single
 * 3.6s timeline (see globals.css `.hc-*` rules). Mounted once per route
 * change and unmounted by PageTransition when the sequence ends.
 *
 * Phases (of 3.6s):
 *  0.00–0.70  atmosphere dims, vignette deepens
 *  0.65–1.60  chrome portal assembles + counter-rotating rings
 *  1.60–2.30  scan band + technical grid + volumetric light
 *  2.30–3.00  portal expands and dissolves into darkness
 */

const PARTICLES = [
  { x: 18, y: 26, s: 2, d: 3.4, dl: 0.0, dx: -6 },
  { x: 30, y: 68, s: 1.5, d: 4.2, dl: 0.4, dx: 5 },
  { x: 44, y: 18, s: 1, d: 3.0, dl: 0.9, dx: -3 },
  { x: 58, y: 80, s: 2, d: 3.7, dl: 0.2, dx: 7 },
  { x: 66, y: 24, s: 1.5, d: 4.5, dl: 0.7, dx: -8 },
  { x: 76, y: 55, s: 1, d: 3.2, dl: 1.1, dx: 4 },
  { x: 84, y: 32, s: 2, d: 3.9, dl: 0.5, dx: -5 },
  { x: 24, y: 48, s: 1, d: 3.5, dl: 1.3, dx: 6 },
  { x: 50, y: 90, s: 1.5, d: 4.1, dl: 0.8, dx: -4 },
  { x: 88, y: 74, s: 1, d: 2.9, dl: 1.5, dx: 8 },
  { x: 12, y: 62, s: 1.5, d: 3.8, dl: 0.3, dx: -7 },
  { x: 70, y: 12, s: 1, d: 3.3, dl: 1.0, dx: 3 },
  { x: 38, y: 42, s: 1, d: 4.3, dl: 1.6, dx: -2 },
  { x: 92, y: 46, s: 1.5, d: 3.1, dl: 0.6, dx: 5 },
];

const PARTICLE_COUNT: Record<DeviceTier, number> = {
  high: PARTICLES.length,
  medium: 8,
  low: 4,
};

export function CinematicOverlay({
  tier = "medium",
  variant = "default",
  ms = 1500,
}: {
  tier?: DeviceTier;
  variant?: TransitionVariant;
  ms?: number;
}) {
  const [threeReady, setThreeReady] = useState(false);
  const [threeFailed, setThreeFailed] = useState(false);
  const particles = PARTICLES.slice(0, PARTICLE_COUNT[tier]);
  const use3D = tier === "high" && !threeFailed;

  // Per-variant layer composition — every one-shot animation is scaled
  // by --hcd (set to the variant's overlay duration) so percentage-based
  // keyframes compress/stretch automatically.
  const showPortal = variant === "default";
  const showParticles = variant === "default" || variant === "network";
  const showGrid =
    variant === "default" || variant === "command" || variant === "config";
  const showScanband =
    variant !== "archive" && variant !== "config" && variant !== "network";

  return (
    <div
      className={`fixed inset-0 z-[80] pointer-events-none overflow-hidden hc-v-${variant}`}
      style={{ "--hcd": `${ms}ms` } as React.CSSProperties}
      aria-hidden="true"
    >
      {/* Phase 1 — atmosphere dims behind the departing page */}
      <div className="hc-dim" />
      <div className="hc-atmo" />

      {/* Route signature — the distinctive per-page animation */}
      <SignatureLayer variant={variant} />

      {/* Ambient particles — default portal + threat network only */}
      {showParticles && (
        <>
          <div className="hc-light" />
          <div className="hc-particles">
            {particles.map((p, i) => (
              <span
                key={i}
                className="hc-p"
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
        </>
      )}

      {/* Chrome portal — the default cinematic signature (landing/about/
          features). SVG base always renders as fallback; upgraded to a
          real WebGL portal on high-tier devices once ready. */}
      {showPortal && (
      <div className="hc-portal-wrap">
        <div className="hc-portal">
          {/* soft halo behind the assembly — cheap radial light, no SVG filter */}
          <div className="hc-portal-halo" />
          <svg
            viewBox="0 0 400 400"
            className="w-full h-full"
            fill="none"
            style={{
              opacity: threeReady ? 0 : 1,
              transition: "opacity 450ms ease",
            }}
          >
            <defs>
              <linearGradient id="hcChrome" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3f3f3f" />
                <stop offset="22%" stopColor="#cfcfcf" />
                <stop offset="48%" stopColor="#f5f5f5" />
                <stop offset="72%" stopColor="#7a7a7a" />
                <stop offset="100%" stopColor="#2c2c2c" />
              </linearGradient>
              <linearGradient id="hcTitan" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4a4a4a" />
                <stop offset="50%" stopColor="#9a9a9a" />
                <stop offset="100%" stopColor="#29323A" />
              </linearGradient>
              <radialGradient id="hcCoreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F1F4F6" stopOpacity="0.85" />
                <stop offset="55%" stopColor="#9AA5AE" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#F1F4F6" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Outer chrome rim + tick marks — slow counter-clockwise */}
            <g
              className="hc-spin-a"
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            >
              <circle
                cx="200"
                cy="200"
                r="188"
                stroke="url(#hcChrome)"
                strokeWidth="1.4"
                opacity="0.9"
              />
              <circle
                cx="200"
                cy="200"
                r="188"
                stroke="#F1F4F6"
                strokeWidth="3"
                strokeDasharray="1.5 16"
                opacity="0.45"
              />
              {/* secondary specular arc, offset phase */}
              <circle
                cx="200"
                cy="200"
                r="184"
                stroke="#F1F4F6"
                strokeWidth="1"
                strokeDasharray="46 1125"
                strokeLinecap="round"
                opacity="0.5"
              />
              <circle cx="200" cy="14" r="2.6" fill="#F1F4F6" />
            </g>

            {/* Brushed titanium band — wide, slow clockwise, with machined
                texture lines and a soft inner shadow for depth */}
            <g
              className="hc-spin-b"
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            >
              <circle
                cx="200"
                cy="200"
                r="156"
                stroke="url(#hcTitan)"
                strokeWidth="11"
                opacity="0.6"
              />
              {/* concentric brush marks */}
              {[148, 152, 160, 164].map((r) => (
                <circle
                  key={r}
                  cx="200"
                  cy="200"
                  r={r}
                  stroke="#0D1115"
                  strokeWidth="0.6"
                  opacity="0.28"
                />
              ))}
              <circle
                cx="200"
                cy="200"
                r="161.5"
                stroke="#080A0C"
                strokeWidth="2.5"
                opacity="0.55"
              />
              <circle
                cx="200"
                cy="200"
                r="150.5"
                stroke="#D8D8D8"
                strokeWidth="0.8"
                opacity="0.5"
              />
            </g>

            {/* Tilted orbital ellipse — sells 3D depth, counter-rotates.
                Outer <g> holds the static tilt; inner <g> rotates so the
                CSS transform animation never fights the tilt. */}
            <g
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                transform: "rotate(-18deg) scaleY(0.42)",
              }}
            >
              <g
                className="hc-spin-e"
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "center",
                }}
              >
                <ellipse
                  cx="200"
                  cy="200"
                  rx="176"
                  ry="176"
                  stroke="url(#hcChrome)"
                  strokeWidth="0.8"
                  opacity="0.4"
                />
                <circle cx="200" cy="24" r="2" fill="#9AA5AE" />
              </g>
            </g>

            {/* Mid chrome ring with sweeping arc highlight */}
            <g
              className="hc-spin-c"
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            >
              <circle
                cx="200"
                cy="200"
                r="122"
                stroke="url(#hcChrome)"
                strokeWidth="0.9"
                opacity="0.75"
              />
              <circle
                cx="200"
                cy="200"
                r="122"
                stroke="#F1F4F6"
                strokeWidth="1.4"
                strokeDasharray="70 697"
                strokeLinecap="round"
                opacity="0.9"
              />
              <circle
                cx="200"
                cy="200"
                r="112"
                stroke="#F1F4F6"
                strokeWidth="0.5"
                strokeDasharray="26 678"
                strokeLinecap="round"
                opacity="0.4"
              />
              <circle cx="200" cy="84" r="2" fill="#E2E2E2" />
            </g>

            {/* Inner precision ring — fine dashes */}
            <g
              className="hc-spin-d"
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            >
              <circle
                cx="200"
                cy="200"
                r="92"
                stroke="#8A8A8A"
                strokeWidth="0.7"
                strokeDasharray="3 9"
                opacity="0.8"
              />
              <circle
                cx="200"
                cy="200"
                r="80"
                stroke="#9AA5AE"
                strokeWidth="0.6"
                opacity="0.5"
              />
            </g>

            {/* Core — restrained luminous point, no neon */}
            <circle cx="200" cy="200" r="52" fill="url(#hcCoreGlow)" />
            <circle
              cx="200"
              cy="200"
              r="30"
              stroke="#E2E2E2"
              strokeWidth="1"
              opacity="0.8"
            />
            <circle cx="200" cy="200" r="2.5" fill="#F1F4F6" />
          </svg>
          {/* rotating specular sheen masked to the ring band — skipped on
              low-tier devices to save a masked composite layer */}
          {tier !== "low" && <div className="hc-sheen" />}
          {use3D && (
            <Portal3D
              onReady={() => setThreeReady(true)}
              onFail={() => setThreeFailed(true)}
            />
          )}
        </div>
      </div>
      )}

      {/* Technical grid — command/config/default variants */}
      {showGrid && <div className="hc-gridfx" />}

      {/* Horizontal scan band — most variants except archive/config/network */}
      {showScanband && (
        <div className="hc-scanband">
          <div className="hc-flare" />
          <div className="hc-beamline" />
        </div>
      )}
    </div>
  );
}

/**
 * Route-specific signature layer. All elements animate on the shared
 * --hcd clock (percentage keyframes in globals.css), so each variant
 * compresses/stretch to its own duration automatically.
 */
function SignatureLayer({ variant }: { variant: TransitionVariant }) {
  switch (variant) {
    case "command":
      // Command center: grid ignites + three panels assemble + cyan sweep
      return (
        <div className="hc-sig-cmd">
          {[0, 1, 2].map((i) => (
            <div key={i} className="hc-cmd-panel" style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
      );
    case "scan":
      // Security scan: expanding range rings + sweep line
      return (
        <div className="hc-sig-scan">
          {[0, 1, 2].map((i) => (
            <div key={i} className="hc-scan-ring" style={{ "--i": i } as React.CSSProperties} />
          ))}
          <div className="hc-scan-line" />
        </div>
      );
    case "network":
      // Threat network: nodes pop in, edges draw between them
      return <ThreatNetworkSig />;
    case "archive":
      // Digital archive: horizontal timeline lines + sequential ticks
      return (
        <div className="hc-sig-archive">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="hc-arc-line" style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
      );
    case "config":
      // System configuration: technical columns slide into place
      return (
        <div className="hc-sig-config">
          {[0, 1, 2].map((i) => (
            <div key={i} className="hc-cfg-col" style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
      );
    case "access":
      // Secure access: shield outline draws + inner scan line
      return <AccessShieldSig />;
    case "identity":
      // Identity init: circular security frame assembles
      return <IdentityFrameSig />;
    case "report":
      // Threat report: severity bar + header sweep
      return <ReportSig />;
    default:
      return null;
  }
}

/** Threat intelligence — nodes appear progressively, edges draw across. */
function ThreatNetworkSig() {
  const nodes = [
    { x: 30, y: 38 }, { x: 52, y: 26 }, { x: 70, y: 44 },
    { x: 44, y: 60 }, { x: 64, y: 68 }, { x: 26, y: 66 },
  ];
  const edges: [number, number][] = [
    [0, 1], [1, 2], [0, 3], [3, 4], [2, 4], [0, 5], [3, 5], [4, 5],
  ];
  return (
    <svg
      className="hc-sig-network"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
    >
      {edges.map(([a, b], i) => (
        <line
          key={`e${i}`}
          x1={nodes[a].x} y1={nodes[a].y}
          x2={nodes[b].x} y2={nodes[b].y}
          className="hc-net-edge"
          style={{ animationDelay: `calc(var(--hcd, 1500ms) * ${0.18 + i * 0.045})` } as React.CSSProperties}
        />
      ))}
      {nodes.map((n, i) => (
        <circle
          key={`n${i}`}
          cx={n.x} cy={n.y} r="1.6"
          className="hc-net-node"
          style={{ animationDelay: `calc(var(--hcd, 1500ms) * ${0.14 + i * 0.07})` } as React.CSSProperties}
        />
      ))}
    </svg>
  );
}

/** Login — metallic shield outline draws itself, inner scan passes. */
function AccessShieldSig() {
  return (
    <div className="hc-sig-access">
      <svg viewBox="0 0 100 100" className="w-[min(52vmin,420px)] h-auto" fill="none" aria-hidden="true">
        <path
          d="M50 8 L84 22 V50 C84 68 69 82 50 92 C31 82 16 68 16 50 V22 Z"
          className="hc-shield-path"
        />
        <path
          d="M50 20 L72 30 V49 C72 62 61 73 50 81 C39 73 28 62 28 49 V30 Z"
          className="hc-shield-path hc-shield-inner"
        />
      </svg>
      <div className="hc-access-scan" />
    </div>
  );
}

/** Register — circular security frame assembles from arcs. */
function IdentityFrameSig() {
  return (
    <div className="hc-sig-identity">
      <svg viewBox="0 0 100 100" className="w-[min(46vmin,380px)] h-auto" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="42" className="hc-id-ring hc-id-ring-1" />
        <circle cx="50" cy="50" r="34" className="hc-id-ring hc-id-ring-2" />
        <circle cx="50" cy="50" r="4" className="hc-id-core" />
      </svg>
    </div>
  );
}

/** Report — thin severity bar illuminates + horizontal sweep. */
function ReportSig() {
  return (
    <div className="hc-sig-report">
      <div className="hc-report-bar" />
      <div className="hc-report-dot" />
      <div className="hc-report-sweep" />
    </div>
  );
}
