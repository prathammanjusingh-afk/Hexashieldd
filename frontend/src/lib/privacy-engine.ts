import dns from "dns/promises";
import net from "net";
import { validateTargetUrl } from "./url-validation";

/* ------------------------------------------------------------------ */
/* Passive privacy observation engine                                  */
/*                                                                      */
/* Fetches a single public page server-side and reports ONLY what was  */
/* actually observed in the response: Set-Cookie headers, third-party  */
/* resource URLs in the markup, form field names, and privacy-policy   */
/* probe results. It cannot observe JS-rendered network calls,        */
/* fingerprinting behaviour, or post-load requests — those are listed  */
/* in `notes` as coverage limitations.                                 */
/* ------------------------------------------------------------------ */

export interface PrivacyCookie {
  name: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: string | null;
  maxAgeSeconds: number | null;
  session: boolean;
  firstParty: boolean;
  raw: string;
}

export interface ThirdPartyRef {
  domain: string;
  kind: "script" | "stylesheet" | "image" | "iframe" | "other";
  tracker: boolean;
  vendor: string | null;
}

export interface FormField {
  name: string;
  type: string;
}

export interface DetectedForm {
  action: string | null;
  method: string;
  fields: FormField[];
}

export interface PolicyProbe {
  path: string;
  status: "found" | "missing" | "error";
  httpStatus?: number;
}

export interface PrivacyScanResult {
  url: string;
  finalUrl: string;
  fetchedAt: string;
  ok: boolean;
  httpStatus: number | null;
  error: string | null;
  cookies: PrivacyCookie[];
  thirdParties: ThirdPartyRef[];
  trackers: { vendor: string; domains: string[] }[];
  forms: DetectedForm[];
  policyProbes: PolicyProbe[];
  cookieBanner: { detected: boolean; vendor: string | null };
  notes: string[];
}

const TRACKER_VENDORS: [RegExp, string][] = [
  [/google-analytics\.com|googletagmanager\.com|analytics\.google\.com|gtag\//i, "Google Analytics/Tag Manager"],
  [/doubleclick\.net|googleadservices\.com|googlesyndication\.com/i, "Google Advertising"],
  [/facebook\.net|connect\.facebook\.com|facebook\.com\/tr/i, "Meta Pixel"],
  [/hotjar\.com|static\.hotjar\.com/i, "Hotjar"],
  [/segment\.(com|io)|cdn\.segment/i, "Segment"],
  [/mixpanel\.com/i, "Mixpanel"],
  [/amplitude\.com/i, "Amplitude"],
  [/clarity\.ms/i, "Microsoft Clarity"],
  [/fullstory\.com/i, "FullStory"],
  [/hs-scripts\.com|hs-analytics\.net|hubspot/i, "HubSpot"],
  [/linkedin\.com\/px|snap\.licdn\.com|px\.ads\.linkedin/i, "LinkedIn Insight"],
  [/static\.ads-twitter\.com|analytics\.twitter\.com/i, "X (Twitter) Pixel"],
  [/analytics\.tiktok\.com/i, "TikTok Pixel"],
  [/ct\.pinterest\.com|s\.pinimg\.com/i, "Pinterest Tag"],
  [/bat\.bing\.com/i, "Microsoft Advertising"],
  [/criteo\.(com|net)/i, "Criteo"],
  [/taboola\.com|trc\.taboola/i, "Taboola"],
  [/outbrain\.com|widgets\.outbrain/i, "Outbrain"],
  [/onesignal\.com/i, "OneSignal"],
  [/intercom\.io|intercomcdn/i, "Intercom"],
  [/gstatic\.com\/recaptcha|google\.com\/recaptcha/i, "Google reCAPTCHA"],
  [/newrelic\.com|nr-data\.net/i, "New Relic"],
  [/sentry\.io|ingest\.sentry/i, "Sentry"],
  [/cloudflareinsights\.com|static\.cloudflareinsights/i, "Cloudflare Insights"],
];

const BANNER_VENDORS: [RegExp, string][] = [
  [/onetrust|optanon/i, "OneTrust"],
  [/cookiebot|usercentrics/i, "Cookiebot/Usercentrics"],
  [/didomi/i, "Didomi"],
  [/quantcast|quantserve/i, "Quantcast Choice"],
  [/cookieyes/i, "CookieYes"],
  [/trustarc|truste/i, "TrustArc"],
];

const POLICY_PATHS = [
  "/privacy",
  "/privacy-policy",
  "/legal/privacy",
  "/legal/privacy-policy",
  "/policies/privacy",
];

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 8000;
const MAX_HTML_BYTES = 512 * 1024;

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

async function assertPublicHost(url: string): Promise<string | null> {
  try {
    const hostname = new URL(url).hostname;
    const { address } = await dns.lookup(hostname);
    if (isPrivateIp(address)) {
      return `Resolved to a private/internal address (${address}) — blocked.`;
    }
    return null;
  } catch {
    return "DNS resolution failed for this host.";
  }
}

async function fetchWithRedirects(
  startUrl: string
): Promise<{ res: Response; finalUrl: string } | { error: string }> {
  let url = startUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const blocked = await assertPublicHost(url);
    if (blocked) return { error: blocked };
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: {
          "user-agent":
            "HexaShieldPrivacyBot/1.0 (+passive privacy observation; single GET)",
          accept: "text/html,application/xhtml+xml",
        },
      });
    } catch (e) {
      clearTimeout(t);
      return {
        error:
          e instanceof Error && e.name === "AbortError"
            ? "Request timed out."
            : "Network request failed.",
      };
    }
    clearTimeout(t);

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { error: `Redirect (${res.status}) without Location header.` };
      try {
        url = new URL(loc, url).toString();
      } catch {
        return { error: "Malformed redirect target." };
      }
      const v = validateTargetUrl(url);
      if (!v.valid) return { error: `Redirect blocked: ${v.error}` };
      continue;
    }
    return { res, finalUrl: url };
  }
  return { error: "Too many redirects." };
}

function parseCookies(headers: Headers, pageHost: string): PrivacyCookie[] {
  const setCookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [];
  const list = setCookies.length
    ? setCookies
    : (headers.get("set-cookie") || "").split(/,(?=[^;]+=)/);
  const out: PrivacyCookie[] = [];
  for (const c of list) {
    const first = c.split(";")[0];
    const eq = first.indexOf("=");
    if (eq <= 0) continue;
    const name = first.slice(0, eq).trim();
    if (!name) continue;
    const attrs = c.toLowerCase();
    const maxAgeMatch = /max-age=(\d+)/.exec(attrs);
    const cookieDomain =
      /domain=([^;\s]+)/.exec(attrs)?.[1]?.trim().toLowerCase() ?? null;
    const domainCore = cookieDomain ? cookieDomain.replace(/^\./, "") : null;
    out.push({
      name,
      secure: /;\s*secure/.test(attrs) || attrs.endsWith("secure"),
      httpOnly: /;\s*httponly/.test(attrs) || attrs.endsWith("httponly"),
      sameSite: /;\s*samesite=(\w+)/.exec(attrs)?.[1] ?? null,
      maxAgeSeconds: maxAgeMatch ? Number(maxAgeMatch[1]) : null,
      session: !maxAgeMatch && !/expires=/i.test(c),
      firstParty:
        !domainCore ||
        pageHost === domainCore ||
        pageHost.endsWith("." + domainCore) ||
        domainCore.endsWith("." + pageHost),
      raw: c.trim().slice(0, 300),
    });
  }
  return out;
}

function vendorFor(domain: string): string | null {
  for (const [re, name] of TRACKER_VENDORS) {
    if (re.test(domain)) return name;
  }
  return null;
}

function attr(tag: string, name: string): string | null {
  return new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(tag)?.[1] ?? null;
}

function extractThirdParties(html: string, pageHost: string): ThirdPartyRef[] {
  const seen = new Map<string, ThirdPartyRef>();
  const add = (raw: string | null | undefined, kind: ThirdPartyRef["kind"]) => {
    if (!raw) return;
    let host: string;
    try {
      host = new URL(raw, "https://" + pageHost).hostname.toLowerCase();
    } catch {
      return;
    }
    if (!host) return;
    if (
      host === pageHost ||
      host.endsWith("." + pageHost) ||
      pageHost.endsWith("." + host)
    )
      return;
    if (seen.has(host)) return;
    const vendor = vendorFor(host);
    seen.set(host, { domain: host, kind, tracker: !!vendor, vendor });
  };

  for (const m of Array.from(html.matchAll(/<script\b[^>]*>/gi))) {
    add(attr(m[0], "src"), "script");
  }
  for (const m of Array.from(html.matchAll(/<link\b[^>]*>/gi))) {
    const tag = m[0];
    if (/rel\s*=\s*["'][^"']*stylesheet/i.test(tag)) add(attr(tag, "href"), "stylesheet");
  }
  for (const m of Array.from(html.matchAll(/<img\b[^>]*>/gi))) {
    add(attr(m[0], "src"), "image");
  }
  for (const m of Array.from(html.matchAll(/<iframe\b[^>]*>/gi))) {
    add(attr(m[0], "src"), "iframe");
  }
  for (const m of Array.from(html.matchAll(/<form\b[^>]*>/gi))) {
    const a = attr(m[0], "action");
    if (a) {
      try {
        const h = new URL(a, "https://" + pageHost).hostname.toLowerCase();
        if (h !== pageHost && !h.endsWith("." + pageHost)) add(a, "other");
      } catch {
        /* ignore */
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.domain.localeCompare(b.domain));
}

function extractForms(html: string): DetectedForm[] {
  const forms: DetectedForm[] = [];
  for (const m of Array.from(html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi))) {
    const block = m[0];
    const openTag = block.slice(0, block.indexOf(">") + 1);
    const fields: FormField[] = [];
    for (const im of Array.from(block.matchAll(/<input\b[^>]*>/gi))) {
      const tag = im[0];
      const name = attr(tag, "name");
      if (!name) continue;
      const type = (attr(tag, "type") ?? "text").toLowerCase();
      if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
      fields.push({ name, type });
    }
    for (const sm of Array.from(block.matchAll(/<select\b[^>]*>/gi))) {
      const name = attr(sm[0], "name");
      if (name) fields.push({ name, type: "select" });
    }
    if (fields.length) {
      forms.push({
        action: attr(openTag, "action"),
        method: (attr(openTag, "method") || "get").toLowerCase(),
        fields,
      });
    }
  }
  return forms.slice(0, 10);
}

function detectBanner(html: string): { detected: boolean; vendor: string | null } {
  const lower = html.slice(0, 400_000).toLowerCase();
  for (const [re, name] of BANNER_VENDORS) {
    if (re.test(lower)) return { detected: true, vendor: name };
  }
  if (
    /cookie\s*(consent|notice|banner|policy)|consent\s*(banner|manager)|we use cookies/i.test(
      lower
    )
  ) {
    return { detected: true, vendor: null };
  }
  return { detected: false, vendor: null };
}

async function probePolicyPaths(origin: string): Promise<PolicyProbe[]> {
  const out: PolicyProbe[] = [];
  for (const path of POLICY_PATHS) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(origin + path, {
        method: "GET",
        redirect: "follow",
        signal: ctrl.signal,
        headers: { "user-agent": "HexaShieldPrivacyBot/1.0", range: "bytes=0-2047" },
      });
      clearTimeout(t);
      const body = res.ok ? (await res.text()).slice(0, 100_000) : "";
      const looksLikePolicy =
        res.ok &&
        /privacy|personal data|gdpr|ccpa|data protection/i.test(body);
      out.push({
        path,
        status: looksLikePolicy ? "found" : res.ok ? "error" : "missing",
        httpStatus: res.status,
      });
      if (out.some((p) => p.status === "found")) break;
    } catch {
      out.push({ path, status: "error" });
    }
  }
  return out;
}

export async function runPrivacyScan(rawUrl: string): Promise<PrivacyScanResult> {
  const base: PrivacyScanResult = {
    url: rawUrl,
    finalUrl: rawUrl,
    fetchedAt: new Date().toISOString(),
    ok: false,
    httpStatus: null,
    error: null,
    cookies: [],
    thirdParties: [],
    trackers: [],
    forms: [],
    policyProbes: [],
    cookieBanner: { detected: false, vendor: null },
    notes: [
      "Only the initial HTML document and response headers were observed.",
      "JavaScript-rendered requests, post-load tracking pixels, and fingerprinting behaviour are not observable in this mode.",
      "Form fields indicate potential data collection — actual submission behaviour was not tested.",
    ],
  };

  const v = validateTargetUrl(rawUrl);
  if (!v.valid) return { ...base, error: v.error || "Invalid URL." };

  const fetched = await fetchWithRedirects(v.normalizedUrl);
  if ("error" in fetched) return { ...base, error: fetched.error };

  const { res, finalUrl } = fetched;
  base.finalUrl = finalUrl;
  base.httpStatus = res.status;

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    base.error = `Target responded with HTTP ${res.status}.`;
    base.cookies = parseCookies(res.headers, new URL(finalUrl).hostname);
    return base;
  }
  if (!/text\/html|application\/xhtml/i.test(contentType)) {
    base.error = `Non-HTML response (${contentType || "unknown"}) — privacy markup analysis requires an HTML page.`;
    base.cookies = parseCookies(res.headers, new URL(finalUrl).hostname);
    return base;
  }

  const html = (await res.text()).slice(0, MAX_HTML_BYTES);
  const pageHost = new URL(finalUrl).hostname.toLowerCase();

  base.cookies = parseCookies(res.headers, pageHost);
  base.thirdParties = extractThirdParties(html, pageHost);
  base.forms = extractForms(html);
  base.cookieBanner = detectBanner(html);

  const trackerMap = new Map<string, Set<string>>();
  for (const tp of base.thirdParties) {
    if (tp.tracker && tp.vendor) {
      const s = trackerMap.get(tp.vendor) ?? new Set<string>();
      s.add(tp.domain);
      trackerMap.set(tp.vendor, s);
    }
  }
  base.trackers = Array.from(trackerMap.entries()).map(([vendor, domains]) => ({
    vendor,
    domains: Array.from(domains),
  }));

  try {
    const origin = new URL(finalUrl).origin;
    base.policyProbes = await probePolicyPaths(origin);
  } catch {
    base.policyProbes = POLICY_PATHS.map((path) => ({
      path,
      status: "error" as const,
    }));
  }

  base.ok = true;
  return base;
}
