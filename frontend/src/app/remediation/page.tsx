"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { listTasks, updateTask } from "@/lib/services";
import { RemediationTask } from "@/lib/ops-data";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp } from "lucide-react";

const PRI_COLOR = { P1: "#E87570", P2: "#E9AE55", P3: "#9AA5AE" } as const;

export default function RemediationPage() {
  const [tasks, setTasks] = useState<RemediationTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [comment, setComment] = useState("");

  useEffect(() => {
    listTasks().then((t) => { setTasks(t); setLoading(false); });
  }, []);

  async function patch(id: string, p: Partial<RemediationTask>) {
    await updateTask(id, p);
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...p } : t)));
  }

  function addComment(id: string) {
    const text = comment.trim();
    if (!text) return;
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    patch(id, { comments: [...t.comments, { author: "You (demo)", at: new Date().toISOString(), text }] });
    setComment("");
  }

  return (
    <AppShell
      title="Remediation Center"
      subtitle="Track fixes from task creation to verified closure — advisory workflow, no live changes to targets."
      actions={<DemoTag />}
    >
      <MountStagger className="space-y-4">
        {loading && <p className="text-sm text-[#9AA5AE]">Loading tasks…</p>}
        {!loading && tasks.length === 0 && (
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-10 text-center text-sm text-[#9AA5AE]">
            No remediation tasks yet — they are created from vulnerability findings.
          </div>
        )}
        {tasks.map((t) => {
          const expanded = open === t.id;
          return (
            <MountItem key={t.id}>
              <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
                <button
                  onClick={() => setOpen(expanded ? null : t.id)}
                  className="w-full px-5 py-4 flex flex-wrap items-center gap-4 text-left hover:bg-[#0D1115] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F1F4F6]">{t.title}</p>
                    <p className="text-xs font-mono text-[#55616B] mt-0.5">{t.assetDomain} · {t.assignee} · due {t.dueDate}</p>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-1 rounded-[6px] border" style={{ color: PRI_COLOR[t.priority], borderColor: `${PRI_COLOR[t.priority]}55` }}>{t.priority}</span>
                  <span className={cn("text-[11px] font-mono px-2 py-1 rounded-[6px] border",
                    t.status === "Done" ? "text-[#43BE91] border-[#43BE91]/30" : t.status === "In Progress" ? "text-[#51B9D6] border-[#51B9D6]/30" : "text-[#9AA5AE] border-[#29323A]"
                  )}>{t.status}</span>
                  {expanded ? <ChevronUp className="w-4 h-4 text-[#55616B]" /> : <ChevronDown className="w-4 h-4 text-[#55616B]" />}
                </button>
                <div className="px-5 pb-3">
                  <div className="h-1.5 rounded-full bg-[#0D1115] overflow-hidden">
                    <div className="h-full rounded-full bg-[#51B9D6] transition-all" style={{ width: `${t.progress}%` }} />
                  </div>
                  <p className="text-[11px] font-mono text-[#55616B] mt-1.5">{t.progress}% complete</p>
                </div>

                {expanded && (
                  <div className="border-t border-[#29323A] px-5 py-4 space-y-4">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B] mb-2">Step-by-step remediation</p>
                      <ol className="space-y-1.5 text-sm text-[#DCE2E9] list-decimal list-inside">
                        <li>Deploy the recommended configuration in a staging environment first.</li>
                        <li>Verify the header/cookie flags on all response paths including subdomains.</li>
                        <li>Re-run a Quick scan on the asset and confirm the finding clears.</li>
                        <li>Close this task and mark the vulnerability Resolved.</li>
                      </ol>
                    </div>
                    <div className="rounded-[10px] border border-[#29323A] bg-[#080A0C] p-4">
                      <p className="text-[11px] font-mono uppercase tracking-wider text-[#43BE91] mb-2">Verification checklist</p>
                      <ul className="space-y-1 text-xs text-[#9AA5AE] list-disc list-inside">
                        <li>Security header present on HTTP 200 and redirect responses</li>
                        <li>No regression on static assets or API endpoints</li>
                        <li>Follow-up scan shows finding resolved</li>
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {t.status === "Open" && <button onClick={() => patch(t.id, { status: "In Progress", progress: 25 })} className="text-xs px-3 py-1.5 rounded-[8px] border border-[#51B9D6]/40 text-[#51B9D6] hover:bg-[#51B9D6]/10">Start task</button>}
                      {t.status === "In Progress" && <button onClick={() => patch(t.id, { status: "Done", progress: 100 })} className="text-xs px-3 py-1.5 rounded-[8px] border border-[#43BE91]/40 text-[#43BE91] hover:bg-[#43BE91]/10">Mark complete</button>}
                      {t.status === "Done" && <button onClick={() => patch(t.id, { status: "In Progress", progress: 90 })} className="text-xs px-3 py-1.5 rounded-[8px] border border-[#E9AE55]/40 text-[#E9AE55] hover:bg-[#E9AE55]/10">Reopen</button>}
                      <Link href="/vulnerabilities" className="text-xs px-3 py-1.5 rounded-[8px] border border-[#29323A] text-[#9AA5AE] hover:text-[#F1F4F6]">View vulnerability →</Link>
                    </div>
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider text-[#55616B] mb-2">Comments ({t.comments.length})</p>
                      <div className="space-y-2 mb-3">
                        {t.comments.map((c, i) => (
                          <div key={i} className="rounded-[8px] bg-[#0D1115] border border-[#29323A] px-3 py-2 text-xs">
                            <span className="text-[#51B9D6] font-mono">{c.author}</span>
                            <span className="text-[#55616B]"> · {new Date(c.at).toLocaleDateString()}</span>
                            <p className="text-[#DCE2E9] mt-1">{c.text}</p>
                          </div>
                        ))}
                        {t.comments.length === 0 && <p className="text-xs text-[#55616B]">No comments yet.</p>}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addComment(t.id)}
                          placeholder="Add a comment…"
                          className="flex-1 rounded-[8px] border border-[#29323A] bg-[#0D1115] px-3 py-2 text-xs text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50"
                        />
                        <button onClick={() => addComment(t.id)} className="text-xs px-3 py-2 rounded-[8px] bg-[#51B9D6]/10 border border-[#51B9D6]/30 text-[#51B9D6] hover:bg-[#51B9D6]/20">Post</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </MountItem>
          );
        })}
      </MountStagger>
    </AppShell>
  );
}
