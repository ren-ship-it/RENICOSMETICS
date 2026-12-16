import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";

const testUrl = process.env.DASHBOARD_TEST_DATABASE_URL;
if (testUrl) process.env.DATABASE_URL = testUrl;

const integration = testUrl ? describe : describe.skip;

integration("dashboard compatibility with a legacy orders schema", async () => {
  const [{ getDb, getDashboardStats, getRecentOrders, getRevenueByDay }, { getBusinessReport }, { appRouter }, { orders }] = await Promise.all([
    import("./db"),
    import("./analytics/businessReport"),
    import("./routers"),
    import("../drizzle/schema"),
  ]);

  const owner = {
    id: 9901,
    email: "owner.dashboard-test@example.invalid",
    name: "Dashboard test owner",
    role: "admin",
    staffRole: "owner",
    mfaEnabled: false,
  } as any;

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Isolated dashboard database unavailable");
    // The live incident schema predates cumulative partial-refund accounting.
    await db.execute(sql.raw("ALTER TABLE `orders` DROP COLUMN IF EXISTS `refundedAmount`"));
  });

  beforeEach(async () => {
    const db = await getDb();
    if (!db) throw new Error("Isolated dashboard database unavailable");
    await db.delete(orders);
    // One second in the past: TiDB and MySQL round fractional seconds when storing timestamp(0), so a row
    // stamped "now" can land a fraction of a second after the report's own "now" and fall outside the window.
    await db.execute(sql`
      INSERT INTO orders
        (orderNumber, customerEmail, status, paymentStatus, subtotal, shippingCost, total, giftCardDiscount, storeCreditApplied, createdAt, updatedAt)
      VALUES
        ('LEGACY-PAID', 'paid@example.invalid', 'processing', 'paid', 100, 0, 80, 20, 0, UTC_TIMESTAMP() - INTERVAL 1 SECOND, UTC_TIMESTAMP() - INTERVAL 1 SECOND),
        ('LEGACY-REFUNDED', 'refunded@example.invalid', 'refunded', 'refunded', 50, 0, 50, 0, 0, UTC_TIMESTAMP() - INTERVAL 1 SECOND, UTC_TIMESTAMP() - INTERVAL 1 SECOND)
    `);
  });

  it("returns accurate available legacy totals without querying the absent refund column", async () => {
    const [stats, revenue, recent, report] = await Promise.all([
      getDashboardStats(),
      getRevenueByDay(7),
      getRecentOrders(6),
      getBusinessReport(7),
    ]);

    expect(stats.totalRevenue).toBe(100);
    expect(stats.refundAccounting).toBe("legacy_final_status");
    expect(revenue).toHaveLength(7);
    expect(revenue.reduce((sum, row) => sum + Number(row.revenue), 0)).toBe(100);
    expect(recent).toHaveLength(2);
    expect((recent[0] as any).refundedAmount).toBeUndefined();
    expect(report.metrics.sales).toBe(100);
    expect(report.metrics.refundedOrders).toBe(1);
  });

  it("serves the repaired procedures to an owner and rejects unauthorised callers", async () => {
    const ownerCaller = appRouter.createCaller({ user: owner, adminAuthenticatedAt: Date.now() } as any);
    const publicCaller = appRouter.createCaller({} as any);

    await expect(ownerCaller.admin.stats()).resolves.toMatchObject({ refundAccounting: "legacy_final_status" });
    await expect(ownerCaller.admin.revenueByDay({ days: 7 })).resolves.toHaveLength(7);
    await expect(ownerCaller.admin.recentOrders({ limit: 6 })).resolves.toHaveLength(2);
    await expect(publicCaller.admin.stats()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
