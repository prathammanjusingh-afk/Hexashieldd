"use client";

import React, { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, buttonStyles } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/DemoTag";
import { MountStagger, MountItem } from "@/components/ui/Motion";
import { SeverityBadge } from "@/components/ui/SecurityPrimitives";
import { askCopilot, CopilotReply } from "@/lib/services";
import { useHexaShield } from "@/lib/hexashield-context";
import { cn } from "@/lib/utils";
import { Bot, SendHorizonal, Sparkles, User } from "lucide-react";

const STARTERS = [
  "Summarize the security posture of the latest scan.",
  "Explain the worst finding in plain language.",
  "Suggest fixes for the top finding.",
  "Assess the business impact of open findings.",
];

export default function CopilotPage() {
  const { scans } = useHexaShield();
  const [messages, setMessages] = useState<CopilotReply[]>([
    {
      id: "welcome",
      role: "assistant",
      simulated: true,
      text: "Security Copilot online (simulated). I can explain findings, prioritize risk, draft remediation steps and compare scans. Ask about any result in your workspace — or pick a starter below.",
      actions: STARTERS.slice(0, 2).map((s) => ({ label: s, prompt: s })),
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const contextScan = scans[0] ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setInput("");
    setMessages((m) => [...m, { id: crypto.randomUUID(), role: "user", text: t, simulated: false }]);
    setBusy(true);
    try {
      const reply = await askCopilot(t, contextScan);
      setMessages((m) => [...m, reply]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      title="AI Security Copilot"
      subtitle="Conversational analysis over your scan results — simulated responses until the model API is connected."
      actions={<DemoTag label="Simulated AI" />}
    >
      <MountStagger className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-13rem)] min-h-[480px]">
        {/* Context panel */}
        <MountItem className="lg:col-span-4 space-y-4">
          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-[#9D91DB]" strokeWidth={1.5} />
              <h2 className="text-sm font-medium text-[#F1F4F6]">Scan context</h2>
            </div>
            {contextScan ? (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#9AA5AE]">Target</span>
                  <span className="text-[#F1F4F6] font-mono text-xs truncate">{contextScan.domain}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#9AA5AE]">Posture score</span>
                  <span className="text-[#51B9D6] font-mono">{contextScan.overall_score} · {contextScan.overall_grade}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#9AA5AE]">Open findings</span>
                  <span className="text-[#E9AE55] font-mono">{contextScan.summary.failed_checks}</span>
                </div>
                <div className="pt-3 border-t border-[#29323A] space-y-2">
                  {contextScan.findings.slice(0, 3).map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#9AA5AE] truncate">{f.title}</span>
                      <SeverityBadge severity={f.severity} />
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[#55616B] pt-2">Copilot answers are grounded in this scan. Switch targets from Scan History.</p>
              </div>
            ) : (
              <p className="text-sm text-[#9AA5AE]">No scans yet — run one in the Scanner to give the Copilot context.</p>
            )}
          </div>

          <div className="rounded-[10px] border border-[#29323A] bg-[#12171C] p-5">
            <h2 className="text-sm font-medium text-[#F1F4F6] mb-3">Suggested prompts</h2>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="text-left text-xs rounded-[8px] border border-[#29323A] bg-[#0D1115] px-3 py-2 text-[#9AA5AE] hover:text-[#F1F4F6] hover:border-[#51B9D6]/40 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </MountItem>

        {/* Chat */}
        <MountItem className="lg:col-span-8 flex flex-col rounded-[10px] border border-[#29323A] bg-[#12171C] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
                <div className={cn(
                  "w-8 h-8 rounded-[8px] border flex items-center justify-center shrink-0",
                  m.role === "assistant" ? "border-[#9D91DB]/40 bg-[#9D91DB]/10" : "border-[#29323A] bg-[#0D1115]"
                )}>
                  {m.role === "assistant" ? <Bot className="w-4 h-4 text-[#9D91DB]" strokeWidth={1.5} /> : <User className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />}
                </div>
                <div className={cn(
                  "max-w-[80%] rounded-[10px] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap",
                  m.role === "assistant" ? "bg-[#0D1115] border border-[#29323A] text-[#DDE2E8]" : "bg-[#51B9D6]/10 border border-[#51B9D6]/25 text-[#F1F4F6]"
                )}>
                  {m.text}
                  {m.simulated && (
                    <span className="block mt-2 text-[10px] font-mono text-[#E9AE55]/80 uppercase tracking-wider">Simulated response</span>
                  )}
                  {m.actions && m.actions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {m.actions.map((a) => (
                        <button
                          key={a.label}
                          onClick={() => send(a.prompt)}
                          className="text-xs rounded-[7px] border border-[#51B9D6]/30 bg-[#51B9D6]/[0.06] px-2.5 py-1.5 text-[#51B9D6] hover:bg-[#51B9D6]/15 transition-colors"
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-[8px] border border-[#9D91DB]/40 bg-[#9D91DB]/10 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-[#9D91DB]" strokeWidth={1.5} />
                </div>
                <div className="bg-[#0D1115] border border-[#29323A] rounded-[10px] px-4 py-3 flex items-center gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#9D91DB]/70 animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="border-t border-[#29323A] p-4 flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about findings, remediation, posture…"
              className="flex-1 rounded-[10px] border border-[#29323A] bg-[#0D1115] px-4 py-2.5 text-sm text-[#F1F4F6] placeholder:text-[#55616B] focus:outline-none focus:border-[#51B9D6]/50"
            />
            <Button type="submit" variant="primary" disabled={busy || !input.trim()}>
              <SendHorizonal className="w-4 h-4" strokeWidth={1.5} />
              Send
            </Button>
          </form>
        </MountItem>
      </MountStagger>
    </AppShell>
  );
}
