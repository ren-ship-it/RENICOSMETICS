import { retryPendingEnquiryNotifications } from "./contact/enquiries";
import {timingSafeEqual} from "node:crypto";
import { generateBrief } from "./ai/sidekickReports";
import { reconcileCommerce } from "./commerce/worker";
/**
 * Heartbeat - scheduled job runner.
 *
 * Exposes a POST /api/heartbeat endpoint that is called by an external scheduler
 * (Manus Heartbeat, a cron job, or any HTTP caller with the correct secret).
 * Each job is identified by a `job` query parameter.
 *
 * Supported jobs:
 *  - cart_recovery         : Send abandoned-cart reminder emails to consented shoppers.
 *  - weekly_digest         : Email the weekly business intelligence digest to the owner.
 *  - low_stock_alerts      : Notify the owner of any products below their reorder threshold.
 *  - token_purge           : Delete expired password-reset tokens from the database.
 *  - data_retention        : Purge old analytics events and AI decision log entries.
 *  - review_prompt_emails  : Send 21-day post-dispatch review invitation emails.
 *
 * Security: requests must include the `x-heartbeat-secret` header matching
 * dedicated HEARTBEAT_SECRET env var (at least 32 characters). This prevents
 * unauthenticated callers from triggering jobs.
 */
import express, { type Express, Request, Response } from "express";
import { ENV } from "./_core/env";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./email";
import { digestEmail, reviewPromptEmail, winBackEmail, reorderReminderEmail, birthdayEmail, postQuizDay3Email, postQuizDay7Email, dailyFulfilmentSummaryEmail } from "./email/templates";
import { buildSnapshot } from "./analytics/sidekick";
import { deriveAlerts } from "./analytics/alerts";
import { getDb, getOperationsCockpit, recordOperationsJobFailure, resolveOperationsJobFailure, syncOperationsAlerts } from "./db";
import { emailDeliveryEvents, passwordResetTokens, analyticsEvents, aiDecisionLog, orders, orderItems, customers, products } from "../drizzle/schema";
import { lt, and, or, sql, isNull, isNotNull, lte, eq, gte } from "drizzle-orm";
import { sendCartReminders } from "./cart/router";

const HEARTBEAT_SECRET = process.env.HEARTBEAT_SECRET ?? "";

// ─── Job implementations ─────────────────────────────────────────────────────

async function runCartRecovery(stage: 1 | 2 | 3 = 1): Promise<{ sent: number; candidates: number }> {
  return sendCartReminders(stage);
}

async function runWeeklyDigest(): Promise<{ emailed: boolean }> {
  const windowDays = 7;
  const snapshot = await buildSnapshot(windowDays);
  const alerts = deriveAlerts(snapshot);
  const criticalAlerts = alerts.filter(a => a.severity === "critical" || a.severity === "high");
  const periodLabel = `Last ${windowDays} days`;

  // Build metrics array for the digest email.
  const metrics = [
    { label: "Total Revenue", value: `$${(snapshot.commerce?.totalRevenue ?? 0).toFixed(2)} AUD` },
    { label: "Orders", value: String(snapshot.commerce?.totalOrders ?? 0) },
    { label: "Customers", value: String(snapshot.commerce?.totalCustomers ?? 0) },
    { label: "Cart Abandonment Rate", value: `${snapshot.cart?.abandonmentRate ?? 0}%` },
    { label: "Low Stock Items", value: String(snapshot.commerce?.lowStockCount ?? 0) },
  ];

  // Notify via Manus notification system (always available).
  const notifContent = metrics.map(m => `${m.label}: ${m.value}`).join("\n") +
    (criticalAlerts.length > 0 ? `\n\nAlerts:\n${criticalAlerts.map(a => `• [${a.severity}] ${a.title}`).join("\n")}` : "");
  await notifyOwner({
    title: `Weekly Digest - ${new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}`,
    content: notifContent,
  }).catch(() => {});

  // Also email if OWNER_EMAIL is configured.
  let emailed = false;
  if (ENV.ownerEmail) {
    const email = digestEmail({
      subject: `Reni Cosmetics - ${periodLabel} Business Digest`,
      periodLabel,
      metrics,
      alerts: criticalAlerts.map(a => ({ severity: a.severity as "critical" | "high" | "medium" | "low", title: a.title, recommendedAction: a.recommendedAction })),
    });
    emailed = await sendEmail({ to: ENV.ownerEmail, ...email }).catch(() => false);
  }

  return { emailed };
}

async function runLowStockAlerts(): Promise<{ alertsSent: number }> {
  // Stock issues now live in the Operations Cockpit and are included in the
  // one daily brief. This prevents a normal stock event producing both an
  // owner notification and a duplicate email.
  const alerts = await syncOperationsAlerts();
  const stockAlerts = alerts.filter(alert => alert.category === "inventory");
  return { alertsSent: stockAlerts.length };
}

export async function runTokenPurge(): Promise<{ deleted: number }> {
  const db = await getDb();
  if (!db) throw new Error('Token purge database unavailable');
  try {
    const result = await db
      .delete(passwordResetTokens)
      .where(lt(passwordResetTokens.expiresAt, new Date()));
    return { deleted: Number((Array.isArray(result)?result[0]:result as unknown as {affectedRows?:number})?.affectedRows ?? 0) };
  } catch (e) {
    console.warn("[heartbeat] token_purge failed:", e);
    throw new Error('Token purge failed');
  }
}

/**
 * D-07: Data retention - purge analytics events older than 365 days and
 * AI decision log entries older than 180 days to keep the DB lean.
 */
export async function runDataRetention(): Promise<{ analyticsDeleted: number; decisionLogDeleted: number }> {
  const db = await getDb();
  if (!db) throw new Error('Retention database unavailable');

  await db.delete(emailDeliveryEvents).where(lt(emailDeliveryEvents.receivedAt,new Date(Date.now()-90*86400000)));
  const cutoff30 = new Date(Date.now()-30*86400000);
  const cutoff365 = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const cutoff180 = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);

  let failed = false;
  let analyticsDeleted = 0;
  let decisionLogDeleted = 0;

  try {
    const r1 = await db.delete(analyticsEvents).where(or(and(eq(analyticsEvents.module, "session_journeys"),lt(analyticsEvents.createdAt,cutoff30)),lt(analyticsEvents.createdAt, cutoff365), and(eq(analyticsEvents.module, "shopping_feedback"), lt(analyticsEvents.createdAt, cutoff180))));
    analyticsDeleted = Number((Array.isArray(r1)?r1[0]:r1 as unknown as {affectedRows?:number})?.affectedRows ?? 0);
  } catch (e) {
    failed=true;
    console.warn("[heartbeat] data_retention analytics purge failed:", e);
  }

  try {
    const r2 = await db.delete(aiDecisionLog).where(lt(aiDecisionLog.createdAt, cutoff180));
    decisionLogDeleted = Number((Array.isArray(r2)?r2[0]:r2 as unknown as {affectedRows?:number})?.affectedRows ?? 0);
  } catch (e) {
    failed=true;
    console.warn("[heartbeat] data_retention decision log purge failed:", e);
  }

  if(failed)throw new Error("Retention partially failed; inspect job failures before recording success.");
  console.log(`[heartbeat] data_retention: removed ${analyticsDeleted} analytics events, ${decisionLogDeleted} decision log entries`);
  return { analyticsDeleted, decisionLogDeleted };
}

/**
 * Review prompt emails.
 *
 * Finds all shipped orders where:
 *   - dispatchedAt is set and is at least 21 days ago
 *   - reviewPromptSentAt is NULL (prompt not yet sent)
 *   - paymentStatus is 'paid'
 *
 * For each qualifying order, fetches the first order item, builds the review
 * URL, sends the email, and marks reviewPromptSentAt to prevent re-sending.
 *
 * Safe to run daily - the isNull(reviewPromptSentAt) guard is idempotent.
 */
export async function runReviewPromptEmails(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };

  const cutoff = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);

  let sent = 0;
  let skipped = 0;

  try {
    // Find qualifying orders.
    const candidates = await db
      .select()
      .from(orders)
      .where(
        and(
          isNotNull(orders.dispatchedAt),
          lte(orders.dispatchedAt, cutoff),
          isNull(orders.reviewPromptSentAt),
          // Only send to paid orders that have actually shipped (not refunded or cancelled since).
          isNotNull(orders.trackingNumber),
          eq(orders.paymentStatus, "paid"),
        ),
      )
      .limit(100); // Process at most 100 per run to avoid rate limits.

    for (const order of candidates) {
      try {
        // Fetch the first item to use as the featured product in the email.
        const items = await db
          .select()
          .from(orderItems)
          .where(sql`${orderItems.orderId} = ${order.id}`)
          .limit(1);

        const firstItem = items[0];
        if (!firstItem) {
          skipped++;
          continue;
        }

        const productSlug = firstItem.productSlug ?? firstItem.productName.toLowerCase().replace(/\s+/g, "-");
        const reviewUrl = `${ENV.appUrl || "https://renicosmetics.com"}/products/${productSlug}#reviews`;

        const email = reviewPromptEmail({
          customerName: order.customerName ?? undefined,
          productName: firstItem.productName,
          orderNumber: order.orderNumber,
          reviewUrl,
        });

        const delivered = await sendEmail({ to: order.customerEmail, purpose: "marketing", ...email });

        if (delivered) {
          // Mark as sent so this order is never processed again.
          await db
            .update(orders)
            .set({ reviewPromptSentAt: new Date() })
            .where(sql`${orders.id} = ${order.id}`);
          sent++;
        } else {
          skipped++;
        }
      } catch (innerErr) {
        console.warn(`[heartbeat] review_prompt_emails: failed for order ${order.orderNumber}:`, innerErr);
        skipped++;
      }
    }
  } catch (e) {
    console.warn("[heartbeat] review_prompt_emails query failed:", e);
  }

  console.log(`[heartbeat] review_prompt_emails: sent=${sent} skipped=${skipped}`);
  return { sent, skipped };
}

/**
 * Win-back: send a re-engagement email to customers who placed at least one order
 * but have not ordered again in 60–90 days and have acceptsMarketing = true.
 * Safe to run weekly - uses a winBackSentAt guard on the customer record.
 * NOTE: winBackSentAt is tracked via a separate check to avoid re-sending within 90 days.
 */
async function runWinBack(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };

  const cutoff60 = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const cutoff90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const cutoff90Guard = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // must not have received win-back in last 90 days
  const shopUrl = `${ENV.appUrl || "https://renicosmetics.com"}/shop`;

  let sent = 0;
  let skipped = 0;

  try {
    // Find customers with at least one order, marketing consent, and no win-back in last 90 days
    const candidates = await db
      .select({
        id: customers.id,
        email: customers.email,
        firstName: customers.firstName,
        totalOrders: customers.totalOrders,
        winBackSentAt: customers.winBackSentAt,
      })
      .from(customers)
      .where(
        and(
          eq(customers.acceptsMarketing, true),
          gte(customers.totalOrders, 1),
          // Only include customers who have never received a win-back, or received one >90 days ago
          sql`(${customers.winBackSentAt} IS NULL OR ${customers.winBackSentAt} < ${cutoff90Guard})`,
        )
      )
      .limit(200);

    for (const customer of candidates) {
      try {
        // Check last order date for this customer
        const lastOrders = await db
          .select({ createdAt: orders.createdAt })
          .from(orders)
          .where(eq(orders.customerEmail, customer.email))
          .orderBy(sql`${orders.createdAt} DESC`)
          .limit(1);

        const lastOrderDate = lastOrders[0]?.createdAt;
        if (!lastOrderDate) { skipped++; continue; }

        const daysSince = Math.floor((Date.now() - lastOrderDate.getTime()) / (24 * 60 * 60 * 1000));

        // Only target 60-90 day lapsed customers
        if (lastOrderDate > cutoff60 || lastOrderDate < cutoff90) { skipped++; continue; }

        const email = winBackEmail({ firstName: customer.firstName, daysSinceOrder: daysSince, shopUrl });
        const delivered = await sendEmail({ to: customer.email, purpose: "marketing", ...email });
        if (delivered) {
          // Record the send timestamp to prevent re-sending within 90 days
          await db.update(customers).set({ winBackSentAt: new Date() }).where(eq(customers.id, customer.id));
          sent++;
        } else {
          skipped++;
        }
      } catch (innerErr) {
        console.warn(`[heartbeat] win_back: failed for ${customer.email}:`, innerErr);
        skipped++;
      }
    }
  } catch (e) {
    console.warn("[heartbeat] win_back query failed:", e);
  }

  console.log(`[heartbeat] win_back: sent=${sent} skipped=${skipped}`);
  return { sent, skipped };
}

/**
 * Reorder reminders: send a reorder nudge to customers who purchased a product
 * 60 days ago and have not reordered it since. Marketing consent required.
 */
export async function runReorderReminders(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };

  const cutoff60 = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const cutoff75 = new Date(Date.now() - 75 * 24 * 60 * 60 * 1000);

  let sent = 0;
  let skipped = 0;

  try {
    // Find orders placed 60-75 days ago with marketing-consented customers
    const candidateOrders = await db
      .select({
        customerEmail: orders.customerEmail,
        customerName: orders.customerName,
        orderId: orders.id,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(
        and(
          gte(orders.createdAt, cutoff75),
          lt(orders.createdAt, cutoff60),
          eq(orders.paymentStatus, "paid"),
          // The window is 15 days wide and the job runs daily: without this marker one order produced a reminder a day.
          isNull(orders.reorderReminderSentAt),
        )
      )
      .limit(100);

    for (const order of candidateOrders) {
      try {
        // Check marketing consent
        const cust = await db
          .select({ acceptsMarketing: customers.acceptsMarketing, firstName: customers.firstName })
          .from(customers)
          .where(eq(customers.email, order.customerEmail))
          .limit(1);

        if (!cust[0]?.acceptsMarketing) { skipped++; continue; }

        // Get first item from order
        const items = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, order.orderId))
          .limit(1);

        const item = items[0];
        if (!item) { skipped++; continue; }

        const productSlug = item.productSlug ?? item.productName.toLowerCase().replace(/\s+/g, "-");

        // BUG-C fix: skip if the customer has already reordered this product since the original order
        const laterOrders = await db
          .select({ id: orderItems.id })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(
            and(
              eq(orders.customerEmail, order.customerEmail),
              eq(orders.paymentStatus, "paid"),
              sql`${orders.createdAt} > ${order.createdAt}`,
              sql`(${orderItems.productSlug} = ${productSlug} OR ${orderItems.productName} = ${item.productName})`,
            )
          )
          .limit(1);
        const hasReordered = laterOrders.length > 0;
        if (hasReordered) { skipped++; continue; }

        const daysSince = Math.floor((Date.now() - order.createdAt.getTime()) / (24 * 60 * 60 * 1000));

        const email = reorderReminderEmail({
          firstName: cust[0].firstName,
          productName: item.productName,
          productSlug,
          daysSincePurchase: daysSince,
        });

        const delivered = await sendEmail({ to: order.customerEmail, purpose: "marketing", idempotencyKey: `reorder-${order.orderId}`, ...email });
        if (delivered) {
          await db.update(orders).set({ reorderReminderSentAt: new Date() }).where(eq(orders.id, order.orderId));
          sent++;
        } else skipped++;
      } catch (innerErr) {
        console.warn(`[heartbeat] reorder_reminders: failed for order ${order.orderId}:`, innerErr);
        skipped++;
      }
    }
  } catch (e) {
    console.warn("[heartbeat] reorder_reminders query failed:", e);
  }

  console.log(`[heartbeat] reorder_reminders: sent=${sent} skipped=${skipped}`);
  return { sent, skipped };
}

/**
 * Birthday emails: send a birthday discount email to customers whose birthday is today.
 * Safe to run daily - uses a birthdaySentAt guard (stored as a siteSettings row keyed by
 * customer id + year) to prevent duplicate sends in the same calendar year.
 */
async function runBirthdayEmails(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };
  const today = new Date();
  const currentYear = today.getFullYear();
  const todayMD = `${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  let sent = 0;
  let skipped = 0;
  try {
    const candidates = await db
      .select({ id: customers.id, email: customers.email, firstName: customers.firstName, dateOfBirth: customers.dateOfBirth, birthdaySentYear: customers.birthdaySentYear })
      .from(customers)
      .where(and(eq(customers.acceptsMarketing, true), isNotNull(customers.dateOfBirth)))
      .limit(500);
    for (const customer of candidates) {
      try {
        if (!customer.dateOfBirth) { skipped++; continue; }
        // dateOfBirth is stored as a date string 'YYYY-MM-DD'
        const dob = String(customer.dateOfBirth);
        const dobMD = dob.slice(5, 10); // MM-DD
        if (dobMD !== todayMD) { skipped++; continue; }
        // Guard: skip if we already sent a birthday email this calendar year
        if (customer.birthdaySentYear === currentYear) { skipped++; continue; }
        const email = birthdayEmail({ firstName: customer.firstName });
        const delivered = await sendEmail({ to: customer.email, purpose: "marketing", ...email });
        if (delivered) {
          // Record the year to prevent duplicate sends within the same calendar year
          await db.update(customers).set({ birthdaySentYear: currentYear }).where(eq(customers.id, customer.id));
          sent++;
        } else {
          skipped++;
        }
      } catch (innerErr) {
        console.warn(`[heartbeat] birthday_emails: failed for ${customer.email}:`, innerErr);
        skipped++;
      }
    }
  } catch (e) {
    console.warn("[heartbeat] birthday_emails query failed:", e);
  }
  console.log(`[heartbeat] birthday_emails: sent=${sent} skipped=${skipped}`);
  return { sent, skipped };
}

/**
 * Post-quiz follow-up: send day-3 and day-7 follow-up emails to customers who
 * completed the quiz but have not yet placed an order.
 * Reads quiz_complete analytics events to find candidates.
 */
async function runPostQuizFollowUp(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };
  const now = Date.now();
  const day3Start = new Date(now - 4 * 24 * 60 * 60 * 1000);
  const day3End = new Date(now - 3 * 24 * 60 * 60 * 1000);
  const day7Start = new Date(now - 8 * 24 * 60 * 60 * 1000);
  const day7End = new Date(now - 7 * 24 * 60 * 60 * 1000);
  let sent = 0;
  let skipped = 0;
  try {
    // Day-3 candidates: quiz_complete events 3-4 days ago with a captured email
    const day3Events = await db
      .select({ visitorId: analyticsEvents.visitorId, createdAt: analyticsEvents.createdAt })
      .from(analyticsEvents)
      .where(
        and(
          eq(analyticsEvents.eventType, "quiz_complete"),
          gte(analyticsEvents.createdAt, day3End),
          lt(analyticsEvents.createdAt, day3Start),
        )
      )
      .limit(100);
    for (const ev of day3Events) {
      try {
        // Find customer by visitorId stored in the analytics event metadata
        // The quiz_complete event stores the customer email in the metadata field
        const evWithMeta = await db
          .select({ metadata: analyticsEvents.metadata })
          .from(analyticsEvents)
          .where(and(eq(analyticsEvents.visitorId, ev.visitorId), eq(analyticsEvents.eventType, "quiz_complete")))
          .limit(1);
        const meta = evWithMeta[0]?.metadata as Record<string, unknown> | null;
        const customerEmail = meta?.email as string | undefined;
        if (!customerEmail) { skipped++; continue; }
        const cust = await db
          .select({ email: customers.email, firstName: customers.firstName, totalOrders: customers.totalOrders, quizResult: customers.quizResult })
          .from(customers)
          .where(and(eq(customers.email, customerEmail), eq(customers.acceptsMarketing, true)))
          .limit(1);
        if (!cust[0] || cust[0].totalOrders > 0) { skipped++; continue; }
        // BUG-D fix: read product slugs from quizResult instead of passing empty array
        // quizResult is an array of product slugs; map to the shape expected by the email template
        const quizSlugs = (cust[0].quizResult as string[] | null) ?? [];
        const day3Products = quizSlugs.map(slug => ({ name: slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()), slug, reason: "Suggested by the Routine Finder for the concern you selected" }));
        const email = postQuizDay3Email({ firstName: cust[0].firstName, products: day3Products });
        const delivered = await sendEmail({ to: cust[0].email, purpose: "marketing", ...email });
        if (delivered) sent++; else skipped++;
      } catch { skipped++; }
    }
    // Day-7 candidates
    const day7Events = await db
      .select({ visitorId: analyticsEvents.visitorId, createdAt: analyticsEvents.createdAt })
      .from(analyticsEvents)
      .where(
        and(
          eq(analyticsEvents.eventType, "quiz_complete"),
          gte(analyticsEvents.createdAt, day7End),
          lt(analyticsEvents.createdAt, day7Start),
        )
      )
      .limit(100);
    for (const ev of day7Events) {
      try {
        const evWithMeta = await db
          .select({ metadata: analyticsEvents.metadata })
          .from(analyticsEvents)
          .where(and(eq(analyticsEvents.visitorId, ev.visitorId), eq(analyticsEvents.eventType, "quiz_complete")))
          .limit(1);
        const meta = evWithMeta[0]?.metadata as Record<string, unknown> | null;
        const customerEmail = meta?.email as string | undefined;
        if (!customerEmail) { skipped++; continue; }
        const cust = await db
          .select({ email: customers.email, firstName: customers.firstName, totalOrders: customers.totalOrders, quizResult: customers.quizResult })
          .from(customers)
          .where(and(eq(customers.email, customerEmail), eq(customers.acceptsMarketing, true)))
          .limit(1);
        if (!cust[0] || cust[0].totalOrders > 0) { skipped++; continue; }
        // BUG-D fix: read product slugs from quizResult instead of passing empty array
        const quizSlugs7 = (cust[0].quizResult as string[] | null) ?? [];
        const day7Products = quizSlugs7.map(slug => ({ name: slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()), slug }));
        const email = postQuizDay7Email({ firstName: cust[0].firstName, products: day7Products });
        const delivered = await sendEmail({ to: cust[0].email, purpose: "marketing", ...email });
        if (delivered) sent++; else skipped++;
      } catch { skipped++; }
    }
  } catch (e) {
    console.warn("[heartbeat] post_quiz_followup query failed:", e);
  }
  console.log(`[heartbeat] post_quiz_followup: sent=${sent} skipped=${skipped}`);
  return { sent, skipped };
}

/**
 * Daily fulfilment summary: sent at 7am with pending/processing order counts,
 * 24-hour revenue, and low-stock alerts so the team can prepare for dispatch.
 */
async function runDailyFulfilmentSummary(): Promise<{ emailed: boolean; pendingOrders: number; processingOrders: number }> {
  const db = await getDb();
  if (!db) return { emailed: false, pendingOrders: 0, processingOrders: 0 };

  const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  // Count pending and processing orders
  let pendingOrders = 0;
  let processingOrders = 0;
  let totalRevenue24h = 0;
  const recentOrders: Array<{ orderNumber: string; customerName?: string | null; total: string; status: string }> = [];

  try {
    const allPending = await db
      .select({ orderNumber: orders.orderNumber, customerName: orders.customerName, total: orders.total, status: orders.status, createdAt: orders.createdAt })
      .from(orders)
      .where(and(eq(orders.paymentStatus, "paid"), sql`${orders.status} IN ('pending', 'processing')`));

    for (const o of allPending) {
      if (o.status === "pending") pendingOrders++;
      else if (o.status === "processing") processingOrders++;
      recentOrders.push({ orderNumber: o.orderNumber, customerName: o.customerName, total: o.total, status: o.status });
    }

    // Revenue from last 24h
    const revenue24h = await db
      .select({ total: orders.total })
      .from(orders)
      .where(and(eq(orders.paymentStatus, "paid"), gte(orders.createdAt, cutoff24h)));
    totalRevenue24h = revenue24h.reduce((s, o) => s + parseFloat(o.total ?? "0"), 0);
  } catch (e) {
    console.warn("[heartbeat] daily_fulfilment_summary: orders query failed:", e);
  }

  // Low stock products
  let lowStockProducts: Array<{ name: string; stockQty: number; threshold: number }> = [];
  try {
    const lowStock = await db
      .select({ name: products.name, stockQty: products.stockQty, lowStockThreshold: products.lowStockThreshold })
      .from(products)
      .where(sql`${products.stockQty} <= ${products.lowStockThreshold}`);
    lowStockProducts = lowStock.map(p => ({ name: p.name, stockQty: p.stockQty ?? 0, threshold: p.lowStockThreshold ?? 10 }));
  } catch (e) {
    console.warn("[heartbeat] daily_fulfilment_summary: low stock query failed:", e);
  }

  const date = new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const cockpit = await getOperationsCockpit();
  const operationalAlerts = cockpit.alerts
    .filter(alert => alert.status === "open")
    .map(alert => ({ severity: alert.severity, title: alert.title, recommendedAction: alert.recommendedAction }));

  let emailed = false;
  if (ENV.ownerEmail) {
    const email = dailyFulfilmentSummaryEmail({
      date,
      pendingOrders,
      processingOrders,
      totalRevenue24h,
      currency: "AUD",
      lowStockProducts,
      recentOrders: recentOrders.slice(0, 10),
      operationalAlerts,
    });
    emailed = await sendEmail({ to: ENV.ownerEmail, ...email }).catch(() => false);
  }

  console.log(`[heartbeat] daily_fulfilment_summary: pending=${pendingOrders} processing=${processingOrders} revenue=$${totalRevenue24h.toFixed(2)} lowStock=${lowStockProducts.length}`);
  return { emailed, pendingOrders, processingOrders };
}

// ─── Route registration ───────────────────────────────────────────────────────

export function registerHeartbeatRoutes(app: Express): void {
  // The route is registered before the app-wide JSON parser, so parse a small body here:
  // schedulers may send {"job": ...} in the body instead of ?job=.
  app.post("/api/heartbeat", express.json({ limit: "16kb" }), async (req: Request, res: Response) => {
    // Authenticate the caller.
    const secret = req.headers["x-heartbeat-secret"] as string | undefined;
    if (HEARTBEAT_SECRET.length < 32 || typeof secret !== "string" || Buffer.byteLength(secret)!==Buffer.byteLength(HEARTBEAT_SECRET) || !timingSafeEqual(Buffer.from(secret),Buffer.from(HEARTBEAT_SECRET))) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const job = (req.query.job as string) ?? (req.body?.job as string);
    if (!job) {
      res.status(400).json({ error: "Missing job parameter" });
      return;
    }

    console.log(`[heartbeat] Running job: ${job}`);
    const startedAt = Date.now();

    try {
      let result: Record<string, unknown> = {};

      switch (job) {
        case "sidekick_brief":
          { const brief=await generateBrief(30); result={reportId:brief.id,generatedAt:brief.generatedAt}; }
          break;
        case "commerce_reconcile":
          result = await reconcileCommerce();
          break;
        case "cart_recovery":
          result = await runCartRecovery(1);
          break;
        case "cart_recovery_24h":
          result = await runCartRecovery(2);
          break;
        case "cart_recovery_72h":
          result = await runCartRecovery(3);
          break;
        case "weekly_digest":
          result = await runWeeklyDigest();
          break;
        case "low_stock_alerts":
          result = await runLowStockAlerts();
          break;
        case "token_purge":
          result = await runTokenPurge();
          break;
        case "enquiry_notifications":
          result = await retryPendingEnquiryNotifications();
          break;
        case "data_retention":
          result = await runDataRetention();
          break;
        case "review_prompt_emails":
          result = await runReviewPromptEmails();
          break;
        case "win_back":
          result = await runWinBack();
          break;
        case "reorder_reminders":
          result = await runReorderReminders();
          break;
        case "birthday_emails":
          result = await runBirthdayEmails();
          break;
        case "post_quiz_followup":
          result = await runPostQuizFollowUp();
          break;
        case "daily_fulfilment_summary":
          result = await runDailyFulfilmentSummary();
          break;
        default:
          res.status(400).json({ error: `Unknown job: ${job}` });
          return;
      }

      const durationMs = Date.now() - startedAt;
      await resolveOperationsJobFailure(job);
      console.log(`[heartbeat] Job "${job}" completed in ${durationMs}ms:`, result);
      res.json({ ok: true, job, durationMs, result });
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      console.error(`[heartbeat] Job "${job}" failed after ${durationMs}ms:`, err);
      await recordOperationsJobFailure(job).catch(() => {});
      res.status(500).json({ ok: false, job, durationMs, error: "Job failed; review the private server logs and operations alerts." });
    }
  });

  // Health check - useful for scheduler to verify the endpoint is reachable.
  app.get("/api/heartbeat", (_req: Request, res: Response) => {
    res.json({ ok: true, jobs: ["enquiry_notifications", "sidekick_brief", "commerce_reconcile", "cart_recovery", "cart_recovery_24h", "cart_recovery_72h", "weekly_digest", "low_stock_alerts", "token_purge", "data_retention", "review_prompt_emails", "win_back", "reorder_reminders", "birthday_emails", "post_quiz_followup", "daily_fulfilment_summary"] });
  });
}
