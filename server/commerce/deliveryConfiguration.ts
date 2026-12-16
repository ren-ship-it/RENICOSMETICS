import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { adminActionLog, siteSettings } from "../../drizzle/schema";
import {
  DEFAULT_DELIVERY_CONFIGURATION,
  DEFAULT_COMPLIMENTARY_GIFT_POLICY,
  DEFAULT_DELIVERY_SUPPORT_POLICY,
  DEFAULT_PACKAGING_POLICY,
  DELIVERY_CONFIGURATION_KEYS,
  deliveryConfigurationSchema,
  type ComplimentaryGiftPolicy,
  type DeliveryConfiguration,
  type DeliverySupportPolicy,
  type PackagingPolicy,
} from "../../shared/deliveryConfiguration";
import { DEFAULT_SHIPPING_POLICY, shippingPolicySchema, type ShippingPolicy } from "../../shared/shippingPolicy";

const key = {
  shipping: "shipping_policy",
  support: "delivery_support_policy",
  packaging: "packaging_policy",
  gift: "complimentary_gift_policy",
} as const;

function parseStored<T>(raw: string | undefined, schema: { parse(value: unknown): T }, fallback: T): T {
  if (!raw) return fallback;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "A saved delivery setting is invalid. An owner must review it before checkout can quote shipping." });
  }
}

export async function getDeliveryConfiguration(): Promise<DeliveryConfiguration> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Delivery settings are temporarily unavailable." });
  const rows = await db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings)
    .where(eq(siteSettings.group, "commerce_delivery"));
  const values = new Map(rows.map(row => [row.key, row.value]));
  // shipping_policy pre-dates this release and remains in its existing group.
  const legacyShipping = await db.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, key.shipping)).limit(1);
  return {
    shipping: parseStored(legacyShipping[0]?.value, shippingPolicySchema, DEFAULT_SHIPPING_POLICY),
    support: parseStored(values.get(key.support), deliveryConfigurationSchema.shape.support, DEFAULT_DELIVERY_SUPPORT_POLICY),
    packaging: parseStored(values.get(key.packaging), deliveryConfigurationSchema.shape.packaging, DEFAULT_PACKAGING_POLICY),
    gift: parseStored(values.get(key.gift), deliveryConfigurationSchema.shape.gift, DEFAULT_COMPLIMENTARY_GIFT_POLICY),
  };
}

export async function getShippingPolicyFromConfiguration(): Promise<ShippingPolicy> {
  return (await getDeliveryConfiguration()).shipping;
}

export async function getComplimentaryGiftPolicy(): Promise<ComplimentaryGiftPolicy> {
  return (await getDeliveryConfiguration()).gift;
}

export async function getDeliverySupportPolicy(): Promise<DeliverySupportPolicy> {
  return (await getDeliveryConfiguration()).support;
}

export async function getPackagingPolicy(): Promise<PackagingPolicy> {
  return (await getDeliveryConfiguration()).packaging;
}

const configurationInput = deliveryConfigurationSchema;

async function upsertSetting(tx: any, settingKey: string, value: unknown, label: string) {
  await tx.insert(siteSettings).values({ key: settingKey, value: JSON.stringify(value), label, group: "commerce_delivery" })
    .onDuplicateKeyUpdate({ set: { value: JSON.stringify(value), label, group: "commerce_delivery" } });
}

/** Used by the legacy shipping procedure without exposing a second set of rules. */
export async function updateShippingPolicy(policy: ShippingPolicy, actor?: { id: number; email?: string | null }) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  const parsed = shippingPolicySchema.parse(policy);
  return db.transaction(async tx => {
    await upsertSetting(tx, key.shipping, parsed, "Shipping & packaging policy");
    if (actor) {
      await tx.insert(adminActionLog).values({
        adminId: actor.id,
        adminEmail: actor.email ?? null,
        action: "delivery.shipping_updated",
        entity: "delivery_configuration",
        entityId: key.shipping,
        detail: JSON.stringify({ changed: [key.shipping] }),
      });
    }
    return parsed;
  });
}

export const deliveryConfigurationRouter = router({
  /** Minimal public configuration. Packing weights and administrative state remain server-only. */
  publicConfig: publicProcedure.query(async () => {
    const configuration = await getDeliveryConfiguration();
    return {
      shipping: configuration.shipping,
      support: {
        dispatchBusinessDays: configuration.support.dispatchBusinessDays,
        dispatchPostcode: configuration.support.dispatchPostcode,
        domesticTransitEstimate: configuration.support.domesticTransitEstimate,
        internationalTransitEstimate: configuration.support.internationalTransitEstimate,
        supportEmail: configuration.support.supportEmail,
        supportResponseBusinessDays: configuration.support.supportResponseBusinessDays,
        supportBusinessDaysLabel: configuration.support.supportBusinessDaysLabel,
        carrierLabel: configuration.support.carrierLabel,
        expressStatus: configuration.support.expressStatus,
        expressUnavailableMessage: configuration.support.expressUnavailableMessage,
      },
      gift: {
        enabled: configuration.gift.enabled,
        productSlug: configuration.gift.productSlug,
        displayName: configuration.gift.displayName,
        sizeLabel: configuration.gift.sizeLabel,
        thresholdCents: configuration.gift.thresholdCents,
        quantityCap: configuration.gift.quantityCap,
      },
      // Only the parcel item limit is public, so checkout can explain it before the
      // customer enters details. Packing weights and box details stay server-only.
      parcelLimit: {
        maxItems: configuration.packaging.capacityMaxItems,
        overCapacity: configuration.packaging.overCapacityHandling,
      },
    };
  }),

  adminGet: adminProcedure.query(() => getDeliveryConfiguration()),

  /** Owner-only by default through the unlisted staff action policy. */
  update: adminProcedure.input(configurationInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const parsed = deliveryConfigurationSchema.parse(input);
    if (parsed.support.expressStatus === "available") {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Express cannot be enabled until a verified carrier quote integration is configured." });
    }
    const current = await getDeliveryConfiguration();
    return db.transaction(async tx => {
      await upsertSetting(tx, key.shipping, parsed.shipping, "Shipping & packaging policy");
      await upsertSetting(tx, key.support, parsed.support, "Delivery & support policy");
      await upsertSetting(tx, key.packaging, parsed.packaging, "Packaging policy");
      await upsertSetting(tx, key.gift, parsed.gift, "Complimentary gift policy");
      const changed = DELIVERY_CONFIGURATION_KEYS.filter(settingKey => {
        if (settingKey === key.shipping) return JSON.stringify(current.shipping) !== JSON.stringify(parsed.shipping);
        if (settingKey === key.support) return JSON.stringify(current.support) !== JSON.stringify(parsed.support);
        if (settingKey === key.packaging) return JSON.stringify(current.packaging) !== JSON.stringify(parsed.packaging);
        return JSON.stringify(current.gift) !== JSON.stringify(parsed.gift);
      });
      await tx.insert(adminActionLog).values({
        adminId: ctx.user.id,
        adminEmail: ctx.user.email,
        action: "delivery.configuration_updated",
        entity: "delivery_configuration",
        entityId: "canonical",
        detail: JSON.stringify({ changed, expressStatus: parsed.support.expressStatus, overCapacityHandling: parsed.packaging.overCapacityHandling, giftEnabled: parsed.gift.enabled }),
      });
      return parsed;
    });
  }),
});
