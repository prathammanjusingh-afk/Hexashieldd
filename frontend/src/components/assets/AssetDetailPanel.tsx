"use client";

import React from "react";
import Link from "next/link";
import { Asset } from "@/lib/ops-data";
import { AssetTypeIcon, assetType, assetEnv, RISK_COLORS } from "@/components/assets/AssetOverview";
import { cn } from "@/lib/utils";
import { X, ExternalLink, ScanLine, Bell, FileText } from "lucide-react";

interface Props {
  asset: Asset | null;
  score: number | null;
  scanCount: number;
  findingsCount: number;
  onClose: () => void;
}

export function AssetDetailPanel({ asset, score, scanCount, findingsCount, onClose }: Props) {
  if (!asset) return null;
  const band = score == null ? "UNSCORED" : score >= 80 ? "CRITICAL" : score >= 60 ? "HIGH" : score >= 40 ? "MEDIUM" : "LOW";

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="relative w-full max-w-md h-full bg-[#12171C] border-l border-[#29323A] overflow-y-auto animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="sticky top-0 bg-[#12171C]/95 backdrop-blur border-b border-[#29323A] px-5 py-4 flex items-start justify-between gap-3 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[8px] bg-[#181F25] border border-[#29323A] flex items-center justify-center shrink-0">
              <AssetTypeIcon type={assetType(asset)} className="w-5 h-5 text-[#51B9D6]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#F1F4F6] truncate">{asset.name}</h2>
              <p className="text-[11px] font-mono text-[#55616B] truncate">{asset.domain}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[6px] text-[#9AA5AE] hover:text-[#F1F4F6] hover:bg-[#181F25] transition-colors" aria-label="Close panel">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Posture */}
          <div className="rounded-[10px] border border-[#29323A] bg-[#0D1115] p-4 flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#181F25" strokeWidth="3.5" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke={RISK_COLORS[band]} strokeWidth="3.5" strokeDasharray={`${((score ?? 0) / 100) * 97.4} 97.4`} strokeLinecap="round" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[#F1F4F6]">{score ?? "—"}</span>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#55616B]">Security posture</p>
              <p className="text-sm font-semibold" style={{ color: RISK_COLORS[band] }}>{band === "UNSCORED" ? "Not yet scanned" : band}</p>
              <p className="text-[11px] text-[#9AA5AE] mt-0.5">{findingsCount} findings across {scanCount} scan{scanCount === 1 ? "" : "s"}</p>
            </div>
          </div>

          {/* Identity */}
          <section>
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-2">Identity</h3>
            <dl className="rounded-[10px] border border-[#29323A] bg-[#0D1115] divide-y divide-[#20282E]">
              {[
                ["Type", assetType(asset)],
                ["Environment", assetEnv(asset)],
                ["Project", asset.project],
                ["Owner", asset.owner],
                ["Added", new Date(asset.addedAt).toLocaleDateString()],
                ["Last scan", asset.lastScanAt ? new Date(asset.lastScanAt).toLocaleString() : "Never"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between px-4 py-2.5 text-xs">
                  <dt className="text-[#9AA5AE]">{k}</dt>
                  <dd className="text-[#F1F4F6] font-mono">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Exposure */}
          <section>
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-2">Exposure</h3>
            <div className="rounded-[10px] border border-[#29323A] bg-[#0D1115] p-4 space-y-2.5 text-xs">
              <Row k="Internet-facing" v="Yes — public DNS" tone="#E87570" />
              <Row k="Monitoring" v={asset.monitoring ? "Active" : "Paused"} tone={asset.monitoring ? "#43BE91" : "#55616B"} />
              <Row k="Certificate transparency" v="Subscribed (demo)" tone="#51B9D6" />
              <Row k="Data classification" v={asset.tags.includes("pci-scope") ? "PCI scope" : asset.tags.includes("internal-facing") ? "Internal" : "Standard"} tone="#E9AE55" />
            </div>
          </section>

          {/* Tags */}
          <section>
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-2">Tags</h3>
            <div className="flex flex-wrap gap-1.5">
              {[...asset.tags, asset.project.toLowerCase().replace(/\s+/g, "-")].map((t) => (
                <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded-[5px] border border-[#29323A] bg-[#181F25] text-[#9AA5AE]">{t}</span>
              ))}
            </div>
          </section>

          {/* Actions */}
          <section>
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-2">Actions</h3>
            <div className="grid grid-cols-2 gap-2">
              {asset.scanId ? (
                <ActionLink href={`/report/${asset.scanId}`} icon={FileText} label="View report" primary />
              ) : (
                <ActionLink href="/scanner" icon={ScanLine} label="Run scan" primary />
              )}
              <ActionLink href="/automation" icon={Bell} label="Alert rules" />
              <ActionLink href="/assets" icon={ExternalLink} label="Relationship map" />
            </div>
            <p className="mt-3 text-[10px] text-[#55616B]">Exposure, certificate-transparency and scan-history fields are simulated demo data.</p>
          </section>
        </div>
      </aside>
    </div>
  );
}

function Row({ k, v, tone }: { k: string; v: string; tone: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-[#9AA5AE]">{k}</span>
      <span className="font-mono" style={{ color: tone }}>{v}</span>
    </div>
  );
}

function ActionLink({ href, icon: Icon, label, primary }: { href: string; icon: React.ElementType; label: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center justify-center gap-2 rounded-[8px] border px-3 py-2 text-xs font-medium transition-colors",
        primary ? "bg-[#51B9D6]/10 border-[#51B9D6]/40 text-[#51B9D6] hover:bg-[#51B9D6]/20" : "border-[#29323A] bg-[#0D1115] text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#51B9D6]/30"
      )}
    >
      <Icon className="w-3.5 h-3.5" strokeWidth={1.5} /> {label}
    </Link>
  );
}
