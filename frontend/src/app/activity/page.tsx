"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { listActivity } from "@/lib/services";
import { ActivityEvent } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";

const KIND_COLOR: Record<ActivityEvent["kind"], string> = {
  scan: "#51B9D6",
  asset: "#43BE91",
  vuln: "#E87570",
  task: "#E9AE55",
  user: "#9D91DB",
  alert: "#E87570",
};

export default function ActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<string>("ALL");
  const [q, setQ] = useState("");

  useEffect(() => {
    listActivity().then((e) => { setEvents(e); setLoading(false); });
  }, []);

  const filtered = useMemo(() => events.filter((e) => {
    if (kind !== "ALL" && e.kind !== kind) return false;
    if (q && !`${e.title} ${e.detail} ${e.actor}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [events, kind, q]);

  const KINDS = ["ALL", "scan", "asset", "vuln", "task", "user", "alert"] as const;

  return (
    <AppShell
      title="Activity Logs"
      subtitle="Workspace event timeline — scans, assets, findings, tasks and user actions."
      actions={<DemoTag />}
    >
      <MountStagger className="space-y-5">
        <MountItem className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#55616B]" strokeWidth={1.5} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search activity…"
              className="w-full rounded-[10px] border border-[#29323A] bg-[#12171C] pl-9 pr-3 py-2 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {KINDS.map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={cn("text-xs font-mono px-3 py-1.5 rounded-[8px] border capitalize transition-colors",
                  kind === k ? "border-[#51B9D6]/50 bg-[#51B9D6]/10 text-[#51B9D6]" : "border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]")}
              >
                {k}
              </button>
            ))}
          </div>
        </MountItem>

        <MountItem className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5">
          {loading ? (
            <p className="text-sm text-[#9AA5AE]">Loading activity…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-[#9AA5AE]">No events match.</p>
          ) : (
            <ol className="relative space-y-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#29323A]">
              {filtered.map((e) => (
                <li key={e.id} className="relative pl-8">
                  <span className="absolute left-0 top-1.5 w-[15px] h-[15px] rounded-full border-2 border-[#080A0C]" style={{ background: KIND_COLOR[e.kind] }} />
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="text-sm font-medium text-[#F1F4F6]">{e.title}</span>
                    <span className="text-[11px] font-mono uppercase tracking-wider" style={{ color: KIND_COLOR[e.kind] }}>{e.kind}</span>
                  </div>
                  <p className="text-xs text-[#9AA5AE] mt-0.5">{e.detail}</p>
                  <p className="text-[11px] font-mono text-[#55616B] mt-1">{e.actor} · {new Date(e.at).toLocaleString()}</p>
                </li>
              ))}
            </ol>
          )}
        </MountItem>
      </MountStagger>
    </AppShell>
  );
}
