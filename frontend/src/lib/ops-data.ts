import { Severity } from "@/types/security";

/**
 * Centralized DEMO dataset for the operations modules (assets, automation,
 * team, compliance). Scan-derived data (findings, scores) is produced by
 * services.ts from the real ScanResult pipeline — this file only holds
 * entities that have no backend source yet. Everything here is simulated.
 */

export type VulnStatus = "Open" | "In Progress" | "Resolved" | "Accepted Risk";
export type TaskStatus = "Open" | "In Progress" | "Done";
export type ScheduleFreq = "Daily" | "Weekly" | "Monthly";

export interface Asset {
  id: string;
  name: string;
  domain: string;
  project: string;
  tags: string[];
  owner: string;
  lastScanAt: string | null;
  scanId: string | null;
  monitoring: boolean;
  addedAt: string;
}

export interface VulnRecord {
  id: string;
  findingId: string;
  assetDomain: string;
  scanId: string;
  title: string;
  category: string;
  severity: Severity;
  cve?: string;
  cwe?: string;
  cvss?: number;
  description: string;
  impact: string;
  remediation: string;
  snippet?: string;
  evidence?: string;
  status: VulnStatus;
  assignee?: string;
  notes: string[];
  detectedAt: string;
}

export interface ScanSchedule {
  id: string;
  name: string;
  assetDomain: string;
  profile: "Quick" | "Full" | "Deep";
  frequency: ScheduleFreq;
  nextRunAt: string;
  paused: boolean;
  createdAt: string;
}

export interface SecurityAlert {
  id: string;
  kind: "critical" | "high" | "ssl" | "posture" | "asset";
  title: string;
  detail: string;
  assetDomain: string;
  severity: Severity;
  at: string;
  read: boolean;
}

export interface RemediationTask {
  id: string;
  vulnId: string;
  title: string;
  assetDomain: string;
  assignee: string;
  priority: "P1" | "P2" | "P3";
  dueDate: string;
  status: TaskStatus;
  progress: number;
  comments: { author: string; at: string; text: string }[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Security Analyst" | "Viewer";
  project: string;
}

export const DEMO_ASSETS: Asset[] = [
  { id: "ast-1", name: "NovaPay Customer Portal", domain: "portal.novapay-fintech.demo", project: "Fintech Core", tags: ["production", "pci-scope"], owner: "Aria Vance", lastScanAt: "2026-12-01T14:22:00.000Z", scanId: "demo-novapay", monitoring: true, addedAt: "2026-11-18T09:00:00.000Z" },
  { id: "ast-2", name: "Aurora Retail storefront", domain: "shop.aurora-retail.demo", project: "Retail Web", tags: ["production"], owner: "Marcus Chen", lastScanAt: "2026-11-28T10:05:00.000Z", scanId: "demo-aurora", monitoring: true, addedAt: "2026-11-20T11:30:00.000Z" },
  { id: "ast-3", name: "Helix API Gateway", domain: "api.helix-payments.demo", project: "Fintech Core", tags: ["production", "api"], owner: "Priya Nair", lastScanAt: "2026-12-02T08:40:00.000Z", scanId: "demo-helix", monitoring: true, addedAt: "2026-11-22T15:10:00.000Z" },
  { id: "ast-4", name: "Atlas Marketing Site", domain: "www.atlas-systems.demo", project: "Corporate", tags: ["marketing"], owner: "Sam Ortiz", lastScanAt: "2026-11-25T16:00:00.000Z", scanId: "demo-atlas", monitoring: false, addedAt: "2026-11-25T16:00:00.000Z" },
  { id: "ast-5", name: "Nimbus Staging", domain: "staging.nimbus-cloud.demo", project: "Cloud Platform", tags: ["staging", "internal-facing"], owner: "Aria Vance", lastScanAt: null, scanId: null, monitoring: true, addedAt: "2026-12-03T09:15:00.000Z" },
];

export const DEMO_TEAM: TeamMember[] = [
  { id: "tm-1", name: "Aria Vance", email: "aria.vance@hexashield.sec", role: "Admin", project: "Fintech Core" },
  { id: "tm-2", name: "Marcus Chen", email: "marcus.chen@hexashield.sec", role: "Security Analyst", project: "Retail Web" },
  { id: "tm-3", name: "Priya Nair", email: "priya.nair@hexashield.sec", role: "Security Analyst", project: "Fintech Core" },
  { id: "tm-4", name: "Sam Ortiz", email: "sam.ortiz@hexashield.sec", role: "Viewer", project: "Corporate" },
];

export const DEMO_SCHEDULES: ScanSchedule[] = [
  { id: "sch-1", name: "Portal weekly deep scan", assetDomain: "portal.novapay-fintech.demo", profile: "Deep", frequency: "Weekly", nextRunAt: "2026-12-08T06:00:00.000Z", paused: false, createdAt: "2026-11-19T10:00:00.000Z" },
  { id: "sch-2", name: "API daily quick check", assetDomain: "api.helix-payments.demo", profile: "Quick", frequency: "Daily", nextRunAt: "2026-12-04T02:00:00.000Z", paused: false, createdAt: "2026-11-28T14:20:00.000Z" },
  { id: "sch-3", name: "Storefront monthly audit", assetDomain: "shop.aurora-retail.demo", profile: "Full", frequency: "Monthly", nextRunAt: "2026-12-28T09:00:00.000Z", paused: true, createdAt: "2026-11-10T08:00:00.000Z" },
];

export const DEMO_ALERTS: SecurityAlert[] = [
  { id: "al-1", kind: "critical", title: "Critical finding on portal.novapay-fintech.demo", detail: "Missing CSP combined with reflected parameter increases XSS blast radius.", assetDomain: "portal.novapay-fintech.demo", severity: "HIGH", at: "2026-12-01T14:25:00.000Z", read: false },
  { id: "al-2", kind: "ssl", title: "TLS certificate expires in 21 days", detail: "api.helix-payments.demo certificate chain renews 2026-12-25.", assetDomain: "api.helix-payments.demo", severity: "MEDIUM", at: "2026-12-02T09:00:00.000Z", read: false },
  { id: "al-3", kind: "posture", title: "Security score dropped 9 points", detail: "shop.aurora-retail.demo regressed after header policy change.", assetDomain: "shop.aurora-retail.demo", severity: "MEDIUM", at: "2026-11-30T18:42:00.000Z", read: true },
  { id: "al-4", kind: "asset", title: "New asset detected: staging.nimbus-cloud.demo", detail: "Discovered via certificate transparency monitoring (simulated).", assetDomain: "staging.nimbus-cloud.demo", severity: "INFO", at: "2026-12-03T09:20:00.000Z", read: false },
];

export const DEMO_TASKS: RemediationTask[] = [
  { id: "tk-1", vulnId: "f-np-1", title: "Deploy Content-Security-Policy header", assetDomain: "portal.novapay-fintech.demo", assignee: "Priya Nair", priority: "P1", dueDate: "2026-12-10", status: "In Progress", progress: 60, comments: [{ author: "Aria Vance", at: "2026-12-02T11:00:00.000Z", text: "Draft CSP in staging first — nonce-based, strict-dynamic." }] },
  { id: "tk-2", vulnId: "f-np-2", title: "Harden session cookie flags", assetDomain: "portal.novapay-fintech.demo", assignee: "Marcus Chen", priority: "P1", dueDate: "2026-12-08", status: "Open", progress: 0, comments: [] },
  { id: "tk-3", vulnId: "f-aur-1", title: "Extend HSTS max-age & add preload", assetDomain: "shop.aurora-retail.demo", assignee: "Marcus Chen", priority: "P2", dueDate: "2026-12-15", status: "Open", progress: 0, comments: [] },
];

export const COMPLIANCE_FRAMEWORKS = [
  { id: "owasp", name: "OWASP Top 10 (2021)", blurb: "Web application risk categories mapped to findings." },
  { id: "nist", name: "NIST CSF 2.0", blurb: "Identify / Protect / Detect / Respond / Recover functions." },
  { id: "iso", name: "ISO/IEC 27001:2022", blurb: "Annex A control references for evidence mapping." },
] as const;

export interface ActivityEvent {
  id: string;
  kind: "scan" | "asset" | "vuln" | "task" | "user" | "alert";
  title: string;
  detail: string;
  actor: string;
  at: string;
}

export interface ComplianceControl {
  id: string;
  framework: "OWASP" | "NIST" | "ISO";
  ref: string;
  title: string;
  status: "Covered" | "Partial" | "Gap";
  relatedFindings: number;
  recommendation: string;
}

export const DEMO_ACTIVITY: ActivityEvent[] = [
  { id: "ev-1", kind: "scan", title: "Scan completed", detail: "portal.novapay-fintech.demo — score 68 (C+)", actor: "system", at: "2026-12-01T14:25:00.000Z" },
  { id: "ev-2", kind: "vuln", title: "Finding detected", detail: "Missing CSP header on portal.novapay-fintech.demo", actor: "scanner", at: "2026-12-01T14:23:00.000Z" },
  { id: "ev-3", kind: "task", title: "Task created", detail: "Deploy Content-Security-Policy header → Priya Nair", actor: "Aria Vance", at: "2026-12-02T11:00:00.000Z" },
  { id: "ev-4", kind: "alert", title: "Alert raised", detail: "TLS certificate expires in 21 days — api.helix-payments.demo", actor: "monitor", at: "2026-12-02T09:00:00.000Z" },
  { id: "ev-5", kind: "asset", title: "Asset added", detail: "staging.nimbus-cloud.demo → Cloud Platform", actor: "Aria Vance", at: "2026-12-03T09:15:00.000Z" },
  { id: "ev-6", kind: "scan", title: "Scheduled scan ran", detail: "api.helix-payments.demo — Quick profile", actor: "automation", at: "2026-12-02T02:04:00.000Z" },
  { id: "ev-7", kind: "user", title: "User signed in", detail: "Demo SOC session started", actor: "Aria Vance", at: "2026-12-03T08:55:00.000Z" },
  { id: "ev-8", kind: "task", title: "Task progress", detail: "Harden session cookie flags — 25% complete", actor: "Marcus Chen", at: "2026-12-02T16:30:00.000Z" },
];

export const DEMO_CONTROLS: ComplianceControl[] = [
  { id: "ctl-1", framework: "OWASP", ref: "A05:2021", title: "Security Misconfiguration", status: "Partial", relatedFindings: 4, recommendation: "Deploy CSP, HSTS preload and cookie flags across all assets." },
  { id: "ctl-2", framework: "OWASP", ref: "A02:2021", title: "Cryptographic Failures", status: "Covered", relatedFindings: 0, recommendation: "TLS posture is strong; maintain certificate lifecycle monitoring." },
  { id: "ctl-3", framework: "OWASP", ref: "A01:2021", title: "Broken Access Control", status: "Gap", relatedFindings: 1, recommendation: "Review exposed admin panels and default-credential checks in Deep scans." },
  { id: "ctl-4", framework: "NIST", ref: "PR.AC-1", title: "Identities & credentials managed", status: "Partial", relatedFindings: 2, recommendation: "Enforce MFA posture checks and session-flag auditing." },
  { id: "ctl-5", framework: "NIST", ref: "DE.CM-1", title: "Network monitored", status: "Covered", relatedFindings: 0, recommendation: "Continuous passive monitoring is active on all assets." },
  { id: "ctl-6", framework: "ISO", ref: "A.8.9", title: "Configuration management", status: "Partial", relatedFindings: 3, recommendation: "Baseline secure header/cookie config per asset via automation." },
  { id: "ctl-7", framework: "ISO", ref: "A.8.16", title: "Monitoring activities", status: "Covered", relatedFindings: 0, recommendation: "Scheduled scans provide recurring monitoring evidence." },
  { id: "ctl-8", framework: "OWASP", ref: "A09:2021", title: "Logging & monitoring failures", status: "Gap", relatedFindings: 1, recommendation: "Add detection for missing security.txt and audit-log exposure." },
];
