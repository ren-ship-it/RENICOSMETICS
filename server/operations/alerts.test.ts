import { describe, expect, it } from "vitest";
import { deriveOperationsAlerts } from "./alerts";

const quietMetrics = {
  paidOrdersAwaitingPick: 0,
  overdueProcessingOrders: 0,
  shippedWithoutTracking: 0,
  outOfStockProducts: 0,
  lowStockProducts: 0,
  unreadSupportOverdue: 0,
  pendingReturnsOverdue: 0,
};

describe("deriveOperationsAlerts", () => {
  it("keeps normal operations quiet", () => {
    expect(deriveOperationsAlerts(quietMetrics)).toEqual([]);
  });

  it("raises a critical inventory alert when a product is out of stock", () => {
    const alerts = deriveOperationsAlerts({ ...quietMetrics, outOfStockProducts: 1 });
    expect(alerts).toContainEqual(expect.objectContaining({
      fingerprint: "inventory-out-of-stock",
      severity: "critical",
      actionHref: "/admin/products",
    }));
  });

  it("keeps support and returns distinct so the right queue owns the work", () => {
    const alerts = deriveOperationsAlerts({ ...quietMetrics, unreadSupportOverdue: 2, pendingReturnsOverdue: 1 });
    expect(alerts.map(alert => alert.category)).toEqual(expect.arrayContaining(["support", "returns"]));
  });

  it("does not create a noisy pick-queue alert until ten paid orders are waiting", () => {
    expect(deriveOperationsAlerts({ ...quietMetrics, paidOrdersAwaitingPick: 9 })
      .some(alert => alert.fingerprint === "orders-pick-queue-heavy")).toBe(false);
    expect(deriveOperationsAlerts({ ...quietMetrics, paidOrdersAwaitingPick: 10 })
      .some(alert => alert.fingerprint === "orders-pick-queue-heavy")).toBe(true);
  });
});
