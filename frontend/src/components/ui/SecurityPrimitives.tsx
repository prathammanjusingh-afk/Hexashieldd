"use client";

import React, { useEffect, useState } from "react";
import { ScanMode, Severity } from "@/types/security";

export function SeverityBadge({ severity }: { severity: Severity }) {
  const meta: Record<Severity, { label: string; dot: string; text: string }> = {
    CRITICAL: { label: "Critical", dot: "bg-[#E87570]", text: "text-[#E87570]" },
    HIGH: { label: "High", dot: "bg-[#E87570]", text: "text-[#F1F4F6]" },
    MEDIUM: { label: "Medium", dot: "bg-[#9AA5AE]", text: "text-[#9AA5AE]" },
    LOW: { label: "Low", dot: "bg-[#9AA5AE]", text: "text-[#9AA5AE]" },
    INFO: { label: "Info", dot: "bg-[#68747E]", text: "text-[#9AA5AE]" },
  };
  const item = meta[severity];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-xs font-mono bg-[#0D1115] border border-[#29323A] ${item.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
      {item.label}
    </span>
  );
}

export function ScanModeBadge({ mode }: { mode: ScanMode }) {
  if (mode === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#9AA5AE]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#9AA5AE]" />
        Live verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#9AA5AE]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#9AA5AE]" />
      Simulated demo
    </span>
  );
}

export function AnimatedCounter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const totalFrames = 24;
    const startVal = 0;
    let rafId = 0;

    const tick = () => {
      frame++;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export function ScoreRing({
  score,
  grade,
  size = 112,
}: {
  score: number;
  grade: string;
  size?: number;
}) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    score >= 82 ? "#9AA5AE" : score >= 60 ? "#9AA5AE" : "#E87570";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#29323A"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-medium tracking-tight tabular-nums text-[#F1F4F6]">
          {score}
        </span>
        <span className="text-xs font-mono text-[#9AA5AE]">Grade {grade}</span>
      </div>
    </div>
  );
}
