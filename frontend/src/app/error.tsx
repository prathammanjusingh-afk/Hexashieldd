"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#080A0C] text-[#F1F4F6] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[12px] border border-[#E87570]/40 bg-[#12171C] p-8 text-center">
        <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#E87570]">Application error</p>
        <h1 className="mt-2 text-xl font-semibold text-[#F1F4F6]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[#9AA5AE] break-words">
          {error.message || "An unexpected error occurred while rendering this view."}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="rounded-[8px] bg-[#E9AE55] px-4 py-2 text-sm font-semibold text-[#080A0C] hover:opacity-90 transition-opacity"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="rounded-[8px] border border-[#29323A] px-4 py-2 text-sm text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#9AA5AE]/40 transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
