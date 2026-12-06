"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { listVerifications, completeVerification, VerificationRecord } from "@/lib/ops-store";
import { cn } from "@/lib/utils";
import { ShieldCheck, ShieldX, Clock, Play, Search } from "lucide-react";

/* Verification Center — tracks fix verification requests.
   "Run re-check" simulates a follow-up scan locally; it does NOT re-scan
   any real target. A proposed or approved fix never counts as verified. */

const DEMO_HISTORY: VerificationRecord[] = [
  { id: "ver-demo-1", fixId: "fix-demo", vulnId: "f-np-1", findingTitle: "Deploy Content-Security-Policy header", assetDomain: "portal.novapay-fintech.demo", status: "passed", requestedAt: "2026-12-01T15:00:00.000Z", completedAt: "2026-12-01T15:04:00.000Z", note: "CSP header observed on re-scan (simulated)." },
  { id: "ver-demo-2", fixId: "fix-demo-2", vulnId: "f-aur-1", findingTitle: "Extend HSTS max-age & add preload", assetDomain: "shop.aurora-retail.demo", status: "failed", requestedAt: "2026-11-30T10:00:00.000Z", completedAt: "2026-11-30T10:03:00.000Z", note: "max-age still below threshold; preload directive absent (simulated)." },
];

const STATUS = {
  pending: { label: "Pending", color: "#9D91DB", icon: Clock },
  passed: { label: "Passed", color: "#43BE91", icon: ShieldCheck },
  failed: { label: "Failed", color: "#E87570", icon: ShieldX },
} as const;

export default function VerificationPage() {
  const [items, setItems] = useState<VerificationRecord[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "passed" | "failed">("all");
  const [running, setRunning] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const refresh = () => setItems([...listVerifications(), ...DEMO_HISTORY]);
  useEffect(refresh, []);

  const filtered = useMemo(() => items.filter((v) =>
    (filter === "all" || v.status === filter) &&
    (!q || `${v.findingTitle} ${v.assetDomain}`.toLowerCase().includes(q.toLowerCase()))
  ), [items, filter, q]);

  const counts = useMemo(() => ({
    pending: items.filter((v) => v.status === "pending").length,
    passed: items.filter((v) => v.status === "passed").length,
    failed: items.filter((v) => v.status === "failed").length,
  }), [items]);

  function runCheck(v: VerificationRecord) {
    setRunning(v.id);
    // Deterministic simulated re-check: ~80% pass. Clearly local — no network call.
    setTimeout(() => {
      const passed = v.id.charCodeAt(v.id.length - 1) % 5 !== 0;
      completeVerification(v.id, passed, passed
        ? "Simulated re-check: expected control observed in follow-up scan."
        : "Simulated re-check: control still absent or below threshold.");
      setRunning(null);
      refresh();
    }, 1400);
  }

  return (
    <AppShell
      title="Verification Center"
      subtitle="Track remediation verification. Suggested fixes are never counted as verified without a completed check."
      actions={<DemoTag />}
    >
      <div className="space-y-4">
        {/* Summary strip */}
        <div className="grid grid-cols-3 gap-3">
          {([["pending", "Pending", "#9D91DB"], ["passed", "Verified", "#43BE91"], ["failed", "Failed", "#E87570"]] as const).map(([k, l, c]) => (
            <div key={k} className="rounded-[10px] border border-[#29323A] bg-[#12171C] px-4 py-3.5">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9AA5AE]">{l}</p>
              <p className="mt-1 text-[24px] font-semibold font-mono" style={{ color: c }}>{counts[k]}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#68747E]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search verifications…" className="w-full rounded-[7px] border border-[#29323A] bg-[#0D1115] pl-8 pr-3 py-1.5 text-xs text-[#F1F4F6] placeholder:text-[#68747E] focus:outline-none focus:border-[#E9AE55]/40" />
          </div>
          <div className="flex gap-1">
            {(["all", "pending", "passed", "failed"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={cn("px-2.5 py-1.5 rounded-[6px] text-[11px] font-mono transition-colors", filter === f ? "bg-[#181F25] text-[#F1F4F6]" : "text-[#9AA5AE] hover:text-[#F1F4F6]")}>
                {f === "all" ? "All" : STATUS[f].label}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-14 text-center">
              <ShieldCheck className="w-7 h-7 text-[#68747E] mx-auto mb-2" />
              <p className="text-sm text-[#9AA5AE]">No verification records{q || filter !== "all" ? " match the current filters" : " yet"}.</p>
              <Link href="/proof-of-fix" className="text-xs font-mono text-[#51B9D6] hover:underline mt-1 inline-block">Open Proof-of-Fix Workbench →</Link>
            </div>
          ) : (
            <div className="divide-y divide-[#20282E]">
              {filtered.map((v) => {
                const st = STATUS[v.status];
                const Icon = st.icon;
                return (
                  <div key={v.id} className="px-4 py-3.5">
                    <button onClick={() => setExpanded(expanded === v.id ? null : v.id)} className="w-full text-left flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" style={{ color: st.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] text-[#F1F4F6] truncate">{v.findingTitle}</p>
                        <p className="text-[10px] font-mono text-[#68747E]">{v.assetDomain} · requested {new Date(v.requestedAt).toLocaleString()}</p>
                      </div>
                      <span className="text-[10px] font-mono font-semibold" style={{ color: st.color }}>{st.label}</span>
                    </button>
                    {expanded === v.id && (
                      <div className="mt-3 ml-7 rounded-[8px] border border-[#29323A] bg-[#0D1115] p-4 space-y-2 text-[11px] font-mono">
                        <Row k="Verification ID" v={v.id} />
                        <Row k="Linked fix" v={v.fixId} />
                        <Row k="Vulnerability" v={v.vulnId} />
                        {v.completedAt && <Row k="Completed" v={new Date(v.completedAt).toLocaleString()} />}
                        {v.note && <Row k="Result" v={v.note} />}
                        {v.status === "pending" && (
                          <div className="pt-2">
                            <Button variant="primary" size="sm" onClick={() => runCheck(v)} disabled={running === v.id}>
                              <Play className="w-3.5 h-3.5" /> {running === v.id ? "Running simulated re-check…" : "Run simulated re-check"}
                            </Button>
                            <p className="mt-1.5 text-[10px] text-[#68747E]">Local simulation only — does not contact the target.</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-[#68747E]">{k}</span>
      <span className="text-[#9AA5AE] text-right break-all">{v}</span>
    </div>
  );
}
