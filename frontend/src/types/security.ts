export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export type FindingCategory =
  | "HTTP Security Headers"
  | "SSL / TLS Encryption"
  | "Cookie Security"
  | "DNS & Domain Posture"
  | "Technology Exposure"
  | "Security Configuration";

export type RiskClassification =
  | "Minimal Risk"
  | "Low Risk"
  | "Moderate Risk"
  | "High Risk"
  | "Critical Risk";

export type ScanMode = "live" | "simulated";

export interface Finding {
  id: string;
  category: FindingCategory;
  severity: Severity;
  title: string;
  description: string;
  impact: string;
  remediation: string;
  remediationSnippet?: string;
  evidence?: string;
  references: string[];
}

export interface CategoryScore {
  name: string;
  score: number;
  grade: string;
  passed: number;
  failed: number;
  findings: Finding[];
}

export interface SSLDetails {
  valid: boolean;
  issuer?: string | null;
  subject?: string | null;
  protocol?: string | null;
  cipher?: string | null;
  expires_at?: string | null;
  days_remaining?: number | null;
  san_list: string[];
  is_expired: boolean;
  error?: string | null;
}

export interface DNSRecordSummary {
  a: string[];
  aaaa: string[];
  mx: { exchange: string; priority: number }[];
  txt: string[];
  ns: string[];
  spf_present: boolean;
  dmarc_present: boolean;
  caa_present: boolean;
}

export interface CookieDetail {
  name: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: string;
  path?: string;
  issues: string[];
}

export interface TechDetection {
  name: string;
  category: string;
  confidence: "High" | "Medium" | "Low";
  evidence: string;
}

export interface ScanSummary {
  total_checks: number;
  passed_checks: number;
  failed_checks: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
}

export interface ScanResult {
  scan_id: string;
  target_url: string;
  normalized_url: string;
  domain: string;
  ip_address?: string | null;
  timestamp: string;
  duration_ms: number;
  overall_score: number;
  overall_grade: string;
  risk_classification: RiskClassification;
  scan_mode: ScanMode;
  http_status?: number;
  https_enforced: boolean;
  summary: ScanSummary;
  categories: Record<string, CategoryScore>;
  findings: Finding[];
  ssl_details?: SSLDetails | null;
  dns_details?: DNSRecordSummary | null;
  headers_detected: Record<string, string>;
  missing_headers: string[];
  cookies_detected: CookieDetail[];
  technologies: TechDetection[];
  notes?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  role: string;
  organization: string;
  isAuthenticated: boolean;
  isDemoSession: boolean;
}

export interface ScanPreferences {
  defaultMode: ScanMode;
  includeDnsChecks: boolean;
  includeCookieAudit: boolean;
  autoSaveHistory: boolean;
  reducedMotionOverride: boolean;
  compactTelemetry: boolean;
  timeoutMs: number;
}

export interface ThreatAdvisory {
  id: string;
  cve: string;
  title: string;
  severity: Severity;
  published: string;
  category: string;
  affectedSurface: string;
  summary: string;
  mitigation: string;
  sourceType: "Curated Sample Feed" | "CISA Reference";
}

export interface ThreatIndicator {
  id: string;
  indicator: string;
  type: "Domain" | "Header Pattern" | "TLS Cipher" | "DNS Misconfig";
  risk: Severity;
  confidence: number;
  lastSeen: string;
  vector: string;
  description: string;
}
