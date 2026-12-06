"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Lock,
  Terminal,
  Cookie,
  Globe,
  FileText,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PageEnter } from "@/components/ui/Motion";
import { buttonStyles } from "@/components/ui/Button";

const HEADER_PLAYGROUND_PRESETS = [
  {
    name: "Hardened Edge",
    headers: {
      "Content-Security-Policy": "default-src 'self'; object-src 'none'; frame-ancestors 'none'",
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    },
  },
  {
    name: "Baseline SaaS",
    headers: {
      "Content-Security-Policy": "",
      "Strict-Transport-Security": "max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "",
    },
  },
  {
    name: "Unprotected Origin",
    headers: {
      "Content-Security-Policy": "",
      "Strict-Transport-Security": "",
      "X-Content-Type-Options": "",
      "Referrer-Policy": "",
      "Permissions-Policy": "",
    },
  },
];

export default function FeaturesPage() {
  const [selectedPreset, setSelectedPreset] = useState(0);
  const activeHeaders = HEADER_PLAYGROUND_PRESETS[selectedPreset].headers;

  const passedCount = Object.values(activeHeaders).filter(Boolean).length;
  const score = Math.round((passedCount / 5) * 100);

  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6]">
      <PublicNavbar />

      <main id="main-content" className="pt-28 pb-20 max-w-7xl mx-auto px-6 lg:px-8">
        <PageEnter className="space-y-16">
        <div className="max-w-3xl space-y-3">
          <p className="text-sm font-mono text-[#9AA5AE]">Platform capabilities</p>
          <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.02em] text-[#F1F4F6]">
            Built for passive web security inspection
          </h1>
          <p className="text-base text-[#9AA5AE] leading-relaxed">
            HexaShield inspects public-facing web posture across transport encryption, HTTP
            policies, session boundaries, DNS authentication, and stack disclosure without
            intrusive payloads.
          </p>
        </div>

        {/* Interactive Header Policy Simulator */}
        <section className="hex-card rounded-lg p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#29323A] pb-5">
            <div>
              <span className="text-xs font-mono text-[#9AA5AE]">Interactive simulation</span>
              <h2 className="text-2xl font-medium text-[#F1F4F6] mt-1">
                HTTP security header simulator
              </h2>
            </div>
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
              {HEADER_PLAYGROUND_PRESETS.map((preset, idx) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setSelectedPreset(idx)}
                  className={`h-8 px-3 rounded-[5px] text-xs font-mono font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9AA5AE]/60 ${
                    selectedPreset === idx
                      ? "bg-[#181F25] border border-[#9AA5AE]/40 text-[#9AA5AE]"
                      : "border border-transparent text-[#68747E] hover:text-[#F1F4F6]"
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-2.5">
              {Object.entries(activeHeaders).map(([hdr, val]) => (
                <div
                  key={hdr}
                  className="p-3.5 rounded-[6px] bg-[#0D1115] border border-[#29323A] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    {val ? (
                      <CheckCircle2 className="w-4 h-4 text-[#43BE91] shrink-0" strokeWidth={1.5} />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#E87570] shrink-0" strokeWidth={1.5} />
                    )}
                    <span className="text-xs font-mono font-medium text-[#F1F4F6]">{hdr}</span>
                  </div>
                  <span className="text-xs font-mono text-[#68747E] truncate max-w-md">
                    {val || "Not configured"}
                  </span>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4 p-6 rounded-lg bg-[#0D1115] border border-[#29323A] text-center space-y-3">
              <div className="text-xs text-[#68747E]">Simulated policy score</div>
              <div
                className={`text-5xl font-medium font-mono tabular-nums ${
                  score >= 80 ? "text-[#9AA5AE]" : score >= 50 ? "text-[#E9AE55]" : "text-[#E87570]"
                }`}
              >
                {score}%
              </div>
              <p className="text-xs text-[#9AA5AE] tabular-nums">
                {passedCount} of 5 critical defense headers enforced
              </p>
              <Link
                href="/scanner"
                className={buttonStyles({ variant: "primary", size: "md", className: "w-full" })}
              >
                Test a live domain
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </section>

        {/* Capability Deep-Dive Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Lock,
              title: "TLS and certificate auditor",
              points: [
                "Protocol negotiation check (TLS 1.2 / 1.3)",
                "Issuer, Subject, and SAN inspection",
                "Days-until-expiry alerting",
              ],
            },
            {
              icon: Terminal,
              title: "Header and CORS posture",
              points: [
                "CSP, HSTS, Referrer-Policy, Permissions-Policy",
                "Clickjacking check (X-Frame-Options / frame-ancestors)",
                "Wildcard CORS exposure warnings",
              ],
            },
            {
              icon: Cookie,
              title: "Cookie boundary inspector",
              points: [
                "Flags missing Secure or HttpOnly attributes",
                "Audits SameSite=Strict/Lax/None policies",
                "Highlights session hijacking risk",
              ],
            },
            {
              icon: Globe,
              title: "DNS and email anti-spoofing",
              points: [
                "A, AAAA, MX, NS record extraction",
                "SPF (v=spf1) and DMARC (_dmarc) validation",
                "CAA certificate authority check",
              ],
            },
            {
              icon: ShieldCheck,
              title: "SSRF-safe request guard",
              points: [
                "Blocks RFC 1918 private networks and loopback",
                "Rejects cloud metadata endpoints (169.254.x.x)",
                "Strict HTTP/HTTPS protocol allowlist",
              ],
            },
            {
              icon: FileText,
              title: "PDF and historical diffing",
              points: [
                "One-click executive PDF report generation",
                "Side-by-side scan comparison in History",
                "Copyable NGINX and Next.js remediation snippets",
              ],
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="hex-card rounded-lg p-6 space-y-4">
                <div className="w-9 h-9 rounded-[6px] bg-[#0D1115] border border-[#29323A] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
                </div>
                <h3 className="text-base font-medium text-[#F1F4F6]">{item.title}</h3>
                <ul className="space-y-2 text-xs text-[#9AA5AE]">
                  {item.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#9AA5AE] mt-1.5 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
              </PageEnter>
      </main>

      <PublicFooter />
    </div>
  );
}
