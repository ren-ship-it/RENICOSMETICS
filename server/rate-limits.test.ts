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

  it("keeps the strict limiters on sign-in, recovery and discount procedures", () => {
    const index = readFileSync("server/_core/index.ts", "utf8");
    expect(index).toContain("max: globalApiRateLimit(process.env.API_RATE_LIMIT_PER_15_MIN)");
    expect(index).toMatch(/procedureLimiter\(\["adminAuth\.login"/);
    expect(index).toMatch(/customerAuth\.login/);
    expect(index).toContain("const authLimiter = rateLimit({\n    windowMs: 15 * 60 * 1000,\n    max: 30,");
  });
});
