"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { listVulnerabilities } from "@/lib/services";
import { listFixes, proposeFix, setFixStatus, requestVerification, FixRecord } from "@/lib/ops-store";
import { VulnRecord } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { Wrench, Check, X, ShieldCheck, Clock, FileSearch, ChevronRight } from "lucide-react";

/* Proof-of-Fix Workbench — simulated remediation workflow.
   Finding → proposed fix → review → approve/reject → verification request.
   Nothing here modifies any external system; all state is local demo data. */

const STATUS_STYLE: Record<FixRecord["status"], { label: string; color: string }> = {
  proposed: { label: "Proposed", color: "#51B9D6" },
  approved: { label: "Approved", color: "#E9AE55" },
  rejected: { label: "Rejected", color: "#68747E" },
  "verification-requested": { label: "Verification requested", color: "#9D91DB" },
  verified: { label: "Verified", color: "#43BE91" },
  "verification-failed": { label: "Verification failed", color: "#E87570" },
};

function buildProposal(v: VulnRecord): { proposal: string; before: string; after: string } {
  const snippet = v.snippet ?? "# no snippet available";
  const before = v.evidence ?? "# observed response did not include the required control";
  const after = snippet;
  const proposal = `Apply the recommended ${v.category.toLowerCase()} remediation on ${v.assetDomain}:\n\n${v.remediation}\n\nDeploy to staging first, confirm no regressions, then request verification. This proposal does not modify the target — it is a reviewable change plan.`;
  return { proposal, before, after };
}

export default function ProofOfFixPage() {
  const [vulns, setVulns] = useState<VulnRecord[] | null>(null);
  const [sel, setSel] = useState<VulnRecord | null>(null);
  const [fixes, setFixes] = useState<FixRecord[]>([]);
  const [tab, setTab] = useState<"queue" | "fixes">("queue");
  const [verifying, setVerifying] = useState<string | null>(null);

  const refresh = () => setFixes(listFixes());
  useEffect(() => {
    listVulnerabilities().then((v) => { setVulns(v); setSel((s) => s ?? v.find((x) => x.status !== "Resolved") ?? v[0] ?? null); });
    refresh();
  }, []);

  const proposal = useMemo(() => (sel ? buildProposal(sel) : null), [sel]);
  const selFix = sel ? fixes.find((f) => f.vulnId === sel.findingId || f.findingTitle === sel.title) : null;

  function approve(fixId: string) {
    setFixStatus(fixId, "approved", "Fix approved for verification");
    refresh();
  }
  function reject(fixId: string) {
    setFixStatus(fixId, "rejected", "Fix rejected — needs rework");
    refresh();
  }
  function requestVer(fixId: string) {
    setVerifying(fixId);
    setTimeout(() => { requestVerification(fixId); setVerifying(null); refresh(); }, 700);
  }
  function propose() {
    if (!sel || !proposal) return;
    const f = proposeFix({
      vulnId: sel.id,
      findingTitle: sel.title,
      assetDomain: sel.assetDomain,
      proposal: proposal.proposal,
      before: proposal.before,
      after: proposal.after,
    });
    refresh();
    setTab("fixes");
    void f;
  }

  const openVulns = (vulns ?? []).filter((v) => v.status !== "Resolved").slice(0, 20);

  return (
    <AppShell
      title="Proof-of-Fix Workbench"
      subtitle="Review proposed remediations, approve changes, and request verification. Simulated workflow — no external system is modified."
      actions={<DemoTag />}
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex items-center gap-1 rounded-[8px] border border-[#29323A] bg-[#0D1115] p-1 w-fit">
          {([["queue", "Finding queue"], ["fixes", `Proposed fixes (${fixes.length})`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={cn("px-3.5 py-1.5 rounded-[6px] text-xs font-mono transition-colors", tab === k ? "bg-[#181F25] text-[#F1F4F6]" : "text-[#9AA5AE] hover:text-[#F1F4F6]")}>{l}</button>
          ))}
        </div>

        {tab === "queue" ? (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Finding list */}
            <div className="lg:col-span-2 rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#29323A]"><p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Open findings ({openVulns.length})</p></div>
              <div className="divide-y divide-[#20282E] max-h-[560px] overflow-y-auto">
                {vulns === null && <p className="px-4 py-6 text-xs text-[#68747E]">Loading findings…</p>}
                {openVulns.map((v) => (
                  <button key={v.id} onClick={() => setSel(v)} className={cn("w-full text-left px-4 py-3 transition-colors", sel?.id === v.id ? "bg-[#181F25]" : "hover:bg-[#181F25]/50")}>
                    <div className="flex items-center gap-2">
                      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", v.severity === "CRITICAL" || v.severity === "HIGH" ? "bg-[#E87570]" : v.severity === "MEDIUM" ? "bg-[#E9AE55]" : "bg-[#51B9D6]")} />
                      <span className="flex-1 text-[12px] text-[#F1F4F6] truncate">{v.title}</span>
                      {selFix?.vulnId === v.id && <span className="text-[9px] font-mono text-[#E9AE55]">FIXED?</span>}
                    </div>
                    <p className="mt-1 text-[10px] font-mono text-[#68747E] truncate pl-3.5">{v.assetDomain} · {v.severity} · {v.status}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Detail + diff */}
            <div className="lg:col-span-3 space-y-4">
              {sel && proposal ? (
                <>
                  <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-mono text-[#68747E]">{sel.id} · {sel.category}</p>
                        <h3 className="text-base font-semibold text-[#F1F4F6] mt-1">{sel.title}</h3>
                        <p className="text-xs text-[#9AA5AE] mt-1.5 leading-relaxed">{sel.impact}</p>
                      </div>
                      <span className="text-[11px] font-mono font-bold shrink-0" style={{ color: sel.severity === "CRITICAL" || sel.severity === "HIGH" ? "#E87570" : "#E9AE55" }}>{sel.severity} · CVSS {sel.cvss?.toFixed(1)}</span>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <Button variant="primary" size="sm" onClick={propose} disabled={!!selFix && selFix.status !== "rejected"}>
                        <Wrench className="w-3.5 h-3.5" /> {selFix && selFix.status !== "rejected" ? "Fix already proposed" : "Propose fix"}
                      </Button>
                      <Link href={`/report/${sel.scanId}`} className="text-[11px] font-mono text-[#51B9D6] hover:underline">View report →</Link>
                    </div>
                  </div>

                  <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#29323A] flex items-center justify-between">
                      <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Proposed change</p>
                      <span className="text-[10px] font-mono text-[#68747E]">simulated diff — review only</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#29323A]">
                      <div>
                        <p className="px-4 py-2 text-[10px] font-mono text-[#E87570] bg-[#E87570]/5 border-b border-[#29323A]">BEFORE</p>
                        <pre className="p-4 text-[11px] font-mono text-[#9AA5AE] overflow-x-auto whitespace-pre-wrap max-h-64 overflow-y-auto">{proposal.before}</pre>
                      </div>
                      <div>
                        <p className="px-4 py-2 text-[10px] font-mono text-[#43BE91] bg-[#43BE91]/5 border-b border-[#29323A]">AFTER</p>
                        <pre className="p-4 text-[11px] font-mono text-[#F1F4F6] overflow-x-auto whitespace-pre-wrap max-h-64 overflow-y-auto">{proposal.after}</pre>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-[10px] border border-dashed border-[#29323A] py-16 text-center text-sm text-[#68747E]">Select a finding to inspect its proposed fix.</div>
              )}
            </div>
          </div>
        ) : (
          /* Fixes pipeline */
          <div className="space-y-3">
            {fixes.length === 0 && (
              <div className="rounded-[10px] border border-dashed border-[#29323A] py-14 text-center">
                <FileSearch className="w-7 h-7 text-[#68747E] mx-auto mb-2" />
                <p className="text-sm text-[#9AA5AE]">No fixes proposed yet.</p>
                <p className="text-[11px] font-mono text-[#68747E] mt-1">Pick a finding in the queue and choose &quot;Propose fix&quot;.</p>
              </div>
            )}
            {fixes.map((f) => {
              const st = STATUS_STYLE[f.status];
              return (
                <div key={f.id} className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#F1F4F6] truncate">{f.findingTitle}</p>
                      <p className="text-[11px] font-mono text-[#68747E]">{f.assetDomain} · proposed {new Date(f.createdAt).toLocaleString()}</p>
                    </div>
                    <span className="text-[10px] font-mono font-semibold px-2 py-1 rounded-[5px] border" style={{ color: st.color, borderColor: `${st.color}40`, background: `${st.color}10` }}>{st.label}</span>
                  </div>
                  <p className="mt-3 text-xs text-[#9AA5AE] line-clamp-3 whitespace-pre-wrap">{f.proposal}</p>
                  <div className="mt-3 pt-3 border-t border-[#20282E] flex flex-wrap items-center gap-2">
                    {f.status === "proposed" && (
                      <>
                        <Button variant="primary" size="sm" onClick={() => approve(f.id)}><Check className="w-3.5 h-3.5" /> Approve</Button>
                        <Button variant="secondary" size="sm" onClick={() => reject(f.id)}><X className="w-3.5 h-3.5" /> Reject</Button>
                      </>
                    )}
                    {f.status === "approved" && (
                      <Button variant="primary" size="sm" onClick={() => requestVer(f.id)} disabled={verifying === f.id}>
                        <ShieldCheck className="w-3.5 h-3.5" /> {verifying === f.id ? "Requesting…" : "Request verification"}
                      </Button>
                    )}
                    {(f.status === "verification-requested" || f.status === "verified" || f.status === "verification-failed") && (
                      <Link href="/verification" className="inline-flex items-center gap-1 text-[11px] font-mono text-[#9D91DB] hover:underline">
                        <Clock className="w-3 h-3" /> View in Verification Center <ChevronRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                  {/* History */}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    {f.history.map((h, i) => (
                      <span key={i} className="text-[10px] font-mono text-[#68747E]">{h.action} · {new Date(h.at).toLocaleTimeString()}</span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
