/**
 * Financial summary from authoritative commerce records (orders, orderItems,
 * refundOperations) — never from marketing analytics events.
 *
 * Definitions (stated on the report so staff and the accountant can see them):
 *  - Only orders with a confirmed payment (paymentStatus paid or refunded) are
 *    counted. Pending, failed or abandoned checkouts are never sales.
 *  - Order figures are attributed to the order date. Refunds are attributed to
 *    the date the refund was recorded. Net receipts = card payments received
 *    for orders in the period − card refunds recorded in the period.
 *  - Amounts are as stored (AUD, GST-inclusive prices). The GST figure is an
 *    ESTIMATE (1/11 of GST-inclusive amounts) and is only meaningful if Reni is
 *    GST-registered and every line is taxable. GST treatment, gift-card
 *    liability and refund timing are accounting decisions for the owner's
 *    accountant; this report does not make them.
 *  - Date boundaries are applied in SQL to the stored timestamps (UTC). The
 *    period is [from, to).
 */
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { giftCards, loyaltyTransactions, orderItems, orders, referralCodes, refundOperations, storeCredit } from "../../drizzle/schema";
import { getDb } from "../db";

export interface FinancialReportRange {
  from: Date;
  to: Date;
}

const cents = (value: unknown) => Math.round(Number(value ?? 0) * 100);
const aud = (c: number) => Math.round(c) / 100;

export async function getFinancialReport({ from, to }: FinancialReportRange) {
  if (!(from instanceof Date) || !(to instanceof Date) || Number.isNaN(+from) || Number.isNaN(+to) || +from >= +to)
    throw new Error("Choose a valid date range (start before end).");
  const db = await getDb();
  if (!db) throw new Error("Financial reporting is unavailable: database not connected.");
  const inPeriod = and(gte(orders.createdAt, from), lt(orders.createdAt, to));
  const confirmed = inArray(orders.paymentStatus, ["paid", "refunded"]);

  const [orderTotals] = await db
    .select({
      orders: sql<number>`COUNT(*)`,
      merchandise: sql<string>`COALESCE(SUM(${orders.subtotal}),0)`,
      shipping: sql<string>`COALESCE(SUM(${orders.shippingCost}),0)`,
      card: sql<string>`COALESCE(SUM(${orders.total}),0)`,
      giftCard: sql<string>`COALESCE(SUM(${orders.giftCardDiscount}),0)`,
      storeCredit: sql<string>`COALESCE(SUM(${orders.storeCreditApplied}),0)`,
      refundedToDate: sql<string>`COALESCE(SUM(${orders.refundedAmount}),0)`,
    })
    .from(orders)
    .where(and(inPeriod, confirmed));

  // Line values before the protocol bundle discount; the difference to the stored
  // (discounted) merchandise subtotal is the bundle discount actually given.
  const [lineTotals] = await db
    .select({ lines: sql<string>`COALESCE(SUM(${orderItems.lineTotal}),0)` })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(inPeriod, confirmed));

  const refundRows = await db
    .select({
      method: refundOperations.method,
      count: sql<number>`COUNT(*)`,
      amount: sql<string>`COALESCE(SUM(${refundOperations.amount}),0)`,
    })
    .from(refundOperations)
    .where(and(eq(refundOperations.status, "succeeded"), gte(refundOperations.createdAt, from), lt(refundOperations.createdAt, to)))
    .groupBy(refundOperations.method);

  const products = await db
    .select({
      productSlug: orderItems.productSlug,
      productName: sql<string>`MAX(${orderItems.productName})`,
      units: sql<number>`COALESCE(SUM(${orderItems.quantity}),0)`,
      lineValue: sql<string>`COALESCE(SUM(${orderItems.lineTotal}),0)`,
      orders: sql<number>`COUNT(DISTINCT ${orderItems.orderId})`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(inPeriod, confirmed))
    .groupBy(orderItems.productSlug)
    .orderBy(sql`SUM(${orderItems.lineTotal}) DESC`);

  // Integrity checks: each must be zero. A non-zero value is shown to staff, never hidden.
  const [mismatch] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(orders)
    .where(and(inPeriod, confirmed, sql`ABS((${orders.subtotal} + COALESCE(${orders.shippingCost},0)) - (${orders.total} + COALESCE(${orders.giftCardDiscount},0) + COALESCE(${orders.storeCreditApplied},0))) > 0.004`));
  const [duplicatePayments] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(
      db
        .select({ pi: orders.stripePaymentIntentId })
        .from(orders)
        .where(and(confirmed, sql`${orders.stripePaymentIntentId} IS NOT NULL`))
        .groupBy(orders.stripePaymentIntentId)
        .having(sql`COUNT(*) > 1`)
        .as("dupes")
    );
  const [refundGap] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(orders)
    .where(
      and(
        inPeriod,
        confirmed,
        sql`ABS(${orders.refundedAmount} - COALESCE((SELECT SUM(r.amount) FROM refundOperations r WHERE r.orderId = ${orders.id} AND r.status = 'succeeded'),0)) > 0.004`
      )
    );
  const excluded = await db
    .select({ paymentStatus: orders.paymentStatus, count: sql<number>`COUNT(*)`, value: sql<string>`COALESCE(SUM(${orders.total}),0)` })
    .from(orders)
    .where(and(inPeriod, inArray(orders.paymentStatus, ["pending", "failed"])))
    .groupBy(orders.paymentStatus);

  const merchandiseC = cents(orderTotals.merchandise);
  const linesC = cents(lineTotals.lines);
  const shippingC = cents(orderTotals.shipping);
  const cardC = cents(orderTotals.card);
  const refunds = Object.fromEntries(refundRows.map(r => [r.method, { count: Number(r.count), amount: aud(cents(r.amount)) }]));
  const cardRefundC = cents(refunds.stripe?.amount ?? 0);
  const creditRefundC = cents(refunds.store_credit?.amount ?? 0);
  const grossSalesC = merchandiseC + shippingC; // value of confirmed orders after discounts, incl. shipping

  const balances = await getOutstandingBalances(db);

  return {
    range: { from: from.toISOString(), to: to.toISOString(), timezone: "UTC" },
    definitions: {
      confirmedOnly: "Only orders with a confirmed payment are counted. Pending and failed payments are listed separately and are not sales.",
      attribution: "Orders by order date; refunds by the date they were recorded.",
      gst: "GST figures are estimates (1/11 of GST-inclusive amounts). Confirm GST registration and treatment with your accountant.",
      giftCards: "Gift-card and store-credit redemptions are part of order value but are not card receipts.",
      balances: "Balances are as recorded at the time the report is run, not at the end date. They are the amounts customers can still spend, using the same rules as checkout. How to account for them (liability, breakage, GST timing) is a decision for your accountant.",
    },
    orders: Number(orderTotals.orders),
    sales: {
      productValueBeforeDiscounts: aud(linesC),
      bundleDiscounts: aud(Math.max(0, linesC - merchandiseC)),
      merchandiseAfterDiscounts: aud(merchandiseC),
      shippingCharged: aud(shippingC),
      grossSales: aud(grossSalesC),
    },
    paidWith: {
      cardPayments: aud(cardC),
      giftCardRedeemed: aud(cents(orderTotals.giftCard)),
      storeCreditRedeemed: aud(cents(orderTotals.storeCredit)),
    },
    refunds: {
      cardRefunds: aud(cardRefundC),
      storeCreditRefunds: aud(creditRefundC),
      count: (refunds.stripe?.count ?? 0) + (refunds.store_credit?.count ?? 0),
      refundedToDateOnPeriodOrders: aud(cents(orderTotals.refundedToDate)),
    },
    netReceipts: aud(cardC - cardRefundC),
    gstEstimate: {
      onGrossSales: aud(grossSalesC / 11),
      onCardRefunds: aud(cardRefundC / 11),
      onNetCardReceipts: aud((cardC - cardRefundC) / 11),
    },
    products: products.map(p => ({
      productSlug: p.productSlug,
      productName: p.productName,
      units: Number(p.units),
      orders: Number(p.orders),
      lineValueBeforeDiscounts: aud(cents(p.lineValue)),
    })),
    notCountedAsSales: excluded.map(e => ({ paymentStatus: e.paymentStatus, orders: Number(e.count), value: aud(cents(e.value)) })),
    balances,
    integrity: {
      ordersWhereValueDoesNotEqualPayments: Number(mismatch.count),
      paymentIntentsRecordedOnMoreThanOneOrder: Number(duplicatePayments.count),
      ordersWhereRefundTotalDiffersFromRefundRecords: Number(refundGap.count),
    },
  };
}
export type FinancialReport = Awaited<ReturnType<typeof getFinancialReport>>;

/**
 * Spendable balances held for customers, as at now, using the same rules as
 * checkout: a gift card is spendable while active, unexpired and above zero;
 * store credit is the customer's unexpired ledger sum (never below zero);
 * loyalty points are the customer's ledger sum (never below zero).
 */
export async function getOutstandingBalances(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, now = new Date()) {
  const unexpiredCard = sql`(${giftCards.expiresAt} IS NULL OR ${giftCards.expiresAt} > ${now})`;
  const cardRows = await db
    .select({ kind: giftCards.kind, cards: sql<number>`COUNT(*)`, balance: sql<string>`COALESCE(SUM(${giftCards.currentBalance}),0)` })
    .from(giftCards)
    .where(and(eq(giftCards.status, "active"), sql`${giftCards.currentBalance} > 0`, unexpiredCard))
    .groupBy(giftCards.kind);
  const [expiredCards] = await db
    .select({ cards: sql<number>`COUNT(*)`, balance: sql<string>`COALESCE(SUM(${giftCards.currentBalance}),0)` })
    .from(giftCards)
    .where(and(inArray(giftCards.status, ["active", "expired"]), sql`${giftCards.currentBalance} > 0`, sql`${giftCards.expiresAt} IS NOT NULL AND ${giftCards.expiresAt} <= ${now}`));
  const creditPerCustomer = db
    .select({ customerId: storeCredit.customerId, balance: sql<string>`SUM(${storeCredit.amount})`.as("balance") })
    .from(storeCredit)
    .where(sql`(${storeCredit.expiresAt} IS NULL OR ${storeCredit.expiresAt} > ${now})`)
    .groupBy(storeCredit.customerId)
    .as("credit_per_customer");
  const [credit] = await db
    .select({ customers: sql<number>`COALESCE(SUM(CASE WHEN ${creditPerCustomer.balance} > 0 THEN 1 ELSE 0 END),0)`, balance: sql<string>`COALESCE(SUM(GREATEST(${creditPerCustomer.balance}, 0)),0)` })
    .from(creditPerCustomer);
  const pointsPerCustomer = db
    .select({ customerId: loyaltyTransactions.customerId, points: sql<number>`SUM(${loyaltyTransactions.points})`.as("points") })
    .from(loyaltyTransactions)
    .groupBy(loyaltyTransactions.customerId)
    .as("points_per_customer");
  const [points] = await db
    .select({ customers: sql<number>`COALESCE(SUM(CASE WHEN ${pointsPerCustomer.points} > 0 THEN 1 ELSE 0 END),0)`, points: sql<number>`COALESCE(SUM(GREATEST(${pointsPerCustomer.points}, 0)),0)` })
    .from(pointsPerCustomer);
  const [referrals] = await db
    .select({
      codes: sql<number>`COUNT(*)`,
      used: sql<number>`COALESCE(SUM(CASE WHEN ${referralCodes.usedAt} IS NOT NULL THEN 1 ELSE 0 END),0)`,
      rewardsSent: sql<number>`COALESCE(SUM(CASE WHEN ${referralCodes.referrerRewardSentAt} IS NOT NULL THEN 1 ELSE 0 END),0)`,
    })
    .from(referralCodes);
  const byKind = Object.fromEntries(cardRows.map(r => [r.kind, { cards: Number(r.cards), balance: aud(cents(r.balance)) }]));
  return {
    asAt: now.toISOString(),
    giftCards: {
      spendable: aud(cardRows.reduce((s, r) => s + cents(r.balance), 0)),
      cards: cardRows.reduce((s, r) => s + Number(r.cards), 0),
      byKind,
      expiredWithBalance: { cards: Number(expiredCards.cards), balance: aud(cents(expiredCards.balance)) },
    },
    storeCredit: { spendable: aud(cents(credit.balance)), customers: Number(credit.customers) },
    loyaltyPoints: {
      outstanding: Number(points.points),
      customers: Number(points.customers),
      note: "Points have no cash value in this store: redemption is not offered.",
    },
    referrals: {
      codesIssued: Number(referrals.codes),
      codesUsed: Number(referrals.used),
      referrerRewardsSent: Number(referrals.rewardsSent),
      note: "Referral issuance is paused until the owner approves the programme.",
    },
  };
}
