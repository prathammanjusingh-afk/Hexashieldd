"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HexaShieldLogo } from "@/components/brand/HexaShieldLogo";
import { Magnetic } from "@/components/ui/Magnetic";
import { cn } from "@/lib/utils";
import { Menu, X, ArrowRight } from "lucide-react";

const LINKS = [
  { label: "Platform", href: "/#platform" },
  { label: "Capabilities", href: "/#capabilities" },
  { label: "Intelligence", href: "/#intelligence" },
  { label: "Solutions", href: "/#solutions" },
  { label: "Resources", href: "/resources" },
];

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "fixed top-0 inset-x-0 z-50 transition-all duration-500",
        scrolled ? "bg-[#080A0C]/85 backdrop-blur-xl border-b border-[#29323A]" : "bg-transparent border-b border-transparent"
      )}
    >
      <nav className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" aria-label="HexaShield home" className="flex items-center gap-2.5 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCE2E9]/40">
          <HexaShieldLogo size={26} />
          <span className="text-sm font-medium tracking-[0.18em] text-[#F1F4F6]">HEXA<span className="text-[#DCE2E9]">SHIELD</span></span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {LINKS.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="text-[13px] text-[#9AA5AE] hover:text-[#F1F4F6] transition-colors relative group"
            >
              {l.label}
              <span className="absolute -bottom-1 left-0 h-px w-0 bg-[#51B9D6] transition-all duration-300 group-hover:w-full" />
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link href="/login" className="text-[13px] text-[#9AA5AE] hover:text-[#F1F4F6] transition-colors px-3 py-2">
            Sign In
          </Link>
          <Magnetic strength={4}>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#F1F4F6] text-[#080A0C] text-[13px] font-medium px-4 py-2.5 hover:bg-[#DCE2E9] transition-colors"
            >
              Launch Platform <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </Magnetic>
        </div>

        <button
          className="md:hidden p-2 rounded-[8px] text-[#9AA5AE] hover:text-[#F1F4F6]"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
        </button>
      </nav>

      {open && (
        <div className="md:hidden border-t border-[#29323A] bg-[#080A0C]/95 backdrop-blur-xl">
          <div className="px-6 py-4 flex flex-col gap-1">
            {LINKS.map((l) => (
              <Link key={l.label} href={l.href} className="py-2.5 text-sm text-[#9AA5AE] hover:text-[#F1F4F6] transition-colors">
                {l.label}
              </Link>
            ))}
            <div className="flex gap-3 pt-3 border-t border-[#29323A] mt-2">
              <Link href="/login" className="flex-1 text-center text-sm text-[#9AA5AE] border border-[#29323A] rounded-[10px] py-2.5">Sign In</Link>
              <Link href="/dashboard" className="flex-1 text-center text-sm font-medium bg-[#F1F4F6] text-[#080A0C] rounded-[10px] py-2.5">Launch Platform</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
