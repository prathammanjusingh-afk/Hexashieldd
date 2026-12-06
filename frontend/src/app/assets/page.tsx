"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { listAssets, addAsset, assetRiskScore } from "@/lib/services";
import { Asset } from "@/lib/ops-data";
import { useHexaShield } from "@/lib/hexashield-context";
import { AssetOverview } from "@/components/assets/AssetOverview";
import { AssetInventory } from "@/components/assets/AssetInventory";
import { AssetDetailPanel } from "@/components/assets/AssetDetailPanel";
import { AssetRelationshipMap } from "@/components/assets/AssetRelationshipMap";
import { RefreshCw, Download, Plus, X } from "lucide-react";

export default function AssetsPage() {
  const { scans } = useHexaShield();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ domain: "", project: "Corporate", tags: "" });
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const refresh = () => {
    setLoading(true);
    listAssets().then((a) => { setAssets(a); setLoading(false); setLastUpdated(new Date()); });
  };
  useEffect(refresh, []);

  const scores = useMemo(() => {
    const m = new Map<string, number | null>();
    assets.forEach((a) => m.set(a.id, assetRiskScore(a, scans)));
    return m;
  }, [assets, scans]);

  const assetStats = useMemo(() => {
    const m = new Map<string, { scans: number; findings: number }>();
    assets.forEach((a) => {
      const root = a.domain.split(".").slice(-2).join(".");
      const rel = scans.filter((s) => (s.target_url || "").includes(root));
      m.set(a.id, {
        scans: rel.length,
        findings: rel.reduce((n, s) => n + s.findings.length, 0),
      });
    });
    return m;
  }, [assets, scans]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await addAsset({ domain: form.domain.trim(), project: form.project, tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean) });
      setShowAdd(false);
      setForm({ domain: "", project: "Corporate", tags: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add asset");
    }
  }

  const selStats = selected ? assetStats.get(selected.id) : null;

  return (
    <AppShell
      title="Attack Surface Intelligence"
      subtitle="Discover, monitor and manage your external digital exposure."
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-[6px] border border-[#E9AE55]/30 bg-[#E9AE55]/10 px-2 py-1 text-[10px] font-mono text-[#E9AE55]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E9AE55] hex-pulse-dot" /> DEMO ENVIRONMENT
          </span>
          <DemoTag />
          <span className="hidden lg:block text-[10px] font-mono text-[#55616B]">
            {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "—"}
          </span>
          <Button variant="secondary" size="sm" onClick={refresh} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} /> Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={() => alert("Export is not wired to a backend in this demo build.")}>
            <Download className="w-3.5 h-3.5" strokeWidth={1.5} /> Export
          </Button>
          <Button variant="primary" size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" strokeWidth={1.5} /> Add Asset
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {loading && assets.length === 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-[86px] rounded-[10px] border border-[#29323A] bg-[#12171C] animate-pulse" />)}
            </div>
          ) : (
            <AssetOverview assets={assets} scores={scores} onSelect={setSelected} />
          )}

        <AssetRelationshipMap assets={assets} onSelectAsset={setSelected} />

        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[13px] font-semibold text-[#F1F4F6]">Asset inventory</h2>
            <p className="text-[10px] font-mono text-[#55616B] uppercase tracking-[0.14em]">External exposure</p>
          </div>
          <AssetInventory assets={assets} scores={scores} onSelect={setSelected} />
        </div>
      </div>

      <AssetDetailPanel
        asset={selected}
        score={selected ? scores.get(selected.id) ?? null : null}
        scanCount={selStats?.scans ?? 0}
        findingsCount={selStats?.findings ?? 0}
        onClose={() => setSelected(null)}
      />

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setShowAdd(false)} />
          <form onSubmit={submit} className="relative w-full max-w-md rounded-[10px] border border-[#29323A] bg-[#12171C] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-[#F1F4F6]">Add asset</h2>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1.5 rounded-[8px] text-[#9AA5AE] hover:text-[#F1F4F6]" aria-label="Close">
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <Field label="Domain">
              <input required value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} placeholder="app.example.com" className="w-full rounded-[10px] border border-[#29323A] bg-[#0D1115] px-3 py-2.5 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50 font-mono" />
            </Field>
            <Field label="Project">
              <select value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} className="w-full rounded-[10px] border border-[#29323A] bg-[#0D1115] px-3 py-2.5 text-sm text-[#F1F4F6] focus:outline-none focus:border-[#51B9D6]/50">
                {["Corporate", "Fintech Core", "Retail Web", "Cloud Platform"].map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Tags (comma separated)">
              <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="production, api" className="w-full rounded-[10px] border border-[#29323A] bg-[#0D1115] px-3 py-2.5 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50" />
            </Field>
            {error && <p className="text-xs text-[#E87570]">{error}</p>}
            <p className="text-[11px] text-[#55616B]">Demo mode — the asset validates but is not persisted to a backend.</p>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Add asset</Button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-mono uppercase tracking-wider text-[#55616B]">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
