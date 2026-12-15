import { and, eq, gte, lt, inArray, sql, asc } from "drizzle-orm";
import { getDashboardOrderCompatibility, getDb } from "../db";
import {
  orders,
  orderItems,
  products,
  analyticsEvents,
  waitlist,
} from "../../drizzle/schema";
import {
  FEEDBACK_REASONS,
  OFFER_INTERESTS,
  safeChannel,
  SEARCH_CATEGORIES,
} from "../../shared/analytics/safeDimensions";
const DAY = 86_400_000;
export interface ReportOrder {
  id: number;
  createdAt: Date;
  total: string;
  giftCardDiscount: string | null;
  storeCreditApplied: string | null;
  refundedAmount: string;
  repeat: number;
}
export interface ReportEvent {
  id: number;
  createdAt: Date;
  sessionId: string;
  eventType: string;
  productSlug: string | null;
  metadata: unknown;
}
export interface ReportProduct {
  slug: string;
  name: string;
  stockQty: number;
  units: number;
  waiters: number;
}
const money = (n: number) => Math.round(n * 100) / 100;
export function summariseBusinessReport(
  days: number,
  now: Date,
  orderRows: ReportOrder[],
  eventRows: ReportEvent[],
  catalogue: ReportProduct[]
) {
  const end = now.getTime(),
    start = end - days * DAY,
    previousStart = start - days * DAY;
  const sum = (rows: ReportOrder[]) => ({
    sales: money(
      rows.reduce(
        (s, o) =>
          s +
          Math.max(
            0,
            Number(o.total) +
              Number(o.giftCardDiscount ?? 0) +
              Number(o.storeCreditApplied ?? 0) -
              Number(o.refundedAmount)
          ),
        0
      )
    ),
    orders: rows.length,
    repeatOrders: rows.filter(o => Number(o.repeat) > 0).length,
    refundedOrders: rows.filter(o => Number(o.refundedAmount) > 0).length,
  });
  const current = sum(
    orderRows.filter(o => +o.createdAt >= start && +o.createdAt < end)
  );
  const previous = sum(
    orderRows.filter(o => +o.createdAt >= previousStart && +o.createdAt < start)
  );
  const change = (a: number, b: number) =>
    b === 0 ? null : Math.round(((a - b) / b) * 1000) / 10;
  const metrics = {
    ...current,
    aov: current.orders ? money(current.sales / current.orders) : null,
    repeatRate: current.orders
      ? Math.round((current.repeatOrders / current.orders) * 1000) / 10
      : null,
    salesChange: change(current.sales, previous.sales),
    ordersChange: change(current.orders, previous.orders),
    previousSales: previous.sales,
  };
  const events = eventRows
    .filter(e => +e.createdAt >= start && +e.createdAt < end)
    .sort((a, b) => +a.createdAt - +b.createdAt || a.id - b.id);
  const sessions = new Map<string, ReportEvent[]>();
  for (const e of events) {
    if (!e.sessionId || e.sessionId === "anon") continue;
    const list = sessions.get(e.sessionId) ?? [];
    list.push(e);
    sessions.set(e.sessionId, list);
  }
  const steps = ["page_view", "add_to_cart", "begin_checkout", "purchase"];
  const counts = [0, 0, 0, 0];
  const channels = new Map<
    string,
    { channel: string; visits: number; purchases: number }
  >();
  let quizStarted = 0,
    quizCompleted = 0,
    checkoutErrors = 0,
    checkoutSessions = 0,
    observedPurchases = 0;
  for (const list of Array.from(sessions.values())) {
    let reached = 0;
    for (const e of list) {
      if (e.eventType === steps[reached]) reached++;
      if (reached === steps.length) break;
    }
    for (let i = 0; i < reached; i++) counts[i]++;
    const page = list.find(e => e.eventType === "page_view");
    const purchased = list.some(e => e.eventType === "purchase");
    if (purchased) observedPurchases++;
    if (page) {
      const meta = page.metadata as Record<string, unknown> | null;
      const channel = safeChannel(meta?.channel);
      const bucket = channels.get(channel) ?? {
        channel,
        visits: 0,
        purchases: 0,
      };
      bucket.visits++;
      if (purchased) bucket.purchases++;
      channels.set(channel, bucket);
    }
    const q = list.findIndex(e => e.eventType === "quiz_start");
    if (q >= 0) {
      quizStarted++;
      if (list.slice(q + 1).some(e => e.eventType === "quiz_complete"))
        quizCompleted++;
    }
    if (list.some(e => e.eventType === "begin_checkout")) checkoutSessions++;
    if (list.some(e => e.eventType === "checkout_error")) checkoutErrors++;
  }
  const funnel = steps.map((step, i) => ({
    step,
    count: counts[i],
    lost: i < 3 ? counts[i] - counts[i + 1] : 0,
    rate:
      i === 0
        ? null
        : counts[i - 1]
          ? Math.round((counts[i] / counts[i - 1]) * 1000) / 10
          : null,
  }));
  const byProduct = catalogue
    .map(p => {
      const views = new Set(
        events
          .filter(e => e.eventType === "view_item" && e.productSlug === p.slug)
          .map(e => e.sessionId)
      ).size;
      const adds = new Set(
        events
          .filter(
            e => e.eventType === "add_to_cart" && e.productSlug === p.slug
          )
          .map(e => e.sessionId)
      ).size;
      return {
        ...p,
        views,
        adds,
        daysCover:
          p.units >= 5 ? Math.round(p.stockQty / (p.units / days)) : null,
      };
    })
    .sort((a, b) => b.units - a.units || b.views - a.views);
  const searchCounts = new Map<
    string,
    { category: string; searches: number; noResults: number }
  >();
  for (const e of events) {
    if (!["search", "search_no_results"].includes(e.eventType)) continue;
    const meta = e.metadata as Record<string, unknown> | null;
    const category = String(meta?.searchCategory ?? "other");
    if (!SEARCH_CATEGORIES.includes(category)) continue;
    const row = searchCounts.get(category) ?? {
      category,
      searches: 0,
      noResults: 0,
    };
    row.searches++;
    if (e.eventType === "search_no_results") row.noResults++;
    searchCounts.set(category, row);
  }
  const actions: Array<{
    priority: "high" | "medium" | "info";
    title: string;
    evidence: string;
    action: string;
    href: string;
    confidence: string;
  }> = [];
  const add = (
    priority: "high" | "medium" | "info",
    title: string,
    evidence: string,
    action: string,
    href: string,
    confidence: string
  ) => actions.push({ priority, title, evidence, action, href, confidence });
  const stock = byProduct.filter(
    p => p.stockQty === 0 && (p.units > 0 || p.views >= 10 || p.waiters > 0)
  );
  if (stock.length)
    add(
      "high",
      "Demand is meeting unavailable stock",
      stock
        .map(
          p =>
            `${p.name}: ${p.units} units sold, ${p.waiters} waitlist requests`
        )
        .join("; "),
      "Review replenishment and notify consenting waitlist subscribers when stock returns.",
      "/admin/products",
      "Observed demand; future sales are not guaranteed"
    );
  if (checkoutErrors > 0)
    add(
      "high",
      "Some checkout sessions reported an error",
      `${checkoutErrors} consented sessions reported checkout errors; ${checkoutSessions} started checkout.`,
      "Reproduce the checkout on mobile and inspect payment-provider errors before increasing ad spend.",
      "/admin/orders",
      "Observed browser errors; may overlap successful retries"
    );
  if (counts[0] < 30)
    add(
      "info",
      "Build a trustworthy conversion baseline",
      `${counts[0]} consented visit sessions in this period.`,
      `Wait for at least 30 consented visits before acting on conversion rates. Consent choices mean this sample is not all shoppers.`,
      "/admin/analytics",
      "Insufficient sample; 30 is a heuristic, not statistical significance"
    );
  else {
    const drops = funnel
      .slice(0, 3)
      .filter(s => s.count >= 20)
      .sort((a, b) => b.lost - a.lost);
    const worst = drops[0];
    if (worst?.lost > 0)
      add(
        "medium",
        "Review the largest measured journey drop",
        `${worst.lost} of ${worst.count} sessions did not progress after ${worst.step.replaceAll("_", " ")}.`,
        worst.step === "begin_checkout"
          ? "Check payment errors, delivery details and mobile usability. Test one change at a time."
          : "Review product value, delivery information and the add-to-cart experience. Use a controlled test before claiming an improvement.",
        "/shop",
        "Ordered same-session observation; not proof of the cause"
      );
  }
  if (
    previous.orders >= 10 &&
    current.orders >= 10 &&
    metrics.salesChange !== null &&
    metrics.salesChange <= -15
  )
    add(
      "medium",
      "Net sales are below the previous period",
      `${metrics.salesChange}% versus the preceding ${days} days, with ${current.orders} paid orders now and ${previous.orders} previously.`,
      "Compare order volume, basket value and refunds before changing prices or offers.",
      "/admin/orders",
      "Measured change; no causal claim"
    );
  const missed = Array.from(searchCounts.values()).find(r => r.noResults >= 5);
  if (missed)
    add(
      "medium",
      "Search demand is not finding results",
      `${missed.noResults} no-result searches in the ${missed.category.replaceAll("_", " ")} category.`,
      "Review search synonyms and product information. Validate unmet demand with an optional customer survey.",
      "/admin/products",
      "Coarse category only; no raw search text retained"
    );
  if (current.orders >= 10 && metrics.repeatRate !== null)
    add(
      "info",
      "Turn repeat demand into a retention test",
      `${metrics.repeatRate}% of paid orders came after an earlier purchase by the same email.`,
      "Test useful replenishment reminders only with opted-in customers, and compare repeat sales with a holdout group.",
      "/admin/customers",
      "Repeat-order share, not a customer cohort retention rate"
    );
  if (!actions.length)
    add(
      "info",
      "Keep measuring before changing the offer",
      "No action threshold was met in this period.",
      "Check data quality, gather customer feedback and review the next comparable period.",
      "/admin/analytics",
      "No automatic conclusion"
    );
  const answers = new Map<string, string>();
  const interests = new Map<string, string>();
  for (const e of events) {
    const offer = (e.metadata as Record<string, unknown> | null)?.offerInterest;
    if (
      e.eventType === "shopping_feedback" &&
      e.sessionId &&
      e.sessionId !== "anon" &&
      OFFER_INTERESTS.includes(offer as any)
    )
      interests.set(e.sessionId, String(offer));
    const reason = (e.metadata as Record<string, unknown> | null)
      ?.feedbackReason;
    if (
      e.eventType === "shopping_feedback" &&
      e.sessionId &&
      e.sessionId !== "anon" &&
      FEEDBACK_REASONS.includes(reason as any)
    )
      answers.set(e.sessionId, String(reason));
  }
  const feedback = FEEDBACK_REASONS.map(reason => ({
    reason,
    sessions: Array.from(answers.values()).filter(v => v === reason).length,
  }));
  const eventSessions = (type: string) =>
    new Set(
      events
        .filter(
          e => e.eventType === type && e.sessionId && e.sessionId !== "anon"
        )
        .map(e => e.sessionId)
    ).size;
  return {
    feedback,
    offerInterests: OFFER_INTERESTS.map(interest => ({
      interest,
      sessions: Array.from(interests.values()).filter(v => v === interest)
        .length,
    })),
    engagement: {
      checkoutErrorSessions: eventSessions("checkout_error"),
      cartRemovalSessions: eventSessions("remove_from_cart"),
      recommendationViewSessions: eventSessions("recommendation_view"),
      recommendationClickSessions: eventSessions("recommendation_click"),
    },
    generatedAt: now.toISOString(),
    days,
    periodStart: new Date(start).toISOString(),
    previousStart: new Date(previousStart).toISOString(),
    metrics,
    actions,
    funnel,
    channels: Array.from(channels.values()).sort((a, b) => b.visits - a.visits),
    products: byProduct,
    searches: Array.from(searchCounts.values()),
    quiz: { started: quizStarted, completed: quizCompleted },
    quality: {
      eventCount: events.length,
      consentedSessions: counts[0],
      observedPurchaseSessions: observedPurchases,
      lastEventAt: events.length
        ? events[events.length - 1].createdAt.toISOString()
        : null,
      minimumSample: 30,
    },
  };
}
export async function getBusinessReport(days: number) {
  const db = await getDb();
  if (!db)
    throw new Error(
      "Business insights are unavailable: database not connected."
    );
  const now = new Date(),
    start = new Date(+now - days * DAY),
    previousStart = new Date(+now - 2 * days * DAY);
  const compatibility = await getDashboardOrderCompatibility();
  const legacyRefundedAmount = compatibility.hasRefundedAmount
    ? orders.refundedAmount
    : sql<string>`CASE WHEN ${orders.paymentStatus} = 'refunded' THEN (${orders.total} + COALESCE(${orders.giftCardDiscount}, 0) + COALESCE(${orders.storeCreditApplied}, 0)) ELSE 0 END`;
  const [orderRows, eventRows, catalogue, sold, demand] = await Promise.all([
    db
      .select({
        id: orders.id,
        createdAt: orders.createdAt,
        total: orders.total,
        giftCardDiscount: orders.giftCardDiscount,
        storeCreditApplied: orders.storeCreditApplied,
        refundedAmount: legacyRefundedAmount,
        repeat: sql<number>`EXISTS(SELECT 1 FROM orders earlier WHERE LOWER(earlier.customerEmail)=LOWER(${orders.customerEmail}) AND earlier.paymentStatus IN ('paid','refunded') AND (earlier.createdAt < ${orders.createdAt} OR (earlier.createdAt = ${orders.createdAt} AND earlier.id < ${orders.id})))`,
      })
      .from(orders)
      .where(
        and(
          gte(orders.createdAt, previousStart),
          lt(orders.createdAt, now),
          inArray(orders.paymentStatus, ["paid", "refunded"])
        )
      )
      .limit(10001),
    db
      .select({
        id: analyticsEvents.id,
        createdAt: analyticsEvents.createdAt,
        sessionId: analyticsEvents.sessionId,
        eventType: analyticsEvents.eventType,
        productSlug: analyticsEvents.productSlug,
        metadata: analyticsEvents.metadata,
      })
      .from(analyticsEvents)
      .where(
        and(
          gte(analyticsEvents.createdAt, start),
          lt(analyticsEvents.createdAt, now),
          eq(analyticsEvents.consentAnalytics, true)
        )
      )
      .orderBy(asc(analyticsEvents.id))
      .limit(50001),
    db
      .select({
        slug: products.slug,
        name: products.name,
        stockQty: products.stockQty,
      })
      .from(products),
    db
      .select({
        slug: orderItems.productSlug,
        units: sql<number>`SUM(${orderItems.quantity})`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(
        and(
          gte(orders.createdAt, start),
          lt(orders.createdAt, now),
          inArray(orders.paymentStatus, ["paid", "refunded"])
        )
      )
      .groupBy(orderItems.productSlug),
    db
      .select({
        slug: waitlist.productSlug,
        total: sql<number>`COUNT(DISTINCT LOWER(${waitlist.email}))`,
      })
      .from(waitlist)
      .where(and(gte(waitlist.createdAt, start), lt(waitlist.createdAt, now)))
      .groupBy(waitlist.productSlug),
  ]);
  if (orderRows.length > 10000 || eventRows.length > 50000)
    throw new Error(
      "This period exceeds the interactive report limit. Choose a shorter period; no partial totals are shown."
    );
  return summariseBusinessReport(
    days,
    now,
    orderRows,
    eventRows,
    catalogue.map(p => ({
      ...p,
      units: Number(sold.find(s => s.slug === p.slug)?.units ?? 0),
      waiters: Number(demand.find(d => d.slug === p.slug)?.total ?? 0),
    }))
  );
}
