"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckSquare,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PageEnter } from "@/components/ui/Motion";
import { buttonStyles, controlCheckboxClass } from "@/components/ui/Button";

const ARTICLES = [
  {
    id: "csp-guide",
    category: "HTTP Headers",
    readTime: "5 min read",
    title: "Deploying a Strict Content-Security-Policy Without Breaking Production",
    summary:
      "Start with Content-Security-Policy-Report-Only, eliminate unsafe-inline with cryptographic nonces, and lock down object-src and frame-ancestors.",
    snippet: `Content-Security-Policy: default-src 'self'; script-src 'self' 'strict-dynamic'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';`,
  },
  {
    id: "tls-hsts",
    category: "Transport Security",
    readTime: "4 min read",
    title: "TLS 1.3 Hardening & HSTS Preload Rollout Strategy",
    summary:
      "Verify full certificate chains, enable TLS 1.3 AEAD ciphers, and ramp HSTS max-age gradually from 5 minutes to 1 year before enabling preload.",
    snippet: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`,
  },
  {
    id: "cookie-flags",
    category: "Session Defense",
    readTime: "3 min read",
    title: "Why Session Cookies Need Secure, HttpOnly, and SameSite",
    summary:
      "Prevent client-side script exfiltration and cross-site request forgery by scoping authentication cookies with __Host- prefixes.",
    snippet: `Set-Cookie: __Host-sid=token; Path=/; Secure; HttpOnly; SameSite=Lax`,
  },
  {
    id: "dns-dmarc",
    category: "DNS & Email",
    readTime: "4 min read",
    title: "Closing Domain Spoofing Gaps with SPF, DKIM, DMARC, and CAA",
    summary:
      "Move DMARC from p=none monitoring to p=reject enforcement and publish CAA DNS records to restrict certificate issuance.",
    snippet: `_dmarc.example.com. IN TXT "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s"`,
  },
];

const CHECKLIST_ITEMS = [
  "Enforce HTTPS 301 redirects across all apex and www subdomains",
  "Enable HSTS with max-age >= 31536000 and includeSubDomains",
  "Configure Content-Security-Policy restricting script-src and frame-ancestors",
  "Set X-Content-Type-Options: nosniff and Referrer-Policy",
  "Mark all session cookies Secure, HttpOnly, and SameSite=Lax or Strict",
  "Publish SPF and DMARC (p=quarantine or p=reject) DNS TXT records",
  "Suppress verbose Server and X-Powered-By version headers",
];

const FAQS = [
  {
    q: "Is HexaShield safe to run on production websites?",
    a: "Yes. HexaShield performs strictly non-invasive passive checks—DNS lookups, a standard TLS handshake, and a single HTTP GET header inspection. It never runs brute-force attacks, SQLi/XSS payloads, or port floods.",
  },
  {
    q: "How does HexaShield prevent SSRF against internal networks?",
    a: "Before making any outbound request, the URL validator enforces HTTP/HTTPS schemes and resolves the hostname IP against an explicit blocklist covering loopback, RFC 1918 private subnets, link-local metadata (169.254.0.0/16), and IPv6 local addresses.",
  },
  {
    q: "What is the difference between Live Inspection and Demo Simulation?",
    a: "Live Inspection queries the real target domain over the network and reports observed headers, TLS certificates, and DNS records. Demo Simulation generates deterministic sample reports for .demo targets or offline evaluation and clearly marks them as Simulated Demo.",
  },
  {
    q: "Can I export reports for compliance or stakeholders?",
    a: "Yes. Every report page and dashboard row includes one-click PDF export powered by jsPDF with executive summary scores, certificate details, and prioritized remediation steps.",
  },
];

export default function ResourcesPage() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({ 0: true, 1: true });
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const categories = ["All", "HTTP Headers", "Transport Security", "Session Defense", "DNS & Email"];
  const visibleArticles =
    selectedCategory === "All"
      ? ARTICLES
      : ARTICLES.filter((a) => a.category === selectedCategory);

  const completedCount = Object.values(checkedItems).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6]">
      <PublicNavbar />

      <main id="main-content" className="pt-28 pb-20 max-w-7xl mx-auto px-6 lg:px-8">
        <PageEnter className="space-y-16">
        <div className="max-w-3xl space-y-3">
          <p className="text-sm font-mono text-[#9AA5AE]">Knowledge base</p>
          <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.02em] text-[#F1F4F6]">
            Security guides, checklists, and FAQs
          </h1>
          <p className="text-base text-[#9AA5AE]">
            Practical engineering references for eliminating the web configuration weaknesses
            HexaShield surfaces.
          </p>
        </div>

        {/* Educational Guides */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
              <h2 className="text-2xl font-medium text-[#F1F4F6]">Website security guides</h2>
            </div>
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-8 px-3 rounded-[5px] text-xs font-mono font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9AA5AE]/60 ${
                    selectedCategory === cat
                      ? "bg-[#181F25] border border-[#9AA5AE]/40 text-[#9AA5AE]"
                      : "border border-transparent text-[#68747E] hover:text-[#F1F4F6]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleArticles.map((art) => (
              <article key={art.id} className="hex-card rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#9AA5AE]">{art.category}</span>
                  <span className="text-[#68747E]">{art.readTime}</span>
                </div>
                <h3 className="text-lg font-medium text-[#F1F4F6]">{art.title}</h3>
                <p className="text-sm text-[#9AA5AE] leading-relaxed">{art.summary}</p>
                <pre className="p-3.5 rounded-[6px] bg-[#0D1115] border border-[#29323A] text-xs font-mono text-[#F1F4F6] overflow-x-auto">
                  {art.snippet}
                </pre>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Security Hardening Checklist */}
        <section className="hex-card rounded-lg p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#29323A] pb-4">
            <div className="flex items-center gap-2.5">
              <CheckSquare className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
              <div>
                <h2 className="text-xl font-medium text-[#F1F4F6]">
                  Production launch hardening checklist
                </h2>
                <p className="text-xs text-[#68747E]">
                  Track your defensive posture readiness before deploying to production
                </p>
              </div>
            </div>
            <div className="text-xs font-mono text-[#9AA5AE] tabular-nums">
              {completedCount}/{CHECKLIST_ITEMS.length} verified
            </div>
          </div>

          <div className="space-y-2">
            {CHECKLIST_ITEMS.map((item, idx) => {
              const checked = !!checkedItems[idx];
              return (
                <label
                  key={item}
                  className={`flex items-center gap-3 p-3.5 rounded-[6px] border cursor-pointer transition-colors ${
                    checked
                      ? "bg-[#0D1115] border-[#43BE91]/40 text-[#F1F4F6]"
                      : "bg-[#0D1115] border-[#29323A] text-[#9AA5AE] hover:border-[#444444]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className={controlCheckboxClass}
                  />
                  <span className="text-sm">{item}</span>
                </label>
              );
            })}
          </div>
        </section>

        {/* FAQs */}
        <section className="space-y-5">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} />
            <h2 className="text-2xl font-medium text-[#F1F4F6]">Frequently asked questions</h2>
          </div>

          <div className="space-y-2.5">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="hex-card rounded-lg overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#191919]/50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9AA5AE]/60"
                  >
                    <span className="text-sm sm:text-base font-medium text-[#F1F4F6]">
                      {faq.q}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#9AA5AE] shrink-0" strokeWidth={1.5} />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#68747E] shrink-0" strokeWidth={1.5} />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-[#9AA5AE] leading-relaxed border-t border-[#29323A] pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex items-center justify-between flex-wrap gap-4 p-6 rounded-lg bg-[#0D1115] border border-[#29323A]">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
            <span className="text-sm text-[#F1F4F6]">
              Ready to verify these controls on your own domain?
            </span>
          </div>
          <Link
            href="/scanner"
            className={buttonStyles({ variant: "primary", size: "sm" })}
          >
            Run website scan
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>
              </PageEnter>
      </main>

      <PublicFooter />
    </div>
  );
}
