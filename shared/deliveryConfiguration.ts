import { z } from "zod";
import { DEFAULT_SHIPPING_POLICY, shippingPolicySchema } from "./shippingPolicy";
import {
  COMPLIMENTARY_GIFT_SLUG,
  getBundlePricing,
  isConfiguredComplimentaryGift,
  type BundlePolicy,
  type CommerceLine,
} from "./bundle";

/** Settings keys are private implementation detail. Generic settings routes must not expose or overwrite them. */
export const DELIVERY_CONFIGURATION_KEYS = [
  "shipping_policy",
  "delivery_support_policy",
  "packaging_policy",
  "complimentary_gift_policy",
] as const;

export const deliverySupportPolicySchema = z.object({
  dispatchBusinessDays: z.number().int().min(0).max(10).default(1),
  dispatchPostcode: z.string().regex(/^\d{4}$/).default("3076"),
  domesticTransitEstimate: z.string().trim().min(1).max(180).default("Estimated carrier transit: 2–6 business days."),
  internationalTransitEstimate: z.string().trim().min(1).max(180).default("Estimated carrier transit: up to 15 business days."),
  supportEmail: z.string().trim().email().max(254).default("hello@renicosmetics.com"),
  supportResponseBusinessDays: z.number().int().min(1).max(5).default(1),
  supportBusinessDaysLabel: z.string().trim().min(1).max(80).default("Monday–Friday"),
  carrierLabel: z.string().trim().min(1).max(100).default("Australia Post / MyPost Business"),
  expressStatus: z.enum(["unconfigured", "available"]).default("unconfigured"),
  expressUnavailableMessage: z.string().trim().min(1).max(240).default("Express shipping is currently unavailable. Standard delivery estimates are shown above."),
});
export type DeliverySupportPolicy = z.infer<typeof deliverySupportPolicySchema>;

/** Keep carrier-integration diagnostics out of customer-facing delivery copy. */
export const EXPRESS_UNAVAILABLE_CUSTOMER_COPY = "Express shipping is currently unavailable. Standard delivery estimates are shown above.";

export function expressDeliveryCustomerCopy(status: DeliverySupportPolicy["expressStatus"]): string {
  return status === "available"
    ? "Express delivery is offered only when a verified carrier quote is available. The full calculated Express rate applies even when Standard is free."
    : EXPRESS_UNAVAILABLE_CUSTOMER_COPY;
}

export const packageWeightSchema = z.object({
  productSlug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,100}$/),
  grams: z.number().int().min(0).max(20_000),
  status: z.enum(["measured", "estimated"]),
});

export const packagingPolicySchema = z.object({
  boxLengthMm: z.number().int().min(1).max(2_000).default(220),
  boxWidthMm: z.number().int().min(1).max(2_000).default(160),
  boxHeightMm: z.number().int().min(1).max(2_000).default(70),
  boxTareGrams: z.number().int().min(0).max(10_000).default(129),
  capacityMinItems: z.number().int().min(1).max(100).default(1),
  capacityMaxItems: z.number().int().min(1).max(100).default(4),
  overCapacityHandling: z.enum(["multiple_parcels", "unavailable_quote"]).default("unavailable_quote"),
  productWeights: z.array(packageWeightSchema).max(100).default([]),
}).refine(value => value.capacityMaxItems >= value.capacityMinItems, {
  message: "Maximum parcel capacity must be at least the minimum capacity.",
  path: ["capacityMaxItems"],
});
export type PackagingPolicy = z.infer<typeof packagingPolicySchema>;

export const complimentaryGiftPolicySchema = z.object({
  enabled: z.boolean().default(true),
  productSlug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,100}$/).default(COMPLIMENTARY_GIFT_SLUG),
  displayName: z.string().trim().min(1).max(200).default("Hydration Booster Sample (5ml)"),
  sizeLabel: z.string().trim().min(1).max(80).default("5ml"),
  thresholdCents: z.number().int().min(0).max(10_000_000).default(25_000),
  quantityCap: z.literal(1).default(1),
  stockHandling: z.enum(["not_tracked", "require_catalogue_stock"]).default("not_tracked"),
  packedWeightGrams: z.number().int().min(0).max(20_000).default(0),
  weightStatus: z.enum(["measured", "estimated", "not_supplied"]).default("not_supplied"),
});
export type ComplimentaryGiftPolicy = z.infer<typeof complimentaryGiftPolicySchema>;

export const DEFAULT_DELIVERY_SUPPORT_POLICY: DeliverySupportPolicy = deliverySupportPolicySchema.parse({});
/** Provisional gross packed weights: airless packaging estimate plus nominal fill mass, never measured values. */
export const DEFAULT_PACKAGING_POLICY: PackagingPolicy = packagingPolicySchema.parse({
  productWeights: [
    { productSlug: "neurovectrix-core", grams: 75, status: "estimated" },
    { productSlug: "receptorlift", grams: 90, status: "estimated" },
    { productSlug: "stressdefense", grams: 90, status: "estimated" },
    { productSlug: "dermashield", grams: 120, status: "estimated" },
  ],
});
export const DEFAULT_COMPLIMENTARY_GIFT_POLICY: ComplimentaryGiftPolicy = complimentaryGiftPolicySchema.parse({});

export const deliveryConfigurationSchema = z.object({
  shipping: shippingPolicySchema.default(DEFAULT_SHIPPING_POLICY),
  support: deliverySupportPolicySchema.default(DEFAULT_DELIVERY_SUPPORT_POLICY),
  packaging: packagingPolicySchema.default(DEFAULT_PACKAGING_POLICY),
  gift: complimentaryGiftPolicySchema.default(DEFAULT_COMPLIMENTARY_GIFT_POLICY),
});
export type DeliveryConfiguration = z.infer<typeof deliveryConfigurationSchema>;

export const DEFAULT_DELIVERY_CONFIGURATION: DeliveryConfiguration = deliveryConfigurationSchema.parse({});

/** Threshold applies after merchandise bundle discounts and never includes shipping or credits. */
type GiftEligibilityPolicy = Pick<ComplimentaryGiftPolicy, "enabled" | "productSlug" | "thresholdCents">;

export function qualifiesForComplimentaryGift(policy: GiftEligibilityPolicy, discountedMerchandiseSubtotalCents: number, available = true) {
  return policy.enabled && available && Number.isSafeInteger(discountedMerchandiseSubtotalCents) && discountedMerchandiseSubtotalCents >= policy.thresholdCents;
}

/**
 * Removes ineligible or duplicate local zero-price gift lines and normalises
 * the one eligible configured gift to its server-authorised quantity cap.
 * Paid lines are never changed here.
 */
export function reconcileComplimentaryGiftLines<T extends CommerceLine>(lines: T[], policy: GiftEligibilityPolicy, bundlePolicy?: BundlePolicy): T[] {
  const pricing = getBundlePricing(lines, policy.productSlug, bundlePolicy);
  const eligible = qualifiesForComplimentaryGift(
    policy,
    Math.round(pricing.discountedMerchandiseTotal * 100),
  );
  let retainedGift = false;
  return lines.flatMap(line => {
    if (!isConfiguredComplimentaryGift(line, policy.productSlug)) return [line];
    if (!eligible || retainedGift) return [];
    retainedGift = true;
    return [{ ...line, quantity: 1 } as T];
  });
}

export function giftRemainingCents(policy: ComplimentaryGiftPolicy, discountedMerchandiseSubtotalCents: number) {
  return Math.max(0, policy.thresholdCents - Math.max(0, discountedMerchandiseSubtotalCents));
}

export type ParcelPlan =
  | { available: true; parcels: number; totalGrams: number; estimatedWeight: boolean; message: string }
  | { available: false; parcels: 0; totalGrams: null; estimatedWeight: boolean; message: string };

/**
 * A conservative planning helper, not a carrier quote. It adds the box tare once
 * per parcel and refuses an over-capacity single-parcel assumption.
 */
export function planPackaging(
  policy: PackagingPolicy,
  productLines: Array<{ productSlug: string; quantity: number }>,
  gift?: { included: boolean; grams: number; status: ComplimentaryGiftPolicy["weightStatus"] },
): ParcelPlan {
  const itemCount = productLines.reduce((total, line) => total + Math.max(0, Math.floor(line.quantity || 0)), 0) + (gift?.included ? 1 : 0);
  if (itemCount < policy.capacityMinItems) return { available: false, parcels: 0, totalGrams: null, estimatedWeight: true, message: "Add at least one product before preparing a parcel." };
  if (itemCount > policy.capacityMaxItems && policy.overCapacityHandling === "unavailable_quote") {
    return { available: false, parcels: 0, totalGrams: null, estimatedWeight: true, message: "This order needs a multi-parcel packing assessment before it can be quoted." };
  }
  const parcels = Math.ceil(itemCount / policy.capacityMaxItems);
  const weights = new Map(policy.productWeights.map(entry => [entry.productSlug, entry]));
  let estimatedWeight = false;
  let contentsGrams = 0;
  for (const line of productLines) {
    const weight = weights.get(line.productSlug);
    if (!weight) estimatedWeight = true;
    contentsGrams += (weight?.grams ?? 0) * Math.max(0, Math.floor(line.quantity || 0));
    if (weight?.status !== "measured") estimatedWeight = true;
  }
  if (gift?.included) {
    contentsGrams += gift.grams;
    if (gift.status !== "measured") estimatedWeight = true;
  }
  return {
    available: true,
    parcels,
    totalGrams: contentsGrams + policy.boxTareGrams * parcels,
    estimatedWeight,
    message: parcels > 1 ? `Packing plan uses ${parcels} parcels.` : "Packing plan uses one parcel.",
  };
}
