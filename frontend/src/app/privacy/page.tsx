"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { cn } from "@/lib/utils";
import {
  Search, Globe, Cookie, Radio, Fingerprint, MapPin, CreditCard,
  Mail, Phone, User, MonitorSmartphone, BarChart3, ShieldAlert,
  ChevronRight, CheckCircle2, CircleDot, Eye, FileText, KeyRound,
  Cake, Users, Lock, ExternalLink, AlertTriangle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types mirroring src/lib/privacy-engine.ts output                    */
/* ------------------------------------------------------------------ */

interface PrivacyCookie {
  name: string; secure: boolean; httpOnly: boolean; sameSite: string | null;
  maxAgeSeconds: number | null; session: boolean; firstParty: boolean; raw: string;
}
interface ThirdPartyRef { domain: string; kind: string; tracker: boolean; vendor: string | null }
interface DetectedForm { action: string | null; method: string; fields: { name: string; type: string }[] }
interface PolicyProbe { path: string; status: "found" | "missing" | "error"; httpStatus?: number }

interface PrivacyScanResult {
  url: string; finalUrl: string; fetchedAt: string; ok: boolean;
  httpStatus: number | null; error: string | null;
  cookies: PrivacyCookie[]; thirdParties: ThirdPartyRef[];
  trackers: { vendor: string; domains: string[] }[];
  forms: DetectedForm[]; policyProbes: PolicyProbe[];
  cookieBanner: { detected: boolean; vendor: string | null };
  notes: string[];
}

interface DataCategory {
  name: string; icon: LucideIcon; mechanism: string; evidence: string;
  confidence: number; implication: string;
  observation: "Observed" | "Declared" | "Inferred";
}

/* ------------------------------------------------------------------ */
/* Derivation: turn raw observations into the display model            */
/* ------------------------------------------------------------------ */

const FORM_FIELD_MAP: [RegExp, { name: string; icon: LucideIcon; implication: string }][] = [
  [/e-?mail/i, { name: "Email", icon: Mail, implication: "Primary contact identifier; enables cross-site linking." }],
  [/phone|tel|mobile/i, { name: "Phone", icon: Phone, implication: "Regulated PII in several jurisdictions (GDPR/CCPA)." }],
  [/first.?name|last.?name|\bname\b|fullname/i, { name: "Name", icon: User, implication: "Direct identifier — high sensitivity if breached." }],
  [/addr|street|city|zip|postal|country/i, { name: "Address", icon: MapPin, implication: "Location-linked PII; fraud & stalking risk." }],
  [/card|cc[-_]?num|cvc|cvv|payment|iban/i, { name: "Payment info", icon: CreditCard, implication: "PCI-scoped; treat as highly sensitive." }],
  [/pass(word)?|pwd/i, { name: "Credentials", icon: KeyRound, implication: "Authentication secret — must never be logged or leaked." }],
  [/birth|dob|age/i, { name: "Date of birth", icon: Cake, implication: "Age data; special-category adjacent under GDPR." }],
  [/gender|sex/i, { name: "Gender", icon: Users, implication: "Personal characteristic; may be special-category data." }],
];

const TRACKER_DATA: [RegExp, { name: string; implication: string }][] = [
  [/analytics|tag manager|gtag/i, { name: "Usage analytics", implication: "Behavioral profile; consent required in EU." }],
  [/advertis|doubleclick|ads-/i, { name: "Advertising identifiers", implication: "Ad-tech IDs enable cross-site profiling." }],
  [/pixel|facebook|meta/i, { name: "Social media pixel", implication: "Off-site conversion tracking; shares visit data." }],
];

function deriveCategories(r: PrivacyScanResult): DataCategory[] {
  const cats = new Map<string, DataCategory>();
  const add = (c: DataCategory) => { if (!cats.has(c.name)) cats.set(c.name, c); };

  // Form fields → inferred collection
  for (const f of r.forms) {
    for (const field of f.fields) {
      for (const [re, meta] of FORM_FIELD_MAP) {
        if (re.test(field.name) || re.test(field.type)) {
          add({
            name: meta.name, icon: meta.icon,
            mechanism: `Form field "${field.name}" (${field.type})`,
            evidence: `Observed in HTML form markup on ${r.finalUrl}`,
            confidence: 80, implication: meta.implication, observation: "Inferred",
          });
          break;
        }
      }
    }
  }

  // Cookies → observed identifiers
  const persistent = r.cookies.filter((c) => !c.session);
  if (r.cookies.length) {
    add({
      name: "Cookies & identifiers", icon: Cookie,
      mechanism: `${r.cookies.length} Set-Cookie header${r.cookies.length > 1 ? "s" : ""} (${persistent.length} persistent)`,
      evidence: r.cookies.slice(0, 3).map((c) => c.name).join(", ") + (r.cookies.length > 3 ? ` +${r.cookies.length - 3} more` : ""),
      confidence: 97,
      implication: persistent.length ? "Persistent cookies enable cross-session tracking." : "Session cookies only — lower tracking persistence.",
      observation: "Observed",
    });
  }

  // Trackers → observed third parties
  for (const t of r.trackers) {
    const meta = TRACKER_DATA.find(([re]) => re.test(t.vendor)) ?? TRACKER_DATA[TRACKER_DATA.length - 1];
    add({
      name: meta[1].name, icon: Radio,
      mechanism: `Third-party resource${t.domains.length > 1 ? "s" : ""}: ${t.domains.slice(0, 2).join(", ")}`,
      evidence: `Script/link reference observed in page markup — ${t.vendor}`,
      confidence: 90, implication: meta[1].implication, observation: "Observed",
    });
  }

  // Non-tracker third parties
  const otherTp = r.thirdParties.filter((t) => !t.tracker);
  if (otherTp.length) {
    add({
      name: "Third-party services", icon: Globe,
      mechanism: `${otherTp.length} external domain${otherTp.length > 1 ? "s" : ""} referenced`,
      evidence: otherTp.slice(0, 3).map((t) => t.domain).join(", "),
      confidence: 85,
      implication: "Data may be sent to these domains when their resources load.",
      observation: "Observed",
    });
  }

  // IP address — always true for any web request
  add({
    name: "IP address", icon: Globe,
    mechanism: "Server logs + any embedded analytics",
    evidence: "Inherent to every HTTP request to the origin",
    confidence: 99,
    implication: "Quasi-identifier; can be linked to approximate location.",
    observation: "Observed",
  });

  return Array.from(cats.values());
}

function deriveScore(r: PrivacyScanResult, cats: DataCategory[]): number {
  let score = 15; // baseline: every site collects IP
  score += Math.min(r.trackers.length * 12, 48);
  score += Math.min(r.thirdParties.length * 3, 24);
  score += r.cookies.filter((c) => !c.session && !c.secure).length * 4;
  score += cats.filter((c) => c.observation === "Inferred" && c.confidence >= 80).length * 5;
  const policyFound = r.policyProbes.some((p) => p.status === "found");
  if (!policyFound) score += 12;
  if (r.forms.length && !r.cookieBanner.detected) score += 6;
  return Math.max(5, Math.min(98, score));
}

function deriveJourney(r: PrivacyScanResult): { node: string; detail: string }[] {
  const j = [
    { node: "Visitor", detail: "Browser session on " + new URL(r.finalUrl).hostname },
    { node: "Website", detail: new URL(r.finalUrl).hostname },
  ];
  if (r.forms.length) {
    const fields = r.forms.flatMap((f) => f.fields.map((x) => x.name)).slice(0, 4);
    j.push({ node: "Collection point", detail: `${r.forms.length} form(s) — e.g. ${fields.join(", ")}` });
  }
  j.push({ node: "First-party service", detail: "Origin server + its logs" });
  if (r.thirdParties.length) {
    j.push({
      node: "Third-party provider",
      detail: r.trackers.length
        ? `${r.trackers.map((t) => t.vendor).slice(0, 3).join(" · ")}${r.trackers.length > 3 ? "…" : ""}`
        : r.thirdParties.slice(0, 3).map((t) => t.domain).join(" · "),
    });
  }
  const purposes = [
    r.trackers.length ? "analytics/advertising" : null,
    r.forms.length ? "form submissions" : null,
    "server request logs",
  ].filter(Boolean).join(" · ");
  j.push({ node: "Purpose", detail: purposes });
  return j;
}

/* ------------------------------------------------------------------ */
/* Demo scenario — explicitly labelled, for offline demonstration      */
/* ------------------------------------------------------------------ */

const DEMO_RESULT = {
  url: "shop.aurora-retail.demo",
  score: 58,
  transparency: "Partial",
  thirdParties: 14,
  trackers: 9,
  cookies: 23,
  dataCategories: [
    { name: "Name", icon: User, mechanism: "Checkout form + account profile", evidence: "Form fields on /checkout; name= in localStorage", confidence: 96, implication: "Direct identifier — high sensitivity if breached.", observation: "Observed" as const },
    { name: "Email", icon: Mail, mechanism: "Account registration + newsletter", evidence: "email= field; mailchimp.js tracker", confidence: 98, implication: "Primary contact identifier; enables cross-site tracking.", observation: "Observed" as const },
    { name: "Phone", icon: Phone, mechanism: "Shipping & SMS alerts", evidence: "tel= input on /shipping", confidence: 88, implication: "Regulated PII in several jurisdictions (GDPR/CCPA).", observation: "Observed" as const },
    { name: "Address", icon: MapPin, mechanism: "Delivery details", evidence: "Structured address form fields", confidence: 90, implication: "Location-linked PII; fraud & stalking risk.", observation: "Observed" as const },
    { name: "Payment info", icon: CreditCard, mechanism: "Card fields (hosted iframe)", evidence: "Stripe.js iframe detected", confidence: 92, implication: "PCI-scoped; iframe reduces but doesn't eliminate exposure.", observation: "Observed" as const },
    { name: "IP address", icon: Globe, mechanism: "Server logs + analytics", evidence: "Every request; GA4 collects IP", confidence: 99, implication: "Quasi-identifier; can be linked to location.", observation: "Observed" as const },
    { name: "Device & browser", icon: MonitorSmartphone, mechanism: "Fingerprinting scripts", evidence: "fingerprintjs2 loaded; UA + canvas probes", confidence: 85, implication: "Persistent cross-session identifier without cookies.", observation: "Observed" as const },
    { name: "Location", icon: MapPin, mechanism: "Geolocation API + IP inference", evidence: "navigator.geolocation prompt; GA4 geo", confidence: 74, implication: "Precise location is sensitive PII under GDPR.", observation: "Inferred" as const },
    { name: "Cookies & identifiers", icon: Cookie, mechanism: "23 cookies incl. _fbp, _ga, session", evidence: "Set-Cookie headers + JS writes", confidence: 97, implication: "Advertising IDs enable cross-site profiling.", observation: "Observed" as const },
    { name: "Usage information", icon: BarChart3, mechanism: "Page-view & clickstream analytics", evidence: "gtag.js event stream to google-analytics.com", confidence: 95, implication: "Behavioral profile; consent required in EU.", observation: "Declared" as const },
  ] as DataCategory[],
  journey: [
    { node: "Visitor", detail: "Anonymous browser session" },
    { node: "Website", detail: "shop.aurora-retail.demo" },
    { node: "Collection point", detail: "First-party analytics + forms" },
    { node: "First-party service", detail: "Customer DB · order pipeline" },
    { node: "Third-party provider", detail: "Google Analytics · Meta Pixel · Stripe" },
    { node: "Purpose", detail: "Ads · fraud · payments · analytics" },
  ],
  policy: { score: 42, hasPrivacyPolicy: true, hasCookieBanner: true, bannerBlocksTrackers: false, gdprMentions: true, ccpaMentions: true },
};

const STAGES = ["Resolving target", "Fetching page markup", "Classifying cookies", "Mapping third parties", "Probing policy pages", "Scoring exposure"];
const OBS_COLOR: Record<string, string> = { Observed: "#51B9D6", Declared: "#9D91DB", Inferred: "#E9AE55" };

type View =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "live"; r: PrivacyScanResult }
  | { kind: "demo" };

export default function PrivacyPage() {
  const [url, setUrl] = useState("");
  const [view, setView] = useState<View>({ kind: "idle" });
  const [stage, setStage] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const urlOk = /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.trim()) || /^https?:\/\//i.test(url.trim());

  function animateThen(fn: () => void) {
    setStage(0);
    STAGES.forEach((_, i) => setTimeout(() => setStage(i + 1), 450 * (i + 1)));
    setTimeout(fn, 450 * (STAGES.length + 1) + 300);
  }

  async function investigate(target?: string) {
    const t = (target ?? url).trim();
    if (!t) return;
    setUrl(t);
    setError(null);
    setView({ kind: "scanning" });
    animateThen(async () => {
      try {
        const res = await fetch("/api/privacy-scan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: t }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Privacy scan failed.");
        setView({ kind: "live", r: data.result as PrivacyScanResult });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Privacy scan failed.");
        setView({ kind: "idle" });
      }
    });
  }

  function loadDemo() {
    setView({ kind: "scanning" });
    animateThen(() => setView({ kind: "demo" }));
  }

  // ----- derive display model -----
  const live = view.kind === "live" ? view.r : null;
  const cats = live ? deriveCategories(live) : DEMO_RESULT.dataCategories;
  const score = live ? deriveScore(live, cats) : DEMO_RESULT.score;
  const journey = live ? deriveJourney(live) : DEMO_RESULT.journey;
  const thirdParties = live ? live.thirdParties.length : DEMO_RESULT.thirdParties;
  const trackers = live ? live.trackers.length : DEMO_RESULT.trackers;
  const cookies = live ? live.cookies.length : DEMO_RESULT.cookies;
  const policyFound = live ? live.policyProbes.some((p) => p.status === "found") : DEMO_RESULT.policy.hasPrivacyPolicy;
  const cookieBanner = live ? live.cookieBanner.detected : DEMO_RESULT.policy.hasCookieBanner;
  const isDemo = view.kind === "demo";

  const riskDist = [
    { label: "High", value: cats.filter((c) => c.confidence >= 90).length, color: "#E87570" },
    { label: "Medium", value: cats.filter((c) => c.confidence >= 75 && c.confidence < 90).length, color: "#E9AE55" },
    { label: "Low", value: cats.filter((c) => c.confidence < 75).length, color: "#43BE91" },
  ];

  return (
    <AppShell
      title="Privacy Intelligence"
      subtitle="Passive privacy observation — real page markup, headers and policy probes. JS-rendered tracking is out of scope."
      actions={isDemo ? <DemoTag /> : view.kind === "live" ? <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#43BE91] border border-[#43BE91]/40 rounded px-2 py-1">Live observation</span> : undefined}
    >
      <div className="space-y-6">
        {/* Investigation console */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#55616B]" strokeWidth={1.5} />
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && investigate()}
                placeholder="Enter a domain to investigate…"
                aria-label="Target domain for privacy investigation"
                className={cn(
                  "w-full rounded-[8px] border bg-[#0D1115] pl-10 pr-4 py-3 text-sm font-mono text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none transition-colors",
                  url && !urlOk ? "border-[#E87570]/50" : "border-[#29323A] focus:border-[#51B9D6]/50"
                )}
              />
            </div>
            <Button variant="primary" size="md" onClick={() => investigate()} disabled={!url.trim() || view.kind === "scanning" || !urlOk}>
              <Search className="w-4 h-4" strokeWidth={1.5} />
              {view.kind === "scanning" ? "Investigating…" : "Investigate"}
            </Button>
            <Button variant="secondary" size="md" onClick={loadDemo} disabled={view.kind === "scanning"}>
              Demo scenario
            </Button>
          </div>
          {url && !urlOk && <p className="mt-2 text-[11px] font-mono text-[#E87570]">Enter a valid domain or URL (e.g. example.com)</p>}
          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-[8px] border border-[#E87570]/40 bg-[#E87570]/10 px-3 py-2.5 text-[12px] text-[#F1A8B0]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {view.kind === "scanning" && (
            <div className="mt-5 space-y-2" aria-live="polite">
              {STAGES.map((s, i) => (
                <div key={s} className={cn("flex items-center gap-2.5 text-xs font-mono transition-colors", i < stage ? "text-[#43BE91]" : i === stage ? "text-[#F1F4F6]" : "text-[#55616B]")}>
                  {i < stage ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleDot className={cn("w-3.5 h-3.5", i === stage && "animate-pulse")} />}
                  {s}{i === stage && "…"}
                </div>
              ))}
            </div>
          )}
        </div>

        {view.kind === "idle" && (
          <div className="rounded-[10px] border border-dashed border-[#29323A] py-14 text-center">
            <Fingerprint className="w-8 h-8 text-[#55616B] mx-auto mb-3" strokeWidth={1.2} />
            <p className="text-sm text-[#9AA5AE]">Enter a domain above to run a live privacy observation.</p>
            <p className="text-[11px] font-mono text-[#55616B] mt-1">Observes response headers, page markup and policy pages — one passive GET. Use “Demo scenario” for a simulated rich example.</p>
          </div>
        )}

        {(view.kind === "live" || view.kind === "demo") && (
          <>
            {live && !live.ok && (
              <div className="rounded-[10px] border border-[#E9AE55]/40 bg-[#E9AE55]/10 px-4 py-3 text-[12px] text-[#F1F4F6] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E9AE55] shrink-0 mt-0.5" />
                <span>Partial observation — {live.error}. Showing whatever was collected before the failure.</span>
              </div>
            )}

            {/* Score header */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <ScoreCard label="Privacy exposure" value={score} suffix="/100" color={score >= 70 ? "#E87570" : score >= 40 ? "#E9AE55" : "#43BE91"} hint="Heuristic — lower is better" />
              <MetricCard label="Third-party connections" value={thirdParties} icon={Radio} color="#51B9D6" hint="external domains referenced" />
              <MetricCard label="Trackers detected" value={trackers} icon={Eye} color="#9D91DB" hint="known vendors in markup" />
              <MetricCard label="Cookies set" value={cookies} icon={Cookie} color="#E9AE55" hint="from Set-Cookie headers" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Personal data categories */}
              <div className="lg:col-span-2 rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#29323A] flex items-center justify-between">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Personal data signals</p>
                  <span className="text-[10px] font-mono text-[#55616B]">{cats.length} categories</span>
                </div>
                {cats.length === 0 ? (
                  <p className="px-4 py-8 text-sm text-[#9AA5AE] text-center">No data-collection signals observed in the page markup or headers.</p>
                ) : (
                <div className="divide-y divide-[#20282E]">
                  {cats.map((c, i) => (
                    <button key={c.name} onClick={() => setExpanded(expanded === i ? null : i)} className="w-full text-left px-4 py-3 hover:bg-[#181F25]/50 transition-colors" aria-expanded={expanded === i}>
                      <div className="flex items-center gap-3">
                        <c.icon className="w-4 h-4 text-[#51B9D6] shrink-0" strokeWidth={1.5} />
                        <span className="flex-1 text-[13px] text-[#F1F4F6]">{c.name}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border" style={{ color: OBS_COLOR[c.observation], borderColor: `${OBS_COLOR[c.observation]}40` }}>{c.observation}</span>
                        <span className="text-[11px] font-mono text-[#9AA5AE] w-10 text-right">{c.confidence}%</span>
                        <ChevronRight className={cn("w-3.5 h-3.5 text-[#55616B] transition-transform", expanded === i && "rotate-90")} />
                      </div>
                      {expanded === i && (
                        <div className="mt-3 ml-7 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                          <div><p className="font-mono text-[#55616B] mb-1">Mechanism</p><p className="text-[#9AA5AE]">{c.mechanism}</p></div>
                          <div><p className="font-mono text-[#55616B] mb-1">Evidence</p><p className="text-[#9AA5AE] font-mono break-all">{c.evidence}</p></div>
                          <div><p className="font-mono text-[#55616B] mb-1">Implication</p><p className="text-[#9AA5AE]">{c.implication}</p></div>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                )}
              </div>

              {/* Right column: journey + policy + risk */}
              <div className="space-y-4">
                {/* Data journey */}
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-3">Data journey</p>
                  <div className="space-y-0">
                    {journey.map((j, i) => (
                      <div key={j.node} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span className={cn("w-2 h-2 rounded-full mt-1 shrink-0", i === 0 ? "bg-[#E9AE55]" : i === journey.length - 1 ? "bg-[#E87570]" : "bg-[#51B9D6]")} />
                          {i < journey.length - 1 && <span className="w-px flex-1 bg-[#29323A]" />}
                        </div>
                        <div className={cn("pb-3 min-w-0", i === journey.length - 1 && "pb-0")}>
                          <p className="text-[12px] font-medium text-[#F1F4F6]">{j.node}</p>
                          <p className="text-[10px] font-mono text-[#55616B] break-all">{j.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Policy transparency */}
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-3">Policy transparency</p>
                  {live ? (
                    <>
                      <div className="flex items-center gap-3 mb-3">
                        <div>
                          <p className="text-sm font-semibold text-[#F1F4F6]">{policyFound ? "Policy page found" : "No policy page found"}</p>
                          <p className="text-[11px] text-[#9AA5AE]">Cookie banner {cookieBanner ? "detected in markup" : "not detected"}</p>
                        </div>
                      </div>
                      <div className="space-y-1.5 text-[11px] font-mono">
                        {live.policyProbes.map((p) => (
                          <div key={p.path} className="flex items-center gap-2">
                            {p.status === "found" ? <CheckCircle2 className="w-3.5 h-3.5 text-[#43BE91]" /> : p.status === "missing" ? <CircleDot className="w-3.5 h-3.5 text-[#E87570]" /> : <CircleDot className="w-3.5 h-3.5 text-[#55616B]" />}
                            <span className="text-[#9AA5AE]">{p.path}</span>
                            <span className="ml-auto text-[#55616B]">{p.status === "found" ? `HTTP ${p.httpStatus}` : p.status}</span>
                          </div>
                        ))}
                        <div className="flex items-center gap-2 pt-1 border-t border-[#20282E]">
                          {cookieBanner ? <CheckCircle2 className="w-3.5 h-3.5 text-[#43BE91]" /> : <CircleDot className="w-3.5 h-3.5 text-[#E87570]" />}
                          <span className="text-[#9AA5AE]">Cookie consent mechanism{live.cookieBanner.vendor ? ` (${live.cookieBanner.vendor})` : ""}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 mb-3">
                        <div className="relative w-14 h-14">
                          <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
                            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#181F25" strokeWidth="3.5" />
                            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#E9AE55" strokeWidth="3.5" strokeDasharray={`${(DEMO_RESULT.policy.score / 100) * 97.4} 97.4`} strokeLinecap="round" />
                          </svg>
                          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-[#F1F4F6]">{DEMO_RESULT.policy.score}</span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#F1F4F6]">{DEMO_RESULT.policy.hasPrivacyPolicy ? "Policy present" : "No policy"}</p>
                          <p className="text-[11px] text-[#9AA5AE]">Cookie banner {DEMO_RESULT.policy.hasCookieBanner ? "present" : "missing"}</p>
                        </div>
                      </div>
                      <div className="space-y-1.5 text-[11px] font-mono">
                        <PolicyRow ok={DEMO_RESULT.policy.gdprMentions} label="GDPR references" />
                        <PolicyRow ok={DEMO_RESULT.policy.ccpaMentions} label="CCPA/CPRA references" />
                        <PolicyRow ok={false} label="Data-retention schedule disclosed" warn />
                        <PolicyRow ok={false} label="Third-party vendor list published" warn />
                      </div>
                    </>
                  )}
                </div>

                {/* Risk distribution */}
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-3">Detection confidence</p>
                  {riskDist.map((d) => (
                    <div key={d.label} className="flex items-center gap-2.5 mb-2 last:mb-0">
                      <span className="w-14 text-[11px] text-[#9AA5AE]">{d.label}</span>
                      <div className="flex-1 h-1.5 rounded-full bg-[#181F25] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${cats.length ? (d.value / cats.length) * 100 : 0}%`, background: d.color }} />
                      </div>
                      <span className="w-5 text-right text-[11px] font-mono text-[#F1F4F6]">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Live detail panels */}
            {live && (live.thirdParties.length > 0 || live.cookies.length > 0 || live.forms.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#29323A]">
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Third-party domains</p>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#20282E]">
                    {live.thirdParties.map((t) => (
                      <div key={t.domain} className="px-4 py-2.5 flex items-center gap-3">
                        <ExternalLink className="w-3.5 h-3.5 text-[#55616B] shrink-0" />
                        <span className="flex-1 text-[12px] font-mono text-[#DCE2E9] truncate">{t.domain}</span>
                        {t.tracker && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#9D91DB]/40 text-[#9D91DB]" title={t.vendor || "tracker"}>tracker</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#29323A]">
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Cookies observed</p>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#20282E]">
                    {live.cookies.length === 0 && <p className="px-4 py-6 text-[12px] text-[#55616B]">No Set-Cookie headers observed.</p>}
                    {live.cookies.map((c, i) => (
                      <div key={i} className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-mono text-[#DCE2E9] truncate">{c.name}</span>
                          {!c.secure && <span className="text-[9px] font-mono px-1 py-0.5 rounded border border-[#E87570]/40 text-[#E87570]">insecure</span>}
                          {c.session && <span className="text-[9px] font-mono px-1 py-0.5 rounded border border-[#29323A] text-[#9AA5AE]">session</span>}
                        </div>
                        <p className="text-[10px] font-mono text-[#55616B] mt-0.5">
                          {c.firstParty ? "first-party" : "third-party"} · {c.sameSite ? `SameSite=${c.sameSite}` : "no SameSite"}{c.httpOnly ? " · HttpOnly" : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#29323A]">
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Forms in markup</p>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#20282E]">
                    {live.forms.length === 0 && <p className="px-4 py-6 text-[12px] text-[#55616B]">No forms with named fields observed.</p>}
                    {live.forms.map((f, i) => (
                      <div key={i} className="px-4 py-2.5">
                        <p className="text-[11px] font-mono text-[#55616B] mb-1">{f.method.toUpperCase()} {f.action || "(same origin)"}</p>
                        <div className="flex flex-wrap gap-1">
                          {f.fields.slice(0, 8).map((x) => (
                            <span key={x.name} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0D1115] border border-[#29323A] text-[#9AA5AE]">{x.name}:{x.type}</span>
                          ))}
                          {f.fields.length > 8 && <span className="text-[10px] font-mono text-[#55616B]">+{f.fields.length - 8}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-2">Observation coverage</p>
              {live ? (
                <ul className="space-y-1 text-[11px] font-mono text-[#9AA5AE] list-disc pl-4">
                  {live.notes.map((n) => <li key={n}>{n}</li>)}
                  <li>Fetched {live.finalUrl} — HTTP {live.httpStatus} at {new Date(live.fetchedAt).toLocaleTimeString()}.</li>
                </ul>
              ) : (
                <p className="text-[11px] font-mono text-[#55616B]">Simulated scenario — no network requests were made. Switch to a live domain for real observations.</p>
              )}
            </div>

            {isDemo && (
              <p className="text-[10px] font-mono text-[#55616B] flex items-center gap-1.5">
                <ShieldAlert className="w-3 h-3" /> Demo scenario — all findings on this view are simulated demonstration data.
              </p>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

function ScoreCard({ label, value, suffix, color, hint }: { label: string; value: number; suffix: string; color: string; hint: string }) {
  return (
    <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] px-4 py-3.5">
      <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9AA5AE]">{label}</p>
      <p className="mt-1 text-[26px] font-semibold tracking-tight leading-none" style={{ color }}>{value}<span className="text-sm text-[#55616B]">{suffix}</span></p>
      <p className="mt-1 text-[11px] text-[#9AA5AE]">{hint}</p>
    </div>
  );
}

function MetricCard({ label, value, icon: Icon, color, hint }: { label: string; value: number; icon: LucideIcon; color: string; hint: string }) {
  return (
    <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] px-4 py-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9AA5AE]">{label}</p>
        <Icon className="w-4 h-4" style={{ color }} strokeWidth={1.5} />
      </div>
      <p className="mt-1 text-[26px] font-semibold tracking-tight leading-none text-[#F1F4F6]">{value}</p>
      <p className="mt-1 text-[11px] text-[#9AA5AE]">{hint}</p>
    </div>
  );
}

function PolicyRow({ ok, label, warn }: { ok: boolean; label: string; warn?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? <CheckCircle2 className="w-3.5 h-3.5 text-[#43BE91]" /> : <CircleDot className={cn("w-3.5 h-3.5", warn ? "text-[#E9AE55]" : "text-[#E87570]")} />}
      <span className={ok ? "text-[#9AA5AE]" : "text-[#F1F4F6]"}>{label}</span>
    </div>
  );
}
