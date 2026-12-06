"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { listTeam } from "@/lib/services";
import { DEMO_ASSETS, TeamMember } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { useHexaShield } from "@/lib/hexashield-context";

const ROLE_STYLE: Record<TeamMember["role"], string> = {
  Admin: "text-[#E87570] border-[#E87570]/30 bg-[#E87570]/[0.06]",
  "Security Analyst": "text-[#51B9D6] border-[#51B9D6]/30 bg-[#51B9D6]/[0.06]",
  Viewer: "text-[#9AA5AE] border-[#29323A] bg-[#0D1115]",
};

export default function TeamPage() {
  const { user } = useHexaShield();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listTeam().then((m) => { setMembers(m); setLoading(false); });
  }, []);

  const byProject = DEMO_ASSETS.reduce<Record<string, number>>((acc, a) => {
    acc[a.project] = (acc[a.project] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <AppShell
      title="Team Workspace"
      subtitle={`${user.organization || "HexaShield Workspace"} — roles shown are UI labels only; no real authorization is enforced.`}
      actions={<DemoTag />}
    >
      <MountStagger className="space-y-6">
        {/* Org overview */}
        <MountItem className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ["Team members", String(members.length)],
            ["Projects", String(Object.keys(byProject).length)],
            ["Monitored assets", String(DEMO_ASSETS.length)],
            ["Your role", user.isDemoSession ? "Admin (demo)" : user.role || "Viewer"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-4">
              <p className="text-xl font-medium text-[#F1F4F6]">{value}</p>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B] mt-1">{label}</p>
            </div>
          ))}
        </MountItem>

        <MountItem>
          <h2 className="text-sm font-medium text-[#F1F4F6] mb-3">Members</h2>
          {loading ? (
            <p className="text-sm text-[#9AA5AE]">Loading team…</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {members.map((m) => (
                <div key={m.id} className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5 flex items-center gap-4">
                  <div className="w-11 h-11 rounded-full bg-[#0D1115] border border-[#29323A] flex items-center justify-center text-sm font-medium text-[#51B9D6]">
                    {m.name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F1F4F6] truncate">{m.name}</p>
                    <p className="text-xs text-[#55616B] truncate">{m.email}</p>
                    <p className="text-[11px] font-mono text-[#55616B] mt-0.5">{m.project}</p>
                  </div>
                  <span className={cn("text-[11px] font-mono px-2 py-1 rounded-[6px] border shrink-0", ROLE_STYLE[m.role])}>{m.role}</span>
                </div>
              ))}
            </div>
          )}
        </MountItem>

        <MountItem>
          <h2 className="text-sm font-medium text-[#F1F4F6] mb-3">Project asset coverage</h2>
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] divide-y divide-[#20282E]">
            {Object.entries(byProject).map(([project, count]) => (
              <div key={project} className="px-5 py-3.5 flex items-center justify-between text-sm">
                <span className="text-[#DCE2E9]">{project}</span>
                <span className="text-xs font-mono text-[#9AA5AE]">{count} asset{count === 1 ? "" : "s"}</span>
              </div>
            ))}
          </div>
        </MountItem>

        <p className="text-xs text-[#55616B]">
          Role badges are demonstrative. Real RBAC, invitations and audit logging require backend integration.
        </p>
      </MountStagger>
    </AppShell>
  );
}
