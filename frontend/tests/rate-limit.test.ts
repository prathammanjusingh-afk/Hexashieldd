import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TokenBucketRateLimiter,
  checkRateLimit,
  resetRateLimiters,
} from "../src/lib/rate-limit.ts";

test("burst allowed then rejected with retry-after", () => {
  const lim = new TokenBucketRateLimiter(60, 3);
  const now = 1_000_000;
  assert.equal(lim.allow("a", now).allowed, true);
  assert.equal(lim.allow("a", now).allowed, true);
  assert.equal(lim.allow("a", now).allowed, true);
  const d = lim.allow("a", now);
  assert.equal(d.allowed, false);
  assert.ok(d.retryAfterSeconds >= 1);
});

test("tokens refill over time", () => {
  const lim = new TokenBucketRateLimiter(60, 2); // 1 token/sec, cap 2
  const t0 = 2_000_000;
  lim.allow("a", t0);
  lim.allow("a", t0);
  assert.equal(lim.allow("a", t0).allowed, false);
  assert.equal(lim.allow("a", t0 + 2000).allowed, true);  // +2s -> +2 tokens
  assert.equal(lim.allow("a", t0 + 2000).allowed, true);
  assert.equal(lim.allow("a", t0 + 2000).allowed, false);
});

test("clients have independent buckets", () => {
  const lim = new TokenBucketRateLimiter(60, 1);
  const now = 3_000_000;
  assert.equal(lim.allow("ip-1", now).allowed, true);
  assert.equal(lim.allow("ip-1", now).allowed, false);
  assert.equal(lim.allow("ip-2", now).allowed, true);
});

test("checkRateLimit scopes are independent", () => {
  resetRateLimiters();
  const now = Date.now();
  // Exhaust the scan scope for one key
  for (let i = 0; i < 30; i++) checkRateLimit("scan", "1.2.3.4", 30);
  assert.equal(checkRateLimit("scan", "1.2.3.4", 30).allowed, false);
  // Different scope and different key still allowed
  assert.equal(checkRateLimit("threatCheck", "1.2.3.4", 30).allowed, true);
  assert.equal(checkRateLimit("scan", "5.6.7.8", 30).allowed, true);
  resetRateLimiters();
});

test("tracked keys stay bounded", () => {
  const lim = new TokenBucketRateLimiter(60, 1);
  for (let i = 0; i < 50; i++) lim.allow(`k${i}`, i);
  assert.ok(lim.trackedKeys <= 10_001);
});
