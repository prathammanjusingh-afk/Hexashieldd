/**
 * Adaptive quality tiers for the cinematic route transition.
 * Evaluated once on the client after mount — never during SSR.
 */
export type DeviceTier = "high" | "medium" | "low";

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

export function getDeviceTier(): DeviceTier {
  if (typeof window === "undefined") return "medium";

  const nav = navigator as NavigatorWithMemory;
  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory ?? 8;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 640;
  const saveData = nav.connection?.saveData === true;
  const slowNetwork = nav.connection?.effectiveType === "slow-2g" || nav.connection?.effectiveType === "2g";

  // Lowest tier: constrained hardware, tiny screens, or data-saver mode.
  if (cores <= 2 || memory <= 2 || saveData || slowNetwork || (coarsePointer && smallScreen)) {
    return "low";
  }

  // Medium tier: mobile-class devices — SVG portal, reduced particles.
  if (coarsePointer || smallScreen || cores <= 4 || memory <= 4) {
    return "medium";
  }

  return "high";
}
