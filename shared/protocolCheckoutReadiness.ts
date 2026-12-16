import { BUNDLE_PRODUCT_SLUGS, getBundlePricing } from "./bundle";
import { planPackaging, qualifiesForComplimentaryGift, type ComplimentaryGiftPolicy, type PackagingPolicy } from "./deliveryConfiguration";

/**
 * Can the flagship purchase (one complete protocol set) be quoted under the
 * current packaging and gift settings? The complimentary gift counts as an
 * item for parcel capacity, so a 4-item capacity with "hold quote" handling
 * blocks a single protocol set whenever the gift is included.
 */
export function protocolSetQuotable(packaging: PackagingPolicy, gift: ComplimentaryGiftPolicy, setPriceAud = 1190) {
  const lines = BUNDLE_PRODUCT_SLUGS.map(slug => ({ productSlug: slug, quantity: 1, priceAud: setPriceAud / BUNDLE_PRODUCT_SLUGS.length }));
  const discounted = Math.round(getBundlePricing(lines).discountedMerchandiseTotal * 100);
  const giftIncluded = qualifiesForComplimentaryGift(gift, discounted);
  const plan = planPackaging(packaging, lines.map(l => ({ productSlug: l.productSlug, quantity: 1 })), {
    included: giftIncluded,
    grams: gift.packedWeightGrams,
    status: gift.weightStatus,
  });
  return { available: plan.available, giftIncluded, message: plan.available ? null : plan.message };
}
