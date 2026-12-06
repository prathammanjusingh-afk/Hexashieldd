import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { buttonStyles } from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0D1115] border border-[#29323A] rounded-lg p-8 text-center space-y-5">
        <div className="w-10 h-10 rounded-[6px] bg-[#181F25] border border-[#29323A] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-4 h-4 text-[#E87570]" strokeWidth={1.5} />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-mono text-[#68747E]">404 · Route not found</div>
          <h1 className="text-2xl font-medium text-[#F1F4F6]">Target endpoint unavailable</h1>
          <p className="text-sm text-[#9AA5AE]">
            The requested route does not exist on this HexaShield workspace.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <Link href="/" className={buttonStyles({ variant: "primary", size: "md" })}>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            Back to home
          </Link>
          <Link href="/dashboard" className={buttonStyles({ variant: "secondary", size: "md" })}>
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
