/** Fixed vocabulary only. Never capture DOM text, selectors, field values or raw URLs. */
export const JOURNEY_KINDS = [
  "add_to_cart",
  "remove_from_cart",
  "page",
  "activity",
  "section",
  "click",
  "hover",
  "expand",
  "collapse",
  "repeat_click",
  "noninteractive_click",
  "filter",
  "search",
  "checkout_step",
  "form_start",
  "form_submit",
  "validation_error",
  "shipping_shown",
  "video_play",
  "video_complete",
  "visibility_end",
  "runtime_error",
] as const;
export const JOURNEY_SLOTS = [
  "page",
  "gallery",
  "pricing",
  "shipping",
  "ingredients",
  "directions",
  "routine",
  "faq",
  "evidence",
  "product_details",
  "related_products",
  "cart",
  "add_to_cart",
  "wishlist",
  "notify",
  "filter",
  "checkout_details",
  "checkout_review",
  "checkout_handoff",
  "coupon",
  "video",
] as const;
export type JourneyKind = (typeof JOURNEY_KINDS)[number];
export type JourneySlot = (typeof JOURNEY_SLOTS)[number];
export function journeyPath(path: string) {
  const p = path.split(/[?#]/)[0];
  return /^\/products\/[a-z0-9-]{1,128}$/.test(p)
    ? "/products/:slug"
    : [
          "/products/:slug",
          "/",
          "/shop",
          "/checkout",
          "/order-confirmation",
          "/science",
          "/ingredients",
          "/faq",
          "/journal",
          "/the-protocol",
        ].includes(p)
      ? p
      : undefined;
}
export function productAt(path: string) {
  return /^\/products\/([a-z0-9-]{1,128})$/.exec(path)?.[1];
}
export const JOURNEY_LIMITS =
  "Consented browser sample only. Visibility is not attention. Click/scroll heuristics are not proof of confusion or intent. Last observed action is not an exact exit or a reason. Off-site payment entry and cross-device activity are not observed.";
