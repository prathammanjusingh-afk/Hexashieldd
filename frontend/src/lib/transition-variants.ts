/**
 * Route → cinematic transition identity.
 *
 * Each major surface gets a distinct visual signature in the overlay
 * (see CinematicOverlay + `.hc-v-*` rules in globals.css) and its own
 * timing budget. Standard routes run ~1.2s; the landing/default portal
 * keeps the fuller ~1.6s cinematic.
 */

export type TransitionVariant =
  | "default"   // chrome portal — landing, about, features
  | "command"   // dashboard — command center grid + cyan sweep
  | "scan"      // scanner — expanding scan ring + beam
  | "network"   // threat intel — nodes draw + connecting lines
  | "archive"   // history / resources — timeline lines, sequential reveal
  | "config"    // settings — technical grid + sliding panels
  | "access"    // login — shield outline draw + auth scan
  | "identity"  // register — circular security frame assembly
  | "report";   // report detail — header sweep + severity reveal

export interface TransitionTiming {
  /** Total overlay sequence duration (ms). */
  overlayMs: number;
  /**
   * Fraction of the overlay at which the incoming page mounts
   * (portal dissolve / signature peak). The exit animation is sized so
   * AnimatePresence mode="wait" releases the new page at this point.
   */
  mountFrac: number;
  /** Incoming page depth-reveal duration (s). */
  enterS: number;
  /** How long input stays shielded (ms). */
  shieldMs: number;
}

export const TRANSITION_TIMING: Record<TransitionVariant, TransitionTiming> = {
  default:  { overlayMs: 1600, mountFrac: 0.62, enterS: 0.8,  shieldMs: 1500 },
  command:  { overlayMs: 1300, mountFrac: 0.60, enterS: 0.7,  shieldMs: 1100 },
  scan:     { overlayMs: 1400, mountFrac: 0.58, enterS: 0.7,  shieldMs: 1200 },
  network:  { overlayMs: 1500, mountFrac: 0.62, enterS: 0.75, shieldMs: 1300 },
  archive:  { overlayMs: 1200, mountFrac: 0.60, enterS: 0.65, shieldMs: 1000 },
  config:   { overlayMs: 1200, mountFrac: 0.58, enterS: 0.65, shieldMs: 1000 },
  access:   { overlayMs: 1300, mountFrac: 0.60, enterS: 0.7,  shieldMs: 1100 },
  identity: { overlayMs: 1400, mountFrac: 0.60, enterS: 0.7,  shieldMs: 1200 },
  report:   { overlayMs: 1100, mountFrac: 0.55, enterS: 0.6,  shieldMs: 900 },
};

export function getTransitionVariant(pathname: string): TransitionVariant {
  if (pathname === "/dashboard") return "command";
  if (pathname.startsWith("/scanner")) return "scan";
  if (pathname.startsWith("/threat-intelligence")) return "network";
  if (pathname.startsWith("/history")) return "archive";
  if (pathname.startsWith("/settings")) return "config";
  if (pathname.startsWith("/login")) return "access";
  if (pathname.startsWith("/register")) return "identity";
  if (pathname.startsWith("/report")) return "report";
  if (pathname.startsWith("/vulnerabilities")) return "archive";
  if (pathname.startsWith("/assets")) return "network";
  if (pathname.startsWith("/copilot")) return "identity";
  if (pathname.startsWith("/automation")) return "config";
  if (pathname.startsWith("/remediation")) return "config";
  if (pathname.startsWith("/compliance")) return "config";
  if (pathname.startsWith("/reports")) return "archive";
  if (pathname.startsWith("/team")) return "command";
  if (pathname.startsWith("/activity")) return "archive";
  if (pathname.startsWith("/resources")) return "archive";
  return "default";
}
