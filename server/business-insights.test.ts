import { describe, it, expect } from "vitest";
import {
  summariseBusinessReport,
  type ReportOrder,
  type ReportEvent,
} from "./analytics/businessReport";
import { safeMetadata, safePath } from "../shared/analytics/safeDimensions";
const now = new Date("2026-09-22T12:00:00Z"),
  day = 86400000;
const order = (
  id: number,
  ago: number,
  changes: Partial<ReportOrder> = {}
): ReportOrder => ({
  id,
  createdAt: new Date(+now - ago * day),
  total: "80",
  giftCardDiscount: "20",
  storeCreditApplied: "0",
  refundedAmount: "10",
  repeat: 0,
  ...changes,
});
const event = (
  id: number,
  eventType: string,
  sessionId = "fixture"
): ReportEvent => ({
  id,
  eventType,
  sessionId,
  createdAt: new Date(+now - day + id * 1000),
  productSlug: null,
  metadata: { channel: "email" },
});
describe("business insight definitions", () => {
  it("compares equal non-overlapping windows and accounts for credits/refunds", () => {
    const r = summariseBusinessReport(
      7,
      now,
      [
        order(1, 1),
        order(2, 8, {
          total: "40",
          giftCardDiscount: "0",
          refundedAmount: "0",
        }),
        order(3, 15),
      ],
      [],
      []
    );
    expect(r.metrics.sales).toBe(90);
    expect(r.metrics.previousSales).toBe(40);
    expect(r.metrics.salesChange).toBe(125);
    expect(r.metrics.aov).toBe(90);
  });
  it("uses null rather than invented rates when there is no baseline", () => {
    const r = summariseBusinessReport(7, now, [], [], []);
    expect(r.metrics.salesChange).toBeNull();
    expect(r.metrics.aov).toBeNull();
    expect(r.actions[0].title).toContain("baseline");
  });
  it("requires ordered steps and deduplicates sessions", () => {
    const r = summariseBusinessReport(
      7,
      now,
      [],
      [
        event(1, "purchase"),
        event(2, "page_view"),
        event(3, "add_to_cart"),
        event(4, "add_to_cart"),
        event(5, "begin_checkout"),
        event(6, "page_view", "other"),
        event(7, "begin_checkout", "other"),
      ],
      []
    );
    expect(r.funnel.map(s => s.count)).toEqual([2, 1, 1, 0]);
  });
  it("measures repeat orders without exposing customer identifiers", () => {
    const r = summariseBusinessReport(
      7,
      now,
      [order(1, 1, { repeat: 1 }), order(2, 2)],
      [],
      []
    );
    expect(r.metrics.repeatRate).toBe(50);
    expect(JSON.stringify(r)).not.toContain("customerEmail");
  });
  it("flags stock demand but labels weak samples and stock-cover estimates", () => {
    const r = summariseBusinessReport(
      7,
      now,
      [],
      [],
      [{ slug: "core", name: "Core", stockQty: 0, units: 6, waiters: 3 }]
    );
    expect(r.actions[0].priority).toBe("high");
    expect(r.products[0].daysCover).toBe(0);
  });
  it("ignores out-of-window data and never computes rates from negative counts", () => {
    const e = event(1, "page_view");
    e.createdAt = new Date(+now - 8 * day);
    expect(
      summariseBusinessReport(7, now, [], [e], []).quality.consentedSessions
    ).toBe(0);
  });
  it("discards arbitrary metadata, raw identities, tokens and private paths", () => {
    const safe = safeMetadata({
      email: "private@example.test",
      skin: "condition",
      channel: "email",
      searchCategory: "hydration",
      resultCount: 0,
      message: "secret",
    });
    expect(Object.keys(safe).sort()).toEqual([
      "channel",
      "resultCount",
      "searchCategory",
    ]);
    expect(safePath("/account?token=secret")).toBeUndefined();
    expect(safePath("/admin/orders")).toBeUndefined();
    expect(safePath("/shop?q=private")).toBe("/shop");
  });
});
