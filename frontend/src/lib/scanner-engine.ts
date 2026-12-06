import dns from "dns/promises";
import net from "net";
import tls from "tls";
import {
  CategoryScore,
  CookieDetail,
  DNSRecordSummary,
  Finding,
  ScanResult,
  SSLDetails,
  TechDetection,
} from "@/types/security";
import { scoreToGrade, scoreToRisk, validateTargetUrl } from "./url-validation";

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80")
    );
  }
  return true;
}

async function inspectTlsCertificate(hostname: string, port = 443): Promise<SSLDetails> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: hostname,
        port,
        servername: hostname,
        rejectUnauthorized: false,
        timeout: 6000,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(true);
          const protocol = socket.getProtocol();
          const cipherInfo = socket.getCipher();
          const authorized = socket.authorized;

          if (!cert || !cert.valid_to) {
            socket.destroy();
            resolve({
              valid: false,
              is_expired: false,
              san_list: [],
              error: "No peer TLS certificate returned.",
            });
            return;
          }

          const expiresDate = new Date(cert.valid_to);
          const now = new Date();
          const daysRemaining = Math.ceil(
            (expiresDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
          );
          const isExpired = daysRemaining <= 0;

          const sanRaw = cert.subjectaltname || "";
          const sanList = sanRaw
            .split(",")
            .map((s) => s.trim().replace(/^DNS:/, ""))
            .filter(Boolean)
            .slice(0, 10);

          const normalizeField = (val: string | string[] | undefined): string | null => {
            if (!val) return null;
            return Array.isArray(val) ? val.join(", ") : val;
          };

          const issuerName =
            typeof cert.issuer === "object"
              ? normalizeField(cert.issuer.O) ||
                normalizeField(cert.issuer.CN) ||
                JSON.stringify(cert.issuer)
              : String(cert.issuer || "Unknown CA");

          const subjectName =
            typeof cert.subject === "object"
              ? normalizeField(cert.subject.CN) || hostname
              : String(cert.subject || hostname);

          socket.destroy();
          resolve({
            valid: authorized && !isExpired,
            issuer: issuerName,
            subject: subjectName,
            protocol: protocol || "TLS",
            cipher: cipherInfo?.name || "Negotiated Cipher",
            expires_at: expiresDate.toISOString(),
            days_remaining: daysRemaining,
            san_list: sanList,
            is_expired: isExpired,
            error: authorized ? null : socket.authorizationError ? String(socket.authorizationError) : null,
          });
        } catch (err: unknown) {
          socket.destroy();
          resolve({
            valid: false,
            is_expired: false,
            san_list: [],
            error: err instanceof Error ? err.message : "TLS inspection error",
          });
        }
      }
    );

    socket.on("timeout", () => {
      socket.destroy();
      resolve({
        valid: false,
        is_expired: false,
        san_list: [],
        error: "TLS handshake timed out.",
      });
    });

    socket.on("error", (err) => {
      resolve({
        valid: false,
        is_expired: false,
        san_list: [],
        error: err.message || "TLS connection error",
      });
    });
  });
}

async function inspectDns(hostname: string): Promise<DNSRecordSummary> {
  const [aRes, aaaaRes, mxRes, txtRes, nsRes, dmarcRes] = await Promise.allSettled([
    dns.resolve4(hostname),
    dns.resolve6(hostname),
    dns.resolveMx(hostname),
    dns.resolveTxt(hostname),
    dns.resolveNs(hostname),
    dns.resolveTxt(`_dmarc.${hostname}`),
  ]);

  const a = aRes.status === "fulfilled" ? aRes.value : [];
  const aaaa = aaaaRes.status === "fulfilled" ? aaaaRes.value : [];
  const mx = mxRes.status === "fulfilled" ? mxRes.value : [];
  const txt = txtRes.status === "fulfilled" ? txtRes.value.map((parts) => parts.join("")) : [];
  const ns = nsRes.status === "fulfilled" ? nsRes.value : [];
  const dmarcTxt =
    dmarcRes.status === "fulfilled" ? dmarcRes.value.map((parts) => parts.join("")) : [];

  let caaPresent = false;
  try {
    const caa = await dns.resolveCaa(hostname);
    caaPresent = caa.length > 0;
  } catch {
    caaPresent = false;
  }

  const spfPresent = txt.some((t) => t.toLowerCase().includes("v=spf1"));
  const dmarcPresent = dmarcTxt.some((t) => t.toLowerCase().includes("v=dmarc1"));

  return {
    a,
    aaaa,
    mx,
    txt: [...txt, ...dmarcTxt].slice(0, 8),
    ns,
    spf_present: spfPresent,
    dmarc_present: dmarcPresent,
    caa_present: caaPresent,
  };
}

function parseSetCookieHeaders(setCookies: string[]): CookieDetail[] {
  return setCookies.map((raw) => {
    const segments = raw.split(";").map((s) => s.trim());
    const [nameValue, ...attrs] = segments;
    const eqIndex = nameValue.indexOf("=");
    const name = eqIndex > 0 ? nameValue.slice(0, eqIndex).trim() : nameValue;

    const lowerAttrs = attrs.map((a) => a.toLowerCase());
    const secure = lowerAttrs.includes("secure");
    const httpOnly = lowerAttrs.includes("httponly");
    const sameSiteAttr = attrs.find((a) => a.toLowerCase().startsWith("samesite="));
    const sameSite = sameSiteAttr ? sameSiteAttr.split("=")[1] : "Unset";
    const pathAttr = attrs.find((a) => a.toLowerCase().startsWith("path="));
    const path = pathAttr ? pathAttr.split("=")[1] : "/";

    const issues: string[] = [];
    if (!secure) issues.push("Missing Secure attribute");
    if (!httpOnly) issues.push("Missing HttpOnly attribute");
    if (sameSite === "Unset") issues.push("Missing SameSite policy");

    return { name, secure, httpOnly, sameSite, path, issues };
  });
}

function detectTechnologies(
  headers: Record<string, string>,
  htmlSnippet: string,
  dnsInfo: DNSRecordSummary
): TechDetection[] {
  const detected: TechDetection[] = [];

  if (headers["server"]) {
    detected.push({
      name: headers["server"],
      category: "Web Server / Edge",
      confidence: "High",
      evidence: `Server: ${headers["server"]}`,
    });
  }

  if (headers["x-powered-by"]) {
    detected.push({
      name: headers["x-powered-by"],
      category: "Application Runtime",
      confidence: "High",
      evidence: `X-Powered-By: ${headers["x-powered-by"]}`,
    });
  }

  if (headers["cf-ray"] || headers["server"]?.toLowerCase().includes("cloudflare")) {
    detected.push({
      name: "Cloudflare Edge / WAF",
      category: "CDN & Protection",
      confidence: "High",
      evidence: headers["cf-ray"] ? `CF-RAY: ${headers["cf-ray"]}` : "Server header",
    });
  }

  if (headers["x-vercel-id"]) {
    detected.push({
      name: "Vercel Edge Network",
      category: "Hosting / Edge",
      confidence: "High",
      evidence: "x-vercel-id response header",
    });
  }

  if (htmlSnippet.includes("__NEXT_DATA__") || htmlSnippet.includes("/_next/static")) {
    detected.push({
      name: "Next.js",
      category: "Frontend Framework",
      confidence: "High",
      evidence: "DOM hydration / _next/static assets",
    });
  }

  if (dnsInfo.ns.some((n) => n.toLowerCase().includes("awsdns"))) {
    detected.push({
      name: "AWS Route 53",
      category: "DNS Provider",
      confidence: "Medium",
      evidence: "NS records (.awsdns)",
    });
  }

  return detected;
}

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

export async function runLiveDefensiveScan(
  rawUrl: string,
  options?: { timeoutMs?: number; includeDns?: boolean; includeCookies?: boolean }
): Promise<ScanResult> {
  const start = Date.now();
  const validation = validateTargetUrl(rawUrl);
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid URL.");
  }

  const { hostname, normalizedUrl } = validation;
  if (hostname.endsWith(".demo") || hostname.endsWith(".invalid")) {
    return buildSimulatedScan(rawUrl);
  }

  // Resolve IP and enforce SSRF protection
  let resolvedIp: string;
  try {
    const lookup = await dns.lookup(hostname);
    resolvedIp = lookup.address;
  } catch {
    throw new Error(`DNS resolution failed for ${hostname}. Verify the domain exists or switch to Demo Simulation Mode.`);
  }

  if (isPrivateIp(resolvedIp)) {
    throw new Error(`Security restriction: resolved IP (${resolvedIp}) belongs to a private or loopback range.`);
  }

  const timeoutMs = options?.timeoutMs ?? 8000;

  // Run DNS, TLS, and HTTP GET concurrently
  const dnsPromise =
    options?.includeDns === false
      ? Promise.resolve<DNSRecordSummary>({
          a: [resolvedIp],
          aaaa: [],
          mx: [],
          txt: [],
          ns: [],
          spf_present: false,
          dmarc_present: false,
          caa_present: false,
        })
      : inspectDns(hostname);

  const tlsPromise = inspectTlsCertificate(hostname, 443);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  let htmlSnippet = "";
  try {
    response = await fetch(normalizedUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "HexaShield-Defensive-Scanner/1.0 (+non-invasive posture check)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    const text = await response.text();
    htmlSnippet = text.slice(0, 12000);
  } catch (err: unknown) {
    clearTimeout(timer);
    throw new Error(
      err instanceof Error
        ? `Unable to reach ${normalizedUrl}: ${err.message}`
        : `Unable to reach ${normalizedUrl}`
    );
  } finally {
    clearTimeout(timer);
  }

  const [dnsInfo, sslDetails] = await Promise.all([dnsPromise, tlsPromise]);

  const headersMap: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    headersMap[key.toLowerCase()] = value;
  });

  const rawSetCookies: string[] =
    typeof (response.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === "function"
      ? (response.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : headersMap["set-cookie"]
      ? [headersMap["set-cookie"]]
      : [];

  const cookies = options?.includeCookies === false ? [] : parseSetCookieHeaders(rawSetCookies);
  const technologies = detectTechnologies(headersMap, htmlSnippet, dnsInfo);

  const finalHttps = response.url.startsWith("https://");
  const findings: Finding[] = [];
  const missingHeaders: string[] = [];

  // 1. HTTPS / TLS Checks
  let sslPassed = 0;
  let sslFailed = 0;
  if (!finalHttps) {
    sslFailed++;
    findings.push({
      id: "live-https-missing",
      category: "SSL / TLS Encryption",
      severity: "CRITICAL",
      title: "Primary Response Not Served Over HTTPS",
      description: `Final response URL (${response.url}) uses unencrypted HTTP.`,
      impact: "Traffic between users and the origin can be intercepted or modified in transit.",
      remediation: "Redirect all HTTP traffic to HTTPS (301) and enable TLS 1.2/1.3.",
      evidence: `Final URL: ${response.url}`,
      references: ["OWASP Transport Layer Security"],
    });
  } else {
    sslPassed++;
  }

  if (!sslDetails.valid) {
    sslFailed++;
    findings.push({
      id: "live-tls-invalid",
      category: "SSL / TLS Encryption",
      severity: sslDetails.is_expired ? "CRITICAL" : "HIGH",
      title: sslDetails.is_expired ? "TLS Certificate Expired" : "TLS Certificate Validation Issue",
      description: sslDetails.error || "Peer certificate did not pass standard trust verification.",
      impact: "Visitors receive browser security warnings or risk man-in-the-middle interception.",
      remediation: "Renew or re-issue a valid certificate from a trusted CA including full intermediate chain.",
      evidence: sslDetails.error || "TLS authorization failed",
      references: ["SSL Labs Best Practices"],
    });
  } else {
    sslPassed += 2;
    if (sslDetails.days_remaining !== null && sslDetails.days_remaining !== undefined && sslDetails.days_remaining < 21) {
      sslFailed++;
      findings.push({
        id: "live-tls-expiring",
        category: "SSL / TLS Encryption",
        severity: "MEDIUM",
        title: `TLS Certificate Expiring Soon (${sslDetails.days_remaining} Days)`,
        description: "Certificate expiration window is under 21 days.",
        impact: "Imminent outage or trust warning if automated renewal fails.",
        remediation: "Verify ACME / certificate auto-renewal pipelines.",
        evidence: `Expires at: ${sslDetails.expires_at}`,
        references: ["Automated Certificate Management"],
      });
    } else {
      sslPassed++;
    }
  }

  // 2. Security Header Checks
  let headerPassed = 0;
  let headerFailed = 0;

  const headerChecks: {
    key: string;
    label: string;
    severity: Finding["severity"];
    description: string;
    impact: string;
    remediation: string;
    snippet: string;
  }[] = [
    {
      key: "strict-transport-security",
      label: "Strict-Transport-Security",
      severity: "MEDIUM",
      description: "HSTS header instructs browsers to always enforce HTTPS.",
      impact: "Without HSTS, first-hop HTTP requests remain susceptible to SSL stripping.",
      remediation: "Enable HSTS with at least max-age=31536000; includeSubDomains.",
      snippet: "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
    },
    {
      key: "content-security-policy",
      label: "Content-Security-Policy",
      severity: "HIGH",
      description: "CSP restricts script, frame, and resource origins allowed to execute.",
      impact: "Absence increases impact of XSS and third-party script tampering.",
      remediation: "Deploy a restrictive CSP tailored to your scripts and asset domains.",
      snippet: "Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none';",
    },
    {
      key: "x-content-type-options",
      label: "X-Content-Type-Options",
      severity: "LOW",
      description: "Prevents browsers from MIME-sniffing responses away from declared Content-Type.",
      impact: "Browsers could interpret uploaded text/JSON payloads as executable scripts.",
      remediation: "Set X-Content-Type-Options: nosniff.",
      snippet: "X-Content-Type-Options: nosniff",
    },
    {
      key: "referrer-policy",
      label: "Referrer-Policy",
      severity: "LOW",
      description: "Controls how much URL path information is shared in Referer headers.",
      impact: "Sensitive query parameters or internal routes may leak to external destinations.",
      remediation: "Set Referrer-Policy: strict-origin-when-cross-origin or no-referrer.",
      snippet: "Referrer-Policy: strict-origin-when-cross-origin",
    },
    {
      key: "permissions-policy",
      label: "Permissions-Policy",
      severity: "LOW",
      description: "Restricts browser access to camera, microphone, geolocation, and payment APIs.",
      impact: "Embedded third-party contexts are not explicitly blocked from requesting sensitive APIs.",
      remediation: "Declare a restrictive Permissions-Policy header.",
      snippet: "Permissions-Policy: camera=(), microphone=(), geolocation=()",
    },
  ];

  for (const check of headerChecks) {
    if (headersMap[check.key]) {
      headerPassed++;
    } else {
      headerFailed++;
      missingHeaders.push(check.label);
      findings.push({
        id: `live-hdr-${check.key}`,
        category: "HTTP Security Headers",
        severity: check.severity,
        title: `Missing ${check.label} Header`,
        description: check.description,
        impact: check.impact,
        remediation: check.remediation,
        remediationSnippet: check.snippet,
        evidence: `${check.label} not present in HTTP ${response.status} response`,
        references: ["OWASP Secure Headers Project"],
      });
    }
  }

  // Clickjacking check: X-Frame-Options OR CSP frame-ancestors
  const cspVal = headersMap["content-security-policy"] || "";
  if (headersMap["x-frame-options"] || cspVal.toLowerCase().includes("frame-ancestors")) {
    headerPassed++;
  } else {
    headerFailed++;
    missingHeaders.push("X-Frame-Options");
    findings.push({
      id: "live-hdr-clickjacking",
      category: "HTTP Security Headers",
      severity: "MEDIUM",
      title: "Missing Clickjacking Protection (X-Frame-Options / frame-ancestors)",
      description: "Neither X-Frame-Options nor CSP frame-ancestors was detected.",
      impact: "Site pages may be embedded inside cross-origin iframes for UI redressing.",
      remediation: "Set X-Frame-Options: DENY or CSP frame-ancestors 'none'.",
      remediationSnippet: "X-Frame-Options: DENY",
      evidence: "No framing restriction headers detected",
      references: ["OWASP Clickjacking Defense"],
    });
  }

  // 3. Cookie Checks
  let cookiePassed = cookies.length === 0 ? 1 : 0;
  let cookieFailed = 0;
  for (const c of cookies) {
    if (c.issues.length === 0) {
      cookiePassed++;
    } else {
      cookieFailed++;
      findings.push({
        id: `live-cookie-${c.name}`,
        category: "Cookie Security",
        severity: !c.secure || !c.httpOnly ? "HIGH" : "MEDIUM",
        title: `Cookie "${c.name}" Missing Hardening Flags`,
        description: `Detected cookie issues: ${c.issues.join(", ")}.`,
        impact: "Weak cookie attributes increase exposure to XSS token exfiltration or CSRF.",
        remediation: "Configure Secure, HttpOnly, and SameSite=Lax/Strict on sensitive cookies.",
        remediationSnippet: `Set-Cookie: ${c.name}=...; Path=${c.path || "/"}; Secure; HttpOnly; SameSite=Lax`,
        evidence: `Secure=${c.secure}, HttpOnly=${c.httpOnly}, SameSite=${c.sameSite}`,
        references: ["RFC 6265bis"],
      });
    }
  }

  // 4. DNS & Email Security Checks
  let dnsPassed = 0;
  let dnsFailed = 0;
  if (dnsInfo.spf_present) dnsPassed++;
  else {
    dnsFailed++;
    findings.push({
      id: "live-dns-spf",
      category: "DNS & Domain Posture",
      severity: "LOW",
      title: "No SPF TXT Record Detected on Hostname",
      description: `No v=spf1 record found directly on ${hostname}.`,
      impact: "If this hostname sends mail, unauthorized senders may spoof it.",
      remediation: "Publish an SPF TXT record authorizing legitimate mail servers (or v=spf1 -all if unused).",
      evidence: `TXT lookup on ${hostname}`,
      references: ["RFC 7208"],
    });
  }

  if (dnsInfo.dmarc_present) dnsPassed++;
  else {
    dnsFailed++;
    findings.push({
      id: "live-dns-dmarc",
      category: "DNS & Domain Posture",
      severity: "MEDIUM",
      title: "No DMARC Record Detected (_dmarc)",
      description: `No v=DMARC1 record found at _dmarc.${hostname}.`,
      impact: "Reduces visibility and enforcement against domain impersonation.",
      remediation: "Configure a _dmarc TXT record with reporting and enforcement policy.",
      evidence: `_dmarc.${hostname} TXT lookup returned empty`,
      references: ["RFC 7489"],
    });
  }

  if (dnsInfo.caa_present) dnsPassed++;
  else {
    dnsFailed++;
    findings.push({
      id: "live-dns-caa",
      category: "DNS & Domain Posture",
      severity: "INFO",
      title: "No CAA DNS Record Declared",
      description: `No Certification Authority Authorization (CAA) record was found on ${hostname}.`,
      impact: "Any public certificate authority can issue certificates for this domain unless restricted.",
      remediation: "Publish a DNS CAA record pinning your authorized Certificate Authority.",
      remediationSnippet: `${hostname}. IN CAA 0 issue "letsencrypt.org"`,
      evidence: `CAA lookup on ${hostname} returned empty`,
      references: ["RFC 8659"],
    });
  }

  // 5. Technology / Header Disclosure & CORS
  let configPassed = 1;
  let configFailed = 0;
  if (headersMap["x-powered-by"]) {
    configFailed++;
    findings.push({
      id: "live-cfg-xpoweredby",
      category: "Technology Exposure",
      severity: "LOW",
      title: "X-Powered-By Header Discloses Stack Information",
      description: `Server returned X-Powered-By: ${headersMap["x-powered-by"]}.`,
      impact: "Exposes exact runtime technology to automated scanners.",
      remediation: "Disable X-Powered-By in your web framework or reverse proxy.",
      evidence: `X-Powered-By: ${headersMap["x-powered-by"]}`,
      references: ["OWASP Information Exposure"],
    });
  }

  if (headersMap["access-control-allow-origin"] === "*") {
    configFailed++;
    findings.push({
      id: "live-cfg-cors-wildcard",
      category: "Security Configuration",
      severity: "INFO",
      title: "Wildcard CORS Policy (Access-Control-Allow-Origin: *)",
      description: "The endpoint permits cross-origin reads from any origin.",
      impact: "Acceptable only for strictly public unauthenticated resources.",
      remediation: "Ensure no user-specific or sensitive data is exposed on wildcard CORS routes.",
      evidence: "Access-Control-Allow-Origin: *",
      references: ["OWASP CORS Guidance"],
    });
  }

  // Scoring calculation
  const headerScore = Math.max(
    10,
    Math.round((headerPassed / Math.max(1, headerPassed + headerFailed)) * 100)
  );
  const sslScore = Math.max(
    10,
    Math.round((sslPassed / Math.max(1, sslPassed + sslFailed)) * 100)
  );
  const cookieScore = Math.max(
    20,
    Math.round((cookiePassed / Math.max(1, cookiePassed + cookieFailed)) * 100)
  );
  const dnsScore = Math.max(
    25,
    Math.round((dnsPassed / Math.max(1, dnsPassed + dnsFailed)) * 100)
  );
  const configScore = Math.max(
    40,
    Math.round((configPassed / Math.max(1, configPassed + configFailed)) * 100)
  );

  const weightedScore = Math.round(
    headerScore * 0.32 +
      sslScore * 0.30 +
      cookieScore * 0.16 +
      dnsScore * 0.12 +
      configScore * 0.10
  );

  const categories: Record<string, CategoryScore> = {
    "HTTP Security Headers": {
      name: "HTTP Security Headers",
      score: headerScore,
      grade: scoreToGrade(headerScore),
      passed: headerPassed,
      failed: headerFailed,
      findings: findings.filter((f) => f.category === "HTTP Security Headers"),
    },
    "SSL / TLS Encryption": {
      name: "SSL / TLS Encryption",
      score: sslScore,
      grade: scoreToGrade(sslScore),
      passed: sslPassed,
      failed: sslFailed,
      findings: findings.filter((f) => f.category === "SSL / TLS Encryption"),
    },
    "Cookie Security": {
      name: "Cookie Security",
      score: cookieScore,
      grade: scoreToGrade(cookieScore),
      passed: cookiePassed,
      failed: cookieFailed,
      findings: findings.filter((f) => f.category === "Cookie Security"),
    },
    "DNS & Domain Posture": {
      name: "DNS & Domain Posture",
      score: dnsScore,
      grade: scoreToGrade(dnsScore),
      passed: dnsPassed,
      failed: dnsFailed,
      findings: findings.filter((f) => f.category === "DNS & Domain Posture"),
    },
    "Security Configuration": {
      name: "Security Configuration",
      score: configScore,
      grade: scoreToGrade(configScore),
      passed: configPassed,
      failed: configFailed,
      findings: findings.filter(
        (f) => f.category === "Security Configuration" || f.category === "Technology Exposure"
      ),
    },
  };

  const totalChecks =
    headerPassed +
    headerFailed +
    sslPassed +
    sslFailed +
    cookiePassed +
    cookieFailed +
    dnsPassed +
    dnsFailed +
    configPassed +
    configFailed;

  const passedChecks = headerPassed + sslPassed + cookiePassed + dnsPassed + configPassed;

  return {
    scan_id: `live-${Date.now().toString(36)}`,
    target_url: rawUrl,
    normalized_url: response.url || normalizedUrl,
    domain: hostname,
    ip_address: resolvedIp,
    timestamp: new Date().toISOString(),
    duration_ms: Date.now() - start,
    overall_score: weightedScore,
    overall_grade: scoreToGrade(weightedScore),
    risk_classification: scoreToRisk(weightedScore),
    scan_mode: "live",
    http_status: response.status,
    https_enforced: finalHttps,
    summary: {
      total_checks: totalChecks,
      passed_checks: passedChecks,
      failed_checks: totalChecks - passedChecks,
      critical_count: findings.filter((f) => f.severity === "CRITICAL").length,
      high_count: findings.filter((f) => f.severity === "HIGH").length,
      medium_count: findings.filter((f) => f.severity === "MEDIUM").length,
      low_count: findings.filter((f) => f.severity === "LOW").length,
      info_count: findings.filter((f) => f.severity === "INFO").length,
    },
    categories,
    findings,
    ssl_details: sslDetails,
    dns_details: dnsInfo,
    headers_detected: headersMap,
    missing_headers: missingHeaders,
    cookies_detected: cookies,
    technologies,
  };
}
