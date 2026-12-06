"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ScanLine, ShieldAlert, Globe, Radar, Bot, Wrench,
  Workflow, Bell, ScrollText, FileText, Users,
  Settings, ChevronsLeft, ChevronsRight, LogOut, LogIn, Fingerprint,
  Route, BadgeCheck, FolderOpen, FileSearch,
} from "lucide-react";
import { HexaShieldLogo } from "@/components/brand/HexaShieldLogo";
import { useHexaShield } from "@/lib/hexashield-context";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface NavItem { label: string; href: string; icon: LucideIcon; key: string }
interface NavGroup { label: string; items: NavItem[] }

const GROUPS: NavGroup[] = [
  { label: "Overview", items: [{ label: "Operations Center", href: "/dashboard", icon: LayoutDashboard, key: "dashboard" }] },
  { label: "Security", items: [
    { label: "Scanner", href: "/scanner", icon: ScanLine, key: "scanner" },
    { label: "Attack Surface", href: "/assets", icon: Globe, key: "assets" },
    { label: "Vulnerabilities", href: "/vulnerabilities", icon: ShieldAlert, key: "vulnerabilities" },
    { label: "Threat Intel", href: "/threat-intelligence", icon: Radar, key: "threat-intel" },
    { label: "Attack Paths", href: "/attack-path", icon: Route, key: "attack-path" },
  ]},
  { label: "Privacy", items: [
    { label: "Privacy Intelligence", href: "/privacy", icon: Fingerprint, key: "privacy" },
  ]},
  { label: "Remediation", items: [
    { label: "Remediation Center", href: "/remediation", icon: Wrench, key: "remediation" },
    { label: "Proof-of-Fix", href: "/proof-of-fix", icon: FileSearch, key: "proof-of-fix" },
    { label: "Verification", href: "/verification", icon: BadgeCheck, key: "verification" },
  ]},
  { label: "Intelligence", items: [
    { label: "AI Copilot", href: "/copilot", icon: Bot, key: "copilot" },
    { label: "Automation", href: "/automation", icon: Workflow, key: "automation" },
    { label: "Alerts", href: "/automation", icon: Bell, key: "alerts" },
  ]},
  { label: "Workspace", items: [
    { label: "Reports", href: "/reports", icon: FileText, key: "reports" },
    { label: "Evidence", href: "/evidence", icon: FolderOpen, key: "evidence" },
    { label: "Activity", href: "/activity", icon: ScrollText, key: "activity" },
    { label: "Team", href: "/team", icon: Users, key: "team" },
    { label: "Settings", href: "/settings", icon: Settings, key: "settings" },
  ]},
];

export function Sidebar({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user, logout, loginDemo, hydrated } = useHexaShield();
  const [collapsed, setCollapsed] = useState(false);

  const activeKey = (() => {
    if (pathname.startsWith("/dashboard")) return "dashboard";
    if (pathname.startsWith("/scanner")) return "scanner";
    if (pathname.startsWith("/vulnerabilities")) return "vulnerabilities";
    if (pathname.startsWith("/assets")) return "assets";
    if (pathname.startsWith("/threat-intelligence")) return "threat-intel";
    if (pathname.startsWith("/copilot")) return "copilot";
    if (pathname.startsWith("/remediation")) return "remediation";
    if (pathname.startsWith("/privacy")) return "privacy";
    if (pathname.startsWith("/attack-path")) return "attack-path";
    if (pathname.startsWith("/proof-of-fix")) return "proof-of-fix";
    if (pathname.startsWith("/verification")) return "verification";
    if (pathname.startsWith("/evidence")) return "evidence";
    if (pathname.startsWith("/automation")) return pathname === "/automation" ? "automation" : "alerts";
    if (pathname.startsWith("/activity")) return "activity";
    if (pathname.startsWith("/compliance")) return "compliance";
    if (pathname.startsWith("/reports") || pathname.startsWith("/report")) return "reports";
    if (pathname.startsWith("/team")) return "team";
    if (pathname.startsWith("/settings")) return "settings";
    return "";
  })();

  return (
    <div className={cn("flex flex-col h-full bg-[#0D1115] border-r border-[#29323A] transition-[width] duration-200", collapsed && !mobile ? "w-[64px]" : "w-60")}>
      {/* Brand */}
      <div className={cn("h-14 flex items-center border-b border-[#29323A]", collapsed && !mobile ? "justify-center px-0" : "px-4 gap-2.5")}>
        <HexaShieldLogo size={22} />
        {!(collapsed && !mobile) && (
          <div className="min-w-0">
            <p className="text-[13px] font-semibold tracking-[0.14em] text-[#F1F4F6] leading-none">HEXA<span className="text-[#9AA5AE]">SHIELD</span></p>
            <p className="text-[9px] font-mono tracking-[0.2em] text-[#55616B] mt-1">SECURITY OPS</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
        {GROUPS.map((g) => (
          <div key={g.label}>
            {!(collapsed && !mobile) && (
              <p className="px-2.5 mb-1 text-[9px] font-mono tracking-[0.22em] text-[#55616B] uppercase">{g.label}</p>
            )}
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = activeKey === item.key;
                return (
                  <Link
                    key={`${item.key}-${item.href}`}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed && !mobile ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center rounded-[7px] text-[13px] transition-colors",
                      collapsed && !mobile ? "justify-center px-0 py-2" : "gap-2.5 px-2.5 py-[7px]",
                      active ? "text-[#F1F4F6] bg-[#181F25]" : "text-[#9AA5AE] hover:text-[#F1F4F6] hover:bg-[#12171C]"
                    )}
                  >
                    {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 rounded-full bg-[#E9AE55]" />}
                    <Icon className={cn("w-4 h-4 shrink-0", active ? "text-[#E9AE55]" : "text-[#68747E] group-hover:text-[#9AA5AE]")} strokeWidth={1.5} />
                    {!(collapsed && !mobile) && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-[#29323A] p-2.5 space-y-2">
        {!(collapsed && !mobile) && hydrated && (
          <div className="px-2.5 py-1.5">
            <p className="text-[12px] font-medium text-[#F1F4F6] truncate">{user.name}</p>
            <p className="text-[10px] font-mono text-[#55616B] truncate">{user.isDemoSession ? "Demo session" : user.isAuthenticated ? "Authenticated" : "Guest"}</p>
          </div>
        )}
        {hydrated && user.isAuthenticated ? (
          <button onClick={logout} className={cn("flex items-center rounded-[7px] text-[12px] text-[#9AA5AE] hover:text-[#F1F4F6] hover:bg-[#12171C] transition-colors w-full", collapsed && !mobile ? "justify-center px-0 py-2" : "gap-2.5 px-2.5 py-[7px]")}>
            <LogOut className="w-4 h-4" strokeWidth={1.5} />{!(collapsed && !mobile) && "Sign out"}
          </button>
        ) : (
          <div className={cn("grid gap-1.5", collapsed && !mobile ? "grid-cols-1" : "grid-cols-2")}>
            <Link href="/login" title="Sign in" className="flex items-center justify-center rounded-[7px] border border-[#29323A] py-[7px] text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#3A414B] transition-colors">
              <LogIn className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <button onClick={loginDemo} title="Demo SOC" className="rounded-[7px] bg-[#181F25] border border-[#29323A] py-[7px] text-[11px] font-mono text-[#F1F4F6] hover:bg-[#1E242C] transition-colors">
              {collapsed && !mobile ? "D" : "Demo"}
            </button>
          </div>
        )}
        {!mobile && (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center rounded-[7px] py-1.5 text-[#55616B] hover:text-[#9AA5AE] hover:bg-[#12171C] transition-colors"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
