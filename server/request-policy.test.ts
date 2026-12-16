import { describe, expect, it } from "vitest";
import { TRPCClientError } from "@trpc/client";
import { httpStatusOf, isRateLimited, shouldRetryQuery, shouldShowRateLimitNotice, STOREFRONT_QUERY_DEFAULTS } from "../client/src/lib/requestPolicy";

// Browser request policy (client/src/lib/requestPolicy.ts), exercised in Node.
const withStatus = (status: number) => new TRPCClientError("Unable to transform response from server", { meta: { response: { status } } } as any);
const withTrpcData = (httpStatus: number) => Object.assign(new TRPCClientError("x"), { data: { httpStatus } });

describe("storefront request policy", () => {
  it("recognises the rate limiter's non-tRPC 429 body and tRPC-shaped errors", () => {
    expect(httpStatusOf(withStatus(429))).toBe(429);
    expect(isRateLimited(withStatus(429))).toBe(true);
    expect(httpStatusOf(withTrpcData(503))).toBe(503);
    expect(httpStatusOf(new Error("plain"))).toBeNull();
  });
  it("never retries 429 or other client errors, retries network/5xx at most twice", () => {
    expect(shouldRetryQuery(0, withStatus(429))).toBe(false);
    expect(shouldRetryQuery(0, withTrpcData(404))).toBe(false);
    expect(shouldRetryQuery(0, withTrpcData(503))).toBe(true);
    expect(shouldRetryQuery(1, new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetryQuery(2, new TypeError("Failed to fetch"))).toBe(false);
  });
  it("storefront avoids refetching unchanged public data on navigation and app switches", () => {
    expect(STOREFRONT_QUERY_DEFAULTS.staleTime).toBe(30_000);
    expect(STOREFRONT_QUERY_DEFAULTS.refetchOnWindowFocus).toBe(false);
  });
  it("shows at most one busy notice a minute", () => {
    const t = 10_000_000;
    expect(shouldShowRateLimitNotice(t)).toBe(true);
    expect(shouldShowRateLimitNotice(t + 1_000)).toBe(false);
    expect(shouldShowRateLimitNotice(t + 61_000)).toBe(true);
  });
});
