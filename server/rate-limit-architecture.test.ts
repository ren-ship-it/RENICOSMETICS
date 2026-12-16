import { afterEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  process.env.JWT_SECRET = "local-test-only-rate-limit-32-character-key";
});
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { installApiRateLimits, rateLimitOptionsFromEnv, trustedProxyHops, type RateLimitOptions } from "./_core/rateLimits";
import { ADMIN_COOKIE_NAME, signAdminSession } from "./auth/adminSession";

/*
 * Synthetic traffic only. A loopback test client stands in for the Manus edge:
 * when the edge is modelled it appends the visitor's address as the right-most
 * X-Forwarded-For entry, exactly as a reverse proxy does. Anything a visitor
 * writes into the header arrives to the LEFT of that entry.
 */
let server: Server | null = null;
afterEach(() => new Promise<void>(resolve => (server ? server.close(() => resolve()) : resolve())));

async function start(options: RateLimitOptions, hops: number) {
  const app = express();
  app.set("trust proxy", hops);
  installApiRateLimits(app, options);
  app.use("/api", (_req, res) => res.json({ ok: true }));
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server!.once("listening", resolve));
  const base = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
  return async (path: string, init: { visitor?: string; forged?: string; cookie?: string; method?: string } = {}) => {
    const headers: Record<string, string> = {};
    // The edge appends the real visitor address; a forged value sits to its left.
    if (init.visitor) headers["x-forwarded-for"] = init.forged ? `${init.forged}, ${init.visitor}` : init.visitor;
    else if (init.forged) headers["x-forwarded-for"] = init.forged;
    if (init.cookie) headers.cookie = init.cookie;
    const res = await fetch(base + path, { method: init.method ?? "GET", headers });
    await res.arrayBuffer();
    return res.status;
  };
}

// The seven queries a storefront page load issues (measured in Round 3: 77 requests / 11 pages).
const PAGE = ["products.listPublic", "deliveryConfiguration.publicConfig", "bundlePolicy.get", "siteSettings.getAll", "faq.list", "reviews.summary", "content.navigation"];
async function loadPage(call: Awaited<ReturnType<typeof start>>, init: Parameters<Awaited<ReturnType<typeof start>>>[1] = {}) {
  const statuses = [];
  for (const p of PAGE) statuses.push(await call(`/api/trpc/${p}`, init));
  return statuses;
}

const LEGACY: RateLimitOptions = { globalMax: 200, staffMax: null };
const CURRENT = rateLimitOptionsFromEnv({});

describe("reproduction of the original 429 problem (legacy: 200 per 15 min, TRUST_PROXY_HOPS=0)", () => {
  it("a single visitor is blocked after about 28 page loads", async () => {
    const call = await start(LEGACY, 0);
    let pages = 0;
    for (; pages < 40; pages++) if ((await loadPage(call)).includes(429)) break;
    expect(pages).toBe(28); // 28 full pages = 196 requests; the 29th page crosses 200
  });

  it("behind an untrusted proxy every customer shares one bucket: the 29th page load site-wide fails", async () => {
    const call = await start(LEGACY, 0);
    const results: number[][] = [];
    // 10 different customers, 3 pages each, all reaching the app through the edge.
    for (let c = 0; c < 10; c++) for (let p = 0; p < 3; p++) results.push(await loadPage(call, { visitor: `203.0.113.${c + 1}` }));
    const failedPages = results.filter(r => r.includes(429)).length;
    expect(failedPages).toBe(2); // 30 page loads, 210 requests, one shared allowance of 200
  });
});

describe("current architecture", () => {
  it("defaults: 1500 per client, 3000 per signed-in staff member", () => {
    expect(CURRENT).toEqual({ globalMax: 1500, staffMax: 3000 });
    expect(trustedProxyHops(undefined)).toBe(0);
    expect(() => trustedProxyHops("6")).toThrow();
    expect(() => trustedProxyHops("1.5")).toThrow();
  });

  it("with the verified hop count each customer behind the edge has an independent allowance", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 1);
    const results: number[][] = [];
    for (let c = 0; c < 10; c++) for (let p = 0; p < 3; p++) results.push(await loadPage(call, { visitor: `203.0.113.${c + 1}` }));
    expect(results.flat().filter(s => s === 429)).toHaveLength(0);
  });

  it("forged X-Forwarded-For values cannot create new allowances (TRUST_PROXY_HOPS=1)", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 1);
    const statuses: number[] = [];
    for (let i = 0; i < 220; i++) statuses.push(await call("/api/trpc/products.listPublic", { visitor: "198.51.100.7", forged: `10.0.${i % 250}.${i % 200}` }));
    expect(statuses.indexOf(429)).toBe(200);
    // Another real visitor is unaffected.
    expect(await call("/api/trpc/products.listPublic", { visitor: "198.51.100.8" })).toBe(200);
  });

  it("forged X-Forwarded-For values are ignored entirely when no proxy is trusted (TRUST_PROXY_HOPS=0)", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 0);
    const statuses: number[] = [];
    for (let i = 0; i < 205; i++) statuses.push(await call("/api/trpc/products.listPublic", { forged: `10.1.${i % 250}.9` }));
    expect(statuses.indexOf(429)).toBe(200);
  });

  it("MISCONFIGURATION: trusting more hops than really exist lets a client pick its own address", async () => {
    // Documents why TRUST_PROXY_HOPS must equal the verified hop count.
    const call = await start({ globalMax: 200, staffMax: 3000 }, 2);
    const statuses: number[] = [];
    for (let i = 0; i < 250; i++) statuses.push(await call("/api/trpc/products.listPublic", { visitor: "198.51.100.9", forged: `10.2.${i % 250}.1` }));
    expect(statuses).not.toContain(429);
  });

  it("a signed-in staff member has a separate allowance from customers on the same address", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 1);
    const cookie = `${ADMIN_COOKIE_NAME}=${await signAdminSession(1, "fixture-credential")}`;
    const shared = "192.0.2.50"; // e.g. the owner's office or a carrier-grade NAT address
    for (let i = 0; i < 200; i++) await call("/api/trpc/products.listPublic", { visitor: shared });
    expect(await call("/api/trpc/products.listPublic", { visitor: shared })).toBe(429); // customers exhausted
    expect(await call("/api/trpc/orders.list", { visitor: shared, cookie })).toBe(200); // owner still works
  });

  it("staff polling does not consume the customers' allowance", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 1);
    const cookie = `${ADMIN_COOKIE_NAME}=${await signAdminSession(1, "fixture-credential")}`;
    for (let i = 0; i < 400; i++) await call("/api/trpc/operations.cockpit", { visitor: "192.0.2.60", cookie });
    expect(await call("/api/trpc/products.listPublic", { visitor: "192.0.2.60" })).toBe(200);
  });

  it("a forged or tampered admin cookie gets no staff allowance", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 1);
    const real = await signAdminSession(1, "fixture-credential");
    const tampered = real.slice(0, -4) + (real.endsWith("AAAA") ? "BBBB" : "AAAA");
    const statuses: number[] = [];
    for (let i = 0; i < 205; i++) statuses.push(await call("/api/trpc/products.listPublic", { visitor: "192.0.2.70", cookie: `${ADMIN_COOKIE_NAME}=${tampered}` }));
    expect(statuses.indexOf(429)).toBe(200);
  });
});

describe("strict limits are unchanged and cannot be bypassed", () => {
  it("sign-in: 30 per 15 minutes per client, even with forged headers or a valid staff session", async () => {
    const call = await start(CURRENT, 1);
    const cookie = `${ADMIN_COOKIE_NAME}=${await signAdminSession(1, "fixture-credential")}`;
    const statuses: number[] = [];
    for (let i = 0; i < 32; i++) statuses.push(await call("/api/trpc/adminAuth.login", { method: "POST", visitor: "198.51.100.20", forged: `10.3.0.${i}`, cookie }));
    expect(statuses.indexOf(429)).toBe(30);
  });

  it("customer sign-in, admin recovery and discount codes keep their limits", async () => {
    const call = await start(CURRENT, 1);
    const run = async (proc: string, n: number, visitor: string) => {
      const s: number[] = [];
      for (let i = 0; i < n; i++) s.push(await call(`/api/trpc/${proc}`, { method: "POST", visitor, forged: `10.4.0.${i}` }));
      return s.indexOf(429);
    };
    expect(await run("customerAuth.login", 32, "198.51.100.21")).toBe(30);
    expect(await run("adminAuth.requestPasswordReset", 7, "198.51.100.22")).toBe(5);
    expect(await run("discounts.validateCode", 12, "198.51.100.23")).toBe(10);
    expect(await run("messages.save", 7, "198.51.100.24")).toBe(5);
  });

  it("sensitive procedures cannot be hidden inside a batch", async () => {
    const call = await start(CURRENT, 1);
    expect(await call("/api/trpc/products.listPublic,customerAuth.login", { method: "POST", visitor: "198.51.100.25" })).toBe(400);
  });

  it("provider webhooks are not subject to the global limit", async () => {
    const call = await start({ globalMax: 200, staffMax: 3000 }, 1);
    for (let i = 0; i < 200; i++) await call("/api/trpc/products.listPublic", { visitor: "198.51.100.30" });
    expect(await call("/api/trpc/products.listPublic", { visitor: "198.51.100.30" })).toBe(429);
    for (const hook of ["/api/stripe/webhook", "/api/email/webhook", "/api/oauth/callback"]) expect(await call(hook, { method: "POST", visitor: "198.51.100.30" })).toBe(200);
  });
});
