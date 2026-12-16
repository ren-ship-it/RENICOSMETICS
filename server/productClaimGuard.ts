import { TRPCError } from "@trpc/server";
import { findProhibitedProductClaim } from "../shared/productContentSafety";

/** Every write path that can put product copy on the public storefront must call this. */
export function assertNoProhibitedProductClaim(product: { name?: string | null; tagline?: string | null; description?: string | null; pathway?: string | null; howToUse?: string | null; metaTitle?: string | null; metaDescription?: string | null; bundleDescription?: string | null; badge?: string | null; heroActives?: unknown }) {
  const actives = Array.isArray(product.heroActives) ? (product.heroActives as Array<Record<string, unknown>>).flatMap(a => [a?.name, a?.benefit, a?.mechanism].map(v => (typeof v === "string" ? v : null))) : [];
  const found = findProhibitedProductClaim(product.name, product.tagline, product.description, product.pathway, product.howToUse, product.metaTitle, product.metaDescription, product.bundleDescription, product.badge, ...actives);
  if (found) throw new TRPCError({ code: "BAD_REQUEST", message: `Public product copy cannot include "${found}". Cosmetic products cannot be presented as treatments, injectables or fat-reduction products. Reword it or record it in the owner claims register for review.` });
}
