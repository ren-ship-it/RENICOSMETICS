/**
 * Registers the default domain-event handlers. Importing this module once at
 * server startup wires the cascade. New downstream effects are added here
 * without touching the code that emits the event.
 */
import { on } from "./bus";
import { notifyOwner } from "../_core/notification";
import { appOrigin, sendEmail } from "../email";
import { backInStockEmail } from "../email/templates";
import { getUnnotifiedWaitlist, markWaitlistNotified, getProductBySlug } from "../db";
import { insertEvent } from "../analytics/queries";
import { isModuleEnabled } from "../analytics/config";

let registered = false;

export function registerEventHandlers(): void {
  if (registered) return;
  registered = true;

  // FR-06: paid-order and refund side effects (confirmation and refund emails,
  // owner notification, membership, cart recovery, insights) are delivered by
  // the durable commerceOutbox (server/commerce/worker.ts). In-process
  // "order.paid" / "order.refunded" handlers were never emitted and would
  // double-send if anything started emitting them, so they are not registered.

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

  // Dispatch, delivery and cancellation emails are queued in the durable
  // commerceOutbox by the order-status procedures (server/commerce/worker.ts),
  // not sent from in-process event handlers that are lost on a restart.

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
    // Never send a "Shop now" link to a product that is not on the storefront (Phase 2).
    if (product && product.phase !== 1) return;
    const name = product?.name ?? waiting[0]?.productName ?? slug;
    const email = backInStockEmail(name, slug);
    const deliveredIds:number[]=[];
    await Promise.all(waiting.map(async w => {if(await sendEmail({to:w.email,purpose:"requested_notification",idempotencyKey:`waitlist-${w.id}`,...email}).catch(()=>false))deliveredIds.push(w.id);}));
    await markWaitlistNotified(deliveredIds).catch(() => {});
  });
}

export { emit, on } from "./bus";
