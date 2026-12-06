"use client";

import { Asset, RemediationTask, ScanSchedule, SecurityAlert, VulnRecord, VulnStatus, ActivityEvent } from "@/lib/ops-data";

/**
 * Versioned localStorage persistence for the operations demo modules.
 * Mirrors what a real backend PATCH/POST layer would own: entity overrides,
 * user-created assets, appended activity events, and fix/verification state.
 * All data remains demo data — nothing here contacts a server.
 */

const KEY = "hexshield_ops_v1";

export interface FixRecord {
  id: string;
  vulnId: string;
  findingTitle: string;
  assetDomain: string;
  proposal: string;
  before: string;
  after: string;
  status: "proposed" | "approved" | "rejected" | "verification-requested" | "verified" | "verification-failed";
  createdAt: string;
  history: { at: string; action: string }[];
}

export interface VerificationRecord {
  id: string;
  fixId: string;
  vulnId: string;
  findingTitle: string;
  assetDomain: string;
  status: "pending" | "passed" | "failed";
  requestedAt: string;
  completedAt?: string;
  note?: string;
}

interface OpsStore {
  v: 1;
  vulnStatus: Record<string, VulnStatus>;
  taskPatch: Record<string, Partial<RemediationTask>>;
  schedulePaused: Record<string, boolean>;
  alertRead: Record<string, boolean>;
  addedAssets: Asset[];
  addedSchedules: ScanSchedule[];
  activity: ActivityEvent[];
  fixes: FixRecord[];
  verifications: VerificationRecord[];
}

const EMPTY: OpsStore = {
  v: 1,
  vulnStatus: {},
  taskPatch: {},
  schedulePaused: {},
  alertRead: {},
  addedAssets: [],
  addedSchedules: [],
  activity: [],
  fixes: [],
  verifications: [],
};

function load(): OpsStore {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<OpsStore>;
    if (parsed?.v !== 1) return EMPTY;
    return { ...EMPTY, ...parsed };
  } catch {
    return EMPTY;
  }
}

let cache: OpsStore | null = null;

export function getStore(): OpsStore {
  if (!cache) cache = load();
  return cache;
}

export function saveStore(patch: Partial<OpsStore>) {
  cache = { ...getStore(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full/blocked — demo continues in-memory */
  }
}

export function logActivity(kind: ActivityEvent["kind"], title: string, detail: string, actor = "You") {
  const s = getStore();
  const ev: ActivityEvent = { id: `ev-${Date.now()}`, kind, title, detail, actor, at: new Date().toISOString() };
  saveStore({ activity: [ev, ...s.activity].slice(0, 100) });
}

export function resetOpsStore() {
  cache = EMPTY;
  try { window.localStorage.removeItem(KEY); } catch { /* noop */ }
}

/* ---------------- fix / verification workflow ---------------- */

export function listFixes(): FixRecord[] {
  return [...getStore().fixes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function proposeFix(input: Omit<FixRecord, "id" | "status" | "createdAt" | "history">): FixRecord {
  const s = getStore();
  const fix: FixRecord = {
    ...input,
    id: `fix-${Date.now()}`,
    status: "proposed",
    createdAt: new Date().toISOString(),
    history: [{ at: new Date().toISOString(), action: "Fix proposed" }],
  };
  saveStore({ fixes: [fix, ...s.fixes] });
  logActivity("task", `Fix proposed: ${input.findingTitle}`, input.assetDomain);
  return fix;
}

export function setFixStatus(id: string, status: FixRecord["status"], action: string) {
  const s = getStore();
  saveStore({
    fixes: s.fixes.map((f) =>
      f.id === id ? { ...f, status, history: [...f.history, { at: new Date().toISOString(), action }] } : f
    ),
  });
  logActivity("task", `Fix ${status}: ${s.fixes.find((f) => f.id === id)?.findingTitle ?? id}`, action);
}

export function requestVerification(fixId: string) {
  const s = getStore();
  const fix = s.fixes.find((f) => f.id === fixId);
  if (!fix) return;
  const v: VerificationRecord = {
    id: `ver-${Date.now()}`,
    fixId,
    vulnId: fix.vulnId,
    findingTitle: fix.findingTitle,
    assetDomain: fix.assetDomain,
    status: "pending",
    requestedAt: new Date().toISOString(),
  };
  saveStore({
    fixes: s.fixes.map((f) => (f.id === fixId ? { ...f, status: "verification-requested" as const } : f)),
    verifications: [v, ...s.verifications],
  });
  logActivity("scan", `Verification requested: ${fix.findingTitle}`, fix.assetDomain);
}

export function completeVerification(id: string, passed: boolean, note: string) {
  const s = getStore();
  const v = s.verifications.find((x) => x.id === id);
  if (!v) return;
  const status = passed ? "passed" : "failed";
  saveStore({
    verifications: s.verifications.map((x) =>
      x.id === id ? { ...x, status, completedAt: new Date().toISOString(), note } : x
    ),
    fixes: s.fixes.map((f) => (f.id === v.fixId ? { ...f, status: passed ? "verified" : "verification-failed" } : f)),
  });
  logActivity("scan", `Verification ${status}: ${v.findingTitle}`, note);
}

export function listVerifications(): VerificationRecord[] {
  return [...getStore().verifications].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}
