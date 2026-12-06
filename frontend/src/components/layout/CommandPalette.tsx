"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, ScanLine, Radar, History, FileText, Settings,
  Bot, ShieldAlert, Globe, Workflow, Search, Command,
  Route, FileSearch, BadgeCheck, FolderOpen, Fingerprint,
} from "lucide-react";

const ROUTES = [
  { label: "Operations Center", hint: "Dashboard", href: "/dashboard", icon: LayoutDashboard, section: "Overview" },
  { label: "Security Analytics", hint: "Posture & trends", href: "/dashboard", icon: LayoutDashboard, section: "Overview" },
  { label: "Vulnerability Scanner", hint: "Run a scan", href: "/scanner", icon: ScanLine, section: "Security" },
  { label: "Attack Surface", hint: "Assets & inventory", href: "/assets", icon: Globe, section: "Security" },
  { label: "Threat Intelligence", hint: "Indicators & advisories", href: "/threat-intelligence", icon: Radar, section: "Security" },
  { label: "Vulnerability Management", hint: "Findings workflow", href: "/vulnerabilities", icon: ShieldAlert, section: "Security" },
  { label: "Attack Path Visualizer", hint: "Exposure graph", href: "/attack-path", icon: Route, section: "Security" },
  { label: "Privacy Intelligence", hint: "Data exposure investigation", href: "/privacy", icon: Fingerprint, section: "Privacy" },
  { label: "Proof-of-Fix Workbench", hint: "Propose & approve fixes", href: "/proof-of-fix", icon: FileSearch, section: "Remediation" },
  { label: "Verification Center", hint: "Fix verification queue", href: "/verification", icon: BadgeCheck, section: "Remediation" },
  { label: "Evidence Center", hint: "Scan artifacts", href: "/evidence", icon: FolderOpen, section: "Workspace" },
  { label: "AI Security Copilot", hint: "Ask about findings", href: "/copilot", icon: Bot, section: "Intelligence" },
  { label: "Automation Center", hint: "Schedules & alerts", href: "/automation", icon: Workflow, section: "Automation" },
  { label: "Scan History", hint: "Past reports", href: "/history", icon: History, section: "Management" },
  { label: "Report detail", hint: "Latest report", href: "/report/demo-novapay", icon: FileText, section: "Management" },
  { label: "Settings", hint: "Preferences", href: "/settings", icon: Settings, section: "Configuration" },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return ROUTES;
    return ROUTES.filter((r) => `${r.label} ${r.hint} ${r.section}`.toLowerCase().includes(query));
  }, [q]);

  useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => setIdx(0), [q]);

  if (!open) return null;

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && results[idx]) go(results[idx].href);
    else if (e.key === "Escape") onClose();
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[14vh] px-4" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-[10px] border border-[#29323A] bg-[#12171C] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[#29323A] px-4">
          <Search className="w-4 h-4 text-[#55616B]" strokeWidth={1.5} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Jump to a module, asset or action…"
            aria-label="Command palette search"
            className="flex-1 bg-transparent py-3.5 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none"
          />
          <kbd className="text-[10px] font-mono text-[#55616B] border border-[#29323A] rounded px-1.5 py-0.5">ESC</kbd>
        </div>
        <div className="max-h-[46vh] overflow-y-auto p-2" role="listbox" aria-label="Navigation results">
          {results.length === 0 && <p className="px-3 py-6 text-sm text-[#9AA5AE] text-center">No matches.</p>}
          {results.map((r, i) => {
            const Icon = r.icon;
            return (
              <button
                key={`${r.href}-${r.label}`}
                role="option"
                aria-selected={i === idx}
                onMouseEnter={() => setIdx(i)}
                onClick={() => go(r.href)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors",
                  i === idx ? "bg-[#51B9D6]/10" : "hover:bg-[#0D1115]"
                )}
              >
                <Icon className={cn("w-4 h-4 shrink-0", i === idx ? "text-[#51B9D6]" : "text-[#9AA5AE]")} strokeWidth={1.5} />
                <span className="flex-1 min-w-0">
                  <span className={cn("block text-sm truncate", i === idx ? "text-[#F1F4F6]" : "text-[#DCE2E9]")}>{r.label}</span>
                  <span className="block text-[11px] text-[#55616B] truncate">{r.hint}</span>
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#55616B]">{r.section}</span>
              </button>
            );
          })}
        </div>
        <div className="border-t border-[#29323A] px-4 py-2.5 flex items-center gap-4 text-[10px] font-mono text-[#55616B]">
          <span className="flex items-center gap-1"><Command className="w-3 h-3" />K palette</span>
          <span>↑↓ navigate</span><span>↵ open</span>
        </div>
      </div>
    </div>
  );
}
