# Packaging Media Source Change List

**Checkpoint:** `7792859b`  
**Candidate release:** `rc-20260923-packaging-media`  
**Project-authored change count:** **32 paths**

The following list records the 32 project-authored paths changed for the packaging-media candidate. The deployment system also wrote `client/public/__manus__/version.json`; it is generated platform metadata and is deliberately excluded from this source-change count.

| Area | Changed paths |
|---|---|
| Public release identity | `client/index.html`<br>`client/public/release.json`<br>`server/_core/index.ts` |
| Canonical product media and catalogue normalisation | `client/src/data/productMedia.ts`<br>`client/src/data/products.ts`<br>`client/src/hooks/useStorefrontProducts.ts`<br>`client/src/contexts/CartContext.tsx` |
| Public storefront surfaces | `client/src/components/HeroSection.tsx`<br>`client/src/components/CartDrawer.tsx`<br>`client/src/components/BrandStorySection.tsx`<br>`client/src/components/FeaturedProduct.tsx`<br>`client/src/components/ProductSystemSection.tsx`<br>`client/src/components/ProtocolSection.tsx`<br>`client/src/components/SustainabilitySection.tsx`<br>`client/src/pages/ProductPage.tsx`<br>`client/src/pages/CartPage.tsx`<br>`client/src/pages/CheckoutPage.tsx`<br>`client/src/pages/CompareProductsPage.tsx`<br>`client/src/pages/LayeringGuidePage.tsx`<br>`client/src/pages/SystemPage.tsx`<br>`client/src/pages/WishlistPage.tsx` |
| Administration | `client/src/pages/admin/AdminProducts.tsx` |
| Media and browser verification | `scripts/packaging-media-acceptance.mjs`<br>`scripts/cart-related-image-smoke.mjs`<br>`server/product-media-registry.test.ts`<br>`server/customer-audit-regression.test.ts` |
| Safe legacy-script retirement and read-only diagnostics | `scripts/restore-core-product-image.mjs`<br>`scripts/sync-products-db.mjs`<br>`scripts/check-migration-ledger.mjs`<br>`scripts/resend-auth-check.mjs` |
| Handover records | `docs/PACKAGING_MEDIA_DEPLOYMENT_CANDIDATE.md`<br>`todo.md` |

No file under `drizzle/` was changed by this packaging-media delta. Therefore, this delta itself introduces **no database migration and no required database write**.

The packaging candidate uses a single slug-based registry for the current available products. Legacy saved-cart image URLs are normalised at display time by product slug; no saved-cart quantity or price is altered. The only intentionally retained legacy image URL is a synthetic `legacy.example` fixture in the browser acceptance test. It is not customer content.
