import React from "react";
import Link from "next/link";
import { HexaShieldLogo } from "@/components/brand/HexaShieldLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#29323A] bg-[#0D1115] text-[#68747E]">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="space-y-4">
          <HexaShieldLogo size={26} />
          <p className="text-sm leading-relaxed text-[#9AA5AE]">
            Non-invasive external security inspection covering TLS chains, HTTP defense headers,
            cookie flags, and DNS anti-spoofing records.
          </p>
          <p className="text-xs font-mono text-[#68747E]">
            Passive, authorized telemetry only
          </p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-[#F1F4F6] mb-3">Platform</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/scanner" className="hover:text-[#F1F4F6] transition-colors">Website scanner</Link></li>
            <li><Link href="/dashboard" className="hover:text-[#F1F4F6] transition-colors">Security dashboard</Link></li>
            <li><Link href="/history" className="hover:text-[#F1F4F6] transition-colors">Scan history</Link></li>
            <li><Link href="/report/demo-novapay" className="hover:text-[#F1F4F6] transition-colors">Sample report</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-medium text-[#F1F4F6] mb-3">Intelligence</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/features" className="hover:text-[#F1F4F6] transition-colors">Capabilities</Link></li>
            <li><Link href="/threat-intelligence" className="hover:text-[#F1F4F6] transition-colors">Threat intelligence</Link></li>
            <li><Link href="/resources" className="hover:text-[#F1F4F6] transition-colors">Security guides</Link></li>
            <li><Link href="/about" className="hover:text-[#F1F4F6] transition-colors">About HexaShield</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-medium text-[#F1F4F6] mb-3">Workspace</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/login" className="hover:text-[#F1F4F6] transition-colors">Sign in</Link></li>
            <li><Link href="/register" className="hover:text-[#F1F4F6] transition-colors">Create account</Link></li>
            <li><Link href="/settings" className="hover:text-[#F1F4F6] transition-colors">Settings</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#29323A] py-6 px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#68747E]">
        <span>© {new Date().getFullYear()} HexaShield</span>
        <span className="font-mono">Non-destructive posture inspection</span>
      </div>
    </footer>
  );
}
