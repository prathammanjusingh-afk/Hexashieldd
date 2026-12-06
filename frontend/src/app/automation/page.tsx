"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { listAlerts, listSchedules, listTasks, toggleSchedule, updateTask } from "@/lib/services";
import { RemediationTask, ScanSchedule, SecurityAlert } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { Bell, CalendarClock, CheckCircle2, Pause, Play, Zap } from "lucide-react";

const KIND_STYLE: Record<SecurityAlert["kind"], string> = {
  critical: "text-[#E87570]",
  high: "text-[#E9AE55]",
  ssl: "text-[#E9AE55]",
  posture: "text-[#51B9D6]",
  asset: "text-[#43BE91]",
};

export default function AutomationPage() {
  const [schedules, setSchedules] = useState<ScanSchedule[]>([]);
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [tasks, setTasks] = useState<RemediationTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"schedules" | "alerts" | "tasks">("schedules");

  useEffect(() => {
    Promise.all([listSchedules(), listAlerts(), listTasks()]).then(([s, a, t]) => {
      setSchedules(s); setAlerts(a); setTasks(t); setLoading(false);
    });
  }, []);

  async function toggle(id: string) {
    await toggleSchedule(id);
    setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, paused: !s.paused } : s)));
  }

  async function bumpTask(id: string, status: RemediationTask["status"], progress: number) {
    await updateTask(id, { status, progress });
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status, progress } : t)));
  }

  const unread = alerts.filter((a) => !a.read).length;

  return (
    <AppShell
      title="Automation Center"
      subtitle="Scheduled scans, monitoring alerts and remediation workflows — simulated engine, no background jobs running."
      actions={<DemoTag label="Simulated engine" />}
    >
      <MountStagger className="space-y-5">
        {/* KPI strip */}
        <MountItem className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={<CalendarClock className="w-4 h-4 text-[#51B9D6]" strokeWidth={1.5} />} label="Active schedules" value={String(schedules.filter((s) => !s.paused).length)} />
          <Kpi icon={<Bell className="w-4 h-4 text-[#E87570]" strokeWidth={1.5} />} label="Unread alerts" value={String(unread)} />
          <Kpi icon={<Zap className="w-4 h-4 text-[#E9AE55]" strokeWidth={1.5} />} label="Open tasks" value={String(tasks.filter((t) => t.status !== "Done").length)} />
          <Kpi icon={<CheckCircle2 className="w-4 h-4 text-[#43BE91]" strokeWidth={1.5} />} label="Done tasks" value={String(tasks.filter((t) => t.status === "Done").length)} />
        </MountItem>

        {/* Tabs */}
        <MountItem className="flex gap-1.5 border-b border-[#29323A]">
          {([["schedules", "Scheduled scans"], ["alerts", `Monitoring & alerts${unread ? ` (${unread})` : ""}`], ["tasks", "Remediation tasks"]] as const).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={cn(
                "px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
                tab === k ? "border-[#51B9D6] text-[#F1F4F6]" : "border-transparent text-[#9AA5AE] hover:text-[#F1F4F6]"
              )}
            >
              {label}
            </button>
          ))}
        </MountItem>

        {loading ? (
          <p className="text-sm text-[#9AA5AE]">Loading automation data…</p>
        ) : tab === "schedules" ? (
          <MountItem className="rounded-[10px] border border-[#29323A] bg-[#12171C] divide-y divide-[#20282E]">
            {schedules.map((s) => (
              <div key={s.id} className="px-5 py-4 flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#F1F4F6]">{s.name}</p>
                  <p className="text-xs font-mono text-[#55616B] mt-0.5">{s.assetDomain} · {s.profile} scan · {s.frequency}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#9AA5AE]">Next run</p>
                  <p className="text-xs font-mono text-[#51B9D6]">{new Date(s.nextRunAt).toLocaleString()}</p>
                </div>
                <span className={cn("text-[11px] font-mono px-2 py-1 rounded-[6px] border", s.paused ? "text-[#E9AE55] border-[#E9AE55]/30 bg-[#E9AE55]/[0.06]" : "text-[#43BE91] border-[#43BE91]/30 bg-[#43BE91]/[0.06]")}>
                  {s.paused ? "Paused" : "Active"}
                </span>
                <Button variant="secondary" size="sm" onClick={() => toggle(s.id)}>
                  {s.paused ? <Play className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Pause className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  {s.paused ? "Resume" : "Pause"}
                </Button>
              </div>
            ))}
            <div className="px-5 py-4">
              <Button variant="secondary" size="sm" onClick={() => alert("Demo: schedule creation is simulated — wire to automationService.createSchedule.")}>
                + New schedule
              </Button>
            </div>
          </MountItem>
        ) : tab === "alerts" ? (
          <MountItem className="rounded-[10px] border border-[#29323A] bg-[#12171C] divide-y divide-[#20282E]">
            {alerts.map((a) => (
              <div
                key={a.id}
                onClick={() => setAlerts((prev) => prev.map((x) => (x.id === a.id ? { ...x, read: true } : x)))}
                className={cn("px-5 py-4 flex gap-4 cursor-pointer hover:bg-[#0D1115] transition-colors", !a.read && "bg-[#51B9D6]/[0.03]")}
              >
                <span className={cn("mt-1.5 w-2 h-2 rounded-full shrink-0", KIND_STYLE[a.kind].split(" ")[0].replace("text-", "bg-"))} />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm", !a.read ? "text-[#F1F4F6] font-medium" : "text-[#9AA5AE]")}>{a.title}</p>
                  <p className="text-xs text-[#55616B] mt-0.5">{a.detail}</p>
                  <p className="text-[11px] font-mono text-[#55616B] mt-1">{a.assetDomain} · {new Date(a.at).toLocaleString()}</p>
                </div>
                {!a.read && <span className="w-2 h-2 rounded-full bg-[#51B9D6] mt-2 shrink-0" />}
              </div>
            ))}
          </MountItem>
        ) : (
          <MountItem className="rounded-[10px] border border-[#29323A] bg-[#12171C] divide-y divide-[#20282E]">
            {tasks.map((t) => (
              <div key={t.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F1F4F6]">{t.title}</p>
                    <p className="text-xs font-mono text-[#55616B] mt-0.5">{t.assetDomain} · {t.assignee} · due {t.dueDate}</p>
                  </div>
                  <span className={cn("text-[11px] font-mono px-2 py-1 rounded-[6px] border",
                    t.priority === "P1" ? "text-[#E87570] border-[#E87570]/30" : t.priority === "P2" ? "text-[#E9AE55] border-[#E9AE55]/30" : "text-[#9AA5AE] border-[#29323A]"
                  )}>{t.priority}</span>
                  <span className={cn("text-[11px] font-mono px-2 py-1 rounded-[6px] border",
                    t.status === "Done" ? "text-[#43BE91] border-[#43BE91]/30" : t.status === "In Progress" ? "text-[#51B9D6] border-[#51B9D6]/30" : "text-[#9AA5AE] border-[#29323A]"
                  )}>{t.status}</span>
                  <div className="flex gap-1.5">
                    {t.status === "Open" && <Button variant="secondary" size="sm" onClick={() => bumpTask(t.id, "In Progress", 25)}>Start</Button>}
                    {t.status === "In Progress" && <Button variant="secondary" size="sm" onClick={() => bumpTask(t.id, "Done", 100)}>Complete</Button>}
                  </div>
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-[#0D1115] overflow-hidden">
                  <div className="h-full rounded-full bg-[#51B9D6] transition-all" style={{ width: `${t.progress}%` }} />
                </div>
              </div>
            ))}
          </MountItem>
        )}

        <p className="text-xs text-[#55616B]">
          Automation runs are simulated for the demo — no scheduler, email delivery or continuous monitoring is active. The service layer is structured so real jobs can replace these mocks.
        </p>
      </MountStagger>
    </AppShell>
  );
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4 flex items-center gap-3">
      <div className="w-9 h-9 rounded-[10px] bg-[#0D1115] border border-[#29323A] flex items-center justify-center">{icon}</div>
      <div>
        <p className="text-xl font-medium text-[#F1F4F6] tabular-nums">{value}</p>
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B]">{label}</p>
      </div>
    </div>
  );
}
