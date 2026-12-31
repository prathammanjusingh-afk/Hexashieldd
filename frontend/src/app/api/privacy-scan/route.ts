import { NextRequest, NextResponse } from "next/server";
import { runPrivacyScan } from "@/lib/privacy-engine";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/client-ip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url : "";
    if (!url.trim()) {
      return NextResponse.json({ error: "A target URL is required." }, { status: 400 });
    }

    const clientIp = getClientIp(req);
    const rl = checkRateLimit("privacyScan", clientIp, RATE_LIMITS.privacyScan);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds} seconds.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const result = await runPrivacyScan(url);
    return NextResponse.json({ result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Privacy scan failed.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
