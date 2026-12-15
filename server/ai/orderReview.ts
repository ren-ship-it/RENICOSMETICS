import { and, eq, gte, inArray, or, desc, sql } from "drizzle-orm";
import { orders, products, contactMessages } from "../../drizzle/schema";
import { getDb } from "../db";

export type ReviewOrder = Pick<
  typeof orders.$inferSelect,
  | "id"
  | "orderNumber"
  | "status"
  | "paymentStatus"
  | "total"
  | "currency"
  | "customerEmail"
  | "shippingAddress"
  | "trackingNumber"
  | "createdAt"
>;
export function orderFlags(rows: ReviewOrder[], now = Date.now()) {
  const active = [
    "pending",
    "processing",
    "ready_to_pick",
    "picking",
    "packed",
  ];
  const groups = new Map<string, ReviewOrder[]>();
  for (const o of rows) {
    if (
      o.paymentStatus !== "paid" ||
      ["cancelled", "refunded"].includes(o.status)
    )
      continue;
    const key =
      o.customerEmail.toLowerCase() + ":" + o.currency + ":" + o.total;
    const group = groups.get(key) ?? [];
    group.push(o);
    groups.set(key, group);
  }
  const possibleDuplicates = new Set<number>();
  for (const group of Array.from(groups.values())) {
    group.sort((a, b) => +a.createdAt - +b.createdAt);
    for (let i = 1; i < group.length; i++)
      if (+group[i].createdAt - +group[i - 1].createdAt <= 3600000) {
        possibleDuplicates.add(group[i].id);
        possibleDuplicates.add(group[i - 1].id);
      }
  }
  return rows.flatMap(o => {
    const flags: string[] = [],
      open = active.includes(o.status) && o.paymentStatus === "paid";
    if (open) flags.push("Paid, not yet marked shipped");
    if (open && now - +o.createdAt >= 3 * 86400000)
      flags.push("Over 3 calendar days since placement; check dispatch timing");
    const address = o.shippingAddress as Record<string, unknown> | null;
    if (
      open &&
      ["address", "suburb", "state", "postcode"].some(
        k => typeof address?.[k] !== "string" || !String(address[k]).trim()
      )
    )
      flags.push("Required delivery field missing");
    if (
      open &&
      address?.postcode &&
      !/^\d{4}$/.test(String(address.postcode).trim())
    )
      flags.push("Postcode is not four digits; verify country and address");
    if (o.status === "shipped" && !o.trackingNumber)
      flags.push("Marked shipped without a tracking number");
    if (possibleDuplicates.has(o.id))
      flags.push(
        "Possible repeat payment: same email and total within one hour; verify before acting"
      );
    if (open && o.currency?.toUpperCase() === "AUD" && Number(o.total) >= 500)
      flags.push("High-value open order (AUD 500+)");
    return flags.length
      ? [
          {
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            paymentStatus: o.paymentStatus,
            placedAt: o.createdAt.toISOString(),
            flags,
          },
        ]
      : [];
  });
}
export async function readOrderReview() {
  const db = await getDb();
  if (!db) throw Error("Database unavailable");
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      total: orders.total,
      currency: orders.currency,
      customerEmail: orders.customerEmail,
      shippingAddress: orders.shippingAddress,
      trackingNumber: orders.trackingNumber,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(
      or(
        gte(orders.createdAt, new Date(Date.now() - 30 * 86400000)),
        and(
          eq(orders.paymentStatus, "paid"),
          inArray(orders.status, [
            "pending",
            "processing",
            "ready_to_pick",
            "picking",
            "packed",
            "shipped",
          ])
        )
      )
    )
    .orderBy(desc(orders.createdAt))
    .limit(5001);
  if (rows.length > 5000)
    throw Error(
      "Order review exceeds interactive limit; no partial counts are reported"
    );
  const flagged = orderFlags(rows);
  const stock = await db
    .select({
      slug: products.slug,
      stock: products.stockQty,
      threshold: products.lowStockThreshold,
    })
    .from(products)
    .where(sql`${products.stockQty} <= ${products.lowStockThreshold}`)
    .limit(100);
  const [enquiries] = await db
    .select({ count: sql<number>`count(*)` })
    .from(contactMessages)
    .where(eq(contactMessages.read, false));
  const counts = Array.from(new Set(flagged.flatMap(o => o.flags))).map(
    flag => ({
      flag,
      orders: flagged.filter(o => o.flags.includes(flag)).length,
    })
  );
  return {
    generatedAt: new Date().toISOString(),
    scope:
      "Orders placed in the last 30 days plus older paid orders not marked delivered, cancelled or refunded",
    reviewed: rows.length,
    flagged: flagged.length,
    orders: flagged.slice(0, 100),
    counts,
    lowStock: stock,
    unreadEnquiries: Number(enquiries?.count ?? 0),
    limits:
      "Read-only checks. Three days and AUD 500 are review thresholds, not service promises. Same-email/amount orders can be intentional. Address formatting does not validate delivery or suburb/postcode matches. No warehouse allocation, wholesale classification or carrier status is connected. No customer contact details are sent to AI.",
  };
}
export async function orderReviewEvidence() {
  const r = await readOrderReview();
  return {
    generatedAt: r.generatedAt,
    scope: r.scope,
    reviewed: r.reviewed,
    flagged: r.flagged,
    counts: r.counts,
    lowStock: r.lowStock,
    unreadEnquiries: r.unreadEnquiries,
    limits: r.limits,
  };
}
