"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Asset } from "@/lib/ops-data";
import { AssetTypeIcon, assetType, assetEnv, RISK_COLORS } from "@/components/assets/AssetOverview";
import { cn } from "@/lib/utils";
import { Search, LayoutGrid, List, ArrowUpDown, X } from "lucide-react";

interface Props {
  assets: Asset[];
  scores: Map<string, number | null>;
  onSelect: (a: Asset) => void;
}

type SortKey = "risk" | "scan" | "name";

export function AssetInventory({ assets, scores, onSelect }: Props) {
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [env, setEnv] = useState("all");
  const [risk, setRisk] = useState("all");
  const [mon, setMon] = useState("all");
  const [sort, setSort] = useState<SortKey>("risk");
  const [dir, setDir] = useState<-1 | 1>(-1);
  const [view, setView] = useState<"grid" | "list">("grid");

  const types = useMemo(() => Array.from(new Set(assets.map(assetType))), [assets]);

  const band = (id: string): string => {
    const s = scores.get(id);
    return s == null ? "UNSCORED" : s >= 80 ? "CRITICAL" : s >= 60 ? "HIGH" : s >= 40 ? "MEDIUM" : "LOW";
  };

  const filtered = useMemo(() => {
    let list = assets.filter((a) => {
      if (q && !`${a.name} ${a.domain}`.toLowerCase().includes(q.toLowerCase())) return false;
      if (type !== "all" && assetType(a) !== type) return false;
      if (env !== "all" && assetEnv(a) !== env) return false;
      if (risk !== "all" && band(a.id) !== risk) return false;
      if (mon !== "all" && (mon === "on") !== a.monitoring) return false;
      return true;
    });
    const val = (a: Asset) => sort === "risk" ? (scores.get(a.id) ?? -1) : sort === "scan" ? (a.lastScanAt ? Date.parse(a.lastScanAt) : 0) : a.name.toLowerCase();
    list = [...list].sort((x, y) => {
      const vx = val(x), vy = val(y);
      return (typeof vx === "string" ? vx.localeCompare(vy as string) : (vx as number) - (vy as number)) * dir;
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, scores, q, type, env, risk, mon, sort, dir]);

  const sel = "rounded-[7px] border border-[#29323A] bg-[#0D1115] px-2.5 py-1.5 text-xs text-[#F1F4F6] focus:outline-none focus:border-[#51B9D6]/40";
  const activeFilters = (type !== "all" ? 1 : 0) + (env !== "all" ? 1 : 0) + (risk !== "all" ? 1 : 0) + (mon !== "all" ? 1 : 0) + (q ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#55616B]" strokeWidth={1.5} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search assets…" className="w-full rounded-[7px] border border-[#29323A] bg-[#0D1115] pl-8 pr-3 py-1.5 text-xs text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/40" />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className={sel} aria-label="Filter by type">
          <option value="all">All types</option>
          {types.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={env} onChange={(e) => setEnv(e.target.value)} className={sel} aria-label="Filter by environment">
          <option value="all">All environments</option>
          {["Production", "Staging", "Corporate"].map((e) => <option key={e}>{e}</option>)}
        </select>
        <select value={risk} onChange={(e) => setRisk(e.target.value)} className={sel} aria-label="Filter by risk">
          <option value="all">All risk levels</option>
          {["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNSCORED"].map((r) => <option key={r}>{r === "UNSCORED" ? "Unscored" : r}</option>)}
        </select>
        <select value={mon} onChange={(e) => setMon(e.target.value)} className={sel} aria-label="Filter by monitoring">
          <option value="all">All monitoring</option>
          <option value="on">Monitored</option>
          <option value="off">Paused</option>
        </select>
        <button
          onClick={() => { const next = sort === "risk" ? "scan" : sort === "scan" ? "name" : "risk"; setSort(next); }}
          className="flex items-center gap-1.5 rounded-[7px] border border-[#29323A] bg-[#0D1115] px-2.5 py-1.5 text-xs text-[#9AA5AE] hover:text-[#F1F4F6] transition-colors"
        >
          <ArrowUpDown className="w-3 h-3" strokeWidth={1.5} />
          {sort === "risk" ? "Risk" : sort === "scan" ? "Last scan" : "Name"}
        </button>
        {activeFilters > 0 && (
          <button
            onClick={() => { setQ(""); setType("all"); setEnv("all"); setRisk("all"); setMon("all"); }}
            className="flex items-center gap-1 text-[11px] font-mono text-[#51B9D6] hover:underline"
          >
            <X className="w-3 h-3" /> Reset ({activeFilters})
          </button>
        )}
        <div className="ml-auto flex items-center gap-1 rounded-[7px] border border-[#29323A] bg-[#0D1115] p-0.5">
          {(["grid", "list"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)} className={cn("p-1.5 rounded-[5px] transition-colors", view === v ? "bg-[#181F25] text-[#F1F4F6]" : "text-[#55616B] hover:text-[#9AA5AE]")} aria-label={`${v} view`}>
              {v === "grid" ? <LayoutGrid className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] font-mono text-[#55616B]">{filtered.length} of {assets.length} assets</p>

      {filtered.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[#29323A] py-16 text-center">
          <p className="text-sm text-[#9AA5AE]">No assets match the current filters.</p>
          <button onClick={() => { setQ(""); setType("all"); setEnv("all"); setRisk("all"); setMon("all"); }} className="mt-2 text-xs font-mono text-[#51B9D6] hover:underline">Clear filters</button>
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((a) => {
            const s = scores.get(a.id);
            const b = band(a.id);
            return (
              <button key={a.id} onClick={() => onSelect(a)} className="text-left rounded-[10px] border border-[#29323A] bg-[#12171C] p-4 hover:border-[#51B9D6]/30 transition-colors group">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[8px] bg-[#181F25] border border-[#29323A] flex items-center justify-center shrink-0">
                      <AssetTypeIcon type={assetType(a)} className="w-4.5 h-4.5 w-[18px] h-[18px] text-[#51B9D6]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#F1F4F6] truncate group-hover:text-[#51B9D6] transition-colors">{a.name}</p>
                      <p className="text-[11px] font-mono text-[#55616B] truncate">{a.domain}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-semibold" style={{ color: RISK_COLORS[b] }}>{s ?? "—"}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Chip>{assetType(a)}</Chip>
                  <Chip>{assetEnv(a)}</Chip>
                  <Chip accent={a.monitoring ? "#43BE91" : "#55616B"}>{a.monitoring ? "Monitored" : "Paused"}</Chip>
                </div>
                <div className="mt-3 pt-3 border-t border-[#20282E] flex items-center justify-between text-[11px] text-[#9AA5AE]">
                  <span>{a.lastScanAt ? `Scanned ${new Date(a.lastScanAt).toLocaleDateString()}` : "Never scanned"}</span>
                  <span className="font-mono" style={{ color: RISK_COLORS[b] }}>{b === "UNSCORED" ? "Unscanned" : b}</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#29323A] text-left">
                  {["Asset", "Type", "Environment", "Risk", "Critical", "Monitoring", "Last scan", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#55616B] font-normal whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const s = scores.get(a.id);
                  const b = band(a.id);
                  return (
                    <tr key={a.id} onClick={() => onSelect(a)} className="border-b border-[#20282E] last:border-0 hover:bg-[#181F25]/50 cursor-pointer transition-colors">
                      <td className="px-4 py-2.5">
                        <p className="text-[#F1F4F6] font-medium">{a.name}</p>
                        <p className="text-[10px] font-mono text-[#55616B]">{a.domain}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[#9AA5AE] whitespace-nowrap">{assetType(a)}</td>
                      <td className="px-4 py-2.5 text-[#9AA5AE] whitespace-nowrap">{assetEnv(a)}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold whitespace-nowrap" style={{ color: RISK_COLORS[b] }}>{s ?? "—"}</td>
                      <td className="px-4 py-2.5 font-mono text-[#E87570]">{b === "CRITICAL" || b === "HIGH" ? "●" : "—"}</td>
                      <td className="px-4 py-2.5">
                        <span className={cn("inline-flex items-center gap-1.5 text-[11px]", a.monitoring ? "text-[#43BE91]" : "text-[#55616B]")}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", a.monitoring ? "bg-[#43BE91]" : "bg-[#55616B]")} />
                          {a.monitoring ? "On" : "Off"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[#9AA5AE] whitespace-nowrap">{a.lastScanAt ? new Date(a.lastScanAt).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-2.5 text-right">
                        {a.scanId ? <Link href={`/report/${a.scanId}`} onClick={(e) => e.stopPropagation()} className="text-[11px] font-mono text-[#51B9D6] hover:underline">Report</Link> : <Link href="/scanner" onClick={(e) => e.stopPropagation()} className="text-[11px] font-mono text-[#51B9D6] hover:underline">Scan</Link>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ children, accent = "#9AA5AE" }: { children: React.ReactNode; accent?: string }) {
  return <span className="text-[10px] font-mono px-2 py-0.5 rounded-[5px] border border-[#29323A] bg-[#181F25]" style={{ color: accent }}>{children}</span>;
}
