import { storedJson } from "./rules";
import type Stripe from "stripe";
import { and, eq, isNull, lt } from "drizzle-orm";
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
import { sendEmail } from "../email";
import { orderConfirmationEmail, refundEmail } from "../email/templates";
import { upsertMembership } from "../membership";
import { notifyOwner } from "../_core/notification";
import { recomputeCustomerInsights } from "../analytics/insights";

/** Durable at-least-once email delivery. Provider key narrows duplicate delivery on crashes. */
export async function drainCommerceOutbox() {
  const db = await database();
  const pending = await db
    .select()
    .from(commerceOutbox)
    .where(isNull(commerceOutbox.deliveredAt))
    .limit(50);
  const failures: unknown[] = [];
  for (const candidate of pending)
    try {
      await db.transaction(async tx => {
        const [row] = await tx
          .select()
          .from(commerceOutbox)
          .where(eq(commerceOutbox.id, candidate.id))
          .for("update");
        if (!row || row.deliveredAt) return;
        let sent = false;
        if (row.kind === "order_paid") {
          const s = storedJson<Snapshot & { orderNumber: string }>(row.payload);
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
          const p = storedJson<{
            email: string;
            orderNumber: string;
            amount: number;
            currency: string;
          }>(row.payload);
          sent = await sendEmail({
            to: p.email,
            idempotencyKey: row.id,
            ...refundEmail(p),
          });
          if (sent)
            void notifyOwner({
              title: `Refund processed: ${p.orderNumber}`,
              content: `Refund of $${p.amount.toFixed(2)} ${p.currency} issued to ${p.email}.`,
            }).catch(() => {});
        }
        if (!sent)
          throw new Error(`Commerce notification not delivered: ${row.id}`);
        await tx
          .update(commerceOutbox)
          .set({ deliveredAt: new Date() })
          .where(eq(commerceOutbox.id, row.id));
      });
    } catch (error) {
      failures.push(error);
      console.error("Commerce notification pending", candidate.id, error);
    }
  if (pending.length) void recomputeCustomerInsights().catch(() => {});
  if (failures.length)
    throw new AggregateError(
      failures,
      "Some commerce notifications remain pending"
    );
  return { examined: pending.length };
}

export async function reconcileCommerce() {
  const db = await database(),
    stripe = getStripe();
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
  for (const attempt of pending) {
    try {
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
  try {
    await drainCommerceOutbox();
  } catch (error) {
    failures.push(error);
  }
  if (failures.length)
    throw new AggregateError(
      failures,
      "Some commerce operations require another retry or manual reconciliation"
    );
  return { checkouts: pending.length, refunds: refunds.length };
}
