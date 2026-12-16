import type Stripe from "stripe";
import { randomUUID } from "crypto";
import { and, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  orders,
  orderItems,
  customers,
  products,
  stockAdjustments,
  returnRequests,
  storeCredit,
  refundOperations,
  commerceOutbox,
  orderTimelineEvents,
  refundApprovalRequests,
  operationsAlerts,
  type User,
} from "../../drizzle/schema";
import { database } from "./checkout";
import { cents, money, refundTotals } from "./rules";
import { getStripe } from "../_core/stripe";
import { requiresRefundApproval } from "../staffPermissions";
import { createRefundApprovalRequest } from "../db";

export interface RefundInput {
  orderId: number;
  returnId?: number;
  amount?: number;
  method: "stripe" | "store_credit";
  restock: boolean;
  requestKey: string;
}

export const REFUND_FAILED_MESSAGE =
  "The provider declined this refund, so no money was returned and the order's refundable balance is unchanged. Check the Stripe refund record, then start a new refund (card or store credit).";

/** Persist intent before calling Stripe. A pending intent reserves refundable value. */
export async function processRefund(input: RefundInput, user: User) {
  const db = await database();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, input.orderId));
  if (!order)
    throw new TRPCError({ code: "NOT_FOUND", message: "Order not found." });
  const [prior] = await db
    .select()
    .from(refundOperations)
    .where(eq(refundOperations.requestKey, input.requestKey));
  const history = await db
    .select()
    .from(refundOperations)
    .where(eq(refundOperations.orderId, order.id));
  const grossRemaining =
    cents(order.total) +
    cents(order.giftCardDiscount ?? 0) +
    cents(order.storeCreditApplied ?? 0) -
    cents(order.refundedAmount);
  const cashRemaining =
    cents(order.total) -
    history
      .filter(op => op.method === "stripe" && op.status !== "failed")
      .reduce((sum, op) => sum + cents(op.amount), 0);
  const amount =
    input.amount === undefined && prior
      ? cents(prior.amount)
      : input.amount === undefined
        ? Math.max(
            0,
            Math.min(
              grossRemaining,
              input.method === "stripe" ? cashRemaining : grossRemaining
            )
          )
        : cents(input.amount);
  if (amount <= 0)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "No refundable amount remains for this method.",
    });
  if (requiresRefundApproval(user, amount / 100)) {
    const request = await createRefundApprovalRequest({
      orderId: order.id,
      returnRequestId: input.returnId,
      requestedById: user.id,
      requestedByEmail: user.email,
      amount: amount / 100,
      refundMethod: input.method,
      restock: input.restock,
    });
    return {
      success: false,
      pendingApproval: true,
      approvalRequestId: request.id,
    };
  }
  const operation = await db.transaction(async tx => {
    const [locked] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, input.orderId))
      .for("update");
    const [existing] = await tx
      .select()
      .from(refundOperations)
      .where(eq(refundOperations.requestKey, input.requestKey));
    if (existing) {
      if (
        existing.orderId !== input.orderId ||
        cents(existing.amount) !== amount ||
        existing.method !== input.method ||
        existing.returnId !== (input.returnId ?? null) ||
        existing.restock !== input.restock
      )
        throw new TRPCError({
          code: "CONFLICT",
          message: "Refund request key already used for different details.",
        });
      return existing;
    }
    if (!["paid", "refunded"].includes(locked.paymentStatus))
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Only settled orders can be refunded.",
      });
    if (input.returnId) {
      const [ret] = await tx
        .select()
        .from(returnRequests)
        .where(eq(returnRequests.id, input.returnId))
        .for("update");
      if (
        !ret ||
        ret.orderNumber !== locked.orderNumber ||
        ret.customerEmail.toLowerCase() !== locked.customerEmail.toLowerCase()
      )
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Return does not belong to this order.",
        });
      if (ret.status !== "approved")
        throw new TRPCError({
          code: "CONFLICT",
          message: "Only an approved, uncompleted return can be refunded.",
        });
    }
    const operations = await tx
      .select()
      .from(refundOperations)
      .where(eq(refundOperations.orderId, locked.id));
    const pending = operations
      .filter(o => o.status === "pending")
      .reduce((v, o) => v + cents(o.amount), 0);
    const gross =
      cents(locked.total) +
      cents(locked.giftCardDiscount ?? 0) +
      cents(locked.storeCreditApplied ?? 0);
    const totals = refundTotals(
      gross,
      cents(locked.refundedAmount) + pending,
      amount
    );
    if (input.method === "stripe") {
      if (!locked.stripePaymentIntentId)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This order has no Stripe payment. Use store credit.",
        });
      const allocated = operations
        .filter(o => o.method === "stripe" && o.status !== "failed")
        .reduce((v, o) => v + cents(o.amount), 0);
      if (amount > cents(locked.total) - allocated)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Amount exceeds the remaining Stripe payment. Credit-funded value must be returned as store credit.",
        });
    }
    // Partial monetary refunds do not imply any physical items were returned.
    if (input.restock && (!totals.full || pending > 0))
      throw new TRPCError({
        code: "BAD_REQUEST",
        message:
          "Automatic restocking is available only for a full refund with no pending refunds. For a partial return, adjust the returned item quantities separately.",
      });
    const op = {
      id: randomUUID(),
      requestKey: input.requestKey,
      orderId: locked.id,
      returnId: input.returnId ?? null,
      amount: money(amount),
      method: input.method,
      status: "pending" as const,
      restock: input.restock,
      stripeRefundId: null,
      createdAt: new Date(),
    };
    await tx.insert(refundOperations).values(op);
    return op;
  });
  if (operation.status === "succeeded")
    return { success: true, alreadyRefunded: true };
  return completeRefund(operation.id);
}

export async function completeRefund(operationId: string) {
  const db = await database();
  const [operation] = await db
    .select()
    .from(refundOperations)
    .where(eq(refundOperations.id, operationId));
  if (!operation) throw new Error("Refund intent missing");
  if (operation.status === "succeeded")
    return { success: true, alreadyRefunded: true };
  if (operation.status === "failed")
    throw new TRPCError({ code: "CONFLICT", message: REFUND_FAILED_MESSAGE });
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, operation.orderId));
  if (operation.method === "stripe") {
    const stripe = getStripe();
    let refund: Stripe.Refund | null = operation.stripeRefundId
      ? await stripe.refunds.retrieve(operation.stripeRefundId)
      : null;
    if (!refund) {
      // Resolve an uncertain previous response before retrying a possibly aged key.
      for await (const prior of stripe.refunds.list({
        payment_intent: order.stripePaymentIntentId!,
        limit: 100,
      })) {
        if (prior.metadata?.operation_id === operation.id) {
          refund = prior;
          break;
        }
      }
      if (!refund) {
        if (Date.now() - operation.createdAt.getTime() > 23 * 60 * 60_000)
          throw new Error(
            "Refund response uncertain past the safe idempotency window; reconcile in Stripe before retrying."
          );
        refund = await stripe.refunds.create(
          {
            payment_intent: order.stripePaymentIntentId!,
            amount: cents(operation.amount),
            metadata: { operation_id: operation.id },
            reason: "requested_by_customer",
          },
          { idempotencyKey: `refund:${operation.id}` }
        );
      }
      await db
        .update(refundOperations)
        .set({ stripeRefundId: refund.id })
        .where(eq(refundOperations.id, operation.id));
    }
    if (refund.status === "failed" || refund.status === "canceled") {
      // The provider has finally declined this refund: release the reserved value so the
      // order can be refunded again (new request), and stop the reconciler retrying it.
      // The failed row gives up its return link (returnId is unique) so the return can be
      // refunded again, and staff are told on the order and in the alerts list: a decline found
      // later by the reconciler must not be silent.
      const declinedRefundId = refund.id;
      await db.transaction(async tx => {
        const [op] = await tx
          .select()
          .from(refundOperations)
          .where(eq(refundOperations.id, operation.id))
          .for("update");
        if (!op || op.status !== "pending") return;
        await tx
          .update(refundOperations)
          .set({ status: "failed", stripeRefundId: declinedRefundId, returnId: null })
          .where(eq(refundOperations.id, operation.id));
        const returnNote = op.returnId ? ` for return #${op.returnId}` : "";
        await tx.insert(orderTimelineEvents).values({
          orderId: order.id,
          eventType: "refund",
          message: `Card refund of $${op.amount} AUD${returnNote} was declined by the provider (${declinedRefundId}). No money was returned. Start a new refund.`,
        });
        const title = `Card refund declined: order ${order.orderNumber}`.slice(0, 256);
        const detail = `A card refund of $${op.amount} AUD${returnNote} was declined by Stripe. The customer has not been refunded and the order's refundable balance is unchanged.`;
        const recommendedAction = "Check the refund in Stripe, then issue a new refund by card or store credit.";
        await tx
          .insert(operationsAlerts)
          .values({ fingerprint: `refund-failed-${op.id}`, category: "orders", severity: "high", status: "open", title, detail, recommendedAction, actionHref: "/admin/orders", lastSeenAt: new Date() })
          .onDuplicateKeyUpdate({ set: { lastSeenAt: new Date() } });
      });
      throw new TRPCError({ code: "CONFLICT", message: REFUND_FAILED_MESSAGE });
    }
    if (refund.status !== "succeeded")
      return { success: false, pendingSettlement: true };
    if (refund.amount !== cents(operation.amount))
      throw new Error("Refund amount mismatch");
  }
  await db.transaction(async tx => {
    const [locked] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, operation.orderId))
      .for("update");
    const [op] = await tx
      .select()
      .from(refundOperations)
      .where(eq(refundOperations.id, operation.id))
      .for("update");
    if (op.status === "succeeded") return;
    const amount = cents(op.amount),
      gross =
        cents(locked.total) +
        cents(locked.giftCardDiscount ?? 0) +
        cents(locked.storeCreditApplied ?? 0);
    const totals = refundTotals(gross, cents(locked.refundedAmount), amount);
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.email, locked.customerEmail.toLowerCase()))
      .for("update");
    if (op.method === "store_credit") {
      if (!customer) throw new Error("Customer missing for credit refund");
      await tx.insert(storeCredit).values({
        customerId: customer.id,
        amount: op.amount,
        orderId: locked.id,
        returnRequestId: op.returnId,
        reason: `Refund ${op.id}`,
      });
    }
    if (op.restock && !locked.restocked) {
      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, locked.id));
      for (const item of items.sort((a, b) =>
        (a.productSlug ?? "").localeCompare(b.productSlug ?? "")
      ))
        if (item.productId) {
          const [current] = await tx
            .select({ stockQty: products.stockQty, slug: products.slug, name: products.name })
            .from(products)
            .where(eq(products.id, item.productId))
            .for("update");
          await tx
            .update(products)
            .set({ stockQty: sql`${products.stockQty}+${item.quantity}` })
            .where(eq(products.id, item.productId));
          // Keep the stock-movement ledger in step with on-hand stock.
          if (current)
            await tx.insert(stockAdjustments).values({
              productId: item.productId,
              productSlug: current.slug,
              productName: current.name,
              delta: item.quantity,
              qtyBefore: current.stockQty,
              qtyAfter: current.stockQty + item.quantity,
              reason: "refund_restock",
              orderNumber: locked.orderNumber,
            });
        }
    }
    await tx
      .update(orders)
      .set({
        refundedAmount: money(totals.cumulative),
        ...(totals.full
          ? { paymentStatus: "refunded" as const, status: "refunded" as const }
          : {}),
        restocked: locked.restocked || op.restock,
      })
      .where(eq(orders.id, locked.id));
    if (customer)
      await tx
        .update(customers)
        .set({
          totalSpent: sql`GREATEST(0,${customers.totalSpent}-${op.amount})`,
        })
        .where(eq(customers.id, customer.id));
    if (op.returnId)
      await tx
        .update(returnRequests)
        .set({ status: "completed", refundAmount: op.amount })
        .where(eq(returnRequests.id, op.returnId));
    await tx.insert(orderTimelineEvents).values({
      orderId: locked.id,
      eventType: "refund",
      message: `Refund of $${op.amount} AUD completed.`,
    });
    await tx.insert(commerceOutbox).values({
      id: `refund:${op.id}`,
      kind: "refund",
      payload: {
        email: locked.customerEmail,
        orderNumber: locked.orderNumber,
        amount: amount / 100,
        currency: "AUD",
      },
    });
    await tx
      .update(refundOperations)
      .set({ status: "succeeded" })
      .where(eq(refundOperations.id, op.id));
    await tx
      .update(refundApprovalRequests)
      .set({ status: "completed" })
      .where(
        and(
          eq(refundApprovalRequests.orderId, locked.id),
          eq(refundApprovalRequests.status, "approved"),
          eq(refundApprovalRequests.amount, op.amount),
          eq(refundApprovalRequests.refundMethod, op.method)
        )
      );
  });
  return { success: true };
}

/**
 * Stripe can report a refund as failed after it first succeeded (for example, the card was
 * closed). The money did not reach the customer. Figures are not reversed automatically, because
 * the right correction (re-refund, store credit, or contact) is a staff decision; staff are told
 * on the order and by a critical alert. A refund still pending is settled through completeRefund.
 */
export async function recordProviderRefundFailure(refund: Pick<Stripe.Refund, "id" | "status" | "amount">) {
  if (refund.status !== "failed" && refund.status !== "canceled") return;
  const db = await database();
  const [op] = await db.select().from(refundOperations).where(eq(refundOperations.stripeRefundId, refund.id));
  if (!op) return;
  if (op.status === "pending") {
    await completeRefund(op.id).catch(() => undefined);
    return;
  }
  if (op.status !== "succeeded") return;
  const [order] = await db.select().from(orders).where(eq(orders.id, op.orderId));
  if (!order) return;
  const fingerprint = `refund-reversed-${op.id}`;
  const [already] = await db.select().from(operationsAlerts).where(eq(operationsAlerts.fingerprint, fingerprint));
  if (already) return;
  await db.transaction(async tx => {
    await tx.insert(orderTimelineEvents).values({
      orderId: order.id,
      eventType: "refund",
      message: `Stripe reports that the completed card refund of $${op.amount} AUD (${refund.id}) has failed. The customer has not received this money. The order's refund figures have not been changed.`,
    });
    await tx.insert(operationsAlerts).values({
      fingerprint,
      category: "orders",
      severity: "critical",
      status: "open",
      title: `Completed refund later failed: order ${order.orderNumber}`.slice(0, 256),
      detail: `Stripe reported refund ${refund.id} ($${op.amount} AUD) as failed after it had succeeded. The customer has not been refunded, but the order and finance report still count it.`,
      recommendedAction: "Confirm in Stripe, contact the customer, and issue the refund again by store credit or a new card refund. Record the correction in the order notes.",
      actionHref: "/admin/orders",
      lastSeenAt: new Date(),
    });
  });
}
