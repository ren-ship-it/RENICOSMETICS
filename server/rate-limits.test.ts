import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { globalApiRateLimit } from "./_core/rateLimits";

describe("global API rate limit", () => {
  it("defaults to a storefront-safe ceiling and stays within bounds", () => {
    expect(globalApiRateLimit(undefined)).toBe(1500);
    expect(globalApiRateLimit("")).toBe(1500);
    expect(globalApiRateLimit("abc")).toBe(1500);
    expect(globalApiRateLimit("50")).toBe(200);
    expect(globalApiRateLimit("3000")).toBe(3000);
    expect(globalApiRateLimit("999999")).toBe(20000);
  });

  it("installs the shared limiter module (behaviour is proven in rate-limit-architecture.test.ts)", () => {
    // Round 4 moved the limiters out of index.ts so they can be exercised with
    // synthetic traffic; this source check now guards that the server uses them.
    const index = readFileSync("server/_core/index.ts", "utf8");
    expect(index).toContain("installApiRateLimits(app, rateLimitOptionsFromEnv(process.env));");
    const limits = readFileSync("server/_core/rateLimits.ts", "utf8");
    expect(limits).toMatch(/procedureLimiter\(\["adminAuth\.login"/);
    expect(limits).toMatch(/customerAuth\.login/);
    expect(limits).toContain('const authLimiter = strict(15 * 60 * 1000, 30,');
  });
});
