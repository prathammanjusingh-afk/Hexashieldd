import { NextRequest, NextResponse } from "next/server";
import { buildSimulatedScan, runLiveDefensiveScan } from "@/lib/scanner-engine";
import { validateTargetUrl } from "@/lib/url-validation";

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

    const result = await runLiveDefensiveScan(url, {
      timeoutMs: typeof body?.timeoutMs === "number" ? body.timeoutMs : 8000,
      includeDns: body?.includeDns !== false,
      includeCookies: body?.includeCookies !== false,
    });

    return NextResponse.json({ result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Scan execution failed.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
