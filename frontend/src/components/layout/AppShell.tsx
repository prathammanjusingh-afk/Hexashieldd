"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, Search, ChevronRight } from "lucide-react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Sidebar } from "@/components/layout/Sidebar";
import { IconButton } from "@/components/ui/Button";
import { PageEnter } from "@/components/ui/Motion";

const BREADCRUMBS: Record<string, [string, string]> = {
  "/dashboard": ["Operations", "Center"],
  "/scanner": ["Security", "Scanner"],
  "/vulnerabilities": ["Security", "Vulnerabilities"],
  "/assets": ["Security", "Attack Surface"],
  "/threat-intelligence": ["Security", "Threat Intel"],
  "/copilot": ["Intelligence", "AI Copilot"],
  "/remediation": ["Remediation", "Center"],
  "/privacy": ["Privacy", "Intelligence"],
  "/attack-path": ["Security", "Attack Paths"],
  "/proof-of-fix": ["Remediation", "Proof-of-Fix"],
  "/verification": ["Remediation", "Verification"],
  "/evidence": ["Workspace", "Evidence"],
  "/automation": ["Operations", "Automation"],
  "/activity": ["Operations", "Activity Logs"],
  "/compliance": ["Insights", "Compliance"],
  "/reports": ["Insights", "Reports"],
  "/team": ["Workspace", "Team"],
  "/settings": ["Workspace", "Settings"],
  "/history": ["Insights", "Scan History"],
  "/resources": ["Workspace", "Guides"],
};

function crumbsFor(pathname: string): [string, string] | null {
  if (pathname.startsWith("/report/")) return ["Insights", "Report Detail"];
  return BREADCRUMBS[pathname] || null;
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [announce, setAnnounce] = useState("");
  const crumbs = crumbsFor(pathname);
  const prevPath = React.useRef(pathname);

  useEffect(() => {
    if (prevPath.current !== pathname) {
      prevPath.current = pathname;
      const c = crumbsFor(pathname);
      setAnnounce(c ? `Navigated to ${c[1]}` : "Navigated");
    }
  }, [pathname]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6] flex relative">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-[8px] focus:bg-[#E9AE55] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#080A0C]"
      >
        Skip to content
      </a>
      <div aria-hidden="true" className="hex-grid-fine absolute inset-0 pointer-events-none opacity-70" />
      <aside className="hidden lg:flex w-60 shrink-0 sticky top-0 h-screen relative z-10">
        <Sidebar />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-64 max-w-[85vw] h-full z-10">
            <Sidebar mobile onNavigate={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="sticky top-0 z-30 h-16 border-b border-[#29323A] bg-[#080A0C]/95 backdrop-blur-md px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <IconButton
              label="Open navigation sidebar"
              boxed
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden"
            >
              <Menu strokeWidth={1.5} />
            </IconButton>
            <div className="min-w-0">
              {crumbs && (
                <nav aria-label="Breadcrumb">
                <div className="flex items-center gap-1 text-[11px] font-mono text-[#55616B] mb-0.5">
                  <span>{crumbs[0]}</span>
                  <ChevronRight className="w-3 h-3" />
                  <span className="text-[#9AA5AE]">{crumbs[1]}</span>
                </div>
                </nav>
              )}
              <h1 className="text-base sm:text-lg font-medium tracking-tight text-[#F1F4F6] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-[#9AA5AE] truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 rounded-[10px] border border-[#29323A] bg-[#12171C] px-3 py-2 text-xs text-[#55616B] hover:text-[#9AA5AE] hover:border-[#51B9D6]/30 transition-colors"
              aria-label="Open command palette"
            >
              <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="font-mono">Search</span>
              <kbd className="text-[10px] font-mono border border-[#29323A] rounded px-1">⌘K</kbd>
            </button>
            {actions}
          </div>
        </header>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

        <main id="main-content" className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <PageEnter key={pathname}>{children}</PageEnter>
        </main>
        <div aria-live="polite" className="sr-only">{announce}</div>
      </div>
    </div>
  );
}
