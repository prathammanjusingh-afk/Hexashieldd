"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ArrowRight,
  Download,
  ExternalLink,
  Check,
  Globe,
  Radar,
  ScanLine,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { AnimatedGradientText } from "@/components/ui/AnimatedGradientText";
import { AnimatedCounter, ScanModeBadge } from "@/components/ui/SecurityPrimitives";
import { SecurityRadar, type RadarNode } from "@/components/ui/SecurityRadar";
import { TiltCard } from "@/components/ui/TiltCard";
import { Magnetic } from "@/components/ui/Magnetic";
import { Button, buttonStyles, IconButton, controlInputClass } from "@/components/ui/Button";
import { Severity, ScanResult } from "@/types/security";
import { useHexaShield } from "@/lib/hexashield-context";
import { buildPostureTimeline } from "@/lib/demo-data";
import { exportScanReportPdf } from "@/lib/pdf-export";
import { scoreToGrade, validateTargetUrl } from "@/lib/url-validation";

const SEVERITY_RANK: Record<Severity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  INFO: 0,
};

/** Worst finding severity across a scan — drives radar node color. */
function worstSeverity(scan: ScanResult): Severity {
  if (scan.findings.length === 0) return "INFO";
  return scan.findings.reduce<Severity>(
    (worst, f) =>
      SEVERITY_RANK[f.severity] > SEVERITY_RANK[worst] ? f.severity : worst,
    "INFO"
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { scans, hydrated, preferences } = useHexaShield();
  const [quickUrl, setQuickUrl] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);

  const totalScans = scans.length;
  const avgScore = totalScans
    ? Math.round(scans.reduce((sum, s) => sum + s.overall_score, 0) / totalScans)
    : 0;

  const totals = scans.reduce(
    (acc, s) => ({
      critical: acc.critical + s.summary.critical_count,
      high: acc.high + s.summary.high_count,
      medium: acc.medium + s.summary.medium_count,
      low: acc.low + s.summary.low_count,
      info: acc.info + s.summary.info_count,
    }),
    { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  );

  const timelineData = useMemo(() => buildPostureTimeline(scans), [scans]);
  const rankedScans = useMemo(
    () => [...scans].sort((a, b) => a.overall_score - b.overall_score).slice(0, 5),
    [scans]
  );

  // Radar nodes — real tracked targets, severity-colored, deterministic placement
  const radarNodes = useMemo<RadarNode[]>(
    () =>
      scans.slice(0, 12).map((s) => ({
        id: s.scan_id,
        label: s.domain,
        severity: worstSeverity(s),
        detail: `${s.overall_score}/100 · ${s.risk_classification}`,
      })),
    [scans]
  );

  const handleQuickScan = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTargetUrl(quickUrl);
    if (!validation.valid) {
      setQuickError(validation.error || "Enter a valid domain.");
      return;
    }
    setQuickError(null);
    const params = new URLSearchParams({
      url: validation.normalizedUrl,
      mode: preferences.defaultMode,
      autostart: "1",
    });
    router.push(`/scanner?${params.toString()}`);
  };

  return (
    <AppShell
      title="Operations overview"
      subtitle="Aggregated domain posture, recent audits, and active findings"
    >
      <div className="space-y-6">
        {/* Quick Scan Bar */}
        <form
          onSubmit={handleQuickScan}
          className="hex-card hex-edge-flow rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-4"
        >
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-[6px] bg-[#080A0C] border border-[#29323A] flex items-center justify-center">
              <Globe className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-sm font-medium text-[#9AA5AE]">
                Quick scan
              </div>
              <div className="text-xs text-[#68747E]">Inspect a public domain</div>
            </div>
          </div>

          <div className="flex-1 flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={quickUrl}
              onChange={(e) => {
                setQuickUrl(e.target.value);
                if (quickError) setQuickError(null);
              }}
              placeholder="example.com"
              aria-label="Quick scan URL"
              className={`${controlInputClass} flex-1 font-mono bg-[#080A0C]`}
            />
            <Magnetic strength={4}>
              <Button type="submit" variant="primary" size="md" className="shrink-0">
                <span>Start scan</span>
                <ArrowRight strokeWidth={1.5} />
              </Button>
            </Magnetic>
          </div>
          {quickError && <p className="text-xs text-[#E87570] font-mono">{quickError}</p>}
        </form>

        {/* Compact Stat Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <TiltCard className="hex-card rounded-xl p-5 flex flex-col justify-between">
            <div className="text-xs text-[#68747E]">Portfolio score</div>
            <div className="text-3xl font-medium tracking-tight text-[#F1F4F6] tabular-nums mt-2">
              <AnimatedCounter value={avgScore} suffix="/100" />
            </div>
            <div className="text-xs text-[#9AA5AE] mt-1.5 tabular-nums">
              Grade {totalScans ? scoreToGrade(avgScore) : "—"} across {totalScans}{" "}
              {totalScans === 1 ? "domain" : "domains"}
            </div>
          </TiltCard>

          <TiltCard className="hex-card rounded-xl p-5 flex flex-col justify-between">
            <div className="text-xs text-[#68747E]">Critical &amp; high</div>
            <div className="text-3xl font-medium tracking-tight text-[#E87570] tabular-nums mt-2">
              <AnimatedCounter value={totals.critical + totals.high} />
            </div>
            <div className="text-xs text-[#9AA5AE] mt-1.5 tabular-nums">
              {totals.critical} critical, {totals.high} high
            </div>
          </TiltCard>

          <TiltCard className="hex-card rounded-xl p-5 flex flex-col justify-between">
            <div className="text-xs text-[#68747E]">Medium findings</div>
            <div className="text-3xl font-medium tracking-tight text-[#F1F4F6] tabular-nums mt-2">
              <AnimatedCounter value={totals.medium} />
            </div>
            <div className="text-xs text-[#9AA5AE] mt-1.5">Header and DNS gaps</div>
          </TiltCard>

          <TiltCard className="hex-card rounded-xl p-5 flex flex-col justify-between">
            <div className="text-xs text-[#68747E]">Low &amp; advisory</div>
            <div className="text-3xl font-medium tracking-tight text-[#F1F4F6] tabular-nums mt-2">
              <AnimatedCounter value={totals.low + totals.info} />
            </div>
            <div className="text-xs text-[#9AA5AE] mt-1.5 tabular-nums">
              {totals.low} low, {totals.info} info
            </div>
          </TiltCard>
        </div>

        {/* Dominant Posture Timeline (2/3) + Ranked Domain Exposure List (1/3) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 hex-card rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-medium text-[#F1F4F6]">Posture score timeline</h2>
                <p className="text-xs text-[#9AA5AE]">
                  Chronological scores across recorded scans
                </p>
              </div>
              <span className="text-xs font-mono text-[#68747E] tabular-nums">
                {timelineData.length} {timelineData.length === 1 ? "point" : "points"}
              </span>
            </div>

            {timelineData.length === 0 ? (
              <div className="h-[280px] flex flex-col items-center justify-center text-center gap-3 border border-dashed border-[#29323A] rounded-[8px]">
                <p className="text-sm text-[#68747E]">No scan telemetry available yet</p>
                <Link
                  href="/scanner"
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  <ScanLine strokeWidth={1.5} />
                  Run first scan
                </Link>
              </div>
            ) : (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timelineData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="silverScoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#9AA5AE" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#9AA5AE" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#29323A" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="#68747E" fontSize={12} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#68747E" fontSize={12} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0D1115",
                        borderColor: "#29323A",
                        borderRadius: "6px",
                        color: "#F1F4F6",
                        fontSize: "12px",
                      }}
                      formatter={(val: number, _name, item) => [
                        `${val}/100 (${item?.payload?.findings ?? 0} findings)`,
                        item?.payload?.domain ?? "Score",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#9AA5AE"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#silverScoreGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-6">
            {/* Threat Radar — real tracked targets */}
            <div className="hex-card rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-medium text-[#F1F4F6]">Threat radar</h2>
                  <p className="text-xs text-[#9AA5AE]">Tracked targets by worst severity</p>
                </div>
                <Radar className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
              </div>
              {radarNodes.length > 0 ? (
                <SecurityRadar nodes={radarNodes} size={220} />
              ) : (
                <p className="text-sm text-[#68747E] py-8 text-center">
                  Run a scan to populate the radar.
                </p>
              )}
            </div>

            <div className="hex-card rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-medium text-[#F1F4F6]">Lowest posture targets</h2>
                <p className="text-xs text-[#9AA5AE]">Prioritized by overall score</p>
              </div>
            </div>

            {rankedScans.length === 0 ? (
              <p className="text-sm text-[#68747E] py-8 text-center">No tracked targets.</p>
            ) : (
              <div className="space-y-3.5 pt-1">
                {rankedScans.map((scan) => {
                  const barColor =
                    scan.overall_score >= 82
                      ? "#9AA5AE"
                      : scan.overall_score >= 60
                      ? "#9AA5AE"
                      : "#E87570";
                  return (
                    <Link
                      key={scan.scan_id}
                      href={`/report/${scan.scan_id}`}
                      className="block space-y-1.5 group rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[#F1F4F6] group-hover:text-[#9AA5AE] transition-colors truncate">
                          {scan.domain}
                        </span>
                        <span className="font-mono text-[#9AA5AE] tabular-nums shrink-0">
                          {scan.overall_score}/100
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#0D1115] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${scan.overall_score}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Recent Scan Activity */}
        <div className="hex-card rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#29323A] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-medium text-[#F1F4F6]">Recent scan activity</h2>
              <p className="text-xs text-[#68747E]">
                Open any report to inspect findings, evidence, and PDF export
              </p>
            </div>
            <Link
              href="/history"
              className={buttonStyles({ variant: "tertiary", className: "text-xs font-mono" })}
            >
              View full history
              <ArrowRight strokeWidth={1.5} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#29323A] text-xs text-[#68747E]">
                  <th className="py-3 px-6 font-medium">Target</th>
                  <th className="py-3 px-4 font-medium">Mode</th>
                  <th className="py-3 px-4 font-medium">Score</th>
                  <th className="py-3 px-4 font-medium">Risk</th>
                  <th className="py-3 px-4 font-medium">Findings</th>
                  <th className="py-3 px-6 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#29323A] text-sm">
                {scans.slice(0, 8).map((scan) => (
                  <tr key={scan.scan_id} className="hover:bg-[#191919]/60 transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="font-mono text-[#F1F4F6]">{scan.domain}</div>
                      <div className="text-xs text-[#68747E] tabular-nums">
                        {hydrated ? new Date(scan.timestamp).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }) : scan.timestamp.slice(0, 10)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <ScanModeBadge mode={scan.scan_mode} />
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">
                      <span
                        className={
                          scan.overall_score >= 82
                            ? "text-[#9AA5AE]"
                            : scan.overall_score >= 60
                            ? "text-[#E9AE55]"
                            : "text-[#E87570]"
                        }
                      >
                        {scan.overall_score}/100 ({scan.overall_grade})
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#9AA5AE]">
                      {scan.risk_classification}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#9AA5AE]">
                        {scan.findings.length === 0 && (
                          <Check className="w-4 h-4 text-[#43BE91]" strokeWidth={1.5} />
                        )}
                        {scan.findings.length}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="inline-flex items-center gap-2">
                        <IconButton
                          label={`Export PDF report for ${scan.domain}`}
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
                      </div>
                    </td>
                  </tr>
                ))}
                {scans.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-[#68747E]">
                      No scan records stored. Launch a scan to inspect your first domain.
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
