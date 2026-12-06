import { NextRequest, NextResponse } from "next/server";
import { runPrivacyScan } from "@/lib/privacy-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url : "";
    if (!url.trim()) {
      return NextResponse.json({ error: "A target URL is required." }, { status: 400 });
    }
    const result = await runPrivacyScan(url);
    return NextResponse.json({ result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Privacy scan failed.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
