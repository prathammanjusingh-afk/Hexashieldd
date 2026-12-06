import Link from "next/link";
import { HexaShieldLogo } from "@/components/brand/HexaShieldLogo";

const COLS = [
  {
    title: "Product",
    links: [
      { label: "Platform", href: "/#platform" },
      { label: "Capabilities", href: "/#capabilities" },
      { label: "Intelligence", href: "/#intelligence" },
      { label: "Automation", href: "/automation" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Operations Center", href: "/dashboard" },
      { label: "Scanner", href: "/scanner" },
      { label: "Vulnerabilities", href: "/vulnerabilities" },
      { label: "Reports", href: "/reports" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Security Guides", href: "/resources" },
      { label: "Threat Intel", href: "/threat-intelligence" },
      { label: "Compliance", href: "/compliance" },
      { label: "Copilot", href: "/copilot" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Features", href: "/features" },
      { label: "Sign In", href: "/login" },
      { label: "Get Started", href: "/register" },
    ],
  },
];

export function LandingFooter() {
  return (
    <footer className="relative border-t border-[#29323A] bg-[#080A0C]">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-10">
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2.5">
              <HexaShieldLogo size={24} />
              <span className="text-sm font-medium tracking-[0.18em] text-[#F1F4F6]">HEXA<span className="text-[#DCE2E9]">SHIELD</span></span>
            </Link>
            <p className="mt-4 text-sm text-[#9AA5AE] leading-relaxed max-w-[26ch]">
              The invisible layer of digital defense — vulnerability intelligence, automated workflows and actionable remediation.
            </p>
          </div>
          {COLS.map((col) => (
            <div key={col.title}>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#68747E] mb-4">{col.title}</p>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-sm text-[#9AA5AE] hover:text-[#F1F4F6] transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 pt-6 border-t border-[#20282E] flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-[#68747E]">© {new Date().getFullYear()} HexaShield. All rights reserved.</p>
          <p className="text-[11px] font-mono text-[#68747E]">Passive inspection only — no intrusive testing.</p>
        </div>
      </div>
    </footer>
  );
}
