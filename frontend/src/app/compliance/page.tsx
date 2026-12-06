"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { listControls } from "@/lib/services";
import { COMPLIANCE_FRAMEWORKS, ComplianceControl } from "@/lib/ops-data";
import { cn } from "@/lib/utils";

const FW_COLOR = { OWASP: "#51B9D6", NIST: "#9D91DB", ISO: "#43BE91" } as const;
const STATUS_STYLE = {
  Covered: "text-[#43BE91] border-[#43BE91]/30 bg-[#43BE91]/[0.06]",
  Partial: "text-[#E9AE55] border-[#E9AE55]/30 bg-[#E9AE55]/[0.06]",
  Gap: "text-[#E87570] border-[#E87570]/30 bg-[#E87570]/[0.06]",
} as const;

export default function CompliancePage() {
  const [controls, setControls] = useState<ComplianceControl[]>([]);
  const [loading, setLoading] = useState(true);
  const [fw, setFw] = useState<string>("ALL");

  useEffect(() => {
    listControls().then((c) => { setControls(c); setLoading(false); });
  }, []);

  const filtered = useMemo(() => (fw === "ALL" ? controls : controls.filter((c) => c.framework === fw)), [controls, fw]);
  const score = useMemo(() => {
    if (!controls.length) return 0;
    const w = { Covered: 1, Partial: 0.5, Gap: 0 } as const;
    return Math.round((controls.reduce((n, c) => n + w[c.status], 0) / controls.length) * 100);
  }, [controls]);

  return (
    <AppShell
      title="Compliance Center"
      subtitle="Informational framework mapping — not a formal audit or certification."
      actions={<DemoTag />}
    >
      <MountStagger className="space-y-5">
        <MountItem className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5 flex flex-wrap items-center gap-6">
          <div>
            <p className="text-3xl font-medium text-[#F1F4F6] tabular-nums">{score}<span className="text-base text-[#55616B]">/100</span></p>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B] mt-1">Mapping coverage score</p>
          </div>
          <div className="flex-1 min-w-[220px]">
            <p className="text-xs text-[#9AA5AE] leading-relaxed">
              Coverage is derived from control statuses below: Covered = 1, Partial = 0.5, Gap = 0.
              This is a readiness indicator only — it does not represent an audited compliance posture.
            </p>
          </div>
          <div className="flex gap-4 text-xs font-mono">
            {(["Covered", "Partial", "Gap"] as const).map((s) => (
              <span key={s} className={cn("px-2 py-1 rounded-[6px] border", STATUS_STYLE[s])}>{s}: {controls.filter((c) => c.status === s).length}</span>
            ))}
          </div>
        </MountItem>

        <MountItem className="flex flex-wrap gap-3">
          {["ALL", "OWASP", "NIST", "ISO"].map((f) => (
            <button
              key={f}
              onClick={() => setFw(f)}
              className={cn(
                "text-xs font-mono px-3 py-1.5 rounded-[8px] border transition-colors",
                fw === f ? "border-[#51B9D6]/50 bg-[#51B9D6]/10 text-[#51B9D6]" : "border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]"
              )}
            >
              {f === "ALL" ? "All frameworks" : COMPLIANCE_FRAMEWORKS.find((x) => x.id.toUpperCase() === f)?.name ?? f}
            </button>
          ))}
        </MountItem>

        {loading ? (
          <p className="text-sm text-[#9AA5AE]">Loading controls…</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((c, i) => (
              <MountItem key={c.id}>
                <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5 h-full flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-[5px] border" style={{ color: FW_COLOR[c.framework], borderColor: `${FW_COLOR[c.framework]}55` }}>{c.framework}</span>
                      <span className="text-xs font-mono text-[#55616B]">{c.ref}</span>
                    </div>
                    <span className={cn("text-[11px] font-mono px-2 py-0.5 rounded-[5px] border", STATUS_STYLE[c.status])}>{c.status}</span>
                  </div>
                  <h3 className="text-sm font-medium text-[#F1F4F6]">{c.title}</h3>
                  <p className="text-xs text-[#9AA5AE] leading-relaxed flex-1">{c.recommendation}</p>
                  <p className="text-[11px] font-mono text-[#55616B]">{c.relatedFindings} related finding{c.relatedFindings === 1 ? "" : "s"}</p>
                </div>
              </MountItem>
            ))}
          </div>
        )}

        <p className="text-xs text-[#55616B]">
          Framework references are informational mappings for prioritization. HexaShield does not perform formal compliance audits or issue certifications.
        </p>
      </MountStagger>
    </AppShell>
  );
}
