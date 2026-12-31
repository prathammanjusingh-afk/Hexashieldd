import { test } from "node:test";
import assert from "node:assert/strict";
import { getClientIp } from "../src/lib/client-ip.ts";

function fakeReq({ xff, realIp, ip }: { xff?: string; realIp?: string; ip?: string }) {
  const headers = new Map<string, string>();
  if (xff) headers.set("x-forwarded-for", xff);
  if (realIp) headers.set("x-real-ip", realIp);
  return {
    headers: { get: (k: string) => headers.get(k.toLowerCase()) ?? null },
    ip,
  } as unknown as Parameters<typeof getClientIp>[0];
}

test("proxy headers ignored unless TRUST_PROXY_HEADERS enabled", () => {
  delete process.env.TRUST_PROXY_HEADERS;
  const req = fakeReq({ xff: "1.2.3.4", ip: "9.9.9.9" });
  assert.equal(getClientIp(req), "9.9.9.9");
});

test("rightmost XFF hop wins; leftmost spoof ignored", () => {
  process.env.TRUST_PROXY_HEADERS = "1";
  process.env.TRUST_PROXY_HOPS = "1";
  // Client spoofed leftmost entries; trusted proxy appended the real peer.
  const req = fakeReq({ xff: "6.6.6.6, 5.5.5.5, 7.7.7.7", ip: "10.0.0.1" });
  assert.equal(getClientIp(req), "7.7.7.7");
  // Rotating the spoofed prefix must not change the resolved identity.
  const req2 = fakeReq({ xff: "1.1.1.1, 2.2.2.2, 7.7.7.7", ip: "10.0.0.1" });
  assert.equal(getClientIp(req2), "7.7.7.7");
  delete process.env.TRUST_PROXY_HEADERS;
  delete process.env.TRUST_PROXY_HOPS;
});

test("TRUST_PROXY_HOPS=2 selects second-from-right", () => {
  process.env.TRUST_PROXY_HEADERS = "true";
  process.env.TRUST_PROXY_HOPS = "2";
  const req = fakeReq({ xff: "9.9.9.9, 8.8.8.8, 7.7.7.7", ip: "10.0.0.1" });
  assert.equal(getClientIp(req), "8.8.8.8");
  delete process.env.TRUST_PROXY_HEADERS;
  delete process.env.TRUST_PROXY_HOPS;
});

test("short XFF chain falls back to x-real-ip then req.ip", () => {
  process.env.TRUST_PROXY_HEADERS = "1";
  process.env.TRUST_PROXY_HOPS = "3"; // more hops than entries
  const req = fakeReq({ xff: "1.2.3.4", realIp: "5.5.5.5", ip: "9.9.9.9" });
  assert.equal(getClientIp(req), "5.5.5.5");
  const req2 = fakeReq({ xff: "1.2.3.4", ip: "9.9.9.9" });
  assert.equal(getClientIp(req2), "9.9.9.9");
  delete process.env.TRUST_PROXY_HEADERS;
  delete process.env.TRUST_PROXY_HOPS;
});

test("falls back to shared local bucket when nothing available", () => {
  delete process.env.TRUST_PROXY_HEADERS;
  const req = fakeReq({});
  assert.equal(getClientIp(req), "local");
});
