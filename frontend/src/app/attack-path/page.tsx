"use client";

import React, { useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { listVulnerabilities } from "@/lib/services";
import { VulnRecord } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { ZoomIn, ZoomOut, Maximize2, Search, X } from "lucide-react";

/* Attack Path Visualizer — simulated exposure graph derived from demo
   assets + vulnerability records. Paths are hypotheses, not verified exploits. */

type NodeKind = "entry" | "asset" | "vuln" | "service" | "data";
interface GNode { id: string; label: string; sub: string; x: number; y: number; kind: NodeKind; sev?: string }
interface GEdge { from: string; to: string; sev?: string }

const KIND_STYLE: Record<NodeKind, { fill: string; stroke: string; r: number }> = {
  entry: { fill: "#181F25", stroke: "#E9AE55", r: 22 },
  asset: { fill: "#12171C", stroke: "#51B9D6", r: 18 },
  vuln: { fill: "#12171C", stroke: "#E87570", r: 13 },
  service: { fill: "#0D1115", stroke: "#29323A", r: 11 },
  data: { fill: "#0D1115", stroke: "#43BE91", r: 11 },
};
const SEV_COLOR: Record<string, string> = { CRITICAL: "#E87570", HIGH: "#E9AE55", MEDIUM: "#51B9D6", LOW: "#9AA5AE" };

function buildGraph(vulns: VulnRecord[]): { nodes: GNode[]; edges: GEdge[] } {
  const nodes: GNode[] = [{ id: "internet", label: "Public internet", sub: "untrusted origin", x: 0, y: -190, kind: "entry" }];
  const edges: GEdge[] = [];
  const assets = Array.from(new Map(vulns.map((v) => [v.assetDomain, v])).values());
  const per = Math.max(1, Math.ceil(assets.length / 2));
  assets.forEach((v, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = (col === 0 ? -1 : 1) * (90 + row * 60);
    const y = -60 + row * 110 + (col === 0 ? 0 : 40);
    nodes.push({ id: `a-${v.assetDomain}`, label: v.assetDomain.split(".").slice(-2).join("."), sub: v.assetDomain, x, y, kind: "asset", sev: v.severity });
    edges.push({ from: "internet", to: `a-${v.assetDomain}`, sev: v.severity });
    // vulnerability node
    const vx = x + 70, vy = y - 30;
    nodes.push({ id: `v-${v.id}`, label: v.id.slice(0, 14), sub: v.title.slice(0, 34), x: vx, y: vy, kind: "vuln", sev: v.severity });
    edges.push({ from: `a-${v.assetDomain}`, to: `v-${v.id}`, sev: v.severity });
    // downstream service + data nodes
    nodes.push({ id: `s-${v.id}`, label: "App service", sub: "origin", x: vx + 80, y: vy + 10, kind: "service" });
    edges.push({ from: `v-${v.id}`, to: `s-${v.id}`, sev: v.severity });
    nodes.push({ id: `d-${v.id}`, label: "User data", sub: "sessions · PII", x: vx + 160, y: vy - 40, kind: "data" });
    edges.push({ from: `s-${v.id}`, to: `d-${v.id}` });
  });
  return { nodes, edges };
}

export default function AttackPathPage() {
  const [vulns, setVulns] = useState<VulnRecord[] | null>(null);
  const [q, setQ] = useState("");
  const [sevFilter, setSevFilter] = useState("all");
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  React.useEffect(() => { listVulnerabilities().then(setVulns); }, []);

  const filteredVulns = useMemo(() => {
    if (!vulns) return [];
    return vulns.filter((v) => (sevFilter === "all" || v.severity === sevFilter) && (!q || `${v.assetDomain} ${v.title}`.toLowerCase().includes(q.toLowerCase())));
  }, [vulns, sevFilter, q]);

  // Graph is rebuilt from the filtered vuln set so filters genuinely reshape it.
  const g = useMemo(() => buildGraph(filteredVulns.slice(0, 8)), [filteredVulns]);
  const gById = useMemo(() => new Map(g.nodes.map((n) => [n.id, n])), [g.nodes]);

  const selNode = sel ? gById.get(sel) : null;
  const selVuln = selNode?.kind === "vuln" ? filteredVulns.find((v) => `v-${v.id}` === sel) : null;
  const connected = useMemo(() => {
    if (!sel) return new Set<string>();
    const s = new Set([sel]);
    g.edges.forEach((e) => { if (e.from === sel) s.add(e.to); if (e.to === sel) s.add(e.from); });
    return s;
  }, [sel, g.edges]);

  const paths = filteredVulns.filter((v) => ["CRITICAL", "HIGH"].includes(v.severity)).length;

  return (
    <AppShell
      title="Attack Path Visualizer"
      subtitle="Simulated exposure hypotheses — entry point → weakness → data. Not verified exploit paths."
      actions={<DemoTag />}
    >
      <div className="space-y-4">
        {/* Controls */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#68747E]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter assets or findings…" className="w-full rounded-[7px] border border-[#29323A] bg-[#0D1115] pl-8 pr-3 py-1.5 text-xs text-[#F1F4F6] placeholder:text-[#68747E] focus:outline-none focus:border-[#E9AE55]/40" />
          </div>
          <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value)} className="rounded-[7px] border border-[#29323A] bg-[#0D1115] px-2.5 py-1.5 text-xs text-[#F1F4F6] focus:outline-none" aria-label="Filter by severity">
            {["all", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((s) => <option key={s} value={s}>{s === "all" ? "All severities" : s}</option>)}
          </select>
          <span className="text-[11px] font-mono text-[#68747E]">{filteredVulns.length} findings · {paths} high-risk paths</span>
        </div>

        {/* Graph */}
        <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#29323A] flex items-center justify-between">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Exposure graph</p>
              <p className="text-[11px] text-[#68747E] mt-0.5">Drag to pan · scroll to zoom · click nodes · amber = entry, red = weakness, green = data</p>
            </div>
            <div className="flex items-center gap-1">
              <GBtn onClick={() => setView((v) => ({ ...v, k: Math.min(2.5, v.k * 1.2) }))}><ZoomIn className="w-3.5 h-3.5" /></GBtn>
              <GBtn onClick={() => setView((v) => ({ ...v, k: Math.max(0.4, v.k / 1.2) }))}><ZoomOut className="w-3.5 h-3.5" /></GBtn>
              <GBtn onClick={() => setView({ x: 0, y: 0, k: 1 })}><Maximize2 className="w-3.5 h-3.5" /></GBtn>
            </div>
          </div>
          <div className="relative h-[480px] bg-[#0A0D10]">
            {vulns === null ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-[#68747E]">Building graph…</div>
            ) : filteredVulns.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <p className="text-sm text-[#9AA5AE]">No findings match the current filters.</p>
                <button onClick={() => { setQ(""); setSevFilter("all"); }} className="text-xs font-mono text-[#51B9D6] hover:underline">Clear filters</button>
              </div>
            ) : (
              <svg
                ref={svgRef}
                className="w-full h-full cursor-grab active:cursor-grabbing"
                onMouseDown={(e) => { drag.current = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y }; }}
                onMouseMove={(e) => { if (drag.current) setView((v) => ({ ...v, x: drag.current!.ox + e.clientX - drag.current!.sx, y: drag.current!.oy + e.clientY - drag.current!.sy })); }}
                onMouseUp={() => (drag.current = null)}
                onMouseLeave={() => (drag.current = null)}
                onWheel={(e) => setView((v) => ({ ...v, k: Math.min(2.5, Math.max(0.4, v.k * (e.deltaY > 0 ? 0.92 : 1.09))) }))}
              >
                <defs>
                  <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0,0 L8,4 L0,8 z" fill="#4A5560" />
                  </marker>
                </defs>
                <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                  {g.edges.map((e, i) => {
                    const a = gById.get(e.from)!, b = gById.get(e.to)!;
                    const active = sel && (e.from === sel || e.to === sel);
                    const col = e.sev ? SEV_COLOR[e.sev] ?? "#4A5560" : "#4A5560";
                    return (
                      <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                        stroke={active ? "#E9AE55" : sel ? "#29323A" : col}
                        strokeWidth={active ? 2 : e.sev && ["CRITICAL", "HIGH"].includes(e.sev) ? 1.8 : 1.1}
                        markerEnd="url(#arr)" opacity={sel && !active ? 0.25 : 0.9} />
                    );
                  })}
                  {g.nodes.map((n) => {
                    const st = KIND_STYLE[n.kind];
                    const isSel = sel === n.id;
                    const dim = sel && !connected.has(n.id);
                    return (
                      <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={dim ? 0.2 : 1} className="cursor-pointer"
                        onClick={(e) => { e.stopPropagation(); setSel(isSel ? null : n.id); }}>
                        <circle r={st.r + 5} fill="none" stroke={isSel ? "#E9AE55" : st.stroke} strokeOpacity={isSel ? 0.5 : 0.15} />
                        <circle r={st.r} fill={st.fill} stroke={isSel ? "#E9AE55" : st.stroke} strokeWidth={isSel ? 2.2 : 1.4} />
                        <text textAnchor="middle" dy={3.5} fontSize={n.kind === "entry" ? 8 : 9} fill={isSel ? "#E9AE55" : "#F1F4F6"} fontFamily="Space Mono, monospace" fontWeight="700">
                          {n.kind === "vuln" ? "!" : n.kind === "data" ? "◆" : n.kind === "service" ? "⚙" : "▣"}
                        </text>
                        <text textAnchor="middle" dy={st.r + 15} fontSize="9.5" fill="#9AA5AE" fontFamily="Space Mono, monospace">
                          {n.label.length > 20 ? n.label.slice(0, 19) + "…" : n.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}

            {/* Selection inspector */}
            {selNode && (
              <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 rounded-[8px] border border-[#29323A] bg-[#12171C]/95 backdrop-blur px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#68747E]">{selNode.kind} node</p>
                    <p className="text-sm font-semibold text-[#F1F4F6] mt-0.5">{selNode.label}</p>
                    <p className="text-[11px] font-mono text-[#68747E] truncate">{selNode.sub}</p>
                  </div>
                  <button onClick={() => setSel(null)} className="p-1 text-[#68747E] hover:text-[#F1F4F6]" aria-label="Close"><X className="w-3.5 h-3.5" /></button>
                </div>
                {selVuln && (
                  <div className="mt-2.5 space-y-1.5 text-[11px]">
                    <p className="text-[#9AA5AE] line-clamp-2">{selVuln.title}</p>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold" style={{ color: SEV_COLOR[selVuln.severity] }}>{selVuln.severity}</span>
                      <span className="font-mono text-[#68747E]">CVSS {selVuln.cvss?.toFixed(1) ?? "—"}</span>
                      <span className="font-mono text-[#68747E]">{selVuln.status}</span>
                    </div>
                    <p className="text-[10px] font-mono text-[#E9AE55]">Hypothetical path — requires verification before treating as exploitable.</p>
                  </div>
                )}
                {selNode.kind === "data" && <p className="mt-2 text-[11px] text-[#9AA5AE]">Downstream impact: session tokens, PII fields, and payment metadata reachable if the upstream weakness is exploited.</p>}
              </div>
            )}
          </div>
        </div>

        {/* Legend + paths table */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE] mb-3">Legend</p>
            <div className="space-y-2 text-[11px] font-mono">
              {([["entry", "Entry point"], ["asset", "Exposed asset"], ["vuln", "Weakness"], ["service", "Service"], ["data", "Data store"]] as const).map(([k, l]) => (
                <div key={k} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full border-2" style={{ borderColor: KIND_STYLE[k].stroke, background: KIND_STYLE[k].fill }} />{l}</div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-2 rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#29323A]"><p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Candidate attack paths ({filteredVulns.filter((v) => ["CRITICAL", "HIGH"].includes(v.severity)).length})</p></div>
            <div className="divide-y divide-[#20282E] max-h-56 overflow-y-auto">
              {filteredVulns.filter((v) => ["CRITICAL", "HIGH"].includes(v.severity)).map((v) => (
                <button key={v.id} onClick={() => setSel(`v-${v.id}`)} className="w-full text-left px-4 py-2.5 hover:bg-[#181F25] transition-colors flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: SEV_COLOR[v.severity] }} />
                  <span className="flex-1 text-[12px] text-[#F1F4F6] truncate">{v.title}</span>
                  <span className="text-[10px] font-mono text-[#68747E]">{v.assetDomain.split(".").slice(-2).join(".")}</span>
                </button>
              ))}
              {filteredVulns.filter((v) => ["CRITICAL", "HIGH"].includes(v.severity)).length === 0 && (
                <p className="px-4 py-6 text-xs text-[#68747E]">No critical/high paths under current filters.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function GBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className="p-1.5 rounded-[6px] border border-[#29323A] bg-[#0D1115] text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#E9AE55]/30 transition-colors">{children}</button>;
}
