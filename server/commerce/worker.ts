import { storedJson } from "./rules";
import type Stripe from "stripe";
import { and, asc, desc, eq, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import {
  checkoutAttempts,
  commerceOutbox,
  refundOperations,
} from "../../drizzle/schema";
import {
  database,
  releaseCheckout,
  settleCheckout,
  type Snapshot,
} from "./checkout";
import { completeRefund } from "./refunds";
import { getStripe } from "../_core/stripe";
import { appOrigin, isEmailConfigured, sendEmail } from "../email";
import { deliverySuppressed } from "../email/webhook";
import {
  deliveryConfirmationEmail,
  enquiryAcknowledgementEmail,
  orderCancellationEmail,
  orderConfirmationEmail,
  refundEmail,
  shipmentEmail,
} from "../email/templates";
import { upsertMembership } from "../membership";
import { notifyOwner } from "../_core/notification";
import { recomputeCustomerInsights } from "../analytics/insights";

export const OUTBOX_MAX_ATTEMPTS = 8;
export const OUTBOX_BATCH = 50;
export type OutboxKind =
  | "order_paid"
  | "refund"
  | "order_shipped"
  | "order_delivered"
  | "order_cancelled"
  | "enquiry_ack";

/** Exponential backoff: 1, 2, 4 … minutes, capped at 6 hours. */
export function outboxBackoffMs(attempts: number) {
  return Math.min(2 ** Math.max(0, attempts - 1) * 60_000, 6 * 3_600_000);
}

/**
 * Queue a customer email durably. The id is deterministic per business event
 * (e.g. `shipped:<orderId>`), so repeated status changes or retried requests
 * never queue the same email twice. Returns false when it was already queued.
 */
export async function enqueueCustomerEmail(id: string, kind: OutboxKind, payload: Record<string, unknown>) {
  const db = await database();
  const [result] = (await db
    .insert(commerceOutbox)
    .ignore()
    .values({ id, kind, payload })) as unknown as [{ affectedRows: number }];
  return result.affectedRows === 1;
}

type Outcome = "delivered" | "suppressed" | "retry";

async function deliverOutboxRow(row: typeof commerceOutbox.$inferSelect): Promise<Outcome> {
  const recipient = (storedJson<{ email?: string }>(row.payload).email ?? "").trim();
  if (!recipient) throw new Error("Outbox payload has no recipient");
  if (await deliverySuppressed(recipient)) return "suppressed";
  let sent = false;
  if (row.kind === "order_paid") {
    const s = storedJson<Snapshot & { orderNumber: string }>(row.payload);
    // Membership tier is derived from the customer's stored total spend, so re-running on retry is idempotent.
    await upsertMembership(s.email, s.total / 100);
    sent = await sendEmail({
      to: s.email,
      idempotencyKey: row.id,
      ...orderConfirmationEmail({
        orderNumber: s.orderNumber,
        customerName: s.name,
        items: s.items.map(i => ({
          name: i.name,
          quantity: i.quantity,
          lineTotal: (i.price * i.quantity) / 100,
        })),
        subtotal: s.subtotal / 100,
        bundleDiscount: s.bundleDiscount / 100,
        shippingCost: s.shippingCost / 100,
        total: s.total / 100,
        currency: "AUD",
      }),
    });
    if (sent)
      void notifyOwner({
        title: `New paid order ${s.orderNumber}`,
        content: `From: ${s.name} (${s.email}). Total: $${(s.total / 100).toFixed(2)} AUD.`,
      }).catch(() => {});
  } else if (row.kind === "refund") {
    const p = storedJson<{ email: string; orderNumber: string; amount: number; currency: string }>(row.payload);
    sent = await sendEmail({ to: p.email, idempotencyKey: row.id, ...refundEmail(p) });
    if (sent)
      void notifyOwner({
        title: `Refund processed: ${p.orderNumber}`,
        content: `Refund of $${p.amount.toFixed(2)} ${p.currency} issued to ${p.email}.`,
      }).catch(() => {});
  } else if (row.kind === "order_shipped") {
    const p = storedJson<{ email: string; orderNumber: string; trackingNumber?: string; customerName?: string }>(row.payload);
    sent = await sendEmail({
      to: p.email,
      idempotencyKey: row.id,
      ...shipmentEmail({ orderNumber: p.orderNumber, customerName: p.customerName, trackingNumber: p.trackingNumber, trackingUrl: `${appOrigin()}/track-order` }),
    });
  } else if (row.kind === "order_delivered") {
    const p = storedJson<{ email: string; orderNumber: string; customerName?: string }>(row.payload);
    sent = await sendEmail({ to: p.email, idempotencyKey: row.id, ...deliveryConfirmationEmail({ orderNumber: p.orderNumber, customerName: p.customerName }) });
  } else if (row.kind === "order_cancelled") {
    const p = storedJson<{ email: string; orderNumber: string; customerName?: string | null }>(row.payload);
    sent = await sendEmail({ to: p.email, idempotencyKey: row.id, ...orderCancellationEmail({ orderNumber: p.orderNumber, customerName: p.customerName }) });
  } else if (row.kind === "enquiry_ack") {
    const p = storedJson<{ email: string; reference: string; name?: string }>(row.payload);
    sent = await sendEmail({ to: p.email, idempotencyKey: row.id, ...enquiryAcknowledgementEmail({ reference: p.reference, name: p.name }) });
  } else {
    throw new Error(`Unknown outbox kind: ${row.kind}`);
  }
  return sent ? "delivered" : "retry";
}

/**
 * Durable at-least-once customer email delivery.
 *
 * Each row records its own state (pending → delivered | failed | suppressed),
 * attempt count, last error and next due time. Failing rows back off and stop
 * after OUTBOX_MAX_ATTEMPTS, so a permanently failing address can no longer
 * starve newer emails. When the provider is not configured, rows stay pending
 * without consuming attempts. Email failure never changes the order itself.
 */
export async function drainCommerceOutbox() {
  const db = await database();
  const now = new Date();
  // Roll-forward repair: code from before the status column marks delivery with deliveredAt only. If such code
  // ran after migration 0034 (a rollback window), its rows read as pending. They are never re-sent (deliveredAt
  // is checked below and at send time), but they would raise a false stale-outbox alarm until repaired.
  await db
    .update(commerceOutbox)
    .set({ status: "delivered" })
    .where(and(eq(commerceOutbox.status, "pending"), isNotNull(commerceOutbox.deliveredAt)));
  const pending = await db
    .select()
    .from(commerceOutbox)
    .where(
      and(
        eq(commerceOutbox.status, "pending"),
        isNull(commerceOutbox.deliveredAt),
        or(isNull(commerceOutbox.nextAttemptAt), lte(commerceOutbox.nextAttemptAt, now))
      )
    )
    .orderBy(asc(commerceOutbox.createdAt))
    .limit(OUTBOX_BATCH);
  const providerReady = isEmailConfigured();
  const summary = { examined: pending.length, delivered: 0, retrying: 0, failed: 0, suppressed: 0, providerUnavailable: !providerReady };
  for (const candidate of pending) {
    let outcome: Outcome;
    let error: string | null = null;
    try {
      // Row lock: two workers cannot deliver the same row concurrently.
      outcome = await db.transaction(async tx => {
        const [row] = await tx.select().from(commerceOutbox).where(eq(commerceOutbox.id, candidate.id)).for("update");
        if (!row || row.status !== "pending" || row.deliveredAt) return "delivered" as Outcome;
        if (!providerReady) return "retry" as Outcome;
        const result = await deliverOutboxRow(row);
        if (result !== "retry")
          await tx
            .update(commerceOutbox)
            .set(result === "delivered" ? { status: "delivered", deliveredAt: new Date(), attempts: row.attempts + 1, lastError: null } : { status: "suppressed", lastError: "Recipient is on the suppression list (bounce or complaint)." })
            .where(eq(commerceOutbox.id, row.id));
        return result;
      });
      if (outcome === "retry") error = providerReady ? "Email provider did not accept the message." : "Email provider is not configured.";
    } catch (e) {
      outcome = "retry";
      error = (e instanceof Error ? e.message : String(e)).slice(0, 250);
    }
    if (outcome === "delivered") summary.delivered++;
    else if (outcome === "suppressed") summary.suppressed++;
    else if (!providerReady) {
      summary.retrying++;
      await db.update(commerceOutbox).set({ lastError: error }).where(eq(commerceOutbox.id, candidate.id)).catch(() => {});
    } else {
      const attempts = candidate.attempts + 1;
      const failed = attempts >= OUTBOX_MAX_ATTEMPTS;
      failed ? summary.failed++ : summary.retrying++;
      console.error("Commerce notification pending", candidate.id, error);
      await db
        .update(commerceOutbox)
        .set({ attempts, lastError: error, status: failed ? "failed" : "pending", nextAttemptAt: new Date(Date.now() + outboxBackoffMs(attempts)) })
        .where(and(eq(commerceOutbox.id, candidate.id), eq(commerceOutbox.status, "pending")))
        .catch(() => {});
    }
  }
  if (summary.delivered) void recomputeCustomerInsights().catch(() => {});
  if (summary.failed)
    void notifyOwner({
      title: "Customer emails need attention",
      content: `${summary.failed} customer email(s) could not be delivered after ${OUTBOX_MAX_ATTEMPTS} attempts. Review Admin → Messages → Email delivery.`,
    }).catch(() => {});
  return summary;
}

/** Admin: return a failed row to the queue for an immediate retry. */
export async function retryOutboxEmail(id: string) {
  const db = await database();
  const [result] = (await db
    .update(commerceOutbox)
    .set({ status: "pending", attempts: 0, nextAttemptAt: null, lastError: null })
    .where(and(eq(commerceOutbox.id, id), eq(commerceOutbox.status, "failed")))) as unknown as [{ affectedRows: number }];
  return result.affectedRows === 1;
}

export async function outboxOverview(limit = 50) {
  const db = await database();
  const counts = await db
    .select({ status: commerceOutbox.status, count: sql<number>`count(*)` })
    .from(commerceOutbox)
    .groupBy(commerceOutbox.status);
  const attention = await db
    .select({ id: commerceOutbox.id, kind: commerceOutbox.kind, status: commerceOutbox.status, attempts: commerceOutbox.attempts, lastError: commerceOutbox.lastError, nextAttemptAt: commerceOutbox.nextAttemptAt, createdAt: commerceOutbox.createdAt })
    .from(commerceOutbox)
    .where(or(eq(commerceOutbox.status, "failed"), eq(commerceOutbox.status, "suppressed"), and(eq(commerceOutbox.status, "pending"), sql`${commerceOutbox.attempts} > 0`)))
    .orderBy(desc(commerceOutbox.createdAt))
    .limit(limit);
  return {
    counts: Object.fromEntries(counts.map(c => [c.status, Number(c.count)])) as Record<string, number>,
    attention,
    providerConfigured: isEmailConfigured(),
  };
}

export async function reconcileCommerce() {
  const db = await database();
  const pending = await db
    .select()
    .from(checkoutAttempts)
    .where(
      and(
        eq(checkoutAttempts.status, "reserved"),
        lt(checkoutAttempts.expiresAt, new Date())
      )
    )
    .limit(100);
  const failures: unknown[] = [];
  let stripe: ReturnType<typeof getStripe> | null = null;
  if (pending.length)
    try {
      stripe = getStripe();
    } catch (error) {
      failures.push(error);
    }
  for (const attempt of pending) {
    try {
      if (!stripe) throw new Error("Stripe is not configured");
      let session: Stripe.Checkout.Session | null = attempt.sessionId
        ? await stripe.checkout.sessions.retrieve(attempt.sessionId)
        : null;
      if (!session) {
        // A crash can occur after Stripe accepts creation but before its id is saved.
        for await (const candidate of stripe.checkout.sessions.list({
          created: { gte: Math.floor(attempt.createdAt.getTime() / 1000) - 60 },
          limit: 100,
        })) {
          if (candidate.metadata?.attempt_id === attempt.id) {
            session = candidate;
            break;
          }
        }
        if (!session)
          throw new Error(
            `Unresolved checkout reservation ${attempt.id}; retain funds pending reconciliation`
          );
      }
      if (session.status === "expired") await releaseCheckout(session);
      else if (session.status === "complete")
        await settleCheckout(session, `reconcile:${session.id}`);
      // Async unpaid sessions retain reservations until the provider confirms success/failure.
    } catch (error) {
      failures.push(error);
      console.error("Checkout reconciliation pending", attempt.id, error);
    }
  }
  const refunds = await db
    .select()
    .from(refundOperations)
    .where(eq(refundOperations.status, "pending"))
    .limit(100);
  for (const refund of refunds)
    try {
      await completeRefund(refund.id);
    } catch (error) {
      failures.push(error);
      console.error("Refund reconciliation pending", refund.id, error);
    }
  let outbox: Awaited<ReturnType<typeof drainCommerceOutbox>> | null = null;
  try {
    outbox = await drainCommerceOutbox();
  } catch (error) {
    failures.push(error);
  }
  if (failures.length)
    throw new AggregateError(
      failures,
      "Some commerce operations require another retry or manual reconciliation"
    );
  return { checkouts: pending.length, refunds: refunds.length, outbox };
}
