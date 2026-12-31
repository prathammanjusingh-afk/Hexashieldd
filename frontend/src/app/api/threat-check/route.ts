import { NextRequest, NextResponse } from "next/server";
import dns from "dns/promises";
import { validateTargetUrl } from "@/lib/url-validation";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/client-ip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawDomain = typeof body?.domain === "string" ? body.domain : "";
    const validation = validateTargetUrl(rawDomain);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error || "Invalid domain" }, { status: 400 });
    }

    const clientIp = getClientIp(req);
    const rl = checkRateLimit("threatCheck", clientIp, RATE_LIMITS.threatCheck);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds} seconds.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const { hostname } = validation;

    if (hostname.endsWith(".demo") || hostname.endsWith(".invalid")) {
      return NextResponse.json({
        reputation: {
          domain: hostname,
          source: "Simulated Sample Reputation",
          status: hostname.includes("threat") ? "Suspicious" : "Clean Baseline",
          aRecords: ["198.51.100.42"],
          mxRecords: [`mail.${hostname}`],
          spfConfigured: true,
          dmarcConfigured: !hostname.includes("threat"),
          notes: "Simulated reputation record for demonstration.",
        },
      });
    }

    const [aRes, mxRes, txtRes, dmarcRes] = await Promise.allSettled([
      dns.resolve4(hostname),
      dns.resolveMx(hostname),
      dns.resolveTxt(hostname),
      dns.resolveTxt(`_dmarc.${hostname}`),
    ]);

    const aRecords = aRes.status === "fulfilled" ? aRes.value : [];
    const mxRecords =
      mxRes.status === "fulfilled" ? mxRes.value.map((m) => m.exchange) : [];
    const txt =
      txtRes.status === "fulfilled" ? txtRes.value.map((p) => p.join("")) : [];
    const dmarcTxt =
      dmarcRes.status === "fulfilled" ? dmarcRes.value.map((p) => p.join("")) : [];

    const spfConfigured = txt.some((t) => t.toLowerCase().includes("v=spf1"));
    const dmarcConfigured = dmarcTxt.some((t) => t.toLowerCase().includes("v=dmarc1"));

    return NextResponse.json({
      reputation: {
        domain: hostname,
        source: "Live DNS Telemetry",
        status: aRecords.length > 0 ? "Resolvable Public Domain" : "Unresolved",
        aRecords,
        mxRecords,
        spfConfigured,
        dmarcConfigured,
        notes:
          dmarcConfigured && spfConfigured
            ? "Domain publishes both SPF and DMARC anti-spoofing records."
            : "Domain is missing SPF and/or DMARC anti-spoofing enforcement.",
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lookup failed" },
      { status: 500 }
    );
  }
}
