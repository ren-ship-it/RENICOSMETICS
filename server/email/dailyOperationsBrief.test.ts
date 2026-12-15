import { describe, expect, it } from "vitest";
import { dailyFulfilmentSummaryEmail } from "./templates";

describe("dailyFulfilmentSummaryEmail", () => {
  it("presents high-priority operations work in one daily brief", () => {
    const email = dailyFulfilmentSummaryEmail({
      date: "Monday, 24 August 2026",
      pendingOrders: 2,
      processingOrders: 1,
      totalRevenue24h: 540,
      currency: "AUD",
      lowStockProducts: [],
      recentOrders: [],
      operationalAlerts: [{
        severity: "high",
        title: "1 return request is awaiting review",
        recommendedAction: "Review the return and provide the customer with a clear next step.",
      }],
    });

    expect(email.subject).toContain("Daily Operations Brief");
    expect(email.html).toContain("Needs attention");
    expect(email.html).toContain("/admin/operations");
    expect(email.text).toContain("1 return request is awaiting review");
  });
});
