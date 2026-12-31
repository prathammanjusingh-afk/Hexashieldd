"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { DEMO_SCANS } from "@/lib/demo-data";
import { listVerifications, VerificationRecord } from "@/lib/ops-store";
import { cn } from "@/lib/utils";
import { Search, FileText, Lock, Globe, ShieldCheck, X, Download } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/* Evidence Center — library of observation artifacts derived from stored
   scan results (headers, TLS, DNS, cookie, finding evidence) plus
   verification outcomes. No fabricated files; entries reference real
   scan telemetry or are labelled simulated. */

interface EvidenceItem {
  id: string;
  kind: "header" | "tls" | "dns" | "cookie" | "finding" | "verification";
  title: string;
  source: string;
  timestamp: string;
  detail: string;
  icon: LucideIcon;
}

const KIND_META: Record<EvidenceItem["kind"], { label: string; color: string }> = {
  header: { label: "HTTP header", color: "#51B9D6" },
  tls: { label: "TLS", color: "#9D91DB" },
  dns: { label: "DNS", color: "#E9AE55" },
  cookie: { label: "Cookie", color: "#E9AE55" },
  finding: { label: "Finding", color: "#E87570" },
  verification: { label: "Verification", color: "#43BE91" },
};

function buildEvidence(verifications: VerificationRecord[]): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  for (const scan of DEMO_SCANS) {
    // TLS
    if (scan.ssl_details) {
      items.push({
        id: `ev-tls-${scan.scan_id}`, kind: "tls",
        title: `TLS handshake — ${scan.domain}`, source: scan.normalized_url,
        timestamp: scan.timestamp, icon: Lock,
        detail: `Protocol ${scan.ssl_details.protocol ?? "?"} · cipher ${scan.ssl_details.cipher ?? "?"} · issuer ${scan.ssl_details.issuer ?? "?"} · ${scan.ssl_details.days_remaining ?? "?"} days remaining · valid: ${scan.ssl_details.valid ? "yes" : "no"}`,
      });
    }
    // DNS
    if (scan.dns_details) {
      const d = scan.dns_details;
      items.push({
        id: `ev-dns-${scan.scan_id}`, kind: "dns",
        title: `DNS posture — ${scan.domain}`, source: scan.normalized_url,
        timestamp: scan.timestamp, icon: Globe,
        detail: `SPF ${d.spf_present ? "present" : "MISSING"} · DMARC ${d.dmarc_present ? "present" : "MISSING"} · CAA ${d.caa_present ? "present" : "not set"} · A: ${d.a.join(", ") || "none"} · MX: ${d.mx.map((m) => m.exchange).join(", ") || "n/a"}`,
      });
    }
    // Headers
    const missing = scan.missing_headers ?? [];
    items.push({
      id: `ev-hdr-${scan.scan_id}`, kind: "header",
      title: `Response headers — ${scan.domain}`, source: scan.normalized_url,
      timestamp: scan.timestamp, icon: FileText,
      detail: `${Object.keys(scan.headers_detected).length} headers observed · ${missing.length} security headers missing: ${missing.join(", ") || "none"}`,
    });
    // Cookies
    if (scan.cookies_detected.length) {
      items.push({
        id: `ev-ck-${scan.scan_id}`, kind: "cookie",
        title: `Cookie attributes — ${scan.domain}`, source: scan.normalized_url,
        timestamp: scan.timestamp, icon: FileText,
        detail: `${scan.cookies_detected.length} Set-Cookie headers · ${scan.cookies_detected.filter((c) => !c.secure || !c.httpOnly).length} missing Secure/HttpOnly flags`,
      });
    }
    // Findings with evidence
    for (const f of scan.findings) {
      if (f.evidence) {
        items.push({
          id: `ev-f-${scan.scan_id}-${f.id}`, kind: "finding",
          title: f.title, source: `${scan.domain} · ${f.id}`,
          timestamp: scan.timestamp, icon: FileText,
          detail: `Severity ${f.severity} · ${f.category}\nEvidence: ${f.evidence}`,
        });
      }
    }
  }
  for (const v of verifications) {
    items.push({
      id: `ev-v-${v.id}`, kind: "verification",
      title: `Verification ${v.status} — ${v.findingTitle}`, source: v.assetDomain,
      timestamp: v.completedAt ?? v.requestedAt, icon: ShieldCheck,
      detail: v.note ?? `Status: ${v.status} · requested ${v.requestedAt}`,
    });
  }
  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export default function EvidencePage() {
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<string>("all");
  const [sel, setSel] = useState<EvidenceItem | null>(null);

  useEffect(() => { setItems(buildEvidence(listVerifications())); }, []);

  useEffect(() => {
    if (!sel) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSel(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel]);

  const kinds = useMemo(() => Array.from(new Set(items.map((i) => i.kind))), [items]);
  const filtered = useMemo(() => items.filter((i) =>
    (kind === "all" || i.kind === kind) && (!q || `${i.title} ${i.source} ${i.detail}`.toLowerCase().includes(q.toLowerCase()))
  ), [items, kind, q]);

  return (
    <AppShell
      title="Evidence Center"
      subtitle="Observation artifacts from scans and verifications — headers, TLS, DNS, cookies, findings."
      actions={<DemoTag />}
    >
      <div className="space-y-4">
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#68747E]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search evidence…" className="w-full rounded-[7px] border border-[#29323A] bg-[#0D1115] pl-8 pr-3 py-1.5 text-xs text-[#F1F4F6] placeholder:text-[#68747E] focus:outline-none focus:border-[#E9AE55]/40" />
          </div>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-[7px] border border-[#29323A] bg-[#0D1115] px-2.5 py-1.5 text-xs text-[#F1F4F6] focus:outline-none" aria-label="Filter by kind">
            <option value="all">All types</option>
            {kinds.map((k) => <option key={k} value={k}>{KIND_META[k as EvidenceItem["kind"]].label}</option>)}
          </select>
          <span className="text-[11px] font-mono text-[#68747E]">{filtered.length} artifacts</span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[#29323A] py-14 text-center">
            <FileText className="w-7 h-7 text-[#68747E] mx-auto mb-2" />
            <p className="text-sm text-[#9AA5AE]">No evidence matches the current filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filtered.map((ev) => {
              const meta = KIND_META[ev.kind];
              return (
                <button key={ev.id} onClick={() => setSel(ev)} className="text-left rounded-[10px] border border-[#29323A] bg-[#12171C] p-4 hover:border-[#E9AE55]/30 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[8px] bg-[#181F25] border border-[#29323A] flex items-center justify-center shrink-0">
                      <ev.icon className="w-4 h-4" style={{ color: meta.color }} strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-medium text-[#F1F4F6] line-clamp-2">{ev.title}</p>
                      <p className="text-[10px] font-mono text-[#68747E] truncate mt-0.5">{ev.source}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[9px] font-mono uppercase tracking-[0.12em] px-1.5 py-0.5 rounded border" style={{ color: meta.color, borderColor: `${meta.color}40` }}>{meta.label}</span>
                    <span className="text-[10px] font-mono text-[#68747E]">{new Date(ev.timestamp).toLocaleDateString()}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail drawer */}
      {sel && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Evidence detail: ${sel.title}`}
          onKeyDown={(e) => { if (e.key === "Escape") setSel(null); }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setSel(null)} />
          <aside className="relative w-full max-w-lg h-full bg-[#12171C] border-l border-[#29323A] overflow-y-auto">
            <div className="sticky top-0 bg-[#12171C]/95 backdrop-blur border-b border-[#29323A] px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#68747E]">{KIND_META[sel.kind].label} evidence</p>
                <h2 className="text-sm font-semibold text-[#F1F4F6] mt-1">{sel.title}</h2>
              </div>
              <button onClick={() => setSel(null)} className="p-1.5 rounded-[6px] text-[#9AA5AE] hover:text-[#F1F4F6] hover:bg-[#181F25]" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <dl className="rounded-[8px] border border-[#29323A] bg-[#0D1115] divide-y divide-[#20282E]">
                {[["Source", sel.source], ["Captured", new Date(sel.timestamp).toLocaleString()], ["Artifact ID", sel.id]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-xs">
                    <dt className="text-[#9AA5AE]">{k}</dt><dd className="font-mono text-[#F1F4F6] text-right break-all">{v}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#68747E] mb-2">Observed data</p>
                <pre className="rounded-[8px] border border-[#29323A] bg-[#0D1115] p-4 text-[11px] font-mono text-[#9AA5AE] whitespace-pre-wrap leading-relaxed">{sel.detail}</pre>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => {
                  const blob = new Blob([`HexaShield Evidence\nID: ${sel.id}\nKind: ${sel.kind}\nSource: ${sel.source}\nCaptured: ${sel.timestamp}\n\n${sel.detail}`], { type: "text/plain" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = `${sel.id}.txt`;
                  a.click();
                  URL.revokeObjectURL(a.href);
                }}>
                  <Download className="w-3.5 h-3.5" /> Export artifact
                </Button>
                <span className="text-[10px] font-mono text-[#68747E] self-center">Derived from stored scan telemetry — not a fabricated file.</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
