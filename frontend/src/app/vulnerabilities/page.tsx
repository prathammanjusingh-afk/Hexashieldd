"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { SeverityBadge } from "@/components/ui/SecurityPrimitives";
import { listVulnerabilities } from "@/lib/services";
import { DEMO_TEAM } from "@/lib/ops-data";
import { VulnRecord, VulnStatus } from "@/lib/ops-data";
import { Severity } from "@/types/security";
import { cn } from "@/lib/utils";
import { Search, X } from "lucide-react";

const STATUSES: VulnStatus[] = ["Open", "In Progress", "Resolved", "Accepted Risk"];
const SEVERITIES: ("ALL" | Severity)[] = ["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];

const STATUS_STYLE: Record<VulnStatus, string> = {
  Open: "text-[#E87570] border-[#E87570]/30 bg-[#E87570]/[0.06]",
  "In Progress": "text-[#51B9D6] border-[#51B9D6]/30 bg-[#51B9D6]/[0.06]",
  Resolved: "text-[#43BE91] border-[#43BE91]/30 bg-[#43BE91]/[0.06]",
  "Accepted Risk": "text-[#E9AE55] border-[#E9AE55]/30 bg-[#E9AE55]/[0.06]",
};

export default function VulnerabilitiesPage() {
  const [vulns, setVulns] = useState<VulnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sev, setSev] = useState<"ALL" | Severity>("ALL");
  const [status, setStatus] = useState<"ALL" | VulnStatus>("ALL");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<VulnRecord | null>(null);

  useEffect(() => {
    listVulnerabilities().then((v) => { setVulns(v); setLoading(false); });
  }, []);

  const filtered = useMemo(() => vulns.filter((v) => {
    if (sev !== "ALL" && v.severity !== sev) return false;
    if (status !== "ALL" && v.status !== status) return false;
    if (q && !(`${v.title} ${v.assetDomain} ${v.cve ?? ""} ${v.category}`.toLowerCase().includes(q.toLowerCase()))) return false;
    return true;
  }), [vulns, sev, status, q]);

  function setVulnStatus(id: string, s: VulnStatus) {
    setVulns((prev) => prev.map((v) => (v.id === id ? { ...v, status: s } : v)));
    setSelected((prev) => (prev?.id === id ? { ...prev, status: s } : prev));
  }

  function assign(id: string, assignee: string) {
    setVulns((prev) => prev.map((v) => (v.id === id ? { ...v, assignee } : v)));
    setSelected((prev) => (prev?.id === id ? { ...prev, assignee } : prev));
  }

  return (
    <AppShell
      title="Vulnerability Management"
      subtitle="Every finding across all scans, severity-ranked with workflow status."
      actions={<DemoTag />}
    >
      <MountStagger className="space-y-5">
        {/* Filters */}
        <MountItem className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#55616B]" strokeWidth={1.5} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, asset, CVE…"
              className="w-full rounded-[10px] border border-[#29323A] bg-[#12171C] pl-9 pr-3 py-2 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {SEVERITIES.map((s) => (
              <button
                key={s}
                onClick={() => setSev(s)}
                className={cn(
                  "text-xs font-mono px-3 py-1.5 rounded-[8px] border transition-colors",
                  sev === s ? "border-[#51B9D6]/50 bg-[#51B9D6]/10 text-[#51B9D6]" : "border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]"
                )}
              >
                {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "ALL" | VulnStatus)}
            className="rounded-[10px] border border-[#29323A] bg-[#12171C] px-3 py-2 text-sm text-[#9AA5AE] focus:outline-none focus:border-[#51B9D6]/50"
          >
            <option value="ALL">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </MountItem>

        {/* Table */}
        <MountItem className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#9AA5AE]">Loading findings…</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#9AA5AE]">No findings match the current filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="border-b border-[#29323A] text-left text-[11px] font-mono uppercase tracking-wider text-[#55616B]">
                    <th className="px-5 py-3 font-medium">Finding</th>
                    <th className="px-5 py-3 font-medium">Asset</th>
                    <th className="px-5 py-3 font-medium">Severity</th>
                    <th className="px-5 py-3 font-medium">CVSS</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Assignee</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((v) => (
                    <tr
                      key={v.id}
                      onClick={() => setSelected(v)}
                      className="border-b border-[#20282E] hover:bg-[#0D1115] cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3.5 max-w-[320px]">
                        <div className="text-[#F1F4F6] truncate">{v.title}</div>
                        <div className="text-[11px] font-mono text-[#55616B] mt-0.5">{v.category}{v.cve ? ` · ${v.cve}` : ""}</div>
                      </td>
                      <td className="px-5 py-3.5 text-[#9AA5AE] font-mono text-xs whitespace-nowrap">{v.assetDomain}</td>
                      <td className="px-5 py-3.5"><SeverityBadge severity={v.severity} /></td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#9AA5AE]">{v.cvss?.toFixed(1) ?? "—"}</td>
                      <td className="px-5 py-3.5">
                        <span className={cn("inline-flex rounded-[5px] border px-2 py-0.5 text-[11px] font-mono", STATUS_STYLE[v.status])}>{v.status}</span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#9AA5AE]">{v.assignee ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </MountItem>

        <p className="text-xs text-[#55616B]">
          {filtered.length} finding{filtered.length === 1 ? "" : "s"} shown · status & assignment are frontend demo state — wire to PATCH endpoints later.
        </p>
      </MountStagger>

      {/* Detail drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-xl h-full bg-[#0D1115] border-l border-[#29323A] overflow-y-auto">
            <div className="sticky top-0 bg-[#0D1115]/95 backdrop-blur border-b border-[#29323A] px-6 py-4 flex items-start justify-between">
              <div>
                <SeverityBadge severity={selected.severity} />
                <h2 className="text-lg font-medium text-[#F1F4F6] mt-2 leading-snug">{selected.title}</h2>
                <p className="text-xs font-mono text-[#55616B] mt-1">{selected.assetDomain} · {selected.category}</p>
              </div>
              <button onClick={() => setSelected(null)} className="p-2 rounded-[8px] text-[#9AA5AE] hover:text-[#F1F4F6] hover:bg-[#12171C]" aria-label="Close">
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-6 space-y-6 text-sm">
              <div className="grid grid-cols-2 gap-3">
                {selected.cve && <Meta label="CVE" value={selected.cve} />}
                {selected.cwe && <Meta label="CWE" value={selected.cwe} />}
                <Meta label="CVSS (est.)" value={selected.cvss?.toFixed(1) ?? "—"} />
                <Meta label="Detected" value={new Date(selected.detectedAt).toLocaleDateString()} />
              </div>
              <Section title="Description" body={selected.description} />
              <Section title="Business impact" body={selected.impact} accent="#E87570" />
              <Section title="Remediation" body={selected.remediation} accent="#43BE91" />
              {selected.snippet && (
                <pre className="rounded-[10px] border border-[#29323A] bg-[#080A0C] p-4 text-xs font-mono text-[#51B9D6] overflow-x-auto whitespace-pre-wrap">{selected.snippet}</pre>
              )}
              {selected.evidence && <Section title="Evidence" body={selected.evidence} accent="#DCE2E9" />}

              {/* Workflow controls */}
              <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4 space-y-4">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B] mb-2">Status</p>
                  <div className="flex flex-wrap gap-2">
                    {STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setVulnStatus(selected.id, s)}
                        className={cn(
                          "text-xs px-3 py-1.5 rounded-[8px] border transition-colors",
                          selected.status === s ? STATUS_STYLE[s] + " font-medium" : "border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B] mb-2">Assign to</p>
                  <div className="flex flex-wrap gap-2">
                    {DEMO_TEAM.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => assign(selected.id, m.name)}
                        className={cn(
                          "text-xs px-3 py-1.5 rounded-[8px] border transition-colors",
                          selected.assignee === m.name ? "border-[#51B9D6]/50 bg-[#51B9D6]/10 text-[#51B9D6]" : "border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]"
                        )}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
                <Link
                  href={`/report/${selected.scanId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-[#51B9D6] hover:underline"
                >
                  View full scan report →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] px-3 py-2.5">
      <p className="text-[10px] font-mono uppercase tracking-wider text-[#55616B]">{label}</p>
      <p className="text-sm text-[#F1F4F6] font-mono mt-0.5">{value}</p>
    </div>
  );
}

function Section({ title, body, accent = "#9AA5AE" }: { title: string; body: string; accent?: string }) {
  return (
    <div>
      <p className="text-[11px] font-mono uppercase tracking-wider mb-1.5" style={{ color: accent }}>{title}</p>
      <p className="text-[#DCE2E9] leading-relaxed">{body}</p>
    </div>
  );
}
