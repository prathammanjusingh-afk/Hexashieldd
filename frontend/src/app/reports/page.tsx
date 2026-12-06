"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { ScoreRing, SeverityBadge } from "@/components/ui/SecurityPrimitives";
import { useHexaShield } from "@/lib/hexashield-context";
import { exportScanReportPdf } from "@/lib/pdf-export";
import { cn } from "@/lib/utils";
import { Download, FileText, Search } from "lucide-react";

export default function ReportsPage() {
  const { scans } = useHexaShield();
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"ALL" | "live" | "simulated">("ALL");

  const filtered = useMemo(() => scans.filter((s) => {
    if (mode !== "ALL" && s.scan_mode !== mode) return false;
    if (q && !`${s.domain} ${s.target_url}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [scans, q, mode]);

  return (
    <AppShell
      title="Reports Center"
      subtitle="Generated scan reports — exportable as PDF, printable, filterable by mode."
      actions={<DemoTag />}
    >
      <MountStagger className="space-y-5">
        <MountItem className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#55616B]" strokeWidth={1.5} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search reports…"
              className="w-full rounded-[10px] border border-[#29323A] bg-[#12171C] pl-9 pr-3 py-2 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50"
            />
          </div>
          <div className="flex gap-1.5">
            {(["ALL", "live", "simulated"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn("text-xs font-mono px-3 py-1.5 rounded-[8px] border transition-colors",
                  mode === m ? "border-[#51B9D6]/50 bg-[#51B9D6]/10 text-[#51B9D6]" : "border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]")}
              >
                {m === "ALL" ? "All" : m === "live" ? "Live" : "Simulated"}
              </button>
            ))}
          </div>
        </MountItem>

        {filtered.length === 0 ? (
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-10 text-center text-sm text-[#9AA5AE]">
            No reports match. Run a scan in the Scanner to generate one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((s) => {
              const worst = s.findings[0]?.severity ?? "INFO";
              return (
                <MountItem key={s.scan_id}>
                  <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5 flex flex-col gap-4 h-full hover:border-[#51B9D6]/30 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F1F4F6] truncate font-mono">{s.domain}</p>
                        <p className="text-[11px] text-[#55616B] mt-0.5">{new Date(s.timestamp).toLocaleString()}</p>
                      </div>
                      <ScoreRing score={s.overall_score} grade={s.overall_grade} size={52} />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <SeverityBadge severity={worst} />
                      <span className={cn("text-[10px] font-mono px-2 py-0.5 rounded-[5px] border",
                        s.scan_mode === "live" ? "text-[#43BE91] border-[#43BE91]/30" : "text-[#E9AE55] border-[#E9AE55]/30"
                      )}>{s.scan_mode === "live" ? "Live" : "Simulated"}</span>
                      <span className="text-[11px] font-mono text-[#55616B]">{s.summary.failed_checks} findings</span>
                    </div>
                    <div className="mt-auto pt-3 border-t border-[#20282E] flex items-center gap-2">
                      <Link href={`/report/${s.scan_id}`} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-mono px-3 py-2 rounded-[8px] bg-[#51B9D6]/10 border border-[#51B9D6]/30 text-[#51B9D6] hover:bg-[#51B9D6]/20 transition-colors">
                        <FileText className="w-3.5 h-3.5" strokeWidth={1.5} /> Open report
                      </Link>
                      <button
                        onClick={() => exportScanReportPdf(s)}
                        title="Download PDF"
                        className="p-2 rounded-[8px] border border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#51B9D6]/40 transition-colors"
                      >
                        <Download className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                </MountItem>
              );
            })}
          </div>
        )}
        <p className="text-xs text-[#55616B]">{filtered.length} report{filtered.length === 1 ? "" : "s"} · PDF export uses jsPDF with live scan data.</p>
      </MountStagger>
    </AppShell>
  );
}
