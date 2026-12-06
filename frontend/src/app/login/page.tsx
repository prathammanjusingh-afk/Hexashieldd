"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { Button, controlInputClass } from "@/components/ui/Button";
import { PageEnter } from "@/components/ui/Motion";
import { useHexaShield } from "@/lib/hexashield-context";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const { loginWithCredentials, loginDemo } = useHexaShield();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid work email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError(null);
    loginWithCredentials(email.split("@")[0], email);
    router.push("/dashboard");
  };

  const handleDemoLogin = () => {
    loginDemo();
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6] flex flex-col">
      <PublicNavbar />

      <main id="main-content" className="flex-1 flex items-center justify-center px-6 pt-24 pb-12 relative">
        <div className="hex-grid-bg absolute inset-0 opacity-50 pointer-events-none" />
        <PageEnter className="relative w-full max-w-md bg-[#0D1115] border border-[#29323A] rounded-lg p-7 sm:p-8 space-y-6">
          <div className="space-y-1.5 text-center">
            <p className="text-xs font-mono text-[#9AA5AE]">Analyst access</p>
            <h1 className="text-2xl font-medium tracking-tight text-[#F1F4F6]">
              Sign in to HexaShield
            </h1>
            <p className="text-xs text-[#68747E]">
              Access your security dashboard, scan history, and PDF reports
            </p>
          </div>

          <Button
            variant="outlinedSilver"
            size="md"
            onClick={handleDemoLogin}
            className="w-full font-mono text-xs"
          >
            <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            Continue as demo analyst
          </Button>

          <div className="flex items-center gap-3 text-xs font-mono text-[#68747E]">
            <span className="flex-1 h-px bg-[#29323A]" />
            <span>or credentials</span>
            <span className="flex-1 h-px bg-[#29323A]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs text-[#9AA5AE] mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#68747E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@company.com"
                  className={cn(controlInputClass, "pl-10 pr-3")}
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs text-[#9AA5AE] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#68747E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={cn(controlInputClass, "pl-10 pr-3")}
                />
              </div>
            </div>

            {error && <p className="text-xs font-mono text-[#E87570]">{error}</p>}

            <Button type="submit" variant="primary" size="md" className="w-full">
              Sign in
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Button>
          </form>

          <p className="text-center text-xs text-[#68747E]">
            New to HexaShield?{" "}
            <Link
              href="/register"
              className="text-[#9AA5AE] hover:text-[#D0D0D0] hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9AA5AE]/60 rounded-[4px]"
            >
              Create analyst account
            </Link>
          </p>
        </PageEnter>
      </main>
    </div>
  );
}
