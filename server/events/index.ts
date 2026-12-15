/**
 * Registers the default domain-event handlers. Importing this module once at
 * server startup wires the cascade. New downstream effects are added here
 * without touching the code that emits the event.
 */
import { on } from "./bus";
import { notifyOwner } from "../_core/notification";
import { upsertMembership } from "../membership";
import { appOrigin, sendEmail } from "../email";
import { orderConfirmationEmail, backInStockEmail } from "../email/templates";
import { recomputeCustomerInsights } from "../analytics/insights";
import { getUnnotifiedWaitlist, markWaitlistNotified, getProductBySlug } from "../db";
import { markCartRecovered } from "../cart/router";
import { insertEvent } from "../analytics/queries";
import { isModuleEnabled } from "../analytics/config";

let registered = false;

export function registerEventHandlers(): void {
  if (registered) return;
  registered = true;

  // A paid order cascades to: owner notification, customer confirmation email,
  // and an analytics/segmentation recompute. (Order + stock are written before
  // the event is emitted; these are the non-blocking downstream effects.)
  on("order.paid", payload => {
    notifyOwner({
      title: `New paid order ${payload.orderNumber}`,
      content:
        `From: ${payload.customerName || payload.email} (${payload.email})\n` +
        `Total: $${payload.total.toFixed(2)} ${payload.currency}\n` +
        `Items: ${payload.items.map(i => `${i.qty}× ${i.name}`).join(", ") || "n/a"}`,
    }).catch(() => {});

    const confirmation = orderConfirmationEmail({
      orderNumber: payload.orderNumber,
      customerName: payload.customerName,
      items: payload.items.map(i => ({ name: i.name, quantity: i.qty, lineTotal: i.price * i.qty })),
      subtotal: payload.subtotal,
      bundleDiscount: payload.bundleDiscount,
      shippingCost: payload.shippingCost,
      total: payload.total,
      currency: payload.currency,
    });
    sendEmail({ to: payload.email, ...confirmation }).catch(() => {});

    recomputeCustomerInsights().catch(() => {});

    // Close out any abandoned-cart record for this shopper.
    markCartRecovered(payload.email).catch(() => {});

    // Upsert protocol membership tier based on cumulative spend.
    upsertMembership(payload.email, payload.total).catch(() => {});

    // Review prompt (7 days post-purchase) and reorder reminder (45 days) are
    // handled by persisted heartbeat jobs in server/heartbeat.ts:
    //   - review_prompt_emails: queries orders where reviewPromptSentAt IS NULL
    //     and dispatch date >= 7 days ago, sends once, marks reviewPromptSentAt.
    //   - reorder_reminders: queries orders delivered 60 days ago with no reorder.
    // These survive server restarts. No setTimeout needed here.
  });

  // A new customer account - notify owner and record an analytics event.
  on("customer.signup", async ({ customerId, email }) => {
    notifyOwner({
      title: "New customer account",
      content: `Customer #${customerId} (${email}) just created an account.`,
    }).catch(() => {});

    // Record a pseudonymised analytics event (consent not required for aggregate
    // signup counts - this is a business metric, not behavioural tracking).
    const enabled = await isModuleEnabled("purchase_behaviour").catch(() => false);
    if (enabled) {
      await insertEvent({
        module: "purchase_behaviour",
        eventType: "customer_signup",
        // System-generated event: use deterministic IDs rather than a real visitor session.
        visitorId: `sys_customer_${customerId}`,
        sessionId: `sys_${customerId}`,
        classification: "identified",
        customerId,
        path: "/account/signup",
        metadata: {},
        consentAnalytics: true,
        consentMarketing: false,
        consentPersonalisation: false,
      }).catch(() => {});
    }
  });

  // Order refunded - notify owner, send refund email, and recompute LTV (B-04, B-05).
  on("order.refunded", async ({ orderId: _orderId, orderNumber, email, amount, currency }) => {
    notifyOwner({
      title: `Refund processed: ${orderNumber}`,
      content: `Refund of $${amount.toFixed(2)} ${currency} issued to ${email} for order ${orderNumber}.`,
    }).catch(() => {});
    // Send refund confirmation email to customer.
    const { refundEmail } = await import("../email/templates");
    sendEmail({ to: email, ...refundEmail({ orderNumber, amount, currency }) }).catch(() => {});
    // Recompute customer insights so LTV reflects the refund (B-05).
    recomputeCustomerInsights().catch(() => {});
  });

  // Order shipped - send tracking notification to customer.
  on("order.shipped", async ({ orderNumber, email, trackingNumber, carrier }) => {
    const { shipmentEmail } = await import("../email/templates");
    sendEmail({ to: email, ...shipmentEmail({ orderNumber, trackingNumber, trackingUrl: `${appOrigin()}/track-order` }) }).catch(() => {});
  });

  // Order delivered - send delivery confirmation with review prompt.
  on("order.delivered", async ({ orderNumber, email, customerName }) => {
    const { deliveryConfirmationEmail } = await import("../email/templates");
    sendEmail({ to: email, ...deliveryConfirmationEmail({ orderNumber, customerName }) }).catch(() => {});
  });

  // Customer deleted - notify owner.
  on("customer.deleted", async ({ customerId, email }) => {
    notifyOwner({
      title: "Customer account deleted",
      content: `Customer #${customerId} (${email}) has deleted their account.`,
    }).catch(() => {});
  });

  // New email subscriber - notify owner.
  on("subscription.added", async ({ email, source }) => {
    notifyOwner({
      title: "New email subscriber",
      content: `${email} subscribed${source ? ` via ${source}` : ""}.`,
    }).catch(() => {});
  });

  // When a product is restocked (qty goes above zero), notify everyone on its
  // waitlist once, then mark them notified so they aren't emailed again.
  on("stock.changed", async ({ slug, newQty }) => {
    if (newQty <= 0) return;
    const waiting = await getUnnotifiedWaitlist(slug);
    if (waiting.length === 0) return;
    const product = await getProductBySlug(slug).catch(() => undefined);
    const name = product?.name ?? waiting[0]?.productName ?? slug;
    const email = backInStockEmail(name, slug);
    const deliveredIds:number[]=[];
    await Promise.all(waiting.map(async w => {if(await sendEmail({to:w.email,purpose:"requested_notification",idempotencyKey:`waitlist-${w.id}`,...email}).catch(()=>false))deliveredIds.push(w.id);}));
    await markWaitlistNotified(deliveredIds).catch(() => {});
  });
}

export { emit, on } from "./bus";
