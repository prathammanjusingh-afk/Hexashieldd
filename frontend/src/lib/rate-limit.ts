/**
 * Process-local token-bucket rate limiter for Next.js API routes.
 *
 * IMPORTANT: in-memory and per-process. On serverless/multi-instance
 * deployments each instance keeps independent counters — this is abuse
 * damping, not distributed rate limiting.
 */

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

interface Bucket {
  tokens: number;
  last: number;
}

const MAX_TRACKED_KEYS = 10_000;

export class TokenBucketRateLimiter {
  private readonly ratePerSecond: number;
  private readonly capacity: number;
  private readonly buckets = new Map<string, Bucket>();

  constructor(ratePerMinute: number, burst?: number) {
    this.ratePerSecond = ratePerMinute / 60;
    this.capacity = burst ?? ratePerMinute;
  }

  allow(key: string, now: number = Date.now()): RateLimitDecision {
    const entry = this.buckets.get(key) ?? { tokens: this.capacity, last: now };
    const elapsed = (now - entry.last) / 1000;
    const tokens = Math.min(this.capacity, entry.tokens + elapsed * this.ratePerSecond);

    if (tokens >= 1) {
      this.buckets.set(key, { tokens: tokens - 1, last: now });
      this.evictIfNeeded();
      return { allowed: true, retryAfterSeconds: 0 };
    }

    this.buckets.set(key, { tokens, last: now });
    this.evictIfNeeded();
    const retry = Math.max(1, Math.ceil((1 - tokens) / this.ratePerSecond));
    return { allowed: false, retryAfterSeconds: retry };
  }

  private evictIfNeeded() {
    if (this.buckets.size <= MAX_TRACKED_KEYS) return;
    // Drop the oldest-refreshed quarter of buckets.
    const entries = Array.from(this.buckets.entries()).sort((a, b) => a[1].last - b[1].last);
    const dropCount = Math.max(1, Math.floor(entries.length / 4));
    for (let i = 0; i < dropCount; i++) {
      this.buckets.delete(entries[i][0]);
    }
  }

  get trackedKeys(): number {
    return this.buckets.size;
  }
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Per-scope limits (requests/minute). Expensive fetches get tighter caps. */
export const RATE_LIMITS = {
  scan: envInt("RATE_LIMIT_SCAN_PER_MINUTE", 20),
  privacyScan: envInt("RATE_LIMIT_PRIVACY_PER_MINUTE", 20),
  threatCheck: envInt("RATE_LIMIT_THREAT_PER_MINUTE", 60),
} as const;

const limiters = new Map<string, TokenBucketRateLimiter>();

/**
 * Check a request against the limiter for ``scope``.
 * One shared limiter instance per scope keeps independent per-IP buckets.
 */
export function checkRateLimit(
  scope: keyof typeof RATE_LIMITS | string,
  clientKey: string,
  limitPerMinute?: number,
): RateLimitDecision {
  const limit = limitPerMinute ?? RATE_LIMITS[scope as keyof typeof RATE_LIMITS] ?? 60;
  let limiter = limiters.get(scope);
  if (!limiter) {
    limiter = new TokenBucketRateLimiter(limit);
    limiters.set(scope, limiter);
  }
  return limiter.allow(clientKey);
}

/** Test hook: clear all limiter state. */
export function resetRateLimiters() {
  limiters.clear();
}
