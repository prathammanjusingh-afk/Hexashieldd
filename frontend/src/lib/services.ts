import { DEMO_SCANS, THREAT_INDICATORS, THREAT_ADVISORIES } from "@/lib/demo-data";
import {
  DEMO_ACTIVITY,
  DEMO_ALERTS,
  DEMO_ASSETS,
  DEMO_CONTROLS,
  DEMO_SCHEDULES,
  DEMO_TASKS,
  DEMO_TEAM,
  ActivityEvent,
  Asset,
  ComplianceControl,
  RemediationTask,
  ScanSchedule,
  SecurityAlert,
  TeamMember,
  VulnRecord,
  VulnStatus,
} from "@/lib/ops-data";
import { ScanResult, Severity } from "@/types/security";
import { getStore, saveStore, logActivity } from "@/lib/ops-store";

/**
 * Mock service layer for the operations platform.
 * Every function is async and returns a Promise so it can later be swapped
 * for real fetch() calls against the backend without touching the UI.
 * All data is DEMO — clearly labelled in the UI via <DemoTag />.
 */

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

/* ---------------- vulnerability management ---------------- */

const SEV_ORDER: Record<Severity, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 };

export async function listVulnerabilities(): Promise<VulnRecord[]> {
  await delay();
  const vulns: VulnRecord[] = [];
  for (const scan of DEMO_SCANS) {
    for (const f of scan.findings) {
      const cve = f.references.find((r) => /^CVE-\d{4}-\d+/.test(r));
      const cwe = f.references.find((r) => /CWE-\d+/.test(r));
      const cvss = f.severity === "HIGH" ? 7.5 : f.severity === "MEDIUM" ? 5.3 : f.severity === "LOW" ? 3.1 : 2.0;
      vulns.push({
        id: `vuln-${scan.scan_id}-${f.id}`,
        findingId: f.id,
        assetDomain: scan.domain,
        scanId: scan.scan_id,
        title: f.title,
        category: f.category,
        severity: f.severity,
        cve,
        cwe,
        cvss,
        description: f.description,
        impact: f.impact,
        remediation: f.remediation,
        snippet: f.remediationSnippet,
        evidence: f.evidence,
        status: (DEMO_TASKS.some((t) => t.vulnId === f.id) ? "In Progress" : "Open") as VulnStatus,
        assignee: DEMO_TASKS.find((t) => t.vulnId === f.id)?.assignee,
        notes: [],
        detectedAt: scan.timestamp,
      });
    }
  }
  const overrides = getStore().vulnStatus;
  return vulns
    .map((v) => (overrides[v.id] ? { ...v, status: overrides[v.id] } : v))
    .sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
}

export async function updateVulnStatus(id: string, status: VulnStatus): Promise<VulnRecord[]> {
  await delay(200);
  const s = getStore();
  saveStore({ vulnStatus: { ...s.vulnStatus, [id]: status } });
  logActivity("vuln", `Vulnerability ${status.toLowerCase()}`, id);
  return listVulnerabilities();
}

/* ---------------- attack surface / assets ---------------- */

export async function listAssets(): Promise<Asset[]> {
  await delay();
  return [...DEMO_ASSETS, ...getStore().addedAssets];
}

export async function addAsset(input: { domain: string; project: string; tags: string[] }): Promise<Asset[]> {
  await delay(400);
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(input.domain)) throw new Error("Invalid domain format");
  const s = getStore();
  const asset: Asset = {
    id: `ast-${Date.now()}`,
    name: input.domain.split(".")[0],
    domain: input.domain,
    project: input.project,
    tags: input.tags,
    owner: "Unassigned",
    lastScanAt: null,
    scanId: null,
    monitoring: true,
    addedAt: new Date().toISOString(),
  };
  saveStore({ addedAssets: [...s.addedAssets, asset] });
  logActivity("asset", `Asset added: ${input.domain}`, input.project);
  return listAssets();
}

export function assetRiskScore(asset: Asset, scans: ScanResult[]): number | null {
  const scan = scans.find((s) => s.scan_id === asset.scanId);
  return scan ? scan.overall_score : null;
}

/* ---------------- automation ---------------- */

export async function listSchedules(): Promise<ScanSchedule[]> {
  await delay();
  const s = getStore();
  return [...DEMO_SCHEDULES.map((sc) => (s.schedulePaused[sc.id] !== undefined ? { ...sc, paused: s.schedulePaused[sc.id] } : sc)), ...s.addedSchedules];
}

export async function toggleSchedule(id: string): Promise<ScanSchedule[]> {
  await delay(200);
  const s = getStore();
  const current = (await listSchedules()).find((sc) => sc.id === id);
  if (current) saveStore({ schedulePaused: { ...s.schedulePaused, [id]: !current.paused } });
  return listSchedules();
}

export async function createSchedule(input: Omit<ScanSchedule, "id" | "createdAt" | "paused">): Promise<ScanSchedule[]> {
  await delay(400);
  const s = getStore();
  const sched: ScanSchedule = { ...input, id: `sch-${Date.now()}`, paused: false, createdAt: new Date().toISOString() };
  saveStore({ addedSchedules: [...s.addedSchedules, sched] });
  logActivity("scan", `Schedule created: ${sched.name}`, sched.assetDomain);
  return listSchedules();
}

export async function listAlerts(): Promise<SecurityAlert[]> {
  await delay();
  const s = getStore();
  return DEMO_ALERTS.map((a) => (s.alertRead[a.id] !== undefined ? { ...a, read: s.alertRead[a.id] } : a));
}

export async function markAlertRead(id: string): Promise<void> {
  const s = getStore();
  const a = DEMO_ALERTS.find((x) => x.id === id);
  saveStore({ alertRead: { ...s.alertRead, [id]: !(a?.read ?? false) } });
}

export async function listTasks(): Promise<RemediationTask[]> {
  await delay();
  const s = getStore();
  return DEMO_TASKS.map((t) => (s.taskPatch[t.id] ? { ...t, ...s.taskPatch[t.id] } : t));
}

export async function updateTask(id: string, patch: Partial<RemediationTask>): Promise<RemediationTask[]> {
  await delay(200);
  const s = getStore();
  const existing = s.taskPatch[id] ?? {};
  saveStore({ taskPatch: { ...s.taskPatch, [id]: { ...existing, ...patch } } });
  if (patch.status) logActivity("task", `Task ${patch.status.toLowerCase()}`, id);
  return listTasks();
}

/* ---------------- threat intelligence ---------------- */

export async function lookupIndicator(query: string) {
  await delay(500);
  const q = query.trim().toLowerCase();
  const matches = THREAT_INDICATORS.filter(
    (i) => i.indicator.toLowerCase().includes(q) || i.type.toLowerCase().includes(q) || i.vector.toLowerCase().includes(q)
  );
  return { query, matches, advisories: THREAT_ADVISORIES, simulated: true as const };
}

/* ---------------- team ---------------- */

export async function listTeam(): Promise<TeamMember[]> {
  await delay();
  return DEMO_TEAM;
}

/* ---------------- analytics ---------------- */

export async function getPostureMetrics(scans: ScanResult[]) {
  await delay(200);
  const scores = scans.map((s) => s.overall_score);
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const openFindings = scans.reduce((n, s) => n + s.summary.failed_checks, 0);
  const critHigh = scans.reduce((n, s) => n + s.summary.critical_count + s.summary.high_count, 0);
  return { assetCount: DEMO_ASSETS.length, scanCount: scans.length, avgScore: avg, openFindings, critHigh };
}

/* ---------------- activity / compliance / team detail ---------------- */

export async function listActivity(): Promise<ActivityEvent[]> {
  await delay();
  return [...getStore().activity, ...DEMO_ACTIVITY];
}

export async function listControls(): Promise<ComplianceControl[]> {
  await delay();
  return DEMO_CONTROLS;
}

export async function getTeamMember(id: string): Promise<TeamMember | undefined> {
  await delay(150);
  return DEMO_TEAM.find((m) => m.id === id);
}

/* ---------------- AI copilot ---------------- */

export interface CopilotReply {
  id: string;
  role: "user" | "assistant";
  text: string;
  simulated: boolean;
  actions?: { label: string; prompt: string }[];
}

/**
 * Deterministic mock copilot. In production this calls the AI service;
 * the UI contract (prompt in → structured reply out) stays identical.
 */
export async function askCopilot(prompt: string, contextScan?: ScanResult | null): Promise<CopilotReply> {
  await delay(900);
  const p = prompt.toLowerCase();
  const scan = contextScan ?? DEMO_SCANS[0];
  const worst = scan.findings[0];

  if (/summar|posture|score|overview/.test(p)) {
    return {
      id: crypto.randomUUID(), role: "assistant", simulated: true,
      text: `Posture summary for ${scan.domain} (score ${scan.overall_score}, grade ${scan.overall_grade}): ${scan.summary.failed_checks} of ${scan.summary.total_checks} checks failed — ${scan.summary.high_count} high, ${scan.summary.medium_count} medium, ${scan.summary.low_count} low. Worst exposure: "${worst?.title}". Prioritize header policy and cookie flags first; both are config-only fixes with outsized risk reduction.`,
      actions: [
        { label: "Explain worst finding", prompt: `Explain "${worst?.title}" in plain language.` },
        { label: "Remediation steps", prompt: `Give me step-by-step remediation for "${worst?.title}".` },
      ],
    };
  }
  if (/explain|what is|cve|cwe/.test(p)) {
    const f = scan.findings.find((x) => p.includes(x.title.toLowerCase().slice(0, 18))) ?? worst;
    return {
      id: crypto.randomUUID(), role: "assistant", simulated: true,
      text: `"${f.title}" — ${f.description}\n\nBusiness impact: ${f.impact}\n\nReferences: ${(f.references ?? []).join(", ") || "OWASP guidance"}. This maps to CWE-693 (Protection Mechanism Failure) territory; no CVE is assigned because it is a configuration weakness, not a product vulnerability.`,
      actions: [
        { label: "Suggest a fix", prompt: `Suggest a fix for "${f.title}".` },
        { label: "Assess business impact", prompt: `Assess the business impact of "${f.title}".` },
      ],
    };
  }
  if (/fix|remediat|patch|config|solve/.test(p)) {
    const f = scan.findings.find((x) => p.includes(x.title.toLowerCase().slice(0, 18))) ?? worst;
    return {
      id: crypto.randomUUID(), role: "assistant", simulated: true,
      text: `Remediation for "${f.title}":\n\n1. ${f.remediation}\n2. Deploy in staging and verify with a follow-up scan.\n3. Re-scan the asset and confirm the finding clears before closing the task.\n\nExample configuration:\n\`\`\`\n${f.remediationSnippet ?? "# see remediation guidance"}\n\`\`\`\n\nVerification checklist: header present on all responses, no regression on subdomains, HSTS preload eligibility re-checked.`,
      actions: [{ label: "Create remediation task", prompt: `Create a remediation task for "${f.title}".` }],
    };
  }
  if (/impact|risk|business|cost/.test(p)) {
    return {
      id: crypto.randomUUID(), role: "assistant", simulated: true,
      text: `For ${scan.domain}: the open findings are configuration-class issues — no known-exploited CVEs detected in this scan. Realistic business impact ranking: (1) session-cookie flags → session hijack exposure on shared devices; (2) missing CSP → amplified XSS blast radius if any injection point exists; (3) HSTS gaps → downgrade risk on hostile networks. Estimated remediation effort: under 2 engineering days total.`,
    };
  }
  if (/compare|previous|trend|delta/.test(p)) {
    return {
      id: crypto.randomUUID(), role: "assistant", simulated: true,
      text: `Comparing the two most recent scans of ${scan.domain}: posture is stable — no newly introduced CRITICAL findings. One MEDIUM header finding persists across both scans (unresolved). Recommend closing it via the remediation workspace; expected score recovery is ~6 points.`,
      actions: [{ label: "Open vulnerability management", prompt: "Show open vulnerabilities for this asset." }],
    };
  }
  return {
    id: crypto.randomUUID(), role: "assistant", simulated: true,
    text: `I can help with this scan of ${scan.domain} (score ${scan.overall_score}). Try asking me to summarize posture, explain a specific finding, suggest fixes, assess business impact, or compare with the previous scan. Responses are simulated — a live model integration is planned.`,
    actions: [
      { label: "Summarize posture", prompt: "Summarize the security posture of the latest scan." },
      { label: "Explain worst finding", prompt: `Explain "${worst?.title}".` },
    ],
  };
}
