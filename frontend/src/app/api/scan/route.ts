import { NextRequest, NextResponse } from "next/server";
import { buildSimulatedScan } from "@/lib/scanner-engine";
import { validateTargetUrl } from "@/lib/url-validation";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/client-ip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url : "";
    const mode = body?.mode === "simulated" ? "simulated" : "live";
    const authorized = body?.authorized !== false;

    if (!authorized) {
      return NextResponse.json(
        { error: "Authorized non-invasive scan confirmation is required." },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(req);
    const rl = checkRateLimit("scan", clientIp);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds} seconds.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const validation = validateTargetUrl(url);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error || "Invalid target URL." },
        { status: 400 }
      );
    }

    if (mode === "simulated") {
      const sim = buildSimulatedScan(url);
      return NextResponse.json({ result: sim });
    }

    // Proxy to FastAPI
    const fastapiBase = process.env.FASTAPI_BASE_URL || "http://127.0.0.1:8000";

    const response = await fetch(`${fastapiBase}/api/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // FastAPI honors X-Forwarded-For only from trusted proxy peers.
        "X-Forwarded-For": clientIp,
      },
      body: JSON.stringify({
        url: url,
        authorized_confirmation: authorized,
        timeout_ms: typeof body?.timeoutMs === "number" ? body.timeoutMs : 8000,
        include_dns: body?.includeDns !== false,
        include_cookies: body?.includeCookies !== false,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      // Propagate Retry-After so clients can honor backend backoff (429/503).
      const retryAfter = response.headers.get("retry-after");
      return NextResponse.json(
        { error: errorData.detail || "Scan execution failed on backend." },
        {
          status: response.status,
          headers: retryAfter ? { "Retry-After": retryAfter } : undefined,
        }
      );
    }

    const result = await response.json();
    return NextResponse.json({ result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Scan execution failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
