"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  ExternalLink,
  Download,
  Trash2,
  GitCompare,
  ScanLine,
  ArrowUpDown,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  buttonStyles,
  IconButton,
  controlCheckboxClass,
  controlInputClass,
  controlSelectClass,
} from "@/components/ui/Button";
import { ScanModeBadge } from "@/components/ui/SecurityPrimitives";
import { useHexaShield } from "@/lib/hexashield-context";
import { exportScanReportPdf } from "@/lib/pdf-export";
import { RiskClassification } from "@/types/security";

export default function HistoryPage() {
  const { scans, deleteScan } = useHexaShield();
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"ALL" | RiskClassification>("ALL");
  const [modeFilter, setModeFilter] = useState<"all" | "live" | "simulated">("all");
  const [sortBy, setSortBy] = useState<"newest" | "score_desc" | "score_asc">("newest");
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    return scans
      .filter((s) => {
        const matchesQuery =
          !query.trim() ||
          s.domain.toLowerCase().includes(query.toLowerCase()) ||
          s.normalized_url.toLowerCase().includes(query.toLowerCase());
        const matchesRisk = riskFilter === "ALL" || s.risk_classification === riskFilter;
        const matchesMode = modeFilter === "all" || s.scan_mode === modeFilter;
        return matchesQuery && matchesRisk && matchesMode;
      })
      .sort((a, b) => {
        if (sortBy === "score_desc") return b.overall_score - a.overall_score;
        if (sortBy === "score_asc") return a.overall_score - b.overall_score;
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      });
  }, [scans, query, riskFilter, modeFilter, sortBy]);

  const toggleCompare = (scanId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(scanId)) return prev.filter((id) => id !== scanId);
      if (prev.length >= 2) return [prev[1], scanId];
      return [...prev, scanId];
    });
  };

  const compareA = scans.find((s) => s.scan_id === compareIds[0]);
  const compareB = scans.find((s) => s.scan_id === compareIds[1]);

  return (
    <AppShell
      title="Scan history"
      subtitle="Search recorded domain audits and compare posture side by side"
      actions={
        <Link
          href="/scanner"
          className={buttonStyles({ variant: "primary", size: "sm" })}
        >
          <ScanLine strokeWidth={1.5} />
          New scan
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Filters Toolbar */}
        <div className="hex-card rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search
              className="w-4 h-4 text-[#68747E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search scan history"
              className={`${controlInputClass} pl-10 pr-3 bg-[#080A0C]`}
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as "ALL" | RiskClassification)}
              aria-label="Filter by risk classification"
              className={`${controlSelectClass} w-full bg-[#080A0C]`}
            >
              <option value="ALL">All risk levels</option>
              <option value="Minimal Risk">Minimal Risk</option>
              <option value="Low Risk">Low Risk</option>
              <option value="Moderate Risk">Moderate Risk</option>
              <option value="High Risk">High Risk</option>
              <option value="Critical Risk">Critical Risk</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as "all" | "live" | "simulated")}
              aria-label="Filter by scan mode"
              className={`${controlSelectClass} w-full bg-[#080A0C]`}
            >
              <option value="all">All modes</option>
              <option value="live">Live only</option>
              <option value="simulated">Simulated only</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() =>
                setSortBy((prev) =>
                  prev === "newest" ? "score_desc" : prev === "score_desc" ? "score_asc" : "newest"
                )
              }
              className="w-full font-mono text-xs"
            >
              <ArrowUpDown className="text-[#9AA5AE]" strokeWidth={1.5} />
              {sortBy === "newest" ? "Newest" : sortBy === "score_desc" ? "Score high" : "Score low"}
            </Button>
          </div>
        </div>

        {/* Side-by-side Historical Comparison Panel */}
        {compareA && compareB && (
          <div className="hex-card rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29323A] pb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#F1F4F6]">
                <GitCompare className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
                Side-by-side comparison
              </div>
              <Button
                variant="tertiary"
                onClick={() => setCompareIds([])}
                className="text-xs font-mono"
              >
                Clear comparison
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div className="p-4 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-1">
                <div className="text-xs text-[#68747E]">Baseline A</div>
                <div className="font-mono font-medium text-[#F1F4F6] truncate">
                  {compareA.domain}
                </div>
                <div className="text-2xl font-medium text-[#F1F4F6] tabular-nums">
                  {compareA.overall_score}/100 ({compareA.overall_grade})
                </div>
                <div className="text-xs text-[#68747E] tabular-nums">
                  {compareA.findings.length} findings · {compareA.risk_classification}
                </div>
              </div>

              <div className="text-center space-y-1 py-2">
                <div className="text-xs text-[#68747E]">Score delta</div>
                <div
                  className={`text-3xl font-medium font-mono tabular-nums ${
                    compareB.overall_score - compareA.overall_score >= 0
                      ? "text-[#43BE91]"
                      : "text-[#E87570]"
                  }`}
                >
                  {compareB.overall_score - compareA.overall_score >= 0 ? "+" : ""}
                  {compareB.overall_score - compareA.overall_score} pts
                </div>
                <div className="text-xs text-[#68747E] tabular-nums">
                  Findings delta: {compareB.findings.length - compareA.findings.length}
                </div>
              </div>

              <div className="p-4 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-1">
                <div className="text-xs text-[#68747E]">Target B</div>
                <div className="font-mono font-medium text-[#F1F4F6] truncate">
                  {compareB.domain}
                </div>
                <div className="text-2xl font-medium text-[#F1F4F6] tabular-nums">
                  {compareB.overall_score}/100 ({compareB.overall_grade})
                </div>
                <div className="text-xs text-[#68747E] tabular-nums">
                  {compareB.findings.length} findings · {compareB.risk_classification}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* History Table */}
        <div className="hex-card rounded-xl overflow-hidden">
          <div className="px-6 py-3.5 border-b border-[#29323A] flex items-center justify-between text-xs text-[#68747E]">
            <span className="tabular-nums">Showing {filtered.length} recorded scans</span>
            <span className="font-mono">Select any 2 scans to compare</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#29323A] text-xs text-[#68747E]">
                  <th className="py-3 px-4 font-medium">Compare</th>
                  <th className="py-3 px-4 font-medium">Target</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Mode</th>
                  <th className="py-3 px-4 font-medium">Score</th>
                  <th className="py-3 px-4 font-medium">Risk</th>
                  <th className="py-3 px-6 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#29323A] text-sm">
                {filtered.map((scan) => {
                  const checked = compareIds.includes(scan.scan_id);
                  return (
                    <tr key={scan.scan_id} className="hover:bg-[#191919]/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCompare(scan.scan_id)}
                          aria-label={`Select ${scan.domain} for comparison`}
                          className={controlCheckboxClass}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[#F1F4F6]">{scan.domain}</div>
                        <div className="text-xs text-[#68747E] truncate max-w-[260px]">
                          {scan.normalized_url}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#68747E] tabular-nums">
                        {new Date(scan.timestamp).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <ScanModeBadge mode={scan.scan_mode} />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#F1F4F6]">
                        {scan.overall_score}/100{" "}
                        <span className="text-xs text-[#68747E]">({scan.overall_grade})</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#9AA5AE]">
                        {scan.risk_classification}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <IconButton
                            label={`Download PDF report for ${scan.domain}`}
                            onClick={() => exportScanReportPdf(scan)}
                          >
                            <Download strokeWidth={1.5} />
                          </IconButton>
                          <Link
                            href={`/report/${scan.scan_id}`}
                            className={buttonStyles({ variant: "secondary", size: "sm" })}
                          >
                            Open
                            <ExternalLink className="text-[#9AA5AE]" strokeWidth={1.5} />
                          </Link>
                          <IconButton
                            tone="danger"
                            label={`Delete scan record for ${scan.domain}`}
                            onClick={() => deleteScan(scan.scan_id)}
                          >
                            <Trash2 strokeWidth={1.5} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#68747E]">
                      No scan records match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
