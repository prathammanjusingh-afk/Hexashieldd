"use client";

import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Asset } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { Server, ShieldCheck, AlertOctagon, EyeOff, Activity, Globe, Database, Cloud, Smartphone, type LucideIcon } from "lucide-react";

export type RiskBand = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "UNSCORED";

export function assetType(a: Asset): string {
  const d = `${a.domain} ${a.tags.join(" ")}`.toLowerCase();
  if (d.includes("api")) return "API";
  if (d.includes("staging") || d.includes("internal")) return "Staging";
  if (d.includes("marketing") || d.includes("www") || d.includes("atlas")) return "Marketing";
  return "Web App";
}

export function assetEnv(a: Asset): string {
  const t = a.tags.join(" ").toLowerCase();
  if (t.includes("staging") || t.includes("internal")) return "Staging";
  if (t.includes("production") || t.includes("pci")) return "Production";
  return "Corporate";
}

export const RISK_COLORS: Record<string, string> = {
  CRITICAL: "#E87570", HIGH: "#E9AE55", MEDIUM: "#51B9D6", LOW: "#43BE91", UNSCORED: "#55616B",
};

const TYPE_ICONS: Record<string, LucideIcon> = {
  "Web App": Globe, API: Database, Staging: Cloud, Marketing: Smartphone,
};

export function AssetTypeIcon({ type, className }: { type: string; className?: string }) {
  const Icon = TYPE_ICONS[type] || Server;
  return <Icon className={className} strokeWidth={1.5} />;
}

interface Props {
  assets: Asset[];
  scores: Map<string, number | null>; // assetId -> score 0-100
  onSelect?: (a: Asset) => void;
}

export function AssetOverview({ assets, scores }: Props) {
  const bands: Record<RiskBand, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, UNSCORED: 0 };
  assets.forEach((a) => {
    const s = scores.get(a.id);
    const band: RiskBand = s == null ? "UNSCORED" : s >= 80 ? "CRITICAL" : s >= 60 ? "HIGH" : s >= 40 ? "MEDIUM" : "LOW";
    bands[band]++;
  });

  const monitored = assets.filter((a) => a.monitoring).length;
  const unscanned = assets.filter((a) => !a.lastScanAt).length;
  const scored = assets.map((a) => scores.get(a.id)).filter((s): s is number => s != null);
  const posture = scored.length ? Math.round(scored.reduce((x, y) => x + y, 0) / scored.length) : null;

  const donut = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNSCORED"].map((k) => ({ name: k, value: bands[k as RiskBand], color: RISK_COLORS[k] }));

  const envCounts = ["Production", "Staging", "Corporate"].map((e) => ({ name: e, value: assets.filter((a) => assetEnv(a) === e).length }));
  const envTotal = Math.max(1, envCounts.reduce((s, e) => s + e.value, 0));

  const timeline = [...assets]
    .sort((a, b) => (b.lastScanAt || b.addedAt).localeCompare(a.lastScanAt || a.addedAt))
    .slice(0, 6)
    .map((a) => ({
      id: a.id,
      label: a.lastScanAt ? `Scan · ${a.name}` : `Added · ${a.name}`,
      at: a.lastScanAt || a.addedAt,
      kind: a.lastScanAt ? "scan" : "asset",
    }));

  const metrics = [
    { label: "Total assets", value: assets.length, sub: `${assets.length} registered`, icon: Server, accent: "#51B9D6" },
    { label: "Monitored", value: monitored, sub: `${assets.length - monitored} paused`, icon: EyeOff, accent: "#43BE91" },
    { label: "Critical exposure", value: bands.CRITICAL + bands.HIGH, sub: `${bands.CRITICAL} critical`, icon: AlertOctagon, accent: "#E87570" },
    { label: "Unscanned", value: unscanned, sub: unscanned ? "awaiting first scan" : "all scanned", icon: ShieldCheck, accent: "#E9AE55" },
    { label: "Posture", value: posture ?? "—", sub: posture == null ? "no data" : posture >= 75 ? "healthy" : posture >= 50 ? "attention" : "at risk", icon: Activity, accent: "#9D91DB" },
  ];

  return (
    <div className="space-y-4">
      {/* Metric strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-[10px] border border-[#29323A] bg-[#12171C] px-4 py-3.5 hover:border-[#51B9D6]/25 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9AA5AE]">{m.label}</span>
              <m.icon className="w-4 h-4" style={{ color: m.accent }} strokeWidth={1.5} />
            </div>
            <p className="mt-1.5 text-[26px] font-semibold tracking-tight text-[#F1F4F6] leading-none">{m.value}</p>
            <p className="mt-1.5 text-[11px] text-[#9AA5AE]">{m.sub}</p>
          </div>
        ))}
      </div>

      {/* Visualizations row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Risk donut */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-2">Risk distribution</p>
          <div className="flex items-center gap-4">
            <div className="w-[120px] h-[120px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donut} dataKey="value" innerRadius={36} outerRadius={56} paddingAngle={2} strokeWidth={0}>
                    {donut.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#181F25", border: "1px solid #29323A", borderRadius: 8, fontSize: 11 }} itemStyle={{ color: "#F1F4F6" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 flex-1">
              {donut.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-[#9AA5AE]"><span className="w-2 h-2 rounded-full" style={{ background: d.color }} />{d.name}</span>
                  <span className="font-mono text-[#F1F4F6]">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Exposure segmented bar */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-3">Exposure by environment</p>
          <div className="flex h-3 rounded-full overflow-hidden bg-[#181F25]">
            {envCounts.map((e, i) => {
              const colors = ["#51B9D6", "#E9AE55", "#557BFF"];
              return <div key={e.name} style={{ width: `${(e.value / envTotal) * 100}%`, background: colors[i % 3] }} title={`${e.name}: ${e.value}`} />;
            })}
          </div>
          <div className="mt-3 space-y-1.5">
            {envCounts.map((e, i) => (
              <div key={e.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-[#9AA5AE]"><span className="w-2 h-2 rounded-[3px]" style={{ background: ["#51B9D6", "#E9AE55", "#557BFF"][i % 3] }} />{e.name}</span>
                <span className="font-mono text-[#F1F4F6]">{e.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Activity timeline */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-3">Recent activity <span className="text-[#55616B] normal-case">(demo)</span></p>
          <div className="space-y-0">
            {timeline.map((t, i) => (
              <div key={t.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={cn("w-1.5 h-1.5 rounded-full mt-1.5 shrink-0", t.kind === "scan" ? "bg-[#43BE91]" : "bg-[#51B9D6]")} />
                  {i < timeline.length - 1 && <span className="w-px flex-1 bg-[#29323A]" />}
                </div>
                <div className={cn("pb-3 min-w-0", i === timeline.length - 1 && "pb-0")}>
                  <p className="text-xs text-[#F1F4F6] truncate">{t.label}</p>
                  <p className="text-[10px] font-mono text-[#55616B]">{new Date(t.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
