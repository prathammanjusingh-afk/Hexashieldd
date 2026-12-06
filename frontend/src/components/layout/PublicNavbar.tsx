"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Home,
  SlidersHorizontal,
  GitBranch,
  BookOpen,
  Info,
  LayoutDashboard,
  ScanLine,
  Radar,
  FileText,
  History,
  Settings,
} from "lucide-react";
import BranchedMenu, { type BranchedMenuSection } from "@/components/BranchedMenu";
import { HexaShieldLogo } from "@/components/brand/HexaShieldLogo";
import { buttonStyles, IconButton } from "@/components/ui/Button";
import { Magnetic } from "@/components/ui/Magnetic";
import { useHexaShield } from "@/lib/hexashield-context";

const PUBLIC_LINKS = [
  { label: "Features", href: "/features" },
  { label: "Resources", href: "/resources" },
  { label: "Threat intel", href: "/threat-intelligence" },
  { label: "About", href: "/about" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const { scans, user, hydrated } = useHexaShield();
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  const latestReportId = scans[0]?.scan_id || "demo-novapay";

  const mobileSections = useMemo<BranchedMenuSection[]>(
    () => [
      {
        label: "Platform",
        children: [
          {
            value: "home",
            label: "Overview",
            href: "/",
            icon: <Home className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "features",
            label: "Features",
            href: "/features",
            icon: <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "how-it-works",
            label: "How it works",
            href: "/#how-it-works",
            icon: <GitBranch className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "resources",
            label: "Resources",
            href: "/resources",
            icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "about",
            label: "About",
            href: "/about",
            icon: <Info className="w-4 h-4" strokeWidth={1.5} />,
          },
        ],
      },
      {
        label: "Operations",
        children: [
          {
            value: "dashboard",
            label: "Dashboard",
            href: "/dashboard",
            icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "scanner",
            label: "Website Scanner",
            href: "/scanner",
            icon: <ScanLine className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "threat-intel",
            label: "Threat Intel",
            href: "/threat-intelligence",
            icon: <Radar className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "reports",
            label: "Security Reports",
            href: `/report/${latestReportId}`,
            icon: <FileText className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "history",
            label: "Scan History",
            href: "/history",
            icon: <History className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            value: "settings",
            label: "Settings",
            href: "/settings",
            icon: <Settings className="w-4 h-4" strokeWidth={1.5} />,
          },
        ],
      },
    ],
    [latestReportId]
  );

  const activeMobileKey = useMemo(() => {
    if (pathname === "/") return "home";
    if (pathname.startsWith("/features")) return "features";
    if (pathname.startsWith("/resources")) return "resources";
    if (pathname.startsWith("/about")) return "about";
    if (pathname.startsWith("/dashboard")) return "dashboard";
    if (pathname.startsWith("/scanner")) return "scanner";
    if (pathname.startsWith("/threat-intelligence")) return "threat-intel";
    if (pathname.startsWith("/report")) return "reports";
    if (pathname.startsWith("/history")) return "history";
    if (pathname.startsWith("/settings")) return "settings";
    return "";
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <motion.header
      initial={reduceMotion ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed top-0 inset-x-0 z-50 transition-[background-color,border-color] duration-150 ease-unslop ${
        scrolled
          ? "bg-[#050608]/90 backdrop-blur-xl border-b border-[#232A33]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 h-px bg-[#51B9D6]/80 origin-left transition-transform duration-150 ease-unslop"
        style={{ transform: `scaleX(${scrollProgress})`, width: "100%" }}
      />
      <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="shrink-0 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080A0C]"
        >
          <HexaShieldLogo size={26} />
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {PUBLIC_LINKS.map((item) => {
            const active = !item.href.includes("#") && pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`h-9 px-3 rounded-[6px] inline-flex items-center text-sm transition-colors duration-150 ease-unslop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30 ${
                  active
                    ? "bg-[#181F25] border border-[#29323A] text-[#F1F4F6] font-medium"
                    : "text-[#9AA5AE] hover:text-[#F1F4F6] border border-transparent"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-4">
          <Link
            href={hydrated && user.isAuthenticated ? "/settings" : "/login"}
            className={buttonStyles({ variant: "tertiary", className: "text-sm font-normal" })}
          >
            {hydrated && user.isAuthenticated ? user.name.split(" ")[0] : "Sign in"}
          </Link>
          <Magnetic strength={3}>
            <Link
              href="/scanner"
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              Get started
            </Link>
          </Magnetic>
        </div>

        <IconButton
          label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          boxed
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden"
        >
          {mobileOpen ? <X strokeWidth={1.5} /> : <Menu strokeWidth={1.5} />}
        </IconButton>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-[#080A0C] border-b border-[#29323A] px-6 py-4 max-h-[calc(100vh-4rem)] overflow-y-auto space-y-4">
          <BranchedMenu
            items={mobileSections}
            defaultOpen={[0, 1]}
            value={activeMobileKey}
            onSelect={() => setMobileOpen(false)}
            width={340}
            rowHeight={34}
            indent={32}
            trunk={11}
            radius={8}
            lineWidth={1.35}
            fontSize={13}
            drawDuration={220}
            foldDuration={180}
            color="#F1F4F6"
            accentColor="#9AA5AE"
            lineColor="#29323A"
          />
          <div className="pt-4 border-t border-[#29323A] flex items-center justify-between gap-3">
            <Link
              href={hydrated && user.isAuthenticated ? "/settings" : "/login"}
              onClick={() => setMobileOpen(false)}
              className={buttonStyles({ variant: "tertiary", className: "text-sm" })}
            >
              {hydrated && user.isAuthenticated ? "Account settings" : "Sign in"}
            </Link>
            <Link
              href="/scanner"
              onClick={() => setMobileOpen(false)}
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              Get started
            </Link>
          </div>
        </div>
      )}
    </motion.header>
  );
}
