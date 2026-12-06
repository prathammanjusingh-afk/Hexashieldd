"use client";

import React, { useMemo, useRef, useState } from "react";
import { Asset } from "@/lib/ops-data";
import { assetType } from "@/components/assets/AssetOverview";
import { cn } from "@/lib/utils";
import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react";

/* Lightweight SVG relationship map — zoom, pan, node select. Simulated topology. */

interface GNode { id: string; label: string; sub: string; x: number; y: number; assetId?: string; kind: "root" | "asset" | "service" }
interface GEdge { from: string; to: string }

function buildGraph(assets: Asset[]): { nodes: GNode[]; edges: GEdge[] } {
  const nodes: GNode[] = [{ id: "perimeter", label: "Internet perimeter", sub: "demo topology", x: 0, y: 0, kind: "root" }];
  const edges: GEdge[] = [];
  const SERVICES: Record<string, string[]> = {
    "Web App": ["Web frontend", "CDN edge", "Auth service"],
    API: ["API gateway", "Rate limiter", "Data store"],
    Staging: ["Staging env", "VPN gateway"],
    Marketing: ["CMS", "Analytics"],
  };
  const R = 260;
  assets.forEach((a, i) => {
    const ang = (i / assets.length) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(ang) * R, y = Math.sin(ang) * R * 0.72;
    nodes.push({ id: a.id, label: a.domain.split(".").slice(-2).join("."), sub: a.name, x, y, assetId: a.id, kind: "asset" });
    edges.push({ from: "perimeter", to: a.id });
    const kids = SERVICES[assetType(a)] || ["Service"];
    kids.forEach((k, j) => {
      const kx = x + Math.cos(ang + (j - 0.5) * 0.7) * 120;
      const ky = y + Math.sin(ang + (j - 0.5) * 0.7) * 95;
      const sid = `${a.id}-s${j}`;
      nodes.push({ id: sid, label: k, sub: a.domain, x: kx, y: ky, kind: "service" });
      edges.push({ from: a.id, to: sid });
    });
  });
  return { nodes, edges };
}

export function AssetRelationshipMap({ assets, onSelectAsset }: { assets: Asset[]; onSelectAsset?: (a: Asset) => void }) {
  const { nodes, edges } = useMemo(() => buildGraph(assets), [assets]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [sel, setSel] = useState<string | null>(null);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const selNode = sel ? byId.get(sel) : null;
  const selAsset = selNode?.assetId ? assets.find((a) => a.id === selNode.assetId) : null;
  const connected = useMemo(() => {
    if (!sel) return new Set<string>();
    const s = new Set([sel]);
    edges.forEach((e) => { if (e.from === sel) s.add(e.to); if (e.to === sel) s.add(e.from); });
    return s;
  }, [sel, edges]);

  return (
    <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#29323A] flex items-center justify-between">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA5AE]">Asset relationship map</p>
          <p className="text-[11px] text-[#55616B] mt-0.5">Simulated topology — drag to pan, scroll to zoom, click a node.</p>
        </div>
        <div className="flex items-center gap-1">
          <MapBtn onClick={() => setView((v) => ({ ...v, k: Math.min(2.5, v.k * 1.2) }))}><ZoomIn className="w-3.5 h-3.5" /></MapBtn>
          <MapBtn onClick={() => setView((v) => ({ ...v, k: Math.max(0.4, v.k / 1.2) }))}><ZoomOut className="w-3.5 h-3.5" /></MapBtn>
          <MapBtn onClick={() => setView({ x: 0, y: 0, k: 1 })}><Maximize2 className="w-3.5 h-3.5" /></MapBtn>
        </div>
      </div>

      <div className="relative h-[380px] bg-[#0A0E13]">
        {/* grid dots */}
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
            <pattern id="dotgrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="#20282E" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dotgrid)" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {/* edges */}
            {edges.map((e, i) => {
              const a = byId.get(e.from)!, b = byId.get(e.to)!;
              const active = sel && (e.from === sel || e.to === sel);
              return (
                <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={active ? "#51B9D6" : sel ? "#29323A" : "#29323A"}
                  strokeWidth={active ? 1.6 : 1}
                  strokeDasharray={e.from === "perimeter" ? "4 4" : undefined}
                  opacity={sel && !active ? 0.3 : 1}
                />
              );
            })}
            {/* nodes */}
            {nodes.map((n) => {
              const isSel = sel === n.id;
              const dim = sel && !connected.has(n.id);
              const r = n.kind === "root" ? 26 : n.kind === "asset" ? 20 : 12;
              return (
                <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={dim ? 0.25 : 1}
                  className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSel(isSel ? null : n.id); }}>
                  {n.kind === "root" && <circle r={r + 8} fill="none" stroke="#51B9D6" strokeOpacity="0.25" strokeDasharray="3 4" />}
                  <circle r={r} fill={isSel ? "#51B9D6" : n.kind === "root" ? "#181F25" : n.kind === "asset" ? "#12171C" : "#0D1115"}
                    stroke={isSel ? "#51B9D6" : n.kind === "asset" ? "#51B9D6" : "#29323A"} strokeWidth={isSel ? 2 : 1.2} />
                  <text textAnchor="middle" dy={n.kind === "root" ? 4 : 3.5} fontSize={n.kind === "service" ? 8 : 10} fill={isSel ? "#0A0E13" : "#F1F4F6"} fontFamily="monospace" fontWeight="600">
                    {n.kind === "service" ? "•" : n.label.slice(0, 14)}
                  </text>
                  {n.kind !== "service" && (
                    <text textAnchor="middle" dy={r + 14} fontSize="8.5" fill="#55616B" fontFamily="monospace">{n.sub.slice(0, 22)}</text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Selection detail */}
        {selNode && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-72 rounded-[8px] border border-[#29323A] bg-[#12171C]/95 backdrop-blur px-4 py-3">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#55616B]">{selNode.kind === "root" ? "Perimeter node" : selNode.kind === "asset" ? "Asset node" : "Service node"}</p>
            <p className="text-sm font-semibold text-[#F1F4F6] mt-0.5">{selNode.label}</p>
            <p className="text-[11px] text-[#9AA5AE] truncate">{selNode.sub}</p>
            {selAsset && (
              <div className="mt-2 flex items-center gap-3">
                <span className="text-[10px] font-mono text-[#51B9D6]">{assetType(selAsset)}</span>
                <button onClick={() => onSelectAsset?.(selAsset)} className="text-[11px] font-mono text-[#43BE91] hover:underline">Inspect asset →</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MapBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="p-1.5 rounded-[6px] border border-[#29323A] bg-[#0D1115] text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#51B9D6]/30 transition-colors">
      {children}
    </button>
  );
}
