import { storedJson } from "./rules";
import { z } from "zod";
import { createHash, randomUUID } from "crypto";
import { and, eq, isNull, or, sql, gt } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type Stripe from "stripe";
import { router, publicProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { getStripe, isStripeConfigured } from "../_core/stripe";
import { appOrigin } from "../email";
import {
  checkoutAttempts,
  products,
  giftCards,
  storeCredit,
  customers,
  orders,
  orderItems,
  orderTimelineEvents,
  commerceOutbox,
  processedWebhookEvents,
  stockAdjustments,
  abandonedCarts,
  referralCodes,
} from "../../drizzle/schema";
import { getBundlePricing } from "../../shared/bundle";
import { getActiveBundlePolicy } from "./bundlePolicy";
import { getShippingPolicy } from "./shipping";
import { getDeliveryConfiguration } from "./deliveryConfiguration";
import { planPackaging, qualifiesForComplimentaryGift } from "../../shared/deliveryConfiguration";
import { COUNTRY_CODES, shippingQuote } from "../../shared/shippingPolicy";
import {
  aggregateItems,
  cents,
  money,
  requireStock,
  settledPayment,
} from "./rules";
import type { TrpcContext } from "../_core/context";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db;
}

export const checkoutInput = z.object({
  checkoutKey: z.string().uuid(),
  items: z
    .array(
      z.object({
        productSlug: z.string().min(1).max(100),
        name: z.string().max(200),
        priceAud: z.number().nonnegative(),
        quantity: z.number().int().min(1).max(10),
      })
    )
    .min(1)
    .max(20),
  customerEmail: z
    .string()
    .email()
    .max(254)
    .transform(s => s.toLowerCase()),
  customerName: z.string().trim().min(1).max(200),
  shippingAddress: z.object({
    address: z.string().trim().min(1).max(256),
    suburb: z.string().trim().min(1).max(128),
    country: z.string().refine(c=>COUNTRY_CODES.includes(c)).default("AU"),
    state: z.string().trim().max(128),
    postcode: z.string().trim().max(20),
    phone: z.string().max(32).optional(),
  }),
  expectedTotalCents: z.number().int().nonnegative().optional(),
  expectedShippingCents: z.number().int().nonnegative().optional(),
  giftNote: z.string().max(2000).optional(),
  acceptsMarketing: z.boolean().default(false),
  origin: z.string().optional(),
  referralCode: z.string().max(100).optional(),
  giftCardCode: z.string().trim().toUpperCase().max(32).optional(),
  useStoreCredit: z.boolean().default(false),
});
type Input = z.infer<typeof checkoutInput>;
export interface Snapshot {
  email: string;
  name: string;
  shipping: Input["shippingAddress"];
  giftNote?: string;
  marketing: boolean;
  items: Array<{
    productId?: number;
    slug: string;
    name: string;
    price: number;
    quantity: number;
    image?: string | null;
  }>;
  subtotal: number;
  bundleDiscount: number;
  shippingCost: number;
  total: number;
  giftCode?: string;
  giftCredit: number;
  customerId?: number;
  storeCredit: number;
  referralCode?: string;
}

async function reserve(input: Input, ctx: TrpcContext) {
  if (
    input.useStoreCredit &&
    (!ctx.customer?.emailVerified ||
      ctx.customer.email.toLowerCase() !== input.customerEmail)
  ) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in with your verified account to use store credit.",
    });
  }
  const db = await database();
  const hash = createHash("sha256")
    .update(JSON.stringify({ ...input, origin: undefined }))
    .digest("hex");
  const prior = await db
    .select()
    .from(checkoutAttempts)
    .where(eq(checkoutAttempts.id, input.checkoutKey));
  if (prior[0]) {
    if (prior[0].requestHash !== hash)
      throw new TRPCError({
        code: "CONFLICT",
        message: "Checkout details changed. Start a new checkout.",
      });
    return prior[0];
  }
  const deliveryConfiguration = await getDeliveryConfiguration();
  const giftPolicy = deliveryConfiguration.gift;
  return db.transaction(async tx => {
    const orderNumber = `RC-${randomUUID().replaceAll("-", "").slice(0, 24)}`;
    // Inserting the attempt first serializes duplicate requests by the unique primary key.
    const expiresAt = new Date(
      Math.floor(Date.now() / 1000) * 1000 + 60 * 60_000
    );
    await tx
      .insert(checkoutAttempts)
      .values({
        id: input.checkoutKey,
        requestHash: hash,
        orderNumber,
        snapshot: {},
        expiresAt,
      });
    const submittedGiftLines = input.items.filter(line => line.productSlug === giftPolicy.productSlug);
    if (submittedGiftLines.some(line => line.priceAud !== 0)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "The complimentary gift must have a zero price." });
    }
    const lines = aggregateItems(input.items);
    const items: Snapshot["items"] = [];
    for (const line of lines) {
      if (line.slug === giftPolicy.productSlug) {
        if (line.quantity !== 1)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Only one zero-price complimentary gift can be included per order.",
          });
        continue;
      }
      const [p] = await tx
        .select()
        .from(products)
        .where(eq(products.slug, line.slug))
        .for("update");
      if (
        !p ||
        p.phase !== 1 ||
        p.status !== "live" ||
        !p.available ||
        cents(p.price) <= 0
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This product is unavailable.",
        });
      requireStock(p.stockQty, line.quantity, p.name);
      await tx
        .update(products)
        .set({ stockQty: p.stockQty - line.quantity })
        .where(eq(products.id, p.id));
      await tx
        .insert(stockAdjustments)
        .values({
          productId: p.id,
          productSlug: p.slug,
          productName: p.name,
          delta: -line.quantity,
          qtyBefore: p.stockQty,
          qtyAfter: p.stockQty - line.quantity,
          reason: "checkout_reservation",
          orderNumber,
        });
      items.push({
        productId: p.id,
        slug: p.slug,
        name: p.name,
        price: cents(p.price),
        quantity: line.quantity,
        image: p.image,
      });
    }
    if (!items.length)
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Add a product before checkout.",
      });
    const pricing = getBundlePricing(
      items.map(i => ({
        productSlug: i.slug,
        quantity: i.quantity,
        priceAud: i.price / 100,
      })),
      giftPolicy.productSlug,
      await getActiveBundlePolicy(),
    );
    const subtotal = cents(pricing.discountedMerchandiseTotal);
    const giftIncluded = qualifiesForComplimentaryGift(giftPolicy, subtotal);
    const packingPlan = planPackaging(
      deliveryConfiguration.packaging,
      items.map(item => ({ productSlug: item.slug, quantity: item.quantity })),
      { included: giftIncluded, grams: giftPolicy.packedWeightGrams, status: giftPolicy.weightStatus },
    );
    if (!packingPlan.available) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: packingPlan.message });
    }
    if (giftIncluded) {
      let trackedGift: { id: number; stockQty: number; image: string | null } | undefined;
      if (giftPolicy.stockHandling === "require_catalogue_stock") {
        const [catalogueGift] = await tx.select({ id: products.id, stockQty: products.stockQty, image: products.image })
          .from(products).where(eq(products.slug, giftPolicy.productSlug)).for("update");
        if (!catalogueGift || catalogueGift.stockQty < giftPolicy.quantityCap) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The complimentary gift is temporarily unavailable. Refresh checkout to continue without it." });
        }
        trackedGift = catalogueGift;
        await tx.update(products).set({ stockQty: catalogueGift.stockQty - giftPolicy.quantityCap }).where(eq(products.id, catalogueGift.id));
        await tx.insert(stockAdjustments).values({
          productId: catalogueGift.id,
          productSlug: giftPolicy.productSlug,
          productName: giftPolicy.displayName,
          delta: -giftPolicy.quantityCap,
          qtyBefore: catalogueGift.stockQty,
          qtyAfter: catalogueGift.stockQty - giftPolicy.quantityCap,
          reason: "checkout_complimentary_gift_reservation",
          orderNumber,
        });
      }
      items.push({
        productId: trackedGift?.id,
        slug: giftPolicy.productSlug,
        name: giftPolicy.displayName,
        price: 0,
        quantity: giftPolicy.quantityCap,
        image: trackedGift?.image,
      });
    }
    const quote = shippingQuote(await getShippingPolicy(), subtotal, input.shippingAddress.country);
    if(!quote.available)throw new TRPCError({code:"PRECONDITION_FAILED",message:quote.message});
    if(input.shippingAddress.country === "AU" && (!/^[0-9]{4}$/.test(input.shippingAddress.postcode)||!["ACT","NSW","NT","QLD","SA","TAS","VIC","WA"].includes(input.shippingAddress.state)))throw new TRPCError({code:"BAD_REQUEST",message:"Enter a valid Australian state and postcode."});
    const shippingCost = quote.cents;
    if((input.expectedShippingCents ?? 0) !== shippingCost)throw new TRPCError({code:"CONFLICT",message:"Shipping changed. Refresh checkout and review the total before paying."});
    let giftCredit = 0,
      credit = 0;
    if (input.giftCardCode) {
      const [card] = await tx
        .select()
        .from(giftCards)
        .where(eq(giftCards.code, input.giftCardCode))
        .for("update");
      if (
        !card ||
        card.status !== "active" ||
        (card.expiresAt && card.expiresAt <= new Date()) ||
        cents(card.currentBalance) <= 0
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Gift card is unavailable or has no balance.",
        });
      giftCredit = Math.min(
        cents(card.currentBalance),
        subtotal + shippingCost
      );
      await tx
        .update(giftCards)
        .set({
          currentBalance: money(cents(card.currentBalance) - giftCredit),
          status:
            cents(card.currentBalance) === giftCredit ? "redeemed" : "active",
        })
        .where(eq(giftCards.id, card.id));
    }
    if (input.useStoreCredit) {
      const customerId = ctx.customer!.id;
      await tx
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.id, customerId))
        .for("update");
      const [balance] = await tx
        .select({ value: sql<string>`COALESCE(SUM(${storeCredit.amount}),0)` })
        .from(storeCredit)
        .where(
          and(
            eq(storeCredit.customerId, customerId),
            or(
              isNull(storeCredit.expiresAt),
              gt(storeCredit.expiresAt, new Date())
            )
          )
        );
      credit = Math.min(
        Math.max(0, cents(balance.value)),
        subtotal + shippingCost - giftCredit
      );
      if (credit > 0)
        await tx
          .insert(storeCredit)
          .values({
            customerId,
            amount: money(-credit),
            reason: `Checkout reservation ${orderNumber}`,
          });
    }
    if(input.expectedTotalCents !== undefined && input.expectedTotalCents !== subtotal + shippingCost - giftCredit - credit)throw new TRPCError({code:"CONFLICT",message:"Your order total changed. Refresh checkout and review the updated prices and credit before paying."});
    const snapshot: Snapshot = {
      email: input.customerEmail,
      name: input.customerName,
      shipping: input.shippingAddress,
      giftNote: input.giftNote,
      marketing: input.acceptsMarketing,
      items,
      subtotal,
      bundleDiscount: cents(pricing.bundleDiscount),
      shippingCost,
      total: subtotal + shippingCost - giftCredit - credit,
      giftCode: input.giftCardCode,
      giftCredit,
      customerId: input.useStoreCredit ? ctx.customer!.id : undefined,
      storeCredit: credit,
      referralCode: input.referralCode,
    };
    await tx
      .update(checkoutAttempts)
      .set({ snapshot })
      .where(eq(checkoutAttempts.id, input.checkoutKey));
    return {
      id: input.checkoutKey,
      requestHash: hash,
      orderNumber,
      snapshot,
      expiresAt,
      status: "reserved" as const,
      sessionId: null,
      createdAt: new Date(),
    };
  });
}

export async function createCheckout(rawInput: z.input<typeof checkoutInput>, ctx: TrpcContext) {
  const input = checkoutInput.parse(rawInput);
  if(!isStripeConfigured())throw new TRPCError({code:"PRECONDITION_FAILED",message:"Checkout is temporarily unavailable. Please try again shortly or contact support."});
  const attempt = await reserve(input, ctx),
    snap = storedJson<Snapshot>(attempt.snapshot);
  if (attempt.status === "paid" && attempt.sessionId)
    return {
      url:
        appOrigin() +
        "/order-confirmation?session_id=" +
        encodeURIComponent(attempt.sessionId),
      sessionId: attempt.sessionId,
      orderNumber: attempt.orderNumber,
      giftCardDiscount: snap.giftCredit / 100,
      storeCreditDiscount: snap.storeCredit / 100,
    };
  if (attempt.status !== "reserved")
    throw new TRPCError({
      code: "CONFLICT",
      message:
        "This checkout has expired. Please retry to begin a new checkout.",
    });
  const stripe = getStripe();
  let session: Stripe.Checkout.Session;
  if (attempt.sessionId)
    session = await stripe.checkout.sessions.retrieve(attempt.sessionId);
  else {
    if (attempt.expiresAt <= new Date())
      throw new TRPCError({
        code: "CONFLICT",
        message:
          "Checkout expired. Contact support if a reserved balance has not been released.",
      });
    // Charge the exact net total as one nonnegative price; the full canonical cart
    // and credit allocation live in the database, not bounded Stripe metadata.
    session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: snap.email,
        line_items: [
          {
            price_data: {
              currency: "aud",
              product_data: {
                name: `Reni order ${attempt.orderNumber}`,
                description:
                  "Your selected products, shipping and applied credit.",
              },
              unit_amount: snap.total,
            },
            quantity: 1,
          },
        ],
        success_url: `${appOrigin()}/order-confirmation?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appOrigin()}/checkout`,
        expires_at: Math.floor(attempt.expiresAt.getTime() / 1000),
        metadata: { attempt_id: attempt.id, order_number: attempt.orderNumber },
      },
      { idempotencyKey: `checkout:${attempt.id}` }
    );
    await (
      await database()
    )
      .update(checkoutAttempts)
      .set({ sessionId: session.id })
      .where(eq(checkoutAttempts.id, attempt.id));
  }
  return {
    url: session.url,
    sessionId: session.id,
    orderNumber: attempt.orderNumber,
    giftCardDiscount: snap.giftCredit / 100,
    storeCreditDiscount: snap.storeCredit / 100,
  };
}

export async function settleCheckout(
  session: Stripe.Checkout.Session,
  eventId: string
) {
  if (!settledPayment(session.payment_status, session.amount_total ?? -1))
    return;
  const attemptId = session.metadata?.attempt_id;
  if (!attemptId)
    throw new Error("Legacy checkout needs reconciliation before fulfillment");
  await (
    await database()
  ).transaction(async tx => {
    const [a] = await tx
      .select()
      .from(checkoutAttempts)
      .where(eq(checkoutAttempts.id, attemptId))
      .for("update");
    if (!a) throw new Error("Checkout snapshot not found");
    if (a.sessionId && a.sessionId !== session.id)
      throw new Error("Checkout session mismatch");
    if (a.status === "paid") return;
    if (a.status !== "reserved")
      throw new Error(
        "Payment arrived after reservation release; manual reconciliation required"
      );
    const s = storedJson<Snapshot>(a.snapshot);
    if (session.amount_total !== s.total || session.currency !== "aud")
      throw new Error("Payment amount/currency mismatch");
    const [firstName, ...surname] = s.name.split(/\s+/);
    await tx
      .insert(customers)
      .values({
        email: s.email,
        firstName,
        lastName: surname.join(" "),
        totalOrders: 1,
        totalSpent: money(s.total),
        acceptsMarketing: s.marketing,
      })
      .onDuplicateKeyUpdate({
        set: {
          totalOrders: sql`${customers.totalOrders}+1`,
          totalSpent: sql`${customers.totalSpent}+${money(s.total)}`,
        },
      });
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.email, s.email));
    const [insert] = await tx
      .insert(orders)
      .values({
        orderNumber: a.orderNumber,
        customerId: customer.id,
        customerEmail: s.email,
        customerName: s.name,
        status: "processing",
        paymentStatus: "paid",
        subtotal: money(s.subtotal),
        shippingCost: money(s.shippingCost),
        total: money(s.total),
        currency: "AUD",
        shippingAddress: s.shipping,
        giftNote: s.giftNote,
        stripePaymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id,
        giftCardCode: s.giftCode,
        giftCardDiscount: money(s.giftCredit),
        storeCreditApplied: money(s.storeCredit),
        discountCode: s.bundleDiscount ? "PROTOCOL_BUNDLE" : undefined,
      });
    const orderId = Number(insert.insertId);
    await tx
      .insert(orderItems)
      .values(
        s.items.map(i => ({
          orderId,
          productId: i.productId,
          productSlug: i.slug,
          productName: i.name,
          productImage: i.image,
          price: money(i.price),
          quantity: i.quantity,
          lineTotal: money(i.price * i.quantity),
        }))
      );
    await tx
      .insert(orderTimelineEvents)
      .values({
        orderId,
        eventType: "order_placed",
        message:
          "Payment confirmed. We will begin preparing your order shortly.",
      });
    await tx
      .update(abandonedCarts)
      .set({ recovered: true })
      .where(eq(abandonedCarts.email, s.email));
    if (s.referralCode) {
      const [ref] = await tx
        .select()
        .from(referralCodes)
        .where(eq(referralCodes.code, s.referralCode))
        .for("update");
      if (
        ref &&
        !ref.usedAt &&
        ref.referrerEmail.toLowerCase() !== s.email &&
        customer.totalOrders === 1
      ) {
        const [owner] = await tx
          .select()
          .from(customers)
          .where(eq(customers.email, ref.referrerEmail.toLowerCase()))
          .for("update");
        if (owner) {
          await tx
            .insert(storeCredit)
            .values({
              customerId: owner.id,
              amount: "20.00",
              reason: `Referral ${ref.code}`,
              orderId,
            });
          await tx
            .update(referralCodes)
            .set({
              usedAt: new Date(),
              refereeEmail: s.email,
              refereeOrderId: orderId,
              referrerRewardCode: "STORE_CREDIT_20",
            })
            .where(eq(referralCodes.id, ref.id));
        }
      }
    }
    await tx
      .insert(commerceOutbox)
      .values({
        id: `paid:${a.id}`,
        kind: "order_paid",
        payload: { ...s, orderNumber: a.orderNumber },
      });
    await tx
      .update(checkoutAttempts)
      .set({ status: "paid", sessionId: session.id })
      .where(eq(checkoutAttempts.id, a.id));
    await tx
      .insert(processedWebhookEvents)
      .values({ stripeEventId: eventId, eventType: "checkout.settled" })
      .onDuplicateKeyUpdate({ set: { eventType: "checkout.settled" } });
  });
}

/** Only a confirmed expired/failed remote checkout may release local funds. */
export async function releaseCheckout(session: Stripe.Checkout.Session) {
  const id = session.metadata?.attempt_id;
  if (!id) return;
  await (
    await database()
  ).transaction(async tx => {
    const [a] = await tx
      .select()
      .from(checkoutAttempts)
      .where(eq(checkoutAttempts.id, id))
      .for("update");
    if (!a || a.status !== "reserved") return;
    if (a.sessionId && a.sessionId !== session.id)
      throw new Error("Checkout session mismatch");
    const s = storedJson<Snapshot>(a.snapshot);
    for (const item of s.items)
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
        // Record the return so the stock-movement ledger always adds up to on-hand stock.
        if (current)
          await tx.insert(stockAdjustments).values({
            productId: item.productId,
            productSlug: current.slug,
            productName: current.name,
            delta: item.quantity,
            qtyBefore: current.stockQty,
            qtyAfter: current.stockQty + item.quantity,
            reason: "checkout_reservation_released",
            orderNumber: a.orderNumber,
          });
      }
    if (s.giftCode && s.giftCredit)
      await tx
        .update(giftCards)
        .set({
          currentBalance: sql`${giftCards.currentBalance}+${money(s.giftCredit)}`,
          status: sql`CASE WHEN ${giftCards.status} = 'redeemed' THEN 'active' ELSE ${giftCards.status} END`,
        })
        .where(eq(giftCards.code, s.giftCode));
    if (s.customerId && s.storeCredit) {
      await tx
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.id, s.customerId))
        .for("update");
      await tx
        .insert(storeCredit)
        .values({
          customerId: s.customerId,
          amount: money(s.storeCredit),
          reason: `Released checkout ${a.orderNumber}`,
        });
    }
    await tx
      .update(checkoutAttempts)
      .set({ status: "released", sessionId: session.id })
      .where(eq(checkoutAttempts.id, id));
  });
}

export const checkoutRouter = router({
  createSession: publicProcedure
    .input(checkoutInput)
    .mutation(async ({ input, ctx }) => {
      try {
        return await createCheckout(input, ctx);
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        console.error("[Checkout] Session creation failed", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "We couldn’t open secure checkout. Please retry with the same details, or contact support if the problem continues.",
        });
      }
    }),
  status: publicProcedure
    .input(
      z.object({
        sessionId: z
          .string()
          .regex(/^cs_[A-Za-z0-9_]+$/)
          .max(256),
      })
    )
    .query(async ({ input }) => {
      const session = await getStripe().checkout.sessions.retrieve(
        input.sessionId
      );
      const id = session.metadata?.attempt_id;
      if (!id) return { status: "pending" as const };
      const [attempt] = await (
        await database()
      )
        .select()
        .from(checkoutAttempts)
        .where(eq(checkoutAttempts.id, id));
      if (!attempt || attempt.sessionId !== session.id)
        return { status: "pending" as const };
      if (attempt.status !== "paid")
        return {
          status:
            attempt.status === "released"
              ? ("expired" as const)
              : ("pending" as const),
        };
      const s = storedJson<Snapshot>(attempt.snapshot);
      // Possession of the unguessable Stripe session grants only this receipt summary.
      return {
        status: "paid" as const,
        orderNumber: attempt.orderNumber,
        total: s.total / 100,
        items: s.items.map(i => ({ slug: i.slug, quantity: i.quantity })),
      };
    }),
});
