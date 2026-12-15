import { afterEach, describe, expect, it } from "vitest";
import { ENV, sessionSecret } from "./_core/env";
import { aggregateItems, refundTotals, settledPayment } from "./commerce/rules";
const secret = ENV.cookieSecret;
afterEach(() => {
  ENV.cookieSecret = secret;
});
describe("Commerce security boundaries", () => {
  it("fails closed for missing or short session secrets", () => {
    for (const value of ["", "short"]) {
      ENV.cookieSecret = value;
      expect(() => sessionSecret()).toThrow(/RENI_SESSION_SECRET|JWT_SECRET/);
    }
    ENV.cookieSecret = "test-only-secret-with-at-least-32-bytes";
    expect(sessionSecret().length).toBeGreaterThanOrEqual(32);
  });
  it("rejects payment completion without settlement", () => {
    expect(settledPayment("unpaid", 100)).toBe(false);
    expect(settledPayment("no_payment_required", 100)).toBe(false);
    expect(settledPayment("no_payment_required", 0)).toBe(true);
    expect(settledPayment("paid", 100)).toBe(true);
  });
  it("aggregates duplicate SKUs before applying the quantity limit", () => {
    expect(() =>
      aggregateItems([
        { productSlug: "core", quantity: 6 },
        { productSlug: "core", quantity: 5 },
      ])
    ).toThrow();
  });
  it("rejects refunds exceeding the remaining total", () => {
    expect(() => refundTotals(10000, 9000, 1001)).toThrow();
    expect(refundTotals(10000, 9000, 1000).full).toBe(true);
  });
});
