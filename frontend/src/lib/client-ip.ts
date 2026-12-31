import type { NextRequest } from "next/server";

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Resolve the client IP used for rate-limit keying.
 *
 * ``X-Forwarded-For`` is honored ONLY when ``TRUST_PROXY_HEADERS`` is
 * explicitly enabled (``1``/``true``) — i.e., when the deployment places a
 * trusted reverse proxy in front of this server. Within the header we pick
 * the entry ``TRUST_PROXY_HOPS`` positions from the right (default 1): the
 * value appended by the nearest trusted proxy, which reflects the peer it
 * actually observed. Leftmost entries are client-claimable and are ignored,
 * so spoofed XFF prefixes cannot rotate rate-limit buckets.
 *
 * If the chain is shorter than the configured hop count, or proxy trust is
 * disabled, we fall back to ``x-real-ip`` / ``req.ip`` / a shared bucket.
 */
export function getClientIp(req: NextRequest): string {
  const trustProxy = /^(1|true)$/i.test(process.env.TRUST_PROXY_HEADERS ?? "");
  if (trustProxy) {
    const hops = envInt("TRUST_PROXY_HOPS", 1);
    const xff = req.headers.get("x-forwarded-for");
    const entries = (xff ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (entries.length >= hops) {
      return entries[entries.length - hops].slice(0, 64);
    }
    const realIp = req.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp.slice(0, 64);
  }
  return req.ip ?? "local";
}
