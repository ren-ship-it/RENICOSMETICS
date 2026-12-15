import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Destructive setup is permitted ONLY in this explicitly named loopback database.
const url = process.env.ORDERS_TEST_DATABASE_URL;
if (url) {
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/reni_orders_filters") {
    throw new Error("Order filter integration tests require the isolated local reni_orders_filters database");
  }
  process.env.DATABASE_URL = url;
}
const suite = url ? describe : describe.skip;

suite("admin order list filters are combined, not overwritten (real database)", () => {
  let db: typeof import("./db");
  let schema: typeof import("../drizzle/schema");
  beforeAll(async () => {
    db = await import("./db");
    schema = await import("../drizzle/schema");
    const conn = (await db.getDb())!;
    await conn.delete(schema.orders);
    const base = { paymentStatus: "paid" as const, subtotal: "10.00", total: "10.00" };
    await conn.insert(schema.orders).values([
      { ...base, orderNumber: "RC-F-A1", customerEmail: "alpha@example.test", customerName: "Alpha", status: "pending", createdAt: new Date("2026-12-01T00:00:00Z") },
      { ...base, orderNumber: "RC-F-B1", customerEmail: "beta@example.test", customerName: "Beta", status: "shipped", createdAt: new Date("2026-12-05T00:00:00Z") },
      { ...base, orderNumber: "RC-F-A2", customerEmail: "alpha2@example.test", customerName: "Alpha Two", status: "shipped", createdAt: new Date("2026-12-10T00:00:00Z") },
    ]);
  });
  afterAll(async () => {
    const conn = await db.getDb();
    if (conn) await conn.delete(schema.orders);
  });

  it("status + search returns only rows matching BOTH", async () => {
    const rows = await db.getAllOrders({ status: "shipped", search: "alpha" });
    expect(rows.map(r => r.orderNumber)).toEqual(["RC-F-A2"]);
  });

  it("date range applies both bounds", async () => {
    const rows = await db.getAllOrders({ dateFrom: new Date("2026-12-04T00:00:00Z"), dateTo: new Date("2026-12-06T00:00:00Z") });
    expect(rows.map(r => r.orderNumber)).toEqual(["RC-F-B1"]);
  });

  it("status + date range + search all apply together", async () => {
    const rows = await db.getAllOrders({ status: "shipped", search: "alpha", dateFrom: new Date("2026-12-04T00:00:00Z"), dateTo: new Date("2026-12-06T00:00:00Z") });
    expect(rows).toEqual([]);
  });

  it("customers: search + emailVerified apply together (previously produced invalid SQL)", async () => {
    const conn = (await db.getDb())!;
    await conn.delete(schema.customers);
    await conn.insert(schema.customers).values([
      { email: "ann@example.test", firstName: "Ann", lastName: "One", emailVerified: true, passwordHash: "x" },
      { email: "anna@example.test", firstName: "Anna", lastName: "Two", emailVerified: false, passwordHash: "x" },
      { email: "bob@example.test", firstName: "Bob", lastName: "Three", emailVerified: true, passwordHash: "x" },
    ] as any);
    const rows = await db.getAllCustomers({ search: "ann", emailVerified: true });
    expect(rows.map(r => r.email)).toEqual(["ann@example.test"]);
    await conn.delete(schema.customers);
  });

  it("products: search + available apply together", async () => {
    const conn = (await db.getDb())!;
    await conn.delete(schema.products);
    const base = { price: "10.00", stockQty: 5 } as any;
    await conn.insert(schema.products).values([
      { ...base, slug: "t-serum-a", name: "Test Serum A", available: true },
      { ...base, slug: "t-serum-b", name: "Test Serum B", available: false },
      { ...base, slug: "t-cream-c", name: "Test Cream C", available: true },
    ]);
    const rows = await db.getAllProducts({ search: "Serum", available: true });
    expect(rows.map(r => r.slug)).toEqual(["t-serum-a"]);
    await conn.delete(schema.products);
  });
});
