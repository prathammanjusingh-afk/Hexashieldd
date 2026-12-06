"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Radar,
  ShieldAlert,
  Search,
  AlertTriangle,
  Newspaper,
  Globe,
  Info,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PageEnter } from "@/components/ui/Motion";
import { Button, controlInputClass } from "@/components/ui/Button";
import { SeverityBadge } from "@/components/ui/SecurityPrimitives";
import { cn } from "@/lib/utils";
import {
  THREAT_ADVISORIES,
  THREAT_CATEGORY_STATS,
  THREAT_INDICATORS,
} from "@/lib/demo-data";

interface ReputationResult {
  domain: string;
  source: string;
  status: string;
  aRecords: string[];
  mxRecords: string[];
  spfConfigured: boolean;
  dmarcConfigured: boolean;
  notes: string;
}

export default function ThreatIntelligencePage() {
  const [domainInput, setDomainInput] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [reputation, setReputation] = useState<ReputationResult | null>(null);

  const handleDomainCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupLoading(true);
    try {
      const res = await fetch("/api/threat-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: domainInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data?.error || "Unable to inspect domain.");
      } else {
        setReputation(data.reputation);
      }
    } catch {
      setLookupError("Network error while checking domain telemetry.");
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6]">
      <PublicNavbar />

      <main id="main-content" className="pt-28 pb-20 max-w-7xl mx-auto px-6 lg:px-8">
        <PageEnter className="space-y-12">
        {/* Header */}
        <div className="space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#9AA5AE]">
            <Info className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
            Live DNS domain lookup paired with sample threat advisories
          </div>
          <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.02em] text-[#F1F4F6]">
            Threat intelligence and advisories
          </h1>
          <p className="text-base text-[#9AA5AE]">
            Inspect live domain DNS and mail anti-spoofing records alongside curated web
            misconfiguration advisories and indicators.
          </p>
        </div>

        {/* Live Domain Reputation Checker */}
        <div className="hex-card rounded-lg p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-medium text-[#F1F4F6] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
                Domain reputation and DNS anti-spoofing check
              </h2>
              <p className="text-xs text-[#68747E] mt-0.5">
                Performs live DNS A, MX, SPF, and DMARC queries for public domains
              </p>
            </div>
            <form onSubmit={handleDomainCheck} className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search
                  className="w-4 h-4 text-[#68747E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="example.com"
                  aria-label="Domain reputation check"
                  className={cn(controlInputClass, "pl-9 pr-3 font-mono")}
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={lookupLoading}
                className="shrink-0"
              >
                {lookupLoading ? "Inspecting..." : "Check domain"}
              </Button>
            </form>
          </div>

          {lookupError && (
            <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#E87570]/40 text-xs font-mono text-[#E87570]">
              {lookupError}
            </div>
          )}

          {reputation && (
            <div className="p-5 rounded-[6px] bg-[#0D1115] border border-[#29323A] grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
              <div>
                <div className="text-[#68747E]">Domain</div>
                <div className="text-[#F1F4F6] font-medium mt-1">{reputation.domain}</div>
                <div className="text-[#9AA5AE] mt-1">{reputation.source}</div>
              </div>
              <div>
                <div className="text-[#68747E]">Status</div>
                <div className="text-[#F1F4F6] mt-1">{reputation.status}</div>
                <div className="text-[#68747E] mt-1">
                  A: {reputation.aRecords.join(", ") || "None"}
                </div>
              </div>
              <div>
                <div className="text-[#68747E]">Mail anti-spoofing</div>
                <div className="mt-1 text-[#F1F4F6]">
                  SPF: {reputation.spfConfigured ? "Configured" : "Missing"}
                </div>
                <div className="mt-1 text-[#F1F4F6]">
                  DMARC: {reputation.dmarcConfigured ? "Configured" : "Missing"}
                </div>
              </div>
              <div>
                <div className="text-[#68747E]">Assessment</div>
                <p className="text-[#9AA5AE] font-sans mt-1 leading-relaxed">
                  {reputation.notes}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Threat Category Chart & Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 hex-card rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-medium text-[#F1F4F6]">
                  Prevalent exposure categories (sample)
                </h2>
                <p className="text-xs text-[#68747E]">
                  Illustrative dataset of common web posture gaps
                </p>
              </div>
              <Radar className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={THREAT_CATEGORY_STATS} layout="vertical" margin={{ left: 12 }}>
                  <CartesianGrid stroke="#29323A" strokeDasharray="3 3" />
                  <XAxis type="number" stroke="#68747E" fontSize={12} tickLine={false} />
                  <YAxis dataKey="category" type="category" width={150} stroke="#9AA5AE" fontSize={12} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0D1115",
                      borderColor: "#29323A",
                      borderRadius: "6px",
                      color: "#F1F4F6",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Sample detections" fill="#9AA5AE" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 hex-card rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
              <h2 className="text-base font-medium text-[#F1F4F6]">Security briefings</h2>
            </div>
            <div className="space-y-3">
              {[
                {
                  title: "Strict CSP adoption surpasses legacy X-XSS-Protection",
                  tag: "HTTP policy",
                  detail:
                    "Modern browsers deprecated X-XSS-Protection; nonce-based Content-Security-Policy remains the primary DOM injection control.",
                },
                {
                  title: "Automated TLS certificate lifecycles shortening",
                  tag: "Transport",
                  detail:
                    "Shorter leaf certificate lifetimes require continuous expiry monitoring and CAA record pinning.",
                },
                {
                  title: "DMARC enforcement becoming baseline for SaaS domains",
                  tag: "DNS & mail",
                  detail:
                    "Moving from p=none to p=reject reduces brand impersonation campaigns.",
                },
              ].map((news) => (
                <div
                  key={news.title}
                  className="p-4 rounded-[6px] bg-[#0D1115] border border-[#29323A] space-y-1.5"
                >
                  <span className="text-xs font-mono text-[#9AA5AE]">{news.tag}</span>
                  <h3 className="text-sm font-medium text-[#F1F4F6]">{news.title}</h3>
                  <p className="text-xs text-[#9AA5AE] leading-relaxed">{news.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Security Advisories */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-medium text-[#F1F4F6] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
              Curated security advisories
            </h2>
            <span className="text-xs font-mono text-[#68747E]">Sample feed</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {THREAT_ADVISORIES.map((adv) => (
              <div key={adv.id} className="hex-card rounded-lg p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={adv.severity} />
                  <span className="text-xs font-mono text-[#9AA5AE]">{adv.cve}</span>
                </div>
                <h3 className="text-base font-medium text-[#F1F4F6]">{adv.title}</h3>
                <p className="text-xs text-[#9AA5AE] leading-relaxed">{adv.summary}</p>
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A] text-xs">
                  <span className="font-mono text-[#43BE91]">Mitigation: </span>
                  <span className="text-[#F1F4F6]">{adv.mitigation}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-[#68747E] pt-1">
                  <span>{adv.category}</span>
                  <span>{adv.sourceType}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Suspicious Indicators */}
        <div className="hex-card rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#29323A] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
            <h2 className="text-base font-medium text-[#F1F4F6]">
              Suspicious indicators and misconfiguration signatures (sample)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#29323A] text-xs text-[#68747E]">
                  <th className="py-3 px-6 font-medium">Indicator</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Risk</th>
                  <th className="py-3 px-4 font-medium">Vector</th>
                  <th className="py-3 px-6 font-medium">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#29323A]/70 text-xs">
                {THREAT_INDICATORS.map((ioc) => (
                  <tr key={ioc.id} className="hover:bg-[#191919] transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="font-mono font-medium text-[#F1F4F6]">{ioc.indicator}</div>
                      <div className="text-[#68747E] mt-0.5">{ioc.description}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#9AA5AE]">{ioc.type}</td>
                    <td className="py-3.5 px-4">
                      <SeverityBadge severity={ioc.risk} />
                    </td>
                    <td className="py-3.5 px-4 text-[#F1F4F6]">{ioc.vector}</td>
                    <td className="py-3.5 px-6 font-mono text-[#F1F4F6] tabular-nums">{ioc.confidence}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
              </PageEnter>
      </main>

      <PublicFooter />
    </div>
  );
}
