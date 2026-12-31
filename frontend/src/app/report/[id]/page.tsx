"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Download,
  ArrowLeft,
  Lock,
  Terminal,
  Cookie,
  Globe,
  Cpu,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { HexaShieldLogo } from "@/components/brand/HexaShieldLogo";
import { Button, buttonStyles } from "@/components/ui/Button";
import {
  ScanModeBadge,
  ScoreRing,
  SeverityBadge,
} from "@/components/ui/SecurityPrimitives";
import { useHexaShield } from "@/lib/hexashield-context";
import { exportScanReportPdf } from "@/lib/pdf-export";
import { Severity } from "@/types/security";

export default function ReportDetailPage() {
  const params = useParams<{ id: string }>();
  const { hydrated, getScanById } = useHexaShield();
  const scan = getScanById(params.id);

  const [severityFilter, setSeverityFilter] = useState<Severity | "ALL">("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const filteredFindings = useMemo(() => {
    if (!scan) return [];
    if (severityFilter === "ALL") return scan.findings;
    return scan.findings.filter((f) => f.severity === severityFilter);
  }, [scan, severityFilter]);

  const sevCounts = useMemo(() => {
    const c = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
    scan?.findings.forEach((f) => { if (f.severity in c) c[f.severity as keyof typeof c]++; });
    return c;
  }, [scan]);

  const categoryDist = useMemo(() => {
    const m = new Map<string, number>();
    scan?.findings.forEach((f) => m.set(f.category, (m.get(f.category) || 0) + 1));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [scan]);

  const roadmap = useMemo(() => {
    if (!scan) return [];
    const order: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
    return order
      .map((sev) => ({ sev, items: scan.findings.filter((f) => f.severity === sev) }))
      .filter((g) => g.items.length > 0);
  }, [scan]);

  const SECTIONS = [
    { id: "cover", n: "", label: "Cover" },
    { id: "exec", n: "01", label: "Executive summary" },
    { id: "scope", n: "02", label: "Scope & methodology" },
    { id: "posture", n: "03", label: "Posture & risk" },
    { id: "findings", n: "04", label: "Findings" },
    { id: "technical", n: "05", label: "Technical appendix" },
    { id: "roadmap", n: "06", label: "Remediation roadmap" },
    { id: "conclusion", n: "07", label: "Conclusion" },
  ];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  if (!hydrated && !scan) {
    return (
      <AppShell title="Loading report">
        <div className="hex-card rounded-xl p-8 text-sm text-[#68747E]">
          Loading stored report...
        </div>
      </AppShell>
    );
  }

  if (!scan) {
    return (
      <AppShell title="Report not found">
        <div className="hex-card rounded-xl p-8 text-center space-y-4">
          <p className="text-sm text-[#9AA5AE]">No scan report matches identifier `{params.id}`.</p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href="/scanner"
              className={buttonStyles({ variant: "primary", size: "md" })}
            >
              Run new scan
            </Link>
            <Link
              href="/history"
              className={buttonStyles({ variant: "secondary", size: "md" })}
            >
              View history
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={`Report — ${scan.domain}`}
      subtitle={`ID ${scan.scan_id} · ${new Date(scan.timestamp).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`}
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/history"
            className={buttonStyles({ variant: "tertiary", className: "hidden sm:inline-flex text-xs mr-1" })}
          >
            <ArrowLeft strokeWidth={1.5} />
            Back
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => exportScanReportPdf(scan)}
          >
            <Download strokeWidth={1.5} />
            Export PDF
          </Button>
        </div>
      }
    >
      <div className="flex gap-8 items-start">
        {/* Document TOC */}
        <aside className="hidden xl:block w-52 shrink-0 sticky top-24">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#55616B] mb-3">Contents</p>
          <nav className="space-y-0.5 border-l border-[#29323A]">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="flex items-baseline gap-2 pl-3 py-1.5 text-[12px] text-[#9AA5AE] hover:text-[#F1F4F6] border-l-2 border-transparent -ml-px hover:border-[#51B9D6] transition-colors">
                {s.n && <span className="text-[10px] font-mono text-[#55616B]">{s.n}</span>}
                <span className="truncate">{s.label}</span>
              </a>
            ))}
          </nav>
          <div className="mt-5 rounded-[8px] border border-[#E9AE55]/25 bg-[#E9AE55]/5 px-3 py-2.5">
            <p className="text-[10px] font-mono text-[#E9AE55] leading-relaxed">DEMONSTRATION DATA — not a live assessment.</p>
          </div>
        </aside>

        <div className="flex-1 min-w-0 space-y-8">
        {/* ===== COVER ===== */}
        <section id="cover" className="relative overflow-hidden rounded-[12px] border border-[#29323A] bg-gradient-to-br from-[#12171C] via-[#0D1115] to-[#080A0C] p-8 sm:p-10">
          <div aria-hidden className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-[#51B9D6]/5 blur-3xl" />
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <HexaShieldLogo size={30} />
              <div>
                <p className="text-[15px] font-semibold tracking-[0.18em] text-[#F1F4F6]">HEXASHIELD</p>
                <p className="text-[9px] font-mono tracking-[0.28em] text-[#55616B]">SECURITY INTELLIGENCE</p>
              </div>
            </div>
            <span className="text-[10px] font-mono tracking-[0.2em] text-[#E9AE55] border border-[#E9AE55]/30 rounded-[5px] px-2.5 py-1">CONFIDENTIAL</span>
          </div>
          <div className="mt-10 sm:mt-14">
            <p className="text-[10px] font-mono tracking-[0.3em] text-[#51B9D6]">SECURITY ASSESSMENT REPORT</p>
            <h1 className="mt-3 text-2xl sm:text-4xl font-medium text-[#F1F4F6] tracking-tight">{scan.domain}</h1>
            <p className="mt-2 text-sm font-mono text-[#9AA5AE] break-all">{scan.normalized_url}</p>
          </div>
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-px rounded-[8px] overflow-hidden border border-[#29323A] bg-[#29323A]">
            {[
              ["Reference", scan.scan_id.toUpperCase()],
              ["Assessment date", new Date(scan.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })],
              ["Scan duration", `${(scan.duration_ms / 1000).toFixed(1)}s`],
              ["Risk classification", scan.risk_classification],
            ].map(([k, v]) => (
              <div key={k} className="bg-[#0D1115] px-4 py-3">
                <p className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#55616B]">{k}</p>
                <p className="mt-1 text-[13px] font-mono text-[#F1F4F6] truncate">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[10px] font-mono text-[#55616B]">
            Prepared by HexaShield · {scan.scan_mode === "live" ? "Live scan telemetry" : "Simulated demonstration scan — findings are illustrative"} · Page 1
          </p>
        </section>

        {/* ===== EXECUTIVE SUMMARY ===== */}
        <section id="exec" className="scroll-mt-24">
          <SecHead n="01" title="Executive summary" />
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-6 space-y-5">
            <p className="text-sm text-[#9AA5AE] leading-relaxed">
              The assessment of <span className="font-mono text-[#F1F4F6]">{scan.domain}</span> returned an overall security
              score of <span className="font-mono text-[#F1F4F6]">{scan.overall_score}/100</span> (grade{" "}
              <span className="font-mono text-[#F1F4F6]">{scan.overall_grade}</span>), classified as{" "}
              <span className="font-mono text-[#F1F4F6]">{scan.risk_classification}</span>. Across{" "}
              {scan.summary.total_checks} checks, {scan.findings.length} finding{scan.findings.length === 1 ? "" : "s"} were
              recorded — {sevCounts.CRITICAL} critical, {sevCounts.HIGH} high, {sevCounts.MEDIUM} medium and {sevCounts.LOW} low.
              {sevCounts.CRITICAL + sevCounts.HIGH > 0
                ? " The concentration of high-severity configuration weaknesses indicates that remediation should be prioritized before the next assessment cycle."
                : " No critical or high-severity findings were observed; remaining items are hardening opportunities."}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {([["Critical", sevCounts.CRITICAL, "#E87570"], ["High", sevCounts.HIGH, "#F1F4F6"], ["Medium", sevCounts.MEDIUM, "#E9AE55"], ["Low", sevCounts.LOW, "#9AA5AE"], ["Info", sevCounts.INFO, "#68747E"]] as const).map(([l, v, c]) => (
                <div key={l} className="rounded-[8px] border border-[#29323A] bg-[#0D1115] px-3 py-2.5 text-center">
                  <p className="text-xl font-semibold font-mono" style={{ color: c }}>{v}</p>
                  <p className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#55616B] mt-0.5">{l}</p>
                </div>
              ))}
            </div>
            <div className="rounded-[8px] border border-[#29323A] bg-[#0D1115] p-4">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-3">Findings by category</p>
              <div className="space-y-2">
                {categoryDist.map(([cat, n]) => (
                  <div key={cat} className="flex items-center gap-3 text-xs">
                    <span className="w-32 truncate text-[#9AA5AE]">{cat}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-[#181F25] overflow-hidden">
                      <div className="h-full rounded-full bg-[#51B9D6]" style={{ width: `${(n / Math.max(1, scan.findings.length)) * 100}%` }} />
                    </div>
                    <span className="w-6 text-right font-mono text-[#F1F4F6]">{n}</span>
                  </div>
                ))}
                {categoryDist.length === 0 && <p className="text-xs text-[#68747E]">No findings recorded.</p>}
              </div>
            </div>
          </div>
        </section>

        {/* ===== SCOPE & METHODOLOGY ===== */}
        <section id="scope" className="scroll-mt-24">
          <SecHead n="02" title="Assessment scope & methodology" />
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-2">Scope</p>
                <ul className="space-y-1.5 text-[#9AA5AE]">
                  <li>• Target: <span className="font-mono text-[#F1F4F6]">{scan.normalized_url}</span></li>
                  <li>• Assessment type: {scan.scan_mode === "live" ? "Passive/live configuration review" : "Simulated demonstration scan"}</li>
                  <li>• Checks executed: {scan.summary.total_checks} ({scan.summary.passed_checks} passed)</li>
                  <li>• Data source: {scan.scan_mode === "live" ? "Live HTTP/TLS/DNS telemetry" : "Curated demo dataset"}</li>
                </ul>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#55616B] mb-2">Methodology & limitations</p>
                <ul className="space-y-1.5 text-[#9AA5AE]">
                  <li>• Passive inspection of response headers, TLS, DNS and cookie attributes.</li>
                  <li>• No exploitation, credential testing or authenticated scanning was performed.</li>
                  <li>• Coverage is limited to the single assessed origin; subdomains and APIs were not enumerated.</li>
                  <li>• Results reflect configuration state at scan time and may change afterward.</li>
                </ul>
              </div>
            </div>
            <p className="mt-5 pt-4 border-t border-[#29323A] text-[11px] font-mono text-[#55616B]">
              {scan.scan_mode === "simulated"
                ? "DISCLOSURE: This report is generated from simulated demonstration data. Findings, evidence and scores are illustrative and do not represent a real assessment of the target."
                : "This report reflects passive checks only; absence of findings does not imply absence of vulnerabilities."}
            </p>
          </div>
        </section>

        {/* ===== POSTURE (existing header card) ===== */}
        <section id="posture" className="scroll-mt-24">
        <SecHead n="03" title="Security posture & risk overview" />
        {/* Executive Header Card */}
        <div className="hex-card rounded-xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <ScanModeBadge mode={scan.scan_mode} />
                <span className="text-xs font-mono text-[#F1F4F6]">
                  {scan.risk_classification}
                </span>
                {scan.http_status && (
                  <span className="text-xs font-mono text-[#68747E] tabular-nums">
                    HTTP {scan.http_status}
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-medium font-mono text-[#F1F4F6] break-all">
                {scan.normalized_url}
              </h2>

              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs font-mono text-[#68747E] tabular-nums">
                <span>IP {scan.ip_address || "N/A"}</span>
                <span>{scan.duration_ms} ms</span>
                <span>HTTPS enforced: {scan.https_enforced ? "Yes" : "No"}</span>
                <span>
                  Checks passed: {scan.summary.passed_checks}/{scan.summary.total_checks}
                </span>
              </div>

              {scan.scan_mode === "simulated" && (
                <p className="text-xs text-[#E9AE55] font-mono">
                  Simulated demonstration report — not live network telemetry.
                </p>
              )}
            </div>

            <div className="flex items-center gap-6 shrink-0">
              <ScoreRing score={scan.overall_score} grade={scan.overall_grade} size={116} />
              <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs font-mono tabular-nums">
                <div className="text-[#E87570]">Critical: {scan.summary.critical_count}</div>
                <div className="text-[#F1F4F6]">High: {scan.summary.high_count}</div>
                <div className="text-[#E9AE55]">Medium: {scan.summary.medium_count}</div>
                <div className="text-[#9AA5AE]">Low: {scan.summary.low_count}</div>
              </div>
            </div>
          </div>

          {/* Category Score Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-7 pt-6 border-t border-[#29323A]">
            {Object.values(scan.categories).map((cat) => (
              <div
                key={cat.name}
                className="p-3.5 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#9AA5AE] truncate">{cat.name}</span>
                  <span className="font-mono font-medium text-[#F1F4F6] tabular-nums">
                    {cat.score}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#080A0C] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${cat.score}%`,
                      backgroundColor:
                        cat.score >= 82 ? "#9AA5AE" : cat.score >= 60 ? "#E9AE55" : "#E87570",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        </section>

        {/* Security Findings & Remediation */}
        <section id="findings" className="scroll-mt-24">
        <SecHead n="04" title="Vulnerability findings" sub={`${filteredFindings.length} of ${scan.findings.length} shown`} />
        <div className="hex-card rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-medium text-[#F1F4F6] tabular-nums">
                Findings and remediation ({filteredFindings.length})
              </h3>
              <p className="text-xs text-[#68747E]">
                Observed evidence paired with server and header patches
              </p>
            </div>
            <div className="inline-flex flex-wrap p-0.5 rounded-[6px] bg-[#0D1115] border border-[#29323A] gap-0.5">
              {(["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`h-8 px-2.5 rounded-[4px] text-xs font-mono transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9AA5AE]/70 ${
                    severityFilter === sev
                      ? "bg-[#181F25] text-[#9AA5AE]"
                      : "text-[#68747E] hover:text-[#F1F4F6]"
                  }`}
                >
                  {sev === "ALL" ? "All" : sev[0] + sev.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {filteredFindings.length === 0 ? (
            <div className="p-6 rounded-[8px] bg-[#0D1115] border border-[#43BE91]/30 flex items-center gap-3 text-sm text-[#43BE91]">
              <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              No findings match this severity filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFindings.map((finding) => (
                <div
                  key={finding.id}
                  className="p-5 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <SeverityBadge severity={finding.severity} />
                      <span className="text-xs font-mono text-[#9AA5AE]">{finding.category}</span>
                      {finding.references.length > 0 && (
                        <span className="text-[10px] font-mono text-[#55616B]">{finding.references.slice(0, 3).join(" · ")}</span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-[#68747E]">{finding.id}</span>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-base font-medium text-[#F1F4F6]">{finding.title}</h4>
                    <p className="text-sm text-[#9AA5AE] leading-relaxed">{finding.description}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-[6px] bg-[#181F25] border border-[#29323A] space-y-1">
                      <div className="font-mono text-[#E87570]">Security impact</div>
                      <p className="text-[#F1F4F6] leading-relaxed">{finding.impact}</p>
                    </div>
                    <div className="p-3.5 rounded-[6px] bg-[#181F25] border border-[#29323A] space-y-1">
                      <div className="font-mono text-[#43BE91]">Recommended remediation</div>
                      <p className="text-[#F1F4F6] leading-relaxed">{finding.remediation}</p>
                    </div>
                  </div>

                  {finding.evidence && (
                    <div className="text-xs font-mono text-[#68747E] px-3 py-2 rounded-[6px] bg-[#080A0C] border border-[#29323A]">
                      Evidence: <span className="text-[#F1F4F6]">{finding.evidence}</span>
                    </div>
                  )}

                  {finding.remediationSnippet && (
                    <div className="relative rounded-[6px] bg-[#080A0C] border border-[#29323A] p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-mono text-[#9AA5AE]">Remediation patch</span>
                        <Button
                          variant="tertiary"
                          onClick={() => handleCopy(finding.id, finding.remediationSnippet!)}
                          className="text-xs font-mono"
                        >
                          {copiedId === finding.id ? (
                            <>
                              <Check className="text-[#43BE91]" strokeWidth={1.5} /> Copied
                            </>
                          ) : (
                            <>
                              <Copy strokeWidth={1.5} /> Copy
                            </>
                          )}
                        </Button>
                      </div>
                      <pre className="text-xs font-mono text-[#F1F4F6] overflow-x-auto whitespace-pre-wrap">
                        {finding.remediationSnippet}
                      </pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        </section>

        {/* Technical Configuration Grid: TLS, DNS, Headers, Cookies, Tech */}
        <section id="technical" className="scroll-mt-24">
        <SecHead n="05" title="Technical appendix" sub="TLS · DNS · Headers · Cookies · Stack" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="hex-card rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-[#29323A] pb-3">
              <Lock className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-[#F1F4F6]">SSL / TLS certificate</h3>
            </div>
            {scan.ssl_details ? (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
                  <div className="text-[#68747E]">Validity</div>
                  <div className="font-mono font-medium text-[#F1F4F6] mt-0.5">
                    {scan.ssl_details.valid ? "Trusted and valid" : "Warning or invalid"}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
                  <div className="text-[#68747E]">Protocol / cipher</div>
                  <div className="font-mono text-[#F1F4F6] mt-0.5 truncate">
                    {scan.ssl_details.protocol || "N/A"} · {scan.ssl_details.cipher || "N/A"}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
                  <div className="text-[#68747E]">Issuer</div>
                  <div className="font-mono text-[#F1F4F6] mt-0.5 truncate">
                    {scan.ssl_details.issuer || "N/A"}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
                  <div className="text-[#68747E]">Expiration</div>
                  <div className="font-mono text-[#F1F4F6] mt-0.5 tabular-nums">
                    {scan.ssl_details.days_remaining !== null &&
                    scan.ssl_details.days_remaining !== undefined
                      ? `${scan.ssl_details.days_remaining} days left`
                      : "N/A"}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#68747E]">No TLS telemetry recorded.</p>
            )}
          </div>

          <div className="hex-card rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-[#29323A] pb-3">
              <Globe className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-[#F1F4F6]">DNS and mail posture</h3>
            </div>
            {scan.dns_details ? (
              <div className="space-y-3 text-xs font-mono">
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-[5px] border ${
                      scan.dns_details.spf_present
                        ? "bg-[#0D1115] border-[#43BE91]/35 text-[#43BE91]"
                        : "bg-[#0D1115] border-[#E87570]/35 text-[#E87570]"
                    }`}
                  >
                    SPF: {scan.dns_details.spf_present ? "Present" : "Missing"}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-[5px] border ${
                      scan.dns_details.dmarc_present
                        ? "bg-[#0D1115] border-[#43BE91]/35 text-[#43BE91]"
                        : "bg-[#0D1115] border-[#E9AE55]/35 text-[#E9AE55]"
                    }`}
                  >
                    DMARC: {scan.dns_details.dmarc_present ? "Present" : "Missing"}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-[5px] border ${
                      scan.dns_details.caa_present
                        ? "bg-[#0D1115] border-[#43BE91]/35 text-[#43BE91]"
                        : "bg-[#0D1115] border-[#29323A] text-[#68747E]"
                    }`}
                  >
                    CAA: {scan.dns_details.caa_present ? "Present" : "Not set"}
                  </span>
                </div>
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A] space-y-1">
                  <div className="text-[#68747E]">A / AAAA records</div>
                  <div className="text-[#F1F4F6]">
                    {[...scan.dns_details.a, ...scan.dns_details.aaaa].join(", ") || "None"}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A] space-y-1">
                  <div className="text-[#68747E]">Nameservers</div>
                  <div className="text-[#F1F4F6] truncate">
                    {scan.dns_details.ns.join(", ") || "Not queried"}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#68747E]">No DNS records recorded.</p>
            )}
          </div>

          <div className="hex-card rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-[#29323A] pb-3">
              <Terminal className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-[#F1F4F6]">
                Detected and missing headers
              </h3>
            </div>
            {(scan.missing_headers ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(scan.missing_headers ?? []).map((hdr) => (
                  <span
                    key={hdr}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] bg-[#0D1115] border border-[#E87570]/35 text-xs font-mono text-[#E87570]"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-[#E87570]" strokeWidth={1.5} /> Missing: {hdr}
                  </span>
                ))}
              </div>
            )}
            <div className="max-h-56 overflow-y-auto space-y-2 text-xs font-mono">
              {Object.entries(scan.headers_detected).map(([key, value]) => (
                <div
                  key={key}
                  className="p-2.5 rounded-[6px] bg-[#0D1115] border border-[#29323A] flex flex-col gap-0.5"
                >
                  <span className="text-[#9AA5AE]">{key}</span>
                  <span className="text-[#9AA5AE] break-all">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="hex-card rounded-xl p-6 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 border-b border-[#29323A] pb-3">
                <Cookie className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
                <h3 className="text-base font-medium text-[#F1F4F6] tabular-nums">
                  Cookie security attributes ({scan.cookies_detected.length})
                </h3>
              </div>
              {scan.cookies_detected.length === 0 ? (
                <p className="text-xs text-[#68747E]">
                  No Set-Cookie headers were emitted on the primary HTTP response.
                </p>
              ) : (
                <div className="space-y-2">
                  {scan.cookies_detected.map((c, idx) => (
                    <div
                      key={`${c.name}-${idx}`}
                      className="p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A] text-xs font-mono space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[#F1F4F6] font-medium">{c.name}</span>
                        <span className="text-[#68747E]">SameSite={c.sameSite}</span>
                      </div>
                      <div className="text-[#9AA5AE]">
                        Secure: {String(c.secure)} · HttpOnly: {String(c.httpOnly)}
                      </div>
                      {c.issues.length > 0 && (
                        <div className="text-[#E87570]">{c.issues.join(" · ")}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#29323A]">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
                <h3 className="text-sm font-medium text-[#F1F4F6] tabular-nums">
                  Detected technologies ({scan.technologies.length})
                </h3>
              </div>
              {scan.technologies.length === 0 ? (
                <p className="text-xs text-[#68747E]">
                  No explicit stack banners exposed in public response headers.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {scan.technologies.map((t, idx) => (
                    <div
                      key={`${t.name}-${idx}`}
                      className="px-3 py-1.5 rounded-[6px] bg-[#0D1115] border border-[#29323A] text-xs"
                    >
                      <span className="font-medium text-[#F1F4F6]">{t.name}</span>{" "}
                      <span className="text-[#68747E]">({t.category})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        </section>

        {/* ===== REMEDIATION ROADMAP ===== */}
        <section id="roadmap" className="scroll-mt-24">
          <SecHead n="06" title="Remediation roadmap" sub="Prioritized by severity — verification required before closure" />
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-6 space-y-6">
            {roadmap.map((g) => (
              <div key={g.sev}>
                <div className="flex items-center gap-2 mb-3">
                  <SeverityBadge severity={g.sev} />
                  <span className="text-[10px] font-mono text-[#55616B] uppercase tracking-[0.14em]">
                    {g.sev === "CRITICAL" ? "Immediate — 0–7 days" : g.sev === "HIGH" ? "Short term — 1–4 weeks" : g.sev === "MEDIUM" ? "Medium term — 1–3 months" : "Long term — next quarter"}
                  </span>
                </div>
                <div className="rounded-[8px] border border-[#29323A] bg-[#0D1115] divide-y divide-[#20282E]">
                  {g.items.map((f) => (
                    <div key={f.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <span className="text-[11px] font-mono text-[#55616B] w-24 shrink-0">{f.id}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] text-[#F1F4F6] truncate">{f.title}</p>
                        <p className="text-[11px] text-[#9AA5AE] line-clamp-1">{f.remediation}</p>
                      </div>
                      <span className="text-[10px] font-mono text-[#E9AE55] shrink-0">Open · verify after fix</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {roadmap.length === 0 && <p className="text-sm text-[#9AA5AE]">No remediation items — no findings recorded.</p>}
          </div>
        </section>

        {/* ===== CONCLUSION ===== */}
        <section id="conclusion" className="scroll-mt-24">
          <SecHead n="07" title="Conclusion & report metadata" />
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-6 space-y-4">
            <p className="text-sm text-[#9AA5AE] leading-relaxed">
              This assessment identifies {scan.findings.length} configuration finding{scan.findings.length === 1 ? "" : "s"} on{" "}
              <span className="font-mono text-[#F1F4F6]">{scan.domain}</span>. {sevCounts.CRITICAL + sevCounts.HIGH > 0
                ? "Addressing critical and high-severity items first will produce the largest measurable reduction in exposure."
                : "The assessed surface shows no critical or high-severity misconfigurations."}{" "}
              All remediation items require post-change verification before closure; this report does not assert that any
              finding has been resolved.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-[8px] overflow-hidden border border-[#29323A] bg-[#29323A]">
              {[
                ["Report ID", scan.scan_id],
                ["Generated", new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })],
                ["Mode", scan.scan_mode],
                ["Checks", `${scan.summary.passed_checks}/${scan.summary.total_checks} passed`],
              ].map(([k, v]) => (
                <div key={k} className="bg-[#0D1115] px-4 py-3">
                  <p className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#55616B]">{k}</p>
                  <p className="mt-1 text-[12px] font-mono text-[#F1F4F6] truncate">{v}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] font-mono text-[#55616B]">
              HexaShield Security Intelligence Platform · End of report · {scan.scan_mode === "simulated" ? "Demonstration data" : "Live scan data"}
            </p>
          </div>
        </section>
        </div>
      </div>
    </AppShell>
  );
}

function SecHead({ n, title, sub }: { n: string; title: string; sub?: string }) {
  return (
    <div className="flex items-baseline gap-3 mb-3">
      <span className="text-[11px] font-mono text-[#51B9D6]">{n}</span>
      <h2 className="text-[15px] font-semibold text-[#F1F4F6] tracking-tight">{title}</h2>
      {sub && <span className="text-[11px] font-mono text-[#55616B]">{sub}</span>}
      <span className="flex-1 h-px bg-[#29323A]" />
    </div>
  );
}
