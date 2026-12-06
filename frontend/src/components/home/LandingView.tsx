"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, Bot, ChevronDown, FileText, GitBranch,
  LayoutDashboard, Radar, ScanLine, Search, Workflow,
} from "lucide-react";
import { AuroraBackground } from "@/components/home/AuroraBackground";
import { LandingNav } from "@/components/home/LandingNav";
import { LandingFooter } from "@/components/home/LandingFooter";
import { SecurityLandscapeCanvas } from "@/components/three/SecurityLandscapeCanvas";
import { Magnetic } from "@/components/ui/Magnetic";
import { TiltCard } from "@/components/ui/TiltCard";
import { DemoTag } from "@/components/ui/DemoTag";
import { Reveal, Stagger, StaggerItem, HeroEnter } from "@/components/ui/Motion";
import { AnimatedCounter, ScoreRing, SeverityBadge } from "@/components/ui/SecurityPrimitives";
import { buttonStyles } from "@/components/ui/Button";
import { DEMO_SCANS } from "@/lib/demo-data";
import { DEMO_ASSETS, DEMO_TASKS } from "@/lib/ops-data";

const ACCENT = {
  cyan: "#51B9D6", emerald: "#43BE91", amber: "#E9AE55",
  violet: "#9D91DB", rose: "#E87570", silver: "#DCE2E9",
} as const;

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const CAPABILITIES = [
  {
    id: "scanning", index: "A", accent: ACCENT.cyan,
    title: "Intelligent Scanning",
    desc: "Asset discovery, website security checks, configuration analysis and vulnerability findings.",
    href: "/scanner", cta: "Open scanner", viz: "scan" as const,
  },
  {
    id: "intel", index: "B", accent: ACCENT.amber,
    title: "Threat Intelligence",
    desc: "IP and domain reputation, threat indicators, risk classification and intelligence history.",
    href: "/threat-intelligence", cta: "Explore intel", viz: "radar" as const,
  },
  {
    id: "ai", index: "C", accent: ACCENT.violet,
    title: "AI Security Copilot",
    desc: "Explain vulnerabilities, prioritize risks, generate remediation guidance and summarize reports.",
    href: "/copilot", cta: "Meet the Copilot", viz: "ai" as const,
  },
  {
    id: "automation", index: "D", accent: ACCENT.emerald,
    title: "Security Automation",
    desc: "Scheduled scans, alert workflows, finding notifications and remediation tracking.",
    href: "/automation", cta: "View automation", viz: "flow" as const,
  },
];

const WORKFLOW_STAGES = [
  { icon: Search, title: "Asset Discovery", desc: "Map your external attack surface — domains, subdomains, certificates." },
  { icon: ScanLine, title: "Security Scan", desc: "Passive TLS, header, cookie and DNS inspection with zero intrusive payloads." },
  { icon: Radar, title: "Threat Analysis", desc: "Findings correlated against severity models and threat indicators." },
  { icon: LayoutDashboard, title: "Risk Prioritization", desc: "Posture scores rank what to fix first by real exposure." },
  { icon: Workflow, title: "Remediation", desc: "Step-by-step fixes with config snippets and verification checklists." },
  { icon: FileText, title: "Reporting", desc: "Executive briefs and technical reports, exportable as PDF." },
];

const WHY_POINTS = [
  { title: "Unified visibility", desc: "Every asset, scan and finding in one posture model." },
  { title: "Intelligent analysis", desc: "Findings explained in business language, not just CVE strings." },
  { title: "Actionable remediation", desc: "Copy-ready fixes with verification steps." },
  { title: "Repeatable workflows", desc: "Scheduled scans, alerts and task tracking built in." },
  { title: "Centralized reporting", desc: "One report format across your whole surface." },
];

const sample = DEMO_SCANS[0];
const findingsTotal = DEMO_SCANS.reduce((n, s) => n + s.summary.failed_checks, 0);
const tasksDone = DEMO_TASKS.filter((t) => t.status === "Done").length;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function LandingView() {
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroFade = useTransform(scrollYProgress, [0, 0.75], [1, 0]);
  const [demo, setDemo] = useState<"idle" | "scanning" | "done">("idle");
  const demoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function runDemo() {
    if (demo === "scanning") return;
    if (demoTimer.current) clearTimeout(demoTimer.current);
    setDemo("scanning");
    demoTimer.current = setTimeout(() => setDemo("done"), 4200);
  }

  return (
    <div id="main-content" role="main" className="min-h-screen bg-[#080A0C] text-[#F1F4F6] antialiased">
      <LandingNav />

      {/* ================= HERO — graphic-first centered core ================= */}
      <section ref={heroRef} className="relative min-h-screen flex flex-col overflow-hidden">
        <AuroraBackground />
        {/* 3D Security Intelligence Landscape — the visual anchor */}
        <motion.div className="absolute inset-0 z-0" style={{ opacity: heroFade }}>
          <SecurityLandscapeCanvas scanActive={demo === "scanning"} />
        </motion.div>
        {/* Demo scan sweep overlay */}
        {demo === "scanning" && (
          <div className="absolute inset-0 z-[2] pointer-events-none overflow-hidden">
            <div className="hex-hero-scan absolute inset-x-0 h-48 top-0" />
            <div className="absolute inset-0" style={{ background: "radial-gradient(55% 50% at 50% 55%, rgba(56,217,245,0.06), transparent 70%)" }} />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 z-[1] h-44 bg-gradient-to-t from-[#080A0C] via-[#080A0C]/60 to-transparent pointer-events-none" />
        <div className="absolute inset-0 z-[1] pointer-events-none bg-[radial-gradient(65%_55%_at_50%_50%,transparent_50%,#080A0C_100%)]" />

        {/* Floating technical labels — desktop only, demo indicators */}
        <div className="hidden lg:block absolute inset-0 z-10 pointer-events-none">
          {[
            { label: "ASSET DISCOVERY", value: "READY", pos: "left-[7%] top-[24%]", accent: ACCENT.cyan },
            { label: "THREAT ANALYSIS", value: "ACTIVE", pos: "right-[7%] top-[22%]", accent: ACCENT.emerald },
            { label: "VULNERABILITY STATUS", value: "DEMO", pos: "left-[9%] bottom-[26%]", accent: ACCENT.violet },
            { label: "SECURITY WORKFLOWS", value: "ENABLED", pos: "right-[9%] bottom-[30%]", accent: ACCENT.amber },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 + i * 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className={`absolute ${s.pos}`}
            >
              <div className="rounded-[10px] border border-[#29323A] bg-[#0D1115]/85 backdrop-blur px-3.5 py-2.5 flex items-center gap-3 hover:border-[#51B9D6]/40 transition-colors pointer-events-auto">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ background: s.accent }} />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ background: s.accent }} />
                </span>
                <div>
                  <p className="text-[9px] font-mono tracking-[0.18em] text-[#68747E]">{s.label}</p>
                  <p className="text-[11px] font-mono tracking-[0.14em]" style={{ color: s.accent }}>{s.value}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Editorial intro — top-weighted, landscape below */}
        <div className="relative z-10 flex-1 flex flex-col items-center pt-28 sm:pt-32 pb-10 px-6 text-center pointer-events-none">
          <HeroEnter delay={0.05} className="pointer-events-auto">
            <p className="text-[10px] sm:text-[11px] font-mono tracking-[0.3em] text-[#68747E] uppercase mb-6">
              Security &amp; Privacy Intelligence Platform
            </p>
          </HeroEnter>
          <HeroEnter delay={0.16}>
            <h1 className="text-3xl sm:text-5xl lg:text-[4rem] font-medium tracking-[-0.03em] leading-[1.08] max-w-3xl">
              See the risks.
              <br />
              <span className="text-[#DCE2E9]">Understand the data.</span>
              <br />
              Prove the <span className="text-[#51B9D6]">fix.</span>
            </h1>
          </HeroEnter>
          <HeroEnter delay={0.3}>
            <p className="mt-5 text-sm sm:text-base text-[#9AA5AE] leading-[1.7] max-w-xl">
              HexaShield brings security discovery, privacy intelligence,
              AI-assisted analysis, and vulnerability remediation into one
              unified experience.
            </p>
          </HeroEnter>
          <HeroEnter delay={0.42}>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
              {[
                ["DISCOVER", "Identify risks & exposed data", ACCENT.cyan],
                ["UNDERSTAND", "Privacy & threat intelligence context", ACCENT.violet],
                ["FIX & VERIFY", "Remediation with proof-of-fix", ACCENT.emerald],
              ].map(([k, d, c]) => (
                <span key={k as string} className="inline-flex items-center gap-2 text-[11px] font-mono">
                  <span className="text-[#F1F4F6] tracking-[0.16em]">{k}</span>
                  <span className="text-[#68747E]">—</span>
                  <span style={{ color: c as string }}>{d}</span>
                </span>
              ))}
            </div>
          </HeroEnter>
        </div>

        {/* CTAs anchored above the fold line */}
        <div className="relative z-10 flex justify-center pb-8 pointer-events-none">
          <HeroEnter delay={0.55} className="pointer-events-auto">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Magnetic strength={4}>
                <Link href="#capabilities" className={buttonStyles({ variant: "outlined", size: "md" })}>
                  Explore Platform
                </Link>
              </Magnetic>
              <Magnetic strength={4}>
                <button
                  onClick={runDemo}
                  disabled={demo === "scanning"}
                  className={buttonStyles({ variant: demo === "done" ? "outlined" : "primary", size: "md" })}
                >
                  {demo === "scanning" ? "Scanning…" : demo === "done" ? "Replay Demo" : "Run Live Demo"}
                </button>
              </Magnetic>
            </div>
          </HeroEnter>
        </div>

        {/* Demo results panel */}
        {demo === "done" && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,560px)]"
          >
            <div className="rounded-[14px] border border-[#29323A] bg-[#0D1115]/92 backdrop-blur-xl p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[11px] font-mono tracking-[0.22em] text-[#68747E] uppercase">Demo scan complete</p>
                <DemoTag label="Demo data" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                {[
                  ["12", "Assets", ACCENT.cyan],
                  ["04", "Config issues", ACCENT.amber],
                  ["02", "High findings", ACCENT.rose],
                  ["01", "Critical (sim.)", ACCENT.rose],
                ].map(([v, l, c]) => (
                  <div key={l as string} className="rounded-[10px] border border-[#29323A] bg-[#080A0C] px-3 py-2.5 text-center">
                    <p className="text-lg font-medium tabular-nums" style={{ color: c as string }}>{v}</p>
                    <p className="text-[9px] font-mono uppercase tracking-wider text-[#68747E]">{l}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-[10px] border border-[#E9AE55]/30 bg-[#E9AE55]/[0.06] px-4 py-2.5">
                <span className="text-xs font-mono text-[#E9AE55]">Security posture: Needs Attention</span>
                <button onClick={runDemo} className="text-[11px] font-mono text-[#51B9D6] hover:underline">Replay →</button>
              </div>
            </div>
          </motion.div>
        )}

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 pointer-events-none">
          <span className="text-[10px] font-mono tracking-[0.3em] text-[#9AA5AE]/60 uppercase">Scroll</span>
          <motion.div animate={reduce ? undefined : { y: [0, 7, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}>
            <ChevronDown className="w-4 h-4 text-[#DCE2E9]/70" strokeWidth={1.5} />
          </motion.div>
        </div>
      </section>

      {/* ================= LIVE STRIP ================= */}
      <section className="relative border-y border-[#29323A] bg-[#0D1115]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 flex flex-wrap items-center gap-x-12 gap-y-6">
          <DemoTag label="Demo metrics" />
          {[
            { label: "Assets monitored", value: DEMO_ASSETS.length },
            { label: "Security assessments", value: DEMO_SCANS.length },
            { label: "Findings analyzed", value: findingsTotal },
            { label: "Remediation tasks done", value: `${tasksDone}/${DEMO_TASKS.length}` },
          ].map((m) => (
            <div key={m.label} className="flex items-baseline gap-3">
              <span className="text-2xl font-medium text-[#F1F4F6] tabular-nums">
                {typeof m.value === "number" ? <AnimatedCounter value={m.value} /> : m.value}
              </span>
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#68747E]">{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ================= PLATFORM / BLIND SPOTS ================= */}
      <section id="platform" className="relative py-28 sm:py-36 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
          <Reveal className="space-y-7">
            <p className="text-xs font-mono tracking-[0.3em] text-[#51B9D6] uppercase">The platform</p>
            <h2 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-[-0.03em] leading-[1.02]">
              Everything your security team needs.
              <br />
              <span className="text-[#DCE2E9]">One connected platform.</span>
            </h2>
            <p className="text-base text-[#9AA5AE] leading-[1.75] max-w-md">
              From discovering exposed assets to understanding vulnerabilities
              and coordinating remediation, HexaShield provides a unified
              workspace for modern security operations.
            </p>
            <Link href="/features" className="inline-flex items-center gap-2 text-sm font-mono text-[#51B9D6] hover:gap-3 transition-all">
              Explore the platform <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </Reveal>
          <Reveal delay={0.15}>
            <NetworkPanel />
          </Reveal>
        </div>
      </section>

      {/* ================= CAPABILITIES ================= */}
      <section id="capabilities" className="relative py-28 sm:py-32 border-t border-[#29323A] scroll-mt-16">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(70% 50% at 50% 0%, rgba(56,221,245,0.05), transparent 60%)" }} />
        <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
          <Reveal className="max-w-2xl mb-16 space-y-5">
            <p className="text-xs font-mono tracking-[0.3em] text-[#9D91DB] uppercase">Capabilities</p>
            <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#F1F4F6] leading-[1.05]">
              One platform.
              <br />
              <span className="text-[#9AA5AE]">Complete security visibility.</span>
            </h2>
          </Reveal>

          <Stagger className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {CAPABILITIES.map((c) => (
              <StaggerItem key={c.id}>
                <CapabilityCard c={c} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ================= INTELLIGENCE ENGINE ================= */}
      <section id="intelligence" className="relative py-28 sm:py-36 border-t border-[#29323A] overflow-hidden scroll-mt-16">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(60% 55% at 75% 40%, rgba(167,139,250,0.08), transparent 65%), radial-gradient(50% 45% at 15% 70%, rgba(56,221,245,0.05), transparent 60%)" }} />
        <div className="relative max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <Reveal className="lg:col-span-5 space-y-6">
            <p className="text-xs font-mono tracking-[0.3em] text-[#9D91DB] uppercase">Intelligence engine</p>
            <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.05]">
              From security data
              <br />
              <span className="text-[#51B9D6]">to actionable intelligence.</span>
            </h2>
            <p className="text-base text-[#9AA5AE] leading-[1.75] max-w-md">
              The Copilot reads your actual scan results — explaining findings in
              plain language, ranking risk by business impact, and drafting
              remediation you can verify. Simulated in this demo; a live model
              connects at the API layer.
            </p>
            <Link href="/copilot" className="inline-flex items-center gap-2 text-sm font-mono text-[#9D91DB] hover:gap-3 transition-all">
              Open the Copilot <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </Reveal>
          <Reveal delay={0.15} className="lg:col-span-7">
            <CopilotPreview />
          </Reveal>
        </div>
      </section>

      {/* ================= AUTOMATION ================= */}
      <section id="solutions" className="relative py-28 sm:py-32 border-t border-[#29323A] scroll-mt-16">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <Reveal className="max-w-2xl mb-16 space-y-5">
            <p className="text-xs font-mono tracking-[0.3em] text-[#43BE91] uppercase">Automation</p>
            <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.05]">
              Security that
              <br />
              <span className="text-[#DCE2E9]">never stands still.</span>
            </h2>
          </Reveal>
          <WorkflowRail />
        </div>
      </section>

      {/* ================= OPS PREVIEW ================= */}
      <section className="relative py-28 sm:py-32 border-t border-[#29323A]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-6 mb-14">
            <div className="max-w-xl space-y-4">
              <p className="text-xs font-mono tracking-[0.3em] text-[#51B9D6] uppercase">Operations center</p>
              <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.05]">
                Command visibility
                <br />
                <span className="text-[#9AA5AE]">in real time.</span>
              </h2>
            </div>
            <DemoTag />
          </Reveal>
          <Reveal delay={0.1}>
            <OpsPreview />
          </Reveal>
        </div>
      </section>

      {/* ================= WHY HEXASHIELD ================= */}
      <section className="relative py-28 sm:py-36 border-t border-[#29323A] overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-[0.5]" style={{ background: "radial-gradient(50% 40% at 85% 20%, rgba(56,217,245,0.05), transparent 60%)" }} />
        <div className="relative max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <Reveal className="lg:col-span-5">
            <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] lg:sticky lg:top-28">
              Clarity is the
              <br />
              <span className="text-[#DCE2E9]">first layer of defense.</span>
            </h2>
          </Reveal>
          <div className="lg:col-span-7 space-y-0">
            {WHY_POINTS.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.06}>
                <div className="group flex gap-6 py-7 border-t border-[#29323A] last:border-b hover:bg-[#0D1115]/60 transition-colors px-2 -mx-2 rounded-[10px]">
                  <span className="text-xs font-mono text-[#51B9D6]/70 pt-1.5">0{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-medium text-[#F1F4F6] group-hover:text-[#51B9D6] transition-colors">{p.title}</h3>
                    <p className="text-sm text-[#9AA5AE] mt-1 leading-relaxed max-w-md">{p.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FINAL CTA ================= */}
      <section className="relative py-32 sm:py-44 border-t border-[#29323A] overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(60% 60% at 50% 110%, rgba(56,217,245,0.10), transparent 65%), radial-gradient(40% 40% at 80% 0%, rgba(167,139,250,0.07), transparent 60%)" }} />
        <div className="absolute inset-0 z-0 opacity-50"><SecurityLandscapeCanvas /></div>
        <div className="absolute inset-0 z-[1] bg-gradient-to-t from-[#080A0C] via-[#080A0C]/60 to-[#080A0C]/30 pointer-events-none" />
        <Reveal className="relative z-10 max-w-3xl mx-auto px-6 text-center space-y-8">
          <h2 className="text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.035em] leading-[1.0]">
            Take control
            <br />
            <span className="bg-gradient-to-r from-[#51B9D6] via-[#DCE2E9] to-[#9D91DB] bg-clip-text text-transparent">of your security posture.</span>
          </h2>
          <p className="text-base sm:text-lg text-[#9AA5AE]">Discover risks. Understand threats. Build stronger digital defenses.</p>
          <div className="flex flex-wrap justify-center gap-3.5 pt-2">
            <Magnetic strength={5}>
              <Link href="/dashboard" className={buttonStyles({ variant: "primary", size: "lg" })}>
                Launch HexaShield <ArrowRight strokeWidth={1.5} />
              </Link>
            </Magnetic>
            <Magnetic strength={5}>
              <Link href="#capabilities" className={buttonStyles({ variant: "outlined", size: "lg" })}>
                Explore Capabilities
              </Link>
            </Magnetic>
          </div>
        </Reveal>
      </section>

      <LandingFooter />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function NetworkPanel() {
  const nodes = [
    { x: 50, y: 22, c: ACCENT.cyan, r: 4 }, { x: 78, y: 34, c: ACCENT.violet, r: 3 },
    { x: 30, y: 40, c: ACCENT.emerald, r: 3.5 }, { x: 62, y: 58, c: ACCENT.amber, r: 3 },
    { x: 84, y: 66, c: ACCENT.rose, r: 4 }, { x: 40, y: 72, c: ACCENT.cyan, r: 3 },
    { x: 68, y: 82, c: ACCENT.violet, r: 3.5 }, { x: 22, y: 60, c: ACCENT.emerald, r: 3 },
  ];
  const edges: [number, number][] = [[0,1],[0,2],[1,3],[2,3],[3,4],[3,6],[2,5],[5,7],[6,4],[1,6]];
  return (
    <div className="relative rounded-[18px] border border-[#29323A] bg-[#0D1115]/80 backdrop-blur p-6 overflow-hidden">
      <div className="absolute inset-0 opacity-[0.35]" style={{ background: "radial-gradient(70% 70% at 60% 40%, rgba(56,221,245,0.08), transparent 65%)" }} />
      <div className="flex items-center justify-between relative mb-2">
        <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#68747E]">External surface — sample</p>
        <DemoTag label="Illustrative" />
      </div>
      <svg viewBox="0 0 100 100" className="w-full h-[340px] relative" preserveAspectRatio="xMidYMid meet">
        {edges.map(([a, b], i) => (
          <line key={i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y}
            stroke="#29323A" strokeWidth="0.35">
            <animate attributeName="stroke" values="#29323A;#51B9D6;#29323A" dur="4s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
          </line>
        ))}
        {nodes.map((n, i) => (
          <g key={i}>
            <circle cx={n.x} cy={n.y} r={n.r * 2.4} fill="none" stroke={n.c} strokeWidth="0.3" opacity="0.35">
              <animate attributeName="r" values={`${n.r * 1.6};${n.r * 3};${n.r * 1.6}`} dur="3s" begin={`${i * 0.5}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.4;0.05;0.4" dur="3s" begin={`${i * 0.5}s`} repeatCount="indefinite" />
            </circle>
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.c} opacity="0.9" />
          </g>
        ))}
      </svg>
      <div className="relative grid grid-cols-3 gap-3 mt-2 text-center">
        {["Assets", "Findings", "Posture"].map((l, i) => (
          <div key={l} className="rounded-[10px] border border-[#29323A] bg-[#080A0C] py-2.5">
            <p className="text-sm font-medium text-[#F1F4F6]">{[DEMO_ASSETS.length, findingsTotal, `${sample.overall_score}`][i]}</p>
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#68747E]">{l}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CapabilityCard({ c }: { c: (typeof CAPABILITIES)[number] }) {
  return (
    <TiltCard intensity={3} className="h-full">
      <Link
        href={c.href}
        className="group relative rounded-[16px] p-8 flex flex-col gap-6 h-full overflow-hidden border border-[#29323A] focus-visible:outline-none focus-visible:ring-2"
        style={{ background: "linear-gradient(165deg, #12171C 0%, #0D1115 65%)", ["--tw-ring-color" as string]: `${c.accent}88` }}
      >
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
          style={{ background: `radial-gradient(400px circle at 50% -10%, ${c.accent}1a, transparent 65%)` }}
        />
        <div className="flex items-start justify-between relative">
          <span className="text-[11px] font-mono tracking-[0.2em]" style={{ color: c.accent }}>0{c.index}</span>
          <ArrowUpRight className="w-5 h-5 text-[#68747E] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" strokeWidth={1.5} />
        </div>
        <CapabilityViz kind={c.viz} accent={c.accent} />
        <div className="space-y-2.5 mt-auto relative">
          <h3 className="text-xl font-medium text-[#F1F4F6]">{c.title}</h3>
          <p className="text-sm text-[#9AA5AE] leading-relaxed">{c.desc}</p>
          <span className="inline-flex items-center gap-2 text-xs font-mono pt-2" style={{ color: c.accent }}>
            {c.cta} <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.5} />
          </span>
        </div>
      </Link>
    </TiltCard>
  );
}

function CapabilityViz({ kind, accent }: { kind: "scan" | "ai" | "flow" | "radar"; accent: string }) {
  if (kind === "scan") {
    return (
      <div className="relative h-28 rounded-[12px] border border-[#29323A] bg-[#080A0C] overflow-hidden">
        <div className="absolute inset-4 rounded-[8px] border border-dashed" style={{ borderColor: `${accent}55` }} />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border" style={{ borderColor: `${accent}66` }}>
          <span className="absolute inset-1 rounded-full" style={{ background: `${accent}22` }} />
        </div>
        <motion.div
          className="absolute inset-x-6 h-0.5"
          style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)`, top: "50%" }}
          animate={{ y: [-40, 40, -40] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    );
  }
  if (kind === "ai") {
    const pts = [[20, 30], [50, 15], [80, 35], [35, 65], [70, 70], [50, 50]];
    return (
      <svg viewBox="0 0 100 80" className="h-28 w-full">
        {pts.map((p, i) => pts.slice(i + 1).map((q, j) => (
          <line key={`${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={accent} strokeWidth="0.4" opacity="0.3" />
        )))}
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="2.4" fill={accent} opacity={i === 5 ? 1 : 0.55}>
            {i === 5 && <animate attributeName="r" values="2.4;3.4;2.4" dur="2s" repeatCount="indefinite" />}
          </circle>
        ))}
      </svg>
    );
  }
  if (kind === "flow") {
    return (
      <div className="h-28 flex items-center gap-1.5 px-2">
        {[0, 1, 2, 3].map((i) => (
          <React.Fragment key={i}>
            <div className="flex-1 rounded-[8px] border py-3 flex flex-col items-center gap-1" style={{ borderColor: `${accent}44`, background: `${accent}0d` }}>
              <GitBranch className="w-4 h-4" style={{ color: accent }} strokeWidth={1.5} />
              <span className="text-[9px] font-mono" style={{ color: accent }}>0{i + 1}</span>
            </div>
            {i < 3 && <div className="w-3 h-px" style={{ background: `${accent}66` }}><motion.div className="h-px w-full" style={{ background: accent }} animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.4 }} /></div>}
          </React.Fragment>
        ))}
      </div>
    );
  }
  // radar
  return (
    <div className="relative h-28 rounded-[12px] border border-[#29323A] bg-[#080A0C] overflow-hidden flex items-center justify-center">
      <div className="absolute inset-0 rounded-full border border-[#29323A] m-auto" style={{ width: "85%", height: "85%" }} />
      <div className="absolute rounded-full border border-[#29323A]" style={{ width: "55%", height: "55%" }} />
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{ background: `conic-gradient(from 0deg, ${accent}30, transparent 70deg, transparent)` }}
        animate={{ rotate: 360 }}
        transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
      />
      <span className="relative w-2 h-2 rounded-full" style={{ background: accent }} />
    </div>
  );
}

function CopilotPreview() {
  return (
    <div className="rounded-[18px] border border-[#29323A] bg-[#0D1115] overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[#29323A]">
        <Bot className="w-4 h-4 text-[#9D91DB]" strokeWidth={1.5} />
        <span className="text-xs font-mono text-[#9AA5AE]">hexashield / copilot</span>
        <DemoTag label="Simulated" />
      </div>
      <div className="p-5 space-y-4 text-sm">
        <div className="rounded-[12px] bg-[#51B9D6]/[0.07] border border-[#51B9D6]/20 px-4 py-3 text-[#DCE2E9]">
          Explain the worst finding on portal.novapay-fintech.demo.
        </div>
        <div className="rounded-[12px] bg-[#080A0C] border border-[#29323A] px-4 py-3 space-y-2">
          <p className="text-[#E8E8E8] leading-relaxed">
            <span className="text-[#9D91DB] font-mono text-xs">COPILOT · </span>
            Missing Content-Security-Policy means browsers can&rsquo;t restrict which scripts run — if any injection point exists, the blast radius is far larger. It&rsquo;s a configuration fix, not a code rewrite: deploy a nonce-based CSP, then rescan.
          </p>
          <div className="flex gap-2 pt-1">
            {["Suggested fix", "Business impact"].map((l) => (
              <span key={l} className="text-[11px] font-mono px-2.5 py-1 rounded-[7px] border border-[#9D91DB]/30 text-[#9D91DB]">{l}</span>
            ))}
          </div>
        </div>
        <div className="rounded-[10px] border border-[#29323A] bg-[#080A0C] p-3.5 font-mono text-[11px] text-[#43BE91]/80 space-y-1">
          <p><span className="text-[#68747E]">$</span> remediation.priority = business_impact × exposure</p>
          <p><span className="text-[#68747E]">→</span> csp_header: P1 · cookie_flags: P1 · hsts_maxage: P2</p>
          <motion.span className="inline-block w-2 h-3.5 bg-[#43BE91]/80" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />
        </div>
      </div>
    </div>
  );
}

function WorkflowRail() {
  return (
    <div className="relative">
      <div className="hidden lg:block absolute top-[26px] left-[4%] right-[4%] h-px bg-[#29323A]" />
      <motion.div
        className="hidden lg:block absolute top-[26px] left-[4%] h-px bg-[#43BE91]"
        initial={{ width: 0 }}
        whileInView={{ width: "92%" }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 1.6, ease: "easeInOut" }}
      />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {WORKFLOW_STAGES.map((s, i) => {
          const Icon = s.icon;
          return (
            <Reveal key={s.title} delay={i * 0.08}>
              <div className="group relative rounded-[14px] border border-[#29323A] bg-[#0D1115] p-5 h-full hover:border-[#43BE91]/40 transition-colors">
                <div className="w-9 h-9 rounded-[10px] bg-[#080A0C] border border-[#43BE91]/30 flex items-center justify-center mb-4 group-hover:bg-[#43BE91]/10 transition-colors">
                  <Icon className="w-4 h-4 text-[#43BE91]" strokeWidth={1.5} />
                </div>
                <p className="text-[10px] font-mono text-[#43BE91]/70 mb-1">STAGE 0{i + 1}</p>
                <h3 className="text-sm font-medium text-[#F1F4F6]">{s.title}</h3>
                <p className="text-xs text-[#9AA5AE] leading-relaxed mt-1.5 opacity-0 max-h-0 group-hover:opacity-100 group-hover:max-h-24 transition-all duration-300 overflow-hidden">
                  {s.desc}
                </p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}

function OpsPreview() {
  const sevData = [
    { label: "Critical", n: 0, c: ACCENT.rose }, { label: "High", n: 2, c: ACCENT.amber },
    { label: "Medium", n: 3, c: ACCENT.cyan }, { label: "Low", n: 1, c: ACCENT.emerald },
  ];
  return (
    <div className="rounded-[18px] border border-[#29323A] bg-[#0D1115] overflow-hidden">
      {/* window chrome */}
      <div className="flex items-center gap-2 px-5 py-3 border-b border-[#29323A]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#29323A]" /><span className="w-2.5 h-2.5 rounded-full bg-[#29323A]" /><span className="w-2.5 h-2.5 rounded-full bg-[#29323A]" />
        <span className="ml-3 text-[11px] font-mono text-[#68747E]">hexashield / operations</span>
        <DemoTag label="Sample data" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#29323A]">
        <div className="bg-[#0D1115] p-5 flex items-center gap-4">
          <ScoreRing score={sample.overall_score} grade={sample.overall_grade} size={64} />
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#68747E]">Posture score</p>
            <p className="text-xs text-[#9AA5AE] mt-1">{sample.domain}</p>
          </div>
        </div>
        {sevData.map((s) => (
          <div key={s.label} className="bg-[#0D1115] p-5">
            <p className="text-2xl font-medium tabular-nums" style={{ color: s.c }}>{s.n}</p>
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#68747E] mt-1">{s.label}</p>
            <div className="mt-2 h-1 rounded-full bg-[#080A0C] overflow-hidden">
              <motion.div className="h-full rounded-full" style={{ background: s.c }} initial={{ width: 0 }} whileInView={{ width: `${Math.max(8, s.n * 30)}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.2 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[#29323A] border-t border-[#29323A]">
        <div className="bg-[#0D1115] p-5 lg:col-span-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#68747E] mb-3">Recent findings</p>
          <div className="space-y-2">
            {sample.findings.slice(0, 3).map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 rounded-[8px] border border-[#29323A] bg-[#080A0C] px-3 py-2.5">
                <span className="text-xs text-[#DCE2E9] truncate">{f.title}</span>
                <SeverityBadge severity={f.severity} />
              </div>
            ))}
          </div>
        </div>
        <div className="bg-[#0D1115] p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#68747E] mb-3">Assets</p>
          <div className="space-y-2">
            {DEMO_ASSETS.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between text-xs">
                <span className="text-[#9AA5AE] font-mono truncate">{a.domain}</span>
                <span className={a.monitoring ? "text-[#43BE91]" : "text-[#68747E]"}>{a.monitoring ? "●" : "○"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

