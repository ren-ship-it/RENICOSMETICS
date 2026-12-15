/**
 * Lightweight, typed in-process domain-event bus.
 *
 * Enables event-driven, cascading behaviour: a part of the system emits a
 * domain event and any number of handlers react, without the emitter knowing
 * about them. Handlers are isolated (one failing handler never breaks another or
 * the emitter) and run fire-and-forget so request latency is unaffected.
 *
 * This is deliberately simple (single process). It can be swapped for a durable
 * queue later without changing emit sites.
 */

export interface DomainEvents {
  "order.paid": {
    orderNumber: string;
    email: string;
    customerName?: string;
    items: Array<{ name: string; qty: number; price: number }>;
    subtotal: number;
    bundleDiscount?: number;
    shippingCost: number;
    total: number;
    currency: string;
  };
  "stock.changed": { slug: string; newQty: number; previousQty?: number };
  "customer.signup": { customerId: number; email: string };
  "customer.deleted": { customerId: number; email: string };
  "order.refunded": { orderId: number; orderNumber: string; email: string; amount: number; currency: string };
  "order.shipped": { orderId: number; orderNumber: string; email: string; trackingNumber?: string; carrier?: string };
  "order.delivered": { orderId: number; orderNumber: string; email: string; customerName?: string };
  "product.viewed": { slug: string; visitorId?: string };
  "product.waitlisted": { slug: string; email: string };
  "subscription.added": { email: string; source?: string };
  "subscription.removed": { email: string };
  "admin.action": { adminId: number; action: string; entity: string; entityId?: string; detail?: string };
}

type EventName = keyof DomainEvents;
type Handler<E extends EventName> = (payload: DomainEvents[E]) => void | Promise<void>;

// Internal storage is loosely typed; the public API below is fully typed.
const handlers: Record<string, Array<(payload: unknown) => void | Promise<void>>> = {};

export function on<E extends EventName>(event: E, handler: Handler<E>): void {
  (handlers[event] ??= []).push(handler as (payload: unknown) => void | Promise<void>);
}

/** Emit an event. Handlers run fire-and-forget and are individually isolated. */
export function emit<E extends EventName>(event: E, payload: DomainEvents[E]): void {
  const list = handlers[event];
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const handler = list[i];
    const handlerIndex = i;
    Promise.resolve()
      .then(() => handler(payload))
      .catch(err => {
        // Structured error log so monitoring tools can parse and alert on failures.
        console.error(JSON.stringify({
          level: "error",
          source: "event_bus",
          event,
          handlerIndex,
          message: err instanceof Error ? err.message : String(err),
          stack: err instanceof Error ? err.stack?.slice(0, 800) : undefined,
          ts: new Date().toISOString(),
        }));
      });
  }
}
