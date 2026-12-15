import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Destructive setup is permitted ONLY in this explicitly named loopback database.
const url = process.env.FINANCE_TEST_DATABASE_URL;
if (url) {
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/reni_finance") {
    throw new Error("Financial report tests require the isolated local reni_finance database");
  }
  process.env.DATABASE_URL = url;
}
const suite = url ? describe : describe.skip;

// Deterministic pseudo-random generator so failures are reproducible.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

type Gen = {
  id: number;
  createdAt: Date;
  paymentStatus: "paid" | "refunded" | "pending" | "failed";
  linesC: number;
  subtotalC: number;
  shippingC: number;
  giftC: number;
  creditC: number;
  totalC: number;
  pi: string;
  items: Array<{ slug: string; qty: number; priceC: number }>;
  refunds: Array<{ amountC: number; method: "stripe" | "store_credit"; createdAt: Date }>;
};

suite("financial report against an independent calculation (synthetic data, real database)", () => {
  let db: typeof import("./db");
  let schema: typeof import("../drizzle/schema");
  let report: typeof import("./analytics/financialReport");
  const N = 2400;
  const base = Date.UTC(2026, 0, 1);
  const DAY = 86_400_000;
  const data: Gen[] = [];
  const SLUGS = ["neurovectrix-core", "stress-defense", "barrier-serum", "night-renewal"];

  beforeAll(async () => {
    db = await import("./db");
    schema = await import("../drizzle/schema");
    report = await import("./analytics/financialReport");
    const c = (await db.getDb())!;
    for (const t of [schema.orderItems, schema.refundOperations, schema.orders]) await c.delete(t);
    const r = rng(20261216);
    for (let i = 0; i < N; i++) {
      const items = SLUGS.filter(() => r() < 0.45).map(slug => ({ slug, qty: 1 + Math.floor(r() * 3), priceC: 4900 + Math.floor(r() * 6) * 1000 }));
      if (!items.length) items.push({ slug: SLUGS[i % 4], qty: 1, priceC: 7900 });
      const linesC = items.reduce((s, x) => s + x.qty * x.priceC, 0);
      const bundleC = items.length === 4 ? 1500 : 0;
      const subtotalC = linesC - bundleC;
      const shippingC = subtotalC >= 25000 ? 0 : r() < 0.85 ? 995 : 1995;
      const giftC = r() < 0.08 ? Math.min(5000, subtotalC + shippingC) : 0;
      const creditC = r() < 0.05 ? Math.min(2000, subtotalC + shippingC - giftC) : 0;
      const totalC = subtotalC + shippingC - giftC - creditC;
      const roll = r();
      const paymentStatus = roll < 0.8 ? "paid" : roll < 0.88 ? "refunded" : roll < 0.95 ? "pending" : "failed";
      const createdAt = new Date(base + Math.floor(r() * 90 * DAY));
      const refunds: Gen["refunds"] = [];
      if (paymentStatus === "refunded") refunds.push({ amountC: totalC, method: "stripe", createdAt: new Date(+createdAt + Math.floor(r() * 20) * DAY) });
      else if (paymentStatus === "paid" && r() < 0.05)
        refunds.push({ amountC: Math.floor(totalC / 3), method: r() < 0.5 ? "stripe" : "store_credit", createdAt: new Date(+createdAt + Math.floor(r() * 20) * DAY) });
      data.push({ id: i + 1, createdAt, paymentStatus, linesC, subtotalC, shippingC, giftC, creditC, totalC, pi: `pi_synthetic_${i + 1}`, items, refunds });
    }
    const m = (c: number) => (c / 100).toFixed(2);
    for (let i = 0; i < data.length; i += 400) {
      const chunk = data.slice(i, i + 400);
      await c.insert(schema.orders).values(
        chunk.map(o => ({
          id: o.id,
          orderNumber: `RC-SYN-${o.id}`,
          customerEmail: `buyer${o.id}@example.test`,
          status: o.paymentStatus === "refunded" ? "refunded" : "processing",
          paymentStatus: o.paymentStatus,
          subtotal: m(o.subtotalC),
          shippingCost: m(o.shippingC),
          total: m(o.totalC),
          giftCardDiscount: m(o.giftC),
          storeCreditApplied: m(o.creditC),
          refundedAmount: m(o.refunds.reduce((s, x) => s + x.amountC, 0)),
          stripePaymentIntentId: o.pi,
          createdAt: o.createdAt,
        })) as any
      );
      await c.insert(schema.orderItems).values(
        chunk.flatMap(o => o.items.map(x => ({ orderId: o.id, productSlug: x.slug, productName: x.slug, price: m(x.priceC), quantity: x.qty, lineTotal: m(x.priceC * x.qty) })))
      );
      const refundRows = chunk.flatMap(o => o.refunds.map((x, k) => ({ id: `syn-${o.id}-${k}`, requestKey: `syn-${o.id}-${k}`, orderId: o.id, amount: m(x.amountC), method: x.method, status: "succeeded" as const, createdAt: x.createdAt })));
      if (refundRows.length) await c.insert(schema.refundOperations).values(refundRows);
    }
  }, 120_000);

  afterAll(async () => {
    const c = await db.getDb();
    if (c) for (const t of [schema.orderItems, schema.refundOperations, schema.orders]) await c.delete(t);
  });

  function expected(from: Date, to: Date) {
    const inP = (d: Date) => +d >= +from && +d < +to;
    const conf = data.filter(o => inP(o.createdAt) && (o.paymentStatus === "paid" || o.paymentStatus === "refunded"));
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    const refunds = data.flatMap(o => o.refunds).filter(x => inP(x.createdAt));
    const card = sum(conf.map(o => o.totalC));
    const cardRefunds = sum(refunds.filter(x => x.method === "stripe").map(x => x.amountC));
    return {
      orders: conf.length,
      lines: sum(conf.map(o => o.linesC)) / 100,
      merchandise: sum(conf.map(o => o.subtotalC)) / 100,
      shipping: sum(conf.map(o => o.shippingC)) / 100,
      card: card / 100,
      gift: sum(conf.map(o => o.giftC)) / 100,
      credit: sum(conf.map(o => o.creditC)) / 100,
      cardRefunds: cardRefunds / 100,
      creditRefunds: sum(refunds.filter(x => x.method === "store_credit").map(x => x.amountC)) / 100,
      net: (card - cardRefunds) / 100,
      pending: data.filter(o => inP(o.createdAt) && o.paymentStatus === "pending").length,
      failed: data.filter(o => inP(o.createdAt) && o.paymentStatus === "failed").length,
      units: (slug: string) => sum(conf.flatMap(o => o.items.filter(x => x.slug === slug).map(x => x.qty))),
    };
  }

  for (const [label, fromDay, toDay] of [["full quarter", 0, 120], ["January only", 0, 31], ["one week", 40, 47]] as const) {
    it(`matches the independent calculation: ${label}`, async () => {
      const from = new Date(base + fromDay * DAY), to = new Date(base + toDay * DAY);
      const r = await report.getFinancialReport({ from, to });
      const e = expected(from, to);
      expect(r.orders).toBe(e.orders);
      expect(r.sales.productValueBeforeDiscounts).toBeCloseTo(e.lines, 2);
      expect(r.sales.merchandiseAfterDiscounts).toBeCloseTo(e.merchandise, 2);
      expect(r.sales.bundleDiscounts).toBeCloseTo(e.lines - e.merchandise, 2);
      expect(r.sales.shippingCharged).toBeCloseTo(e.shipping, 2);
      expect(r.sales.grossSales).toBeCloseTo(e.merchandise + e.shipping, 2);
      expect(r.paidWith.cardPayments).toBeCloseTo(e.card, 2);
      expect(r.paidWith.giftCardRedeemed).toBeCloseTo(e.gift, 2);
      expect(r.paidWith.storeCreditRedeemed).toBeCloseTo(e.credit, 2);
      expect(r.refunds.cardRefunds).toBeCloseTo(e.cardRefunds, 2);
      expect(r.refunds.storeCreditRefunds).toBeCloseTo(e.creditRefunds, 2);
      expect(r.netReceipts).toBeCloseTo(e.net, 2);
      expect(r.gstEstimate.onNetCardReceipts).toBeCloseTo(e.net / 11, 2);
      for (const slug of SLUGS) expect(r.products.find(p => p.productSlug === slug)?.units ?? 0).toBe(e.units(slug));
      // Pending and failed payments are reported separately, never as sales.
      expect(r.notCountedAsSales.find(x => x.paymentStatus === "pending")?.orders ?? 0).toBe(e.pending);
      expect(r.notCountedAsSales.find(x => x.paymentStatus === "failed")?.orders ?? 0).toBe(e.failed);
      expect(r.integrity).toEqual({ ordersWhereValueDoesNotEqualPayments: 0, paymentIntentsRecordedOnMoreThanOneOrder: 0, ordersWhereRefundTotalDiffersFromRefundRecords: 0 });
    });
  }

  it("the date filter changes the underlying query (a narrower range is a strict subset)", async () => {
    const all = await report.getFinancialReport({ from: new Date(base), to: new Date(base + 120 * DAY) });
    const week = await report.getFinancialReport({ from: new Date(base + 40 * DAY), to: new Date(base + 47 * DAY) });
    expect(week.orders).toBeGreaterThan(0);
    expect(week.orders).toBeLessThan(all.orders);
    expect(week.paidWith.cardPayments).toBeLessThan(all.paidWith.cardPayments);
  });

  it("integrity checks surface a duplicated payment and an order whose values do not reconcile", async () => {
    const { eq } = await import("drizzle-orm");
    const c = (await db.getDb())!;
    const target = data.find(o => o.paymentStatus === "paid" && +o.createdAt < base + 31 * DAY)!;
    const other = data.find(o => o.paymentStatus === "paid" && o.id !== target.id)!;
    await c.update(schema.orders).set({ stripePaymentIntentId: target.pi }).where(eq(schema.orders.id, other.id));
    await c.update(schema.orders).set({ total: ((target.totalC + 100) / 100).toFixed(2) }).where(eq(schema.orders.id, target.id));
    try {
      const r = await report.getFinancialReport({ from: new Date(base), to: new Date(base + 31 * DAY) });
      expect(r.integrity.paymentIntentsRecordedOnMoreThanOneOrder).toBe(1);
      expect(r.integrity.ordersWhereValueDoesNotEqualPayments).toBe(1);
    } finally {
      await c.update(schema.orders).set({ stripePaymentIntentId: other.pi }).where(eq(schema.orders.id, other.id));
      await c.update(schema.orders).set({ total: (target.totalC / 100).toFixed(2) }).where(eq(schema.orders.id, target.id));
    }
  });

  it("rejects an invalid range", async () => {
    await expect(report.getFinancialReport({ from: new Date(base + DAY), to: new Date(base) })).rejects.toThrow("valid date range");
  });
});
