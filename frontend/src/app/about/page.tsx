import React from "react";
import Link from "next/link";
import { Shield, Eye, Layers, Cpu, Target, Users, ArrowRight } from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PageEnter } from "@/components/ui/Motion";
import { buttonStyles } from "@/components/ui/Button";

const TEAM = [
  {
    name: "Aria Vance",
    role: "Security architecture lead",
    focus: "Passive TLS and HTTP policy telemetry engine",
  },
  {
    name: "Devon Kurosawa",
    role: "Systems and SSRF defense engineer",
    focus: "DNS inspection pipeline and private-network isolation",
  },
  {
    name: "Nadia Al-Mansoor",
    role: "Frontend and visualization engineer",
    focus: "Optical telemetry interface and accessibility",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6]">
      <PublicNavbar />

      <main id="main-content" className="pt-28 pb-20 max-w-7xl mx-auto px-6 lg:px-8">
        <PageEnter className="space-y-16">
        {/* Vision */}
        <section className="max-w-3xl space-y-3">
          <p className="text-sm font-mono text-[#9AA5AE]">Our vision</p>
          <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.02em] text-[#F1F4F6]">
            See what websites hide
          </h1>
          <p className="text-base sm:text-lg text-[#9AA5AE] leading-relaxed">
            HexaShield exists to make external website security posture transparent, verifiable, and
            actionable for engineering teams without requiring intrusive penetration testing tools.
          </p>
        </section>

        {/* Problem & Approach */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="hex-card rounded-lg p-7 space-y-4">
            <div className="w-9 h-9 rounded-[6px] bg-[#0D1115] border border-[#29323A] flex items-center justify-center">
              <Eye className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-medium text-[#F1F4F6]">The problem</h2>
            <p className="text-sm text-[#9AA5AE] leading-relaxed">
              Modern web applications ship rapidly across CDNs, edge proxies, and cloud hosts—often
              leaving Content-Security-Policy gaps, short HSTS windows, exposed session cookies, or
              unenforced DMARC records unnoticed until an incident occurs. Existing scanners are
              either noisy, overly destructive, or bury developers in raw logs without clear fixes.
            </p>
          </div>

          <div className="hex-card rounded-lg p-7 space-y-4">
            <div className="w-9 h-9 rounded-[6px] bg-[#0D1115] border border-[#29323A] flex items-center justify-center">
              <Shield className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-medium text-[#F1F4F6]">Our approach</h2>
            <p className="text-sm text-[#9AA5AE] leading-relaxed">
              HexaShield inspects only publicly observable defensive signals—TLS handshakes, HTTP
              response headers, Set-Cookie attributes, and DNS records—behind strict SSRF private-IP
              guardrails. Every finding pairs transparent evidence with copy-ready configuration
              remediation and clear separation between live checks and simulated demos.
            </p>
          </div>
        </section>

        {/* Technology & Objectives */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 hex-card rounded-lg p-7 space-y-4">
            <div className="flex items-center gap-2.5 text-[#9AA5AE]">
              <Cpu className="w-4 h-4" strokeWidth={1.5} />
              <h2 className="text-xl font-medium text-[#F1F4F6]">Technology stack</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[#9AA5AE]">
              <li>· Next.js App Router and TypeScript strict architecture</li>
              <li>· Dark studio optical prism visual with rising inspection preview</li>
              <li>· Node.js TLS, DNS, and HTTP defensive telemetry engine with SSRF blocking</li>
              <li>· Recharts posture timeline and client-side jsPDF executive export</li>
              <li>· FastAPI / Pydantic reference schema alignment</li>
            </ul>
          </div>

          <div className="lg:col-span-6 hex-card rounded-lg p-7 space-y-4">
            <div className="flex items-center gap-2.5 text-[#9AA5AE]">
              <Target className="w-4 h-4" strokeWidth={1.5} />
              <h2 className="text-xl font-medium text-[#F1F4F6]">Project objectives</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[#9AA5AE]">
              <li>· Deliver rapid non-invasive posture checks for public websites</li>
              <li>· Translate security headers into clear impact and engineering patches</li>
              <li>· Track historical improvements and compare baseline scans side by side</li>
              <li>· Uphold ethical, non-destructive defensive inspection standards</li>
            </ul>
          </div>
        </section>

        {/* Team */}
        <section className="space-y-6">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
            <h2 className="text-2xl font-medium text-[#F1F4F6]">Core team</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {TEAM.map((member) => (
              <div key={member.name} className="hex-card rounded-lg p-6 space-y-2">
                <div className="w-10 h-10 rounded-full bg-[#0D1115] border border-[#29323A] flex items-center justify-center font-mono text-xs font-medium text-[#F1F4F6]">
                  {member.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>
                <h3 className="text-base font-medium text-[#F1F4F6] pt-2">{member.name}</h3>
                <div className="text-xs font-mono text-[#9AA5AE]">{member.role}</div>
                <p className="text-xs text-[#9AA5AE] leading-relaxed">{member.focus}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="hex-card rounded-lg p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Layers className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
            <div>
              <h3 className="text-lg font-medium text-[#F1F4F6]">
                Inspect your own domain posture
              </h3>
              <p className="text-xs text-[#68747E]">
                Run a passive verification check or explore the sample fintech report.
              </p>
            </div>
          </div>
          <Link
            href="/scanner"
            className={buttonStyles({ variant: "primary", size: "md", className: "shrink-0" })}
          >
            Open scanner
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </section>
              </PageEnter>
      </main>

      <PublicFooter />
    </div>
  );
}
