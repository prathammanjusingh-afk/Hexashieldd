import { Finding, ScanResult } from "@/types/security";
import { scoreToGrade, scoreToRisk, validateTargetUrl } from "./url-validation";

export function buildSimulatedScan(rawUrl: string): ScanResult {
  const validation = validateTargetUrl(rawUrl);
  const hostname = validation.hostname || "target.demo";
  const normalizedUrl = validation.normalizedUrl || `https://${hostname}`;
  const seed = hostname.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const hasCsp = seed % 3 === 0;
  const hasHsts = seed % 2 === 0;
  const hasDmarc = seed % 2 === 1;
  const isHttpOnlyTarget = normalizedUrl.startsWith("http://");

  const findings: Finding[] = [];
  if (isHttpOnlyTarget) {
    findings.push({
      id: `sim-tls-${seed}`,
      category: "SSL / TLS Encryption",
      severity: "CRITICAL",
      title: "Cleartext HTTP Protocol Requested",
      description: "Simulated inspection indicates the primary endpoint was accessed over HTTP without enforced TLS.",
      impact: "Session tokens and user credentials can be intercepted in transit.",
      remediation: "Enforce HTTPS via TLS 1.3 and issue 301 permanent redirects from port 80 to 443.",
      remediationSnippet: `return 301 https://$host$request_uri;`,
      evidence: `Target scheme: http:// (Simulation Mode)`,
      references: ["OWASP Transport Layer Security Cheat Sheet"],
    });
  }

  if (!hasCsp) {
    findings.push({
      id: `sim-csp-${seed}`,
      category: "HTTP Security Headers",
      severity: "HIGH",
      title: "Content-Security-Policy (CSP) Not Enforced",
      description: `Simulated response for ${hostname} omits a Content-Security-Policy header.`,
      impact: "Increases exposure to injected inline scripts and untrusted third-party script execution.",
      remediation: "Configure a strict CSP header restricting script-src and frame-ancestors.",
      remediationSnippet: `Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none';`,
      evidence: "Header missing in simulated response",
      references: ["OWASP Secure Headers Project"],
    });
  }

  if (!hasHsts) {
    findings.push({
      id: `sim-hsts-${seed}`,
      category: "HTTP Security Headers",
      severity: "MEDIUM",
      title: "Strict-Transport-Security (HSTS) Header Missing",
      description: "Browsers are not instructed to enforce HTTPS-only connections via HSTS.",
      impact: "Permits SSL-stripping downgrade attempts on initial insecure navigation.",
      remediation: "Send Strict-Transport-Security with max-age >= 31536000 and includeSubDomains.",
      remediationSnippet: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`,
      evidence: "Strict-Transport-Security absent (Simulated)",
      references: ["RFC 6797"],
    });
  }

  if (!hasDmarc) {
    findings.push({
      id: `sim-dmarc-${seed}`,
      category: "DNS & Domain Posture",
      severity: "MEDIUM",
      title: "DMARC Enforcement Record Absent",
      description: `Simulated DNS lookup for _dmarc.${hostname} returned no enforced policy.`,
      impact: "Increases susceptibility to outbound email spoofing using your domain.",
      remediation: "Publish a _dmarc TXT record starting with p=quarantine and move to p=reject.",
      remediationSnippet: `_dmarc.${hostname}. IN TXT "v=DMARC1; p=reject; sp=reject;"`,
      evidence: "Simulated DNS TXT check",
      references: ["RFC 7489"],
    });
  }

  findings.push({
    id: `sim-perm-${seed}`,
    category: "HTTP Security Headers",
    severity: "LOW",
    title: "Permissions-Policy Header Not Declared",
    description: "Sensitive browser hardware APIs (camera, microphone, geolocation) are not explicitly restricted.",
    impact: "Embedded contexts may prompt users for unneeded device permissions.",
    remediation: "Add Permissions-Policy disabling unused capabilities.",
    remediationSnippet: `Permissions-Policy: camera=(), microphone=(), geolocation=()`,
    evidence: "Permissions-Policy absent (Simulated)",
    references: ["W3C Permissions Policy"],
  });

  const deduction = findings.reduce((acc, f) => {
    if (f.severity === "CRITICAL") return acc + 28;
    if (f.severity === "HIGH") return acc + 16;
    if (f.severity === "MEDIUM") return acc + 10;
    if (f.severity === "LOW") return acc + 5;
    return acc;
  }, 0);

  const overallScore = Math.max(24, Math.min(96, 98 - deduction));
  const summary = {
    total_checks: 16,
    passed_checks: Math.max(4, 16 - findings.length),
    failed_checks: findings.length,
    critical_count: findings.filter((f) => f.severity === "CRITICAL").length,
    high_count: findings.filter((f) => f.severity === "HIGH").length,
    medium_count: findings.filter((f) => f.severity === "MEDIUM").length,
    low_count: findings.filter((f) => f.severity === "LOW").length,
    info_count: findings.filter((f) => f.severity === "INFO").length,
  };

  return {
    scan_id: `sim-${Date.now().toString(36)}`,
    target_url: rawUrl,
    normalized_url: normalizedUrl,
    domain: hostname,
    ip_address: "198.51.100.24",
    timestamp: new Date().toISOString(),
    duration_ms: 1180,
    overall_score: overallScore,
    overall_grade: scoreToGrade(overallScore),
    risk_classification: scoreToRisk(overallScore),
    scan_mode: "simulated",
    http_status: 200,
    https_enforced: !isHttpOnlyTarget,
    notes: "Simulated demonstration scan — not live network telemetry.",
    summary,
    categories: {
      "HTTP Security Headers": {
        name: "HTTP Security Headers",
        score: hasCsp && hasHsts ? 88 : hasCsp || hasHsts ? 68 : 50,
        grade: scoreToGrade(hasCsp && hasHsts ? 88 : hasCsp || hasHsts ? 68 : 50),
        passed: 4,
        failed: findings.filter((f) => f.category === "HTTP Security Headers").length,
        findings: findings.filter((f) => f.category === "HTTP Security Headers"),
      },
      "SSL / TLS Encryption": {
        name: "SSL / TLS Encryption",
        score: isHttpOnlyTarget ? 25 : 94,
        grade: isHttpOnlyTarget ? "F" : "A+",
        passed: isHttpOnlyTarget ? 0 : 4,
        failed: isHttpOnlyTarget ? 1 : 0,
        findings: findings.filter((f) => f.category === "SSL / TLS Encryption"),
      },
      "Cookie Security": {
        name: "Cookie Security",
        score: 85,
        grade: "A",
        passed: 2,
        failed: 0,
        findings: findings.filter((f) => f.category === "Cookie Security"),
      },
      "DNS & Domain Posture": {
        name: "DNS & Domain Posture",
        score: hasDmarc ? 88 : 66,
        grade: scoreToGrade(hasDmarc ? 88 : 66),
        passed: hasDmarc ? 3 : 2,
        failed: hasDmarc ? 0 : 1,
        findings: findings.filter((f) => f.category === "DNS & Domain Posture"),
      },
    },
    findings,
    ssl_details: isHttpOnlyTarget
      ? { valid: false, is_expired: false, san_list: [], error: "HTTP target (no TLS)" }
      : {
          valid: true,
          issuer: "Let's Encrypt R11 (Simulated)",
          subject: hostname,
          protocol: "TLSv1.3",
          cipher: "TLS_AES_256_GCM_SHA384",
          expires_at: new Date(Date.now() + 90 * 86400000).toISOString(),
          days_remaining: 90,
          san_list: [hostname, `www.${hostname}`],
          is_expired: false,
        },
    dns_details: {
      a: ["198.51.100.24"],
      aaaa: ["2001:db8::24"],
      mx: [{ exchange: `mail.${hostname}`, priority: 10 }],
      txt: hasDmarc ? ["v=spf1 -all", "v=DMARC1; p=reject;"] : ["v=spf1 ~all"],
      ns: ["ns1.demo-dns.net", "ns2.demo-dns.net"],
      spf_present: true,
      dmarc_present: hasDmarc,
      caa_present: false,
    },
    headers_detected: {
      ...(hasHsts ? { "strict-transport-security": "max-age=31536000; includeSubDomains" } : {}),
      ...(hasCsp ? { "content-security-policy": "default-src 'self'" } : {}),
      "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN",
      "referrer-policy": "strict-origin-when-cross-origin",
    },
    missing_headers: [
      ...(!hasCsp ? ["Content-Security-Policy"] : []),
      ...(!hasHsts ? ["Strict-Transport-Security"] : []),
      "Permissions-Policy",
    ],
    cookies_detected: [
      {
        name: "__Host-session",
        secure: !isHttpOnlyTarget,
        httpOnly: true,
        sameSite: "Lax",
        path: "/",
        issues: isHttpOnlyTarget ? ["Missing Secure attribute"] : [],
      },
    ],
    technologies: [
      { name: "Edge Proxy (Simulated)", category: "CDN / Proxy", confidence: "Medium", evidence: "Demo signature" },
    ],
  };
}
