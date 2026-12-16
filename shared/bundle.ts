/**
 * Storefront commerce rules that must remain identical in product discovery,
 * cart display and the server-side checkout handoff.
 */

/** The current four-product, Phase 1 Reni protocol. */
export const BUNDLE_PRODUCT_SLUGS = [
  "neurovectrix-core",
  "receptorlift",
  "stressdefense",
  "dermashield",
] as const;

/** The verified current saving: $1,190 individual total less $90 = $1,100. */
export const PROTOCOL_BUNDLE_DISCOUNT_AUD = 90;

/**
 * Protocol-saving policy. This is the single switch for every surface (product
 * pages, cart, drawer, checkout, server payment creation, orders, emails).
 *
 *  - "exact-one-set"   : the CURRENT, released rule. A$90 only for a basket that
 *                        is exactly one set of the four products.
 *  - "per-complete-set": PROPOSED owner policy (RC-012 option 1). A$90 for each
 *                        complete four-product set; extra paid items keep the
 *                        saving; an incomplete further set earns nothing.
 *
 * "per-complete-set" is implemented and tested but is NOT active: changing this
 * constant is a commercial decision that requires owner approval.
 */
export type BundlePolicy = "exact-one-set" | "per-complete-set";
export const BUNDLE_POLICIES: readonly BundlePolicy[] = ["exact-one-set", "per-complete-set"];
/**
 * Default when nothing is saved. The live rule is read on the server from the
 * owner-only "bundle_policy" setting (server/commerce/bundlePolicy.ts); the
 * cart mirrors it from the public read so displayed and charged totals match.
 */
export const ACTIVE_BUNDLE_POLICY: BundlePolicy = "exact-one-set";
export function parseBundlePolicy(value: unknown): BundlePolicy {
  return value === "per-complete-set" ? "per-complete-set" : "exact-one-set";
}

/** The only zero-price cart line accepted as a complimentary purchase gift. */
export const COMPLIMENTARY_GIFT_SLUG = "gwp-hydration-booster-5ml";

export interface CommerceLine {
  id?: string;
  slug?: string;
  productSlug?: string;
  priceAud?: number;
  priceNum?: number;
  quantity: number;
}

export interface BundlePricing {
  eligible: boolean;
  merchandiseSubtotal: number;
  bundleDiscount: number;
  discountedMerchandiseTotal: number;
}

function lineSlug(line: CommerceLine): string {
  return line.productSlug || line.slug || line.id || "";
}

function linePrice(line: CommerceLine): number {
  const value = line.priceAud ?? line.priceNum ?? 0;
  return Number.isFinite(value) ? value : 0;
}

function lineQuantity(line: CommerceLine): number {
  return Math.max(0, Math.floor(Number(line.quantity) || 0));
}

/** Recognises the configured zero-price sample before client quantity normalisation. */
export function isConfiguredComplimentaryGift(line: CommerceLine, giftSlug = COMPLIMENTARY_GIFT_SLUG): boolean {
  return lineSlug(line) === giftSlug && linePrice(line) === 0;
}

/** Allows the defined zero-price sample through checkout only when it is a single unit. */
export function isComplimentaryGift(line: CommerceLine, giftSlug = COMPLIMENTARY_GIFT_SLUG): boolean {
  return isConfiguredComplimentaryGift(line, giftSlug) && lineQuantity(line) === 1;
}

function paidQuantitiesBySlug(lines: CommerceLine[], giftSlug: string): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const line of lines) {
    if (isComplimentaryGift(line, giftSlug) || linePrice(line) <= 0 || lineQuantity(line) <= 0) continue;
    const slug = lineSlug(line);
    quantities.set(slug, (quantities.get(slug) ?? 0) + lineQuantity(line));
  }
  return quantities;
}

/**
 * Number of complete four-product protocol sets in the paid lines: the lowest
 * paid quantity across the four Phase 1 products. Complimentary gifts and any
 * unrelated products never reduce or increase the count.
 */
export function countCompleteProtocolSets(lines: CommerceLine[], giftSlug = COMPLIMENTARY_GIFT_SLUG): number {
  const quantities = paidQuantitiesBySlug(lines, giftSlug);
  return Math.min(...BUNDLE_PRODUCT_SLUGS.map(slug => quantities.get(slug) ?? 0));
}

/**
 * Protocol saving for the given policy. The default is the released
 * "exact-one-set" rule: extra paid products, duplicate quantities and partial
 * protocols never receive the discount, so it cannot silently stack.
 */
export function calculateBundleDiscount(
  lines: CommerceLine[],
  giftSlug = COMPLIMENTARY_GIFT_SLUG,
  policy: BundlePolicy = ACTIVE_BUNDLE_POLICY,
): number {
  if (policy === "per-complete-set") {
    return countCompleteProtocolSets(lines, giftSlug) * PROTOCOL_BUNDLE_DISCOUNT_AUD;
  }
  const quantities = paidQuantitiesBySlug(lines, giftSlug);
  const hasOnlyProtocolProducts = Array.from(quantities.keys()).every(slug =>
    (BUNDLE_PRODUCT_SLUGS as readonly string[]).includes(slug),
  );
  const hasOneOfEach = BUNDLE_PRODUCT_SLUGS.every(slug => quantities.get(slug) === 1);

  return hasOnlyProtocolProducts && hasOneOfEach && quantities.size === BUNDLE_PRODUCT_SLUGS.length
    ? PROTOCOL_BUNDLE_DISCOUNT_AUD
    : 0;
}

export function getBundlePricing(
  lines: CommerceLine[],
  giftSlug = COMPLIMENTARY_GIFT_SLUG,
  policy: BundlePolicy = ACTIVE_BUNDLE_POLICY,
): BundlePricing {
  const merchandiseSubtotal = lines
    .filter(line => !isComplimentaryGift(line, giftSlug))
    .reduce((sum, line) => sum + linePrice(line) * lineQuantity(line), 0);
  const bundleDiscount = Math.min(calculateBundleDiscount(lines, giftSlug, policy), merchandiseSubtotal);
  return {
    eligible: bundleDiscount > 0,
    merchandiseSubtotal,
    bundleDiscount,
    discountedMerchandiseTotal: merchandiseSubtotal - bundleDiscount,
  };
}

export interface SearchableStorefrontProduct {
  name?: string | null;
  tagline?: string | null;
  description?: string | null;
  pathway?: string | null;
  fullInci?: string | null;
  ingredients?: string | null;
  keywords?: string | null;
}

/** Normalise accents, punctuation and whitespace before matching shopper terms. */
export function normaliseStorefrontSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Cosmetic discovery aliases. These expand ordinary customer language into
 * existing cosmetic catalogue wording without adding claims or ranking hidden
 * products. The direct product fields still control which result is shown.
 */
const STOREFRONT_SEARCH_ALIASES: Record<string, readonly string[]> = {
  "dry skin": ["dry", "moisturis", "moisturiz", "moisture", "comfort", "barrier", "conditioned"],
  dry: ["dry", "moisturis", "moisturiz", "moisture", "comfort", "barrier", "conditioned"],
  moisturising: ["moisturis", "moisturiz", "moisture", "dry", "comfort", "barrier", "conditioned"],
  moisturizing: ["moisturis", "moisturiz", "moisture", "dry", "comfort", "barrier", "conditioned"],
  moisture: ["moisture", "moisturis", "moisturiz", "dry", "comfort", "conditioned"],
  barrier: ["barrier", "comfort", "conditioned", "moisture", "moisturis", "moisturiz"],
};

/** True only when the customer query or its cosmetic discovery alias is found in a visible product field. */
export function matchesStorefrontSearch(product: SearchableStorefrontProduct, query: string): boolean {
  const term = normaliseStorefrontSearch(query);
  if (!term) return true;
  const haystack = [
    product.name,
    product.tagline,
    product.description,
    product.pathway,
    product.fullInci,
    product.ingredients,
    product.keywords,
  ]
    .filter((value): value is string => typeof value === "string")
    .map(normaliseStorefrontSearch)
    .join(" ");
  if (haystack.includes(term)) return true;

  const aliases = STOREFRONT_SEARCH_ALIASES[term];
  return aliases?.some(alias => haystack.includes(alias)) ?? false;
}
