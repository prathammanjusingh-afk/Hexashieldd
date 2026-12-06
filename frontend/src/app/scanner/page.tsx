"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Globe,
  ShieldCheck,
  Radar,
  Check,
  Loader2,
  ArrowRight,
  AlertTriangle,
  Lock,
  Terminal,
  Download,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { AnimatedGradientText } from "@/components/ui/AnimatedGradientText";
import {
  Button,
  buttonStyles,
  controlCheckboxClass,
  controlInputClass,
} from "@/components/ui/Button";
import {
  ScanModeBadge,
  ScoreRing,
  SeverityBadge,
} from "@/components/ui/SecurityPrimitives";
import { useHexaShield } from "@/lib/hexashield-context";
import { ScanMode, ScanResult } from "@/types/security";
import { validateTargetUrl } from "@/lib/url-validation";
import { exportScanReportPdf } from "@/lib/pdf-export";

const SCAN_STAGES = [
  "Validating URL syntax and private-IP blocklist",
  "Resolving DNS records (A, AAAA, MX, TXT, SPF, DMARC, CAA)",
  "Negotiating TLS handshake and inspecting certificate chain",
  "Auditing HTTP security headers, CORS policy, and cookies",
  "Scoring risk posture and compiling remediations",
];

function ScannerWorkspace() {
  const searchParams = useSearchParams();
  const { addScan, preferences, hydrated } = useHexaShield();

  const [urlInput, setUrlInput] = useState("");
  const [mode, setMode] = useState<ScanMode>(preferences.defaultMode);
  const [authorized, setAuthorized] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [currentStage, setCurrentStage] = useState(-1);
  const [logs, setLogs] = useState<string[]>([]);
  const [result, setResult] = useState<ScanResult | null>(null);
  const autoStartedRef = useRef(false);
  const stageTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (hydrated && !searchParams.get("mode")) {
      setMode(preferences.defaultMode);
    }
  }, [hydrated, preferences.defaultMode, searchParams]);

  useEffect(() => {
    return () => {
      if (stageTimerRef.current) clearInterval(stageTimerRef.current);
    };
  }, []);

  const executeScan = useCallback(
    async (rawTarget: string, chosenMode: ScanMode) => {
      const validation = validateTargetUrl(rawTarget);
      if (!validation.valid) {
        setError(validation.error || "Invalid URL.");
        return;
      }
      if (!authorized) {
        setError("Confirm authorized, non-invasive inspection.");
        return;
      }

      if (stageTimerRef.current) clearInterval(stageTimerRef.current);
      setError(null);
      setResult(null);
      setIsScanning(true);
      setCurrentStage(0);
      setLogs([
        `[${new Date().toLocaleTimeString()}] Initializing ${chosenMode} inspection for ${validation.normalizedUrl}`,
        `[${new Date().toLocaleTimeString()}] SSRF check passed for ${validation.hostname}`,
      ]);

      stageTimerRef.current = setInterval(() => {
        setCurrentStage((prev) => {
          const next = Math.min(SCAN_STAGES.length - 1, prev + 1);
          setLogs((prevLogs) => [
            ...prevLogs,
            `[${new Date().toLocaleTimeString()}] ${SCAN_STAGES[next]}...`,
          ]);
          return next;
        });
      }, 420);

      try {
        const res = await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: validation.normalizedUrl,
            mode: chosenMode,
            authorized: true,
            timeoutMs: preferences.timeoutMs,
            includeDns: preferences.includeDnsChecks,
            includeCookies: preferences.includeCookieAudit,
          }),
        });

        const payload = await res.json();
        if (stageTimerRef.current) {
          clearInterval(stageTimerRef.current);
          stageTimerRef.current = null;
        }

        if (!res.ok) {
          setError(payload?.error || "Scan failed.");
          setLogs((prev) => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] ERROR: ${payload?.error || "Scan failed."}`,
          ]);
          setIsScanning(false);
          setCurrentStage(-1);
          return;
        }

        const scanData = payload.result as ScanResult;
        setCurrentStage(SCAN_STAGES.length);
        setLogs((prev) => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] Inspection complete in ${scanData.duration_ms}ms — Score ${scanData.overall_score}/100 (${scanData.overall_grade})`,
        ]);
        setResult(scanData);
        if (preferences.autoSaveHistory) {
          addScan(scanData);
        }
      } catch (err: unknown) {
        if (stageTimerRef.current) {
          clearInterval(stageTimerRef.current);
          stageTimerRef.current = null;
        }
        const msg = err instanceof Error ? err.message : "Network error during scan.";
        setError(msg);
      } finally {
        setIsScanning(false);
      }
    },
    [addScan, authorized, preferences]
  );

  useEffect(() => {
    const qUrl = searchParams.get("url");
    const qMode =
      searchParams.get("mode") === "simulated"
        ? "simulated"
        : searchParams.get("mode") === "live"
        ? "live"
        : preferences.defaultMode;
    const auto = searchParams.get("autostart") === "1";

    if (qUrl) {
      setUrlInput(qUrl);
      setMode(qMode);
      if (auto && !autoStartedRef.current) {
        autoStartedRef.current = true;
        executeScan(qUrl, qMode);
      }
    }
  }, [searchParams, executeScan, preferences.defaultMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeScan(urlInput, mode);
  };

  return (
    <div className="space-y-6">
      {/* Scanner Form Card */}
      <div className="hex-card rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-medium text-[#F1F4F6]">Target configuration</h2>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#080A0C] border border-[#29323A] text-xs font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9AA5AE]" aria-hidden="true" />
                <span className="text-[#9AA5AE]">
                  Passive surface audit
                </span>
              </span>
            </div>
            <p className="text-xs text-[#68747E] mt-0.5">
              Performs passive HTTP, TLS, and DNS checks only
            </p>
          </div>
          <div className="inline-flex rounded-[6px] p-0.5 bg-[#0D1115] border border-[#29323A]">
            <button
              type="button"
              onClick={() => setMode("live")}
              className={`h-8 px-3 rounded-[4px] inline-flex items-center gap-1.5 text-xs font-mono transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30 ${
                mode === "live"
                  ? "bg-[#181F25] text-[#F1F4F6]"
                  : "text-[#68747E] hover:text-[#9AA5AE]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mode === "live" ? "bg-[#F1F4F6]" : "bg-[#29323A]"
                }`}
              />
              Live check
            </button>
            <button
              type="button"
              onClick={() => setMode("simulated")}
              className={`h-8 px-3 rounded-[4px] inline-flex items-center gap-1.5 text-xs font-mono transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30 ${
                mode === "simulated"
                  ? "bg-[#181F25] text-[#F1F4F6]"
                  : "text-[#68747E] hover:text-[#9AA5AE]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mode === "simulated" ? "bg-[#9AA5AE]" : "bg-[#29323A]"
                }`}
              />
              Demo simulation
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Globe
                className="w-4 h-4 text-[#68747E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="example.com"
                aria-label="Target URL to scan"
                className={`${controlInputClass} pl-10 pr-4 font-mono bg-[#080A0C]`}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isScanning}
              className="shrink-0"
            >
              {isScanning ? (
                <>
                  <Loader2 className="animate-spin" strokeWidth={1.5} />
                  Scanning
                </>
              ) : (
                <>
                  <Radar strokeWidth={1.5} />
                  Start scan
                </>
              )}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="inline-flex items-center gap-2.5 text-[#9AA5AE] cursor-pointer">
              <input
                type="checkbox"
                checked={authorized}
                onChange={(e) => setAuthorized(e.target.checked)}
                className={controlCheckboxClass}
              />
              <span>I confirm this inspection is authorized and non-invasive</span>
            </label>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono">
              <span className="text-[#68747E]">Presets:</span>
              {[
                { label: "example.com", m: "live" as ScanMode },
                { label: "github.com", m: "live" as ScanMode },
                { label: "portal.novapay-fintech.demo", m: "simulated" as ScanMode },
              ].map((item) => (
                <Button
                  key={item.label}
                  variant="tertiary"
                  size="inline"
                  onClick={() => {
                    setUrlInput(item.label);
                    setMode(item.m);
                    setError(null);
                  }}
                  className="text-xs font-mono font-normal underline decoration-[#29323A] underline-offset-4 hover:decoration-[#9AA5AE]/60"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-[8px] bg-[#0D1115] border border-[#E87570]/40 flex items-start gap-2.5 text-xs font-mono text-[#E87570]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#E87570]" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}
        </form>
      </div>

      {/* Progress & Telemetry Console */}
      {(isScanning || logs.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 hex-card rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-[#F1F4F6]">Analysis stages</h3>
              {isScanning ? (
                <span className="text-xs font-mono font-medium text-[#9AA5AE]">
                  Running
                </span>
              ) : (
                <span className="text-xs font-mono text-[#9AA5AE]">Complete</span>
              )}
            </div>

            <div className="space-y-2">
              {SCAN_STAGES.map((stage, idx) => {
                const done = currentStage > idx || (!isScanning && result !== null);
                const active = isScanning && currentStage === idx;
                return (
                  <div
                    key={stage}
                    className={`flex items-start gap-3 p-3 rounded-[8px] border text-xs transition-colors ${
                      done
                        ? "bg-[#0D1115] border-[#9AA5AE]/30 text-[#F1F4F6]"
                        : active
                        ? "bg-[#0D1115] border-[#9AA5AE]/50 text-[#9AA5AE]"
                        : "bg-[#080A0C] border-[#29323A] text-[#68747E]"
                    }`}
                  >
                    {done ? (
                      <Check className="w-4 h-4 text-[#9AA5AE] shrink-0 mt-0.5" strokeWidth={1.5} />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#9AA5AE] shrink-0 mt-0.5" strokeWidth={1.5} />
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-[#29323A] shrink-0 mt-0.5" />
                    )}
                    <span>{stage}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 hex-card rounded-xl p-6 flex flex-col">
            <div className="flex items-center gap-2 border-b border-[#29323A] pb-3 mb-4">
              <Terminal className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
              <span className="text-xs font-mono text-[#F1F4F6]">Telemetry log</span>
            </div>
            <div className="flex-1 rounded-[8px] bg-[#080A0C] border border-[#29323A] p-4 font-mono text-xs space-y-1.5 max-h-72 overflow-y-auto text-[#9AA5AE]">
              {logs.map((line, idx) => (
                <div
                  key={`${idx}-${line.slice(0, 20)}`}
                  className={
                    line.includes("ERROR")
                      ? "text-[#E87570]"
                      : line.includes("complete")
                      ? "text-[#9AA5AE]"
                      : "text-[#9AA5AE]"
                  }
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Result Summary Preview */}
      {result && (
        <div className="hex-card rounded-xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#29323A] pb-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <ScanModeBadge mode={result.scan_mode} />
                <span className="text-xs font-mono text-[#68747E] tabular-nums">
                  IP {result.ip_address || "N/A"} · {result.duration_ms}ms
                </span>
              </div>
              <h2 className="text-2xl font-medium font-mono text-[#F1F4F6]">{result.domain}</h2>
              <p className="text-xs text-[#9AA5AE]">
                Risk classification:{" "}
                <span className="text-[#F1F4F6] font-medium">{result.risk_classification}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <ScoreRing score={result.overall_score} grade={result.overall_grade} />
              <div className="flex flex-col gap-2">
                <Link
                  href={`/report/${result.scan_id}`}
                  className={buttonStyles({ variant: "primary", size: "md" })}
                >
                  Inspect full report
                  <ArrowRight strokeWidth={1.5} />
                </Link>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => exportScanReportPdf(result)}
                >
                  <Download className="text-[#9AA5AE]" strokeWidth={1.5} />
                  Download PDF brief
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-[#9AA5AE]">
                <Lock className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} /> SSL / TLS
              </div>
              <div className="text-sm font-medium text-[#F1F4F6]">
                {result.ssl_details?.valid ? "Valid certificate" : "Attention required"}
              </div>
              <div className="text-xs text-[#68747E] truncate">
                {result.ssl_details?.protocol || "No TLS"} ·{" "}
                {result.ssl_details?.issuer || result.ssl_details?.error || "Checked"}
              </div>
            </div>

            <div className="p-4 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-[#9AA5AE]">
                <ShieldCheck className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} /> Findings
              </div>
              <div className="text-sm font-medium text-[#F1F4F6] tabular-nums">
                {result.findings.length} detected issues
              </div>
              <div className="text-xs text-[#68747E] tabular-nums">
                {result.summary.critical_count} critical · {result.summary.high_count} high ·{" "}
                {result.summary.medium_count} medium
              </div>
            </div>

            <div className="p-4 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-[#9AA5AE]">
                <Globe className="w-4 h-4 text-[#68747E]" strokeWidth={1.5} /> DNS &amp; tech
              </div>
              <div className="text-sm font-medium text-[#F1F4F6] tabular-nums">
                {result.technologies.length} technologies
              </div>
              <div className="text-xs text-[#68747E]">
                SPF: {result.dns_details?.spf_present ? "Yes" : "No"} · DMARC:{" "}
                {result.dns_details?.dmarc_present ? "Yes" : "No"}
              </div>
            </div>
          </div>

          {result.findings.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-[#F1F4F6]">Top detected risks</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {result.findings.slice(0, 4).map((f) => (
                  <div
                    key={f.id}
                    className="p-4 rounded-[8px] bg-[#0D1115] border border-[#29323A] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={f.severity} />
                      <span className="text-xs font-mono text-[#68747E]">{f.category}</span>
                    </div>
                    <div className="text-sm font-medium text-[#F1F4F6]">{f.title}</div>
                    <p className="text-xs text-[#9AA5AE] line-clamp-2">{f.remediation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ScannerPage() {
  return (
    <AppShell
      title="Website scanner"
      subtitle="Run passive TLS, HTTP header, cookie, and DNS checks"
    >
      <Suspense fallback={<div className="text-sm text-[#68747E]">Loading scanner...</div>}>
        <ScannerWorkspace />
      </Suspense>
    </AppShell>
  );
}
