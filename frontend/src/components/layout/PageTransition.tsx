"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import { CinematicOverlay } from "./CinematicOverlay";
import { getDeviceTier, type DeviceTier } from "@/lib/device-tier";
import {
  getTransitionVariant,
  TRANSITION_TIMING,
  type TransitionTiming,
  type TransitionVariant,
} from "@/lib/transition-variants";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Departure keyframes: the visible darken/scale/blur resolves inside the
 * first ~0.45s, then the page holds invisible until the incoming page
 * mounts (AnimatePresence mode="wait"). Duration is per-variant so the
 * mount lands on the overlay's dissolve beat.
 */
function buildVariants(cfg: TransitionTiming): Variants {
  const exitS = (cfg.overlayMs * cfg.mountFrac) / 1000;
  const depFrac = Math.min(0.62, 0.45 / exitS);
  return {
    initial: { opacity: 0, y: 30, scale: 1.045, rotateX: 4 },
    animate: {
      opacity: [0, 1, 1],
      y: [30, -8, 0],
      scale: [1.045, 0.996, 1],
      rotateX: [4, 0, 0],
      transition: {
        duration: cfg.enterS,
        times: [0, 0.55, 1],
        ease: EASE,
      },
    },
    exit: {
      opacity: [1, 0, 0],
      y: [0, 22, 22],
      scale: [1, 0.94, 0.94],
      rotateX: [0, -3.5, -3.5],
      filter: ["blur(0px)", "blur(5px)", "blur(8px)"],
      transition: {
        duration: exitS,
        times: [0, depFrac, 1],
        ease: "easeInOut",
      },
    },
  };
}

export function PageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [cineId, setCineId] = useState(0);
  const [cineActive, setCineActive] = useState(false);
  const [shielded, setShielded] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [tier, setTier] = useState<DeviceTier>("medium");
  const isFirst = useRef(true);

  // Destination route determines the transition signature + timing.
  const variant: TransitionVariant = getTransitionVariant(pathname);
  const cfg = TRANSITION_TIMING[variant];
  const variants = useMemo(() => buildVariants(cfg), [cfg]);

  // Capability probe runs once on the client; overlay only exists after
  // a real navigation, so the tier is always resolved by then.
  useEffect(() => {
    setTier(getDeviceTier());
  }, []);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (reduce) return;
    setHasNavigated(true);
    setCineId((n) => n + 1);
    setCineActive(true);
    setShielded(true);
    const shieldTimer = setTimeout(() => setShielded(false), cfg.shieldMs);
    const cineTimer = setTimeout(() => setCineActive(false), cfg.overlayMs + 80);
    return () => {
      clearTimeout(shieldTimer);
      clearTimeout(cineTimer);
    };
  }, [pathname, reduce, cfg]);

  if (reduce) {
    return <>{children}</>;
  }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          className={`min-h-screen ${hasNavigated ? "hex-cine-page" : ""} hex-tv-${variant}`}
          variants={variants}
          initial="initial"
          animate="animate"
          exit="exit"
          style={{ transformPerspective: 1400 }}
        >
          {children}
        </motion.div>
      </AnimatePresence>

      {/* Click shield — blocks input during the departure + signature
          phases so a second navigation cannot overlap the sequence.
          Released before the reveal phase so the page stays responsive. */}
      {shielded && (
        <div className="fixed inset-0 z-[70]" aria-hidden="true" />
      )}

      {/* Signature overlay — pure CSS/SVG timeline scaled by --hcd,
          unmounts itself once the sequence completes. */}
      {cineActive && (
        <CinematicOverlay key={cineId} tier={tier} variant={variant} ms={cfg.overlayMs} />
      )}
    </>
  );
}
