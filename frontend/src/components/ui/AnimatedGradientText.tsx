import React, { type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export interface AnimatedGradientTextProps extends ComponentPropsWithoutRef<"span"> {
  speed?: number;
  colorFrom?: string;
  colorTo?: string;
  softFrom?: string;
  softTo?: string;
}

/**
 * Restrained silver-to-electric-blue animated gradient highlight for focal HexaShield scan labels.
 */
export function AnimatedGradientText({
  children,
  className,
  speed = 1.2,
  colorFrom = "#E2E2E2",
  colorTo = "#8A8A8A",
  softFrom,
  softTo,
  style,
  ...props
}: AnimatedGradientTextProps) {
  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1.2;
  const resolvedSoftFrom = softFrom ?? (colorFrom.toUpperCase() === "#E2E2E2" ? "#DDE2E8" : colorFrom);
  const resolvedSoftTo = softTo ?? (colorTo.toUpperCase() === "#8A8A8A" ? "#B8B8B8" : colorTo);

  return (
    <span
      style={
        {
          "--agt-from": colorFrom,
          "--agt-soft-from": resolvedSoftFrom,
          "--agt-to": colorTo,
          "--agt-soft-to": resolvedSoftTo,
          animationDuration: `${(9.6 / safeSpeed).toFixed(2)}s`,
          ...style,
        } as React.CSSProperties
      }
      className={cn("hex-animated-gradient-text", className)}
      {...props}
    >
      {children}
    </span>
  );
}
