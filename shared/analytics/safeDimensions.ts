export const OFFER_INTERESTS = [
  "travel_sizes",
  "refill_options",
  "fragrance_free_options",
  "lighter_textures",
  "richer_textures",
  "routine_guidance",
  "no_preference",
] as const;
export const FEEDBACK_REASONS = [
  "price_value",
  "delivery_details",
  "product_choice",
  "product_information",
  "checkout_problem",
  "preferred_product_unavailable",
  "nothing_today",
] as const;
/** Allowlisted, deliberately coarse analytics dimensions. Never store free-form input. */
export const CHANNELS = [
  "direct",
  "email",
  "paid_search",
  "organic_search",
  "social",
  "referral",
  "unknown",
] as const;
export type Channel = (typeof CHANNELS)[number];
export function safeChannel(value: unknown): Channel {
  return CHANNELS.includes(value as Channel) ? (value as Channel) : "unknown";
}
export function searchCategory(query: string): string {
  const q = query.toLowerCase();
  if (/hydrat|moistur|dry/.test(q)) return "hydration";
  if (/spf|sun|dermashield/.test(q)) return "sun_protection";
  if (/wrinkle|ageing|aging|firm|neurovectrix|receptorlift/.test(q))
    return "ageing_and_firmness";
  if (/routine|protocol|layer|bundle/.test(q)) return "routine";
  if (/price|cost|discount/.test(q)) return "pricing";
  return "other";
}
export const SEARCH_CATEGORIES = [
  "hydration",
  "sun_protection",
  "ageing_and_firmness",
  "routine",
  "pricing",
  "other",
];
export function safePath(value: string | undefined): string | undefined {
  const p = (value ?? "").split(/[?#]/)[0];
  if (/^\/products\/[a-z0-9-]{1,128}$/.test(p)) return "/products/:slug";
  return [
    "/",
    "/shop",
    "/quiz",
    "/checkout",
    "/order-confirmation",
    "/science",
    "/ingredients",
    "/faq",
    "/contact",
    "/journal",
    "/the-protocol",
  ].includes(p)
    ? p
    : undefined;
}
export function safeMetadata(value: Record<string, unknown> | undefined) {
  const v = value ?? {};
  return {
    channel: safeChannel(v.channel),
    ...(OFFER_INTERESTS.includes(v.offerInterest as any)
      ? { offerInterest: String(v.offerInterest) }
      : {}),
    ...(FEEDBACK_REASONS.includes(v.feedbackReason as any)
      ? { feedbackReason: String(v.feedbackReason) }
      : {}),
    ...(SEARCH_CATEGORIES.includes(String(v.searchCategory))
      ? { searchCategory: String(v.searchCategory) }
      : {}),
    ...(typeof v.resultCount === "number" && Number.isFinite(v.resultCount)
      ? { resultCount: Math.max(0, Math.min(10000, Math.floor(v.resultCount))) }
      : {}),
    ...(["stripe_session", "validation", "payment"].includes(String(v.stage))
      ? { stage: String(v.stage) }
      : {}),
    ...([
      "complete_protocol",
      "frequently_bought",
      "recently_viewed",
      "cart_suggestion",
    ].includes(String(v.blockType))
      ? { blockType: String(v.blockType) }
      : {}),
  };
}
