import { ScanResult, ThreatAdvisory, ThreatIndicator } from "@/types/security";

export const DEMO_SCANS: ScanResult[] = [
  {
    scan_id: "demo-novapay",
    target_url: "https://portal.novapay-fintech.demo",
    normalized_url: "https://portal.novapay-fintech.demo",
    domain: "portal.novapay-fintech.demo",
    ip_address: "198.51.100.42",
    timestamp: "2026-12-01T14:22:00.000Z",
    duration_ms: 1420,
    overall_score: 68,
    overall_grade: "C+",
    risk_classification: "Moderate Risk",
    scan_mode: "simulated",
    http_status: 200,
    https_enforced: true,
    notes: "Simulated sample report demonstrating typical SaaS configuration gaps.",
    summary: {
      total_checks: 18,
      passed_checks: 12,
      failed_checks: 6,
      critical_count: 0,
      high_count: 2,
      medium_count: 3,
      low_count: 1,
      info_count: 0,
    },
    categories: {
      "HTTP Security Headers": {
        name: "HTTP Security Headers",
        score: 54,
        grade: "D",
        passed: 3,
        failed: 3,
        findings: [],
      },
      "SSL / TLS Encryption": {
        name: "SSL / TLS Encryption",
        score: 92,
        grade: "A",
        passed: 4,
        failed: 0,
        findings: [],
      },
      "Cookie Security": {
        name: "Cookie Security",
        score: 60,
        grade: "C",
        passed: 2,
        failed: 1,
        findings: [],
      },
      "DNS & Domain Posture": {
        name: "DNS & Domain Posture",
        score: 75,
        grade: "B",
        passed: 2,
        failed: 1,
        findings: [],
      },
      "Security Configuration": {
        name: "Security Configuration",
        score: 70,
        grade: "C+",
        passed: 1,
        failed: 0,
        findings: [],
      },
    },
    findings: [
      {
        id: "f-np-1",
        category: "HTTP Security Headers",
        severity: "HIGH",
        title: "Missing Content-Security-Policy (CSP) Header",
        description:
          "No Content-Security-Policy header was returned on the primary document response. Browsers cannot restrict unauthorized inline scripts or third-party script origins.",
        impact:
          "Significantly increases blast radius of Cross-Site Scripting (XSS) and unauthorized script injection vulnerabilities.",
        remediation:
          "Deploy a strict nonce-based or hash-based Content-Security-Policy restricting script-src, object-src, and base-uri.",
        remediationSnippet: `Content-Security-Policy: default-src 'self'; script-src 'self' 'strict-dynamic'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';`,
        evidence: "Response headers inspected: Content-Security-Policy absent (HTTP 200)",
        references: ["OWASP Secure Headers Project", "MDN Content-Security-Policy"],
      },
      {
        id: "f-np-2",
        category: "Cookie Security",
        severity: "HIGH",
        title: "Session Cookie Missing HttpOnly & SameSite=Strict/Lax",
        description:
          "The detected session identifier cookie `nv_session_id` lacks the HttpOnly flag and omits an explicit SameSite policy.",
        impact:
          "Client-side scripts can read session tokens via document.cookie, and cross-origin state-changing requests may carry ambient credentials.",
        remediation:
          "Set HttpOnly, Secure, and SameSite=Lax (or Strict) attributes on all authentication and session cookies.",
        remediationSnippet: `Set-Cookie: nv_session_id=...; Path=/; Secure; HttpOnly; SameSite=Lax`,
        evidence: "Set-Cookie: nv_session_id=redacted; Path=/; Secure",
        references: ["RFC 6265bis", "OWASP Session Management Cheat Sheet"],
      },
      {
        id: "f-np-3",
        category: "HTTP Security Headers",
        severity: "MEDIUM",
        title: "Strict-Transport-Security Missing preload & Short max-age",
        description:
          "HSTS is configured with max-age=86400 (24 hours) without includeSubDomains, leaving subdomains exposed to downgrade windows.",
        impact:
          "First-visit or subdomain HTTP requests could be intercepted on untrusted networks prior to HSTS cache population.",
        remediation:
          "Increase max-age to at least 31536000 (1 year) and add includeSubDomains.",
        remediationSnippet: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`,
        evidence: "Strict-Transport-Security: max-age=86400",
        references: ["RFC 6797"],
      },
      {
        id: "f-np-4",
        category: "HTTP Security Headers",
        severity: "MEDIUM",
        title: "Missing Permissions-Policy Header",
        description:
          "The server does not declare a Permissions-Policy header to disable unused sensitive browser APIs.",
        impact:
          "Embedded frames or third-party scripts could request access to geolocation, camera, microphone, or payment APIs.",
        remediation:
          "Add a restrictive Permissions-Policy explicitly disabling unused browser features.",
        remediationSnippet: `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`,
        evidence: "Permissions-Policy header absent",
        references: ["W3C Permissions Policy"],
      },
      {
        id: "f-np-5",
        category: "DNS & Domain Posture",
        severity: "MEDIUM",
        title: "DMARC Policy Set to Monitoring Mode (p=none)",
        description:
          "A DMARC TXT record exists at _dmarc.portal.novapay-fintech.demo, but its policy is p=none rather than quarantine or reject.",
        impact:
          "Domain spoofing and phishing emails impersonating this domain will not be blocked by receiving mail gateways.",
        remediation:
          "Transition DMARC policy from p=none to p=quarantine and eventually p=reject after verifying SPF/DKIM alignment.",
        remediationSnippet: `_dmarc TXT "v=DMARC1; p=reject; rua=mailto:dmarc@novapay-fintech.demo; adkim=s; aspf=s"`,
        evidence: `TXT: "v=DMARC1; p=none; rua=mailto:sec@novapay-fintech.demo"`,
        references: ["RFC 7489"],
      },
      {
        id: "f-np-6",
        category: "Technology Exposure",
        severity: "LOW",
        title: "Server Technology Version Banner Disclosed",
        description:
          "The HTTP Server and X-Powered-By headers expose specific software versions (`nginx/1.22.1`, `Next.js`).",
        impact:
          "Facilitates automated reconnaissance by allowing attackers to map exact version-specific CVEs.",
        remediation:
          "Suppress Server tokens (`server_tokens off;` in nginx) and disable `poweredByHeader: false` in Next.js.",
        remediationSnippet: `// next.config.mjs\nconst nextConfig = { poweredByHeader: false };`,
        evidence: "Server: nginx/1.22.1 | X-Powered-By: Next.js",
        references: ["OWASP Fingerprint Web Server"],
      },
    ],
    ssl_details: {
      valid: true,
      issuer: "DigiCert Global G2 TLS RSA SHA256 2020 CA1",
      subject: "portal.novapay-fintech.demo",
      protocol: "TLSv1.3",
      cipher: "TLS_AES_256_GCM_SHA384",
      expires_at: "2027-06-15T23:59:59Z",
      days_remaining: 196,
      san_list: ["portal.novapay-fintech.demo", "api.novapay-fintech.demo"],
      is_expired: false,
    },
    dns_details: {
      a: ["198.51.100.42"],
      aaaa: ["2001:db8::42"],
      mx: [{ exchange: "mx1.novapay-fintech.demo", priority: 10 }],
      txt: [
        "v=spf1 include:_spf.novapay-fintech.demo ~all",
        "v=DMARC1; p=none; rua=mailto:sec@novapay-fintech.demo",
      ],
      ns: ["ns1.cloudflare.com", "ns2.cloudflare.com"],
      spf_present: true,
      dmarc_present: true,
      caa_present: false,
    },
    headers_detected: {
      "strict-transport-security": "max-age=86400",
      "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN",
      "referrer-policy": "strict-origin-when-cross-origin",
      server: "nginx/1.22.1",
      "x-powered-by": "Next.js",
    },
    missing_headers: ["Content-Security-Policy", "Permissions-Policy"],
    cookies_detected: [
      {
        name: "nv_session_id",
        secure: true,
        httpOnly: false,
        sameSite: "None/Unset",
        path: "/",
        issues: ["Missing HttpOnly flag", "Missing explicit SameSite attribute"],
      },
      {
        name: "nv_csrf",
        secure: true,
        httpOnly: false,
        sameSite: "Lax",
        path: "/",
        issues: [],
      },
    ],
    technologies: [
      { name: "Nginx 1.22.1", category: "Web Server", confidence: "High", evidence: "Server header" },
      { name: "Next.js", category: "Web Framework", confidence: "High", evidence: "X-Powered-By header" },
      { name: "Cloudflare DNS", category: "DNS / Edge", confidence: "Medium", evidence: "NS records" },
    ],
  },
  {
    scan_id: "demo-aegis-cloud",
    target_url: "https://edge.aegiscloud.demo",
    normalized_url: "https://edge.aegiscloud.demo",
    domain: "edge.aegiscloud.demo",
    ip_address: "203.0.113.18",
    timestamp: "2026-11-30T19:05:00.000Z",
    duration_ms: 980,
    overall_score: 94,
    overall_grade: "A+",
    risk_classification: "Minimal Risk",
    scan_mode: "simulated",
    http_status: 200,
    https_enforced: true,
    notes: "Simulated hardened reference architecture.",
    summary: {
      total_checks: 18,
      passed_checks: 17,
      failed_checks: 1,
      critical_count: 0,
      high_count: 0,
      medium_count: 0,
      low_count: 1,
      info_count: 0,
    },
    categories: {
      "HTTP Security Headers": { name: "HTTP Security Headers", score: 96, grade: "A+", passed: 6, failed: 0, findings: [] },
      "SSL / TLS Encryption": { name: "SSL / TLS Encryption", score: 100, grade: "A+", passed: 4, failed: 0, findings: [] },
      "Cookie Security": { name: "Cookie Security", score: 95, grade: "A+", passed: 3, failed: 0, findings: [] },
      "DNS & Domain Posture": { name: "DNS & Domain Posture", score: 88, grade: "A", passed: 3, failed: 1, findings: [] },
      "Security Configuration": { name: "Security Configuration", score: 92, grade: "A", passed: 1, failed: 0, findings: [] },
    },
    findings: [
      {
        id: "f-ac-1",
        category: "DNS & Domain Posture",
        severity: "LOW",
        title: "Missing CAA DNS Record",
        description: "No Certification Authority Authorization (CAA) record restricts which CAs may issue certificates for edge.aegiscloud.demo.",
        impact: "Any public certificate authority could theoretically issue certificates for the domain without explicit restriction.",
        remediation: "Publish a CAA record pinning your authorized Certificate Authority.",
        remediationSnippet: `edge.aegiscloud.demo. IN CAA 0 issue "letsencrypt.org"`,
        evidence: "DNS CAA query returned empty set",
        references: ["RFC 8659"],
      },
    ],
    ssl_details: {
      valid: true,
      issuer: "Let's Encrypt E6",
      subject: "edge.aegiscloud.demo",
      protocol: "TLSv1.3",
      cipher: "TLS_CHACHA20_POLY1305_SHA256",
      expires_at: "2027-02-20T12:00:00Z",
      days_remaining: 81,
      san_list: ["edge.aegiscloud.demo"],
      is_expired: false,
    },
    dns_details: {
      a: ["203.0.113.18"],
      aaaa: ["2001:db8::18"],
      mx: [{ exchange: "mail.aegiscloud.demo", priority: 10 }],
      txt: ["v=spf1 -all", "v=DMARC1; p=reject;"],
      ns: ["ns1.aegiscloud.demo", "ns2.aegiscloud.demo"],
      spf_present: true,
      dmarc_present: true,
      caa_present: false,
    },
    headers_detected: {
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
      "content-security-policy": "default-src 'self'; object-src 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
      "permissions-policy": "camera=(), microphone=(), geolocation=()",
    },
    missing_headers: [],
    cookies_detected: [
      { name: "__Host-auth", secure: true, httpOnly: true, sameSite: "Strict", path: "/", issues: [] },
    ],
    technologies: [
      { name: "Cloudflare Edge", category: "CDN / WAF", confidence: "High", evidence: "CF-RAY response header" },
    ],
  },
  {
    scan_id: "demo-legacy-erp",
    target_url: "http://legacy-portal.horizon-ops.demo",
    normalized_url: "http://legacy-portal.horizon-ops.demo",
    domain: "legacy-portal.horizon-ops.demo",
    ip_address: "192.0.2.77",
    timestamp: "2026-11-29T10:15:00.000Z",
    duration_ms: 1840,
    overall_score: 34,
    overall_grade: "F",
    risk_classification: "Critical Risk",
    scan_mode: "simulated",
    http_status: 200,
    https_enforced: false,
    notes: "Simulated high-exposure legacy endpoint for demonstration.",
    summary: {
      total_checks: 18,
      passed_checks: 14,
      failed_checks: 4,
      critical_count: 2,
      high_count: 2,
      medium_count: 0,
      low_count: 0,
      info_count: 0,
    },
    categories: {
      "HTTP Security Headers": { name: "HTTP Security Headers", score: 20, grade: "F", passed: 1, failed: 1, findings: [] },
      "SSL / TLS Encryption": { name: "SSL / TLS Encryption", score: 15, grade: "F", passed: 0, failed: 1, findings: [] },
      "Cookie Security": { name: "Cookie Security", score: 35, grade: "F", passed: 1, failed: 1, findings: [] },
      "DNS & Domain Posture": { name: "DNS & Domain Posture", score: 50, grade: "D", passed: 2, failed: 0, findings: [] },
      "Security Configuration": { name: "Security Configuration", score: 50, grade: "D", passed: 0, failed: 1, findings: [] },
    },
    findings: [
      {
        id: "f-le-1",
        category: "SSL / TLS Encryption",
        severity: "CRITICAL",
        title: "HTTPS Not Enforced — Cleartext HTTP Active",
        description: "The target serves application content directly over unencrypted HTTP without redirecting to HTTPS.",
        impact: "All credentials, session tokens, and payloads are transmitted in plaintext across the network.",
        remediation: "Provision a TLS certificate and enforce permanent 301 redirects from port 80 to 443 with HSTS.",
        remediationSnippet: `server {\n  listen 80;\n  return 301 https://$host$request_uri;\n}`,
        evidence: "GET http://legacy-portal.horizon-ops.demo -> 200 OK (no TLS redirect)",
        references: ["OWASP Transport Layer Security Cheat Sheet"],
      },
      {
        id: "f-le-2",
        category: "Security Configuration",
        severity: "CRITICAL",
        title: "Permissive Wildcard CORS with Credentials Risk",
        description: "Access-Control-Allow-Origin: * combined with legacy API endpoints exposes cross-origin response data.",
        impact: "Untrusted third-party sites can query public or semi-sensitive endpoints from victim browsers.",
        remediation: "Replace wildcard CORS with an explicit origin allowlist.",
        remediationSnippet: `Access-Control-Allow-Origin: https://app.horizon-ops.demo`,
        evidence: "Access-Control-Allow-Origin: *",
        references: ["OWASP CORS Security Cheat Sheet"],
      },
      {
        id: "f-le-3",
        category: "HTTP Security Headers",
        severity: "HIGH",
        title: "Missing X-Frame-Options and CSP frame-ancestors",
        description: "No clickjacking defense header is present.",
        impact: "Attackers can embed sensitive workflows inside invisible iframes to hijack user clicks.",
        remediation: "Set X-Frame-Options: DENY and CSP frame-ancestors 'none'.",
        remediationSnippet: `X-Frame-Options: DENY`,
        evidence: "Neither X-Frame-Options nor CSP frame-ancestors detected",
        references: ["OWASP Clickjacking Defense"],
      },
      {
        id: "f-le-4",
        category: "Cookie Security",
        severity: "HIGH",
        title: "Unencrypted Session Cookie Missing Secure & HttpOnly",
        description: "PHPSESSID cookie issued without Secure, HttpOnly, or SameSite flags.",
        impact: "Vulnerable to network sniffing and trivial XSS cookie theft.",
        remediation: "Configure php.ini session.cookie_secure=1, session.cookie_httponly=1, session.cookie_samesite=Strict.",
        evidence: "Set-Cookie: PHPSESSID=redacted; path=/",
        references: ["OWASP Session Management"],
      },
    ],
    ssl_details: {
      valid: false,
      is_expired: false,
      san_list: [],
      error: "Plaintext HTTP endpoint; TLS handshake not enforced on primary route.",
    },
    dns_details: {
      a: ["192.0.2.77"],
      aaaa: [],
      mx: [],
      txt: [],
      ns: ["ns1.horizon-ops.demo"],
      spf_present: false,
      dmarc_present: false,
      caa_present: false,
    },
    headers_detected: {
      server: "Apache/2.4.41 (Ubuntu)",
      "x-powered-by": "PHP/7.4.3",
      "access-control-allow-origin": "*",
    },
    missing_headers: [
      "Strict-Transport-Security",
      "Content-Security-Policy",
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
    ],
    cookies_detected: [
      {
        name: "PHPSESSID",
        secure: false,
        httpOnly: false,
        sameSite: "Unset",
        path: "/",
        issues: ["Missing Secure flag", "Missing HttpOnly flag", "Missing SameSite"],
      },
    ],
    technologies: [
      { name: "Apache 2.4.41", category: "Web Server", confidence: "High", evidence: "Server header" },
      { name: "PHP 7.4.3", category: "Runtime (EOL)", confidence: "High", evidence: "X-Powered-By header" },
    ],
  },
];

export interface PostureTimelinePoint {
  label: string;
  domain: string;
  score: number;
  findings: number;
}

export function buildPostureTimeline(scans: ScanResult[]): PostureTimelinePoint[] {
  return [...scans]
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .slice(-10)
    .map((scan) => {
      const date = new Date(scan.timestamp);
      const label = Number.isNaN(date.getTime())
        ? scan.domain
        : date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
      return {
        label,
        domain: scan.domain,
        score: scan.overall_score,
        findings: scan.findings.length,
      };
    });
}

export const THREAT_ADVISORIES: ThreatAdvisory[] = [
  {
    id: "adv-1",
    cve: "CVE-2025-29927",
    title: "Middleware Authorization Bypass via Header Spoofing",
    severity: "CRITICAL",
    published: "2026-11-18",
    category: "Framework Middleware",
    affectedSurface: "Self-hosted SSR edge frameworks without header stripping",
    summary:
      "Improper trust of internal subrequest headers at reverse-proxy boundaries allows unauthenticated bypass of middleware route guards.",
    mitigation:
      "Upgrade framework runtime and explicitly strip internal x-middleware-* headers at ingress load balancers.",
    sourceType: "Curated Sample Feed",
  },
  {
    id: "adv-2",
    cve: "CWE-693",
    title: "Missing Content-Security-Policy Enabling Third-Party Magecart Skimmers",
    severity: "HIGH",
    published: "2026-11-24",
    category: "HTTP Security Headers",
    affectedSurface: "Checkout & SaaS telemetry portals",
    summary:
      "Web applications loading unpinned analytics or widget scripts without strict CSP script-src directives remain vulnerable to supply-chain DOM tampering.",
    mitigation:
      "Enforce strict nonce-based CSP and Subresource Integrity (SRI) hashes on all third-party script inclusions.",
    sourceType: "Curated Sample Feed",
  },
  {
    id: "adv-3",
    cve: "CWE-295",
    title: "TLS 1.0/1.1 Legacy Fallback & Weak CBC Cipher Exposure",
    severity: "MEDIUM",
    published: "2026-11-27",
    category: "SSL / TLS Encryption",
    affectedSurface: "Legacy ingress controllers and unpatched load balancers",
    summary:
      "Endpoints retaining TLS 1.1 or RSA key-exchange ciphers fail modern forward-secrecy guarantees and compliance baselines.",
    mitigation:
      "Disable TLS 1.0/1.1 and restrict cipher suites to TLS 1.3 AEAD and ECDHE-ECDSA/RSA-GCM suites.",
    sourceType: "Curated Sample Feed",
  },
  {
    id: "adv-4",
    cve: "CWE-346",
    title: "DMARC p=none Policy Allowing Executive Domain Spoofing",
    severity: "MEDIUM",
    published: "2026-11-29",
    category: "DNS & Domain Posture",
    affectedSurface: "Corporate primary domains lacking p=reject enforcement",
    summary:
      "Monitoring-only DMARC policies fail to stop credential-harvesting campaigns impersonating SaaS login notifications.",
    mitigation:
      "Audit DKIM/SPF alignment reports and enforce DMARC p=quarantine or p=reject with strict alignment.",
    sourceType: "Curated Sample Feed",
  },
];

export const THREAT_INDICATORS: ThreatIndicator[] = [
  {
    id: "ioc-1",
    indicator: "auth-verify-cdn[.]example-threat.invalid",
    type: "Domain",
    risk: "CRITICAL",
    confidence: 96,
    lastSeen: "2026-12-01",
    vector: "Credential Phishing Kit",
    description: "Simulated sample IoC mimicking OAuth consent screens targeting SaaS portals.",
  },
  {
    id: "ioc-2",
    indicator: "Access-Control-Allow-Origin: * + Credentials",
    type: "Header Pattern",
    risk: "HIGH",
    confidence: 92,
    lastSeen: "2026-12-01",
    vector: "Cross-Origin Data Exfiltration",
    description: "Misconfigured CORS policy reflecting arbitrary origins with credentials enabled.",
  },
  {
    id: "ioc-3",
    indicator: "TLS_RSA_WITH_3DES_EDE_CBC_SHA",
    type: "TLS Cipher",
    risk: "HIGH",
    confidence: 99,
    lastSeen: "2026-11-30",
    vector: "Sweet32 / Downgrade Surface",
    description: "Deprecated 64-bit block cipher lacking Perfect Forward Secrecy.",
  },
  {
    id: "ioc-4",
    indicator: "TXT v=spf1 +all",
    type: "DNS Misconfig",
    risk: "CRITICAL",
    confidence: 98,
    lastSeen: "2026-11-29",
    vector: "Unrestricted Mail Relay Spoofing",
    description: "Permissive SPF +all authorizes any IP address globally to send mail for the domain.",
  },
];

export const THREAT_CATEGORY_STATS = [
  { category: "Missing CSP / Headers", count: 42, severity: "High" },
  { category: "Cookie Flag Gaps", count: 31, severity: "High" },
  { category: "Weak HSTS Policy", count: 27, severity: "Medium" },
  { category: "DMARC / SPF Misconfig", count: 23, severity: "Medium" },
  { category: "Server Version Leak", count: 38, severity: "Low" },
  { category: "TLS Legacy / Expiry", count: 12, severity: "Critical" },
];
