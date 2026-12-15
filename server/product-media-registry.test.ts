import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PRODUCTS } from "../client/src/data/products";
import {
  HERO_MEDIA,
  PRODUCT_MEDIA,
  applyRegisteredPresentation,
  resolveProductImage,
} from "../client/src/data/productMedia";

describe("owner-approved product media registry", () => {
  it("pins all registered SKU presentation to the approved registry", () => {
    for (const product of PRODUCTS) {
      const profile = PRODUCT_MEDIA[product.slug as keyof typeof PRODUCT_MEDIA];
      expect(profile).toBeDefined();
      expect(product.image).toBe(profile.image);
      expect(product.format).toBe(profile.format);
      expect(product.size).toBe(profile.size);
      expect(product.hoverImage).toBeUndefined();
      expect(product.video).toBeUndefined();
    }
  });

  it("uses neutral text-only placeholders only for portraits that are not delivered", () => {
    expect(PRODUCT_MEDIA["neurovectrix-eye"].placeholder).toBe(true);
    expect(PRODUCT_MEDIA.lipovectrix.placeholder).toBe(true);
    expect(PRODUCT_MEDIA["neurovectrix-eye"].image).toContain("data:image/svg+xml");
    expect(PRODUCT_MEDIA.lipovectrix.image).toContain("data:image/svg+xml");
    expect(PRODUCT_MEDIA["neurovectrix-core"].placeholder).toBeUndefined();
    expect(PRODUCT_MEDIA.receptorlift.placeholder).toBeUndefined();
    expect(PRODUCT_MEDIA.stressdefense.placeholder).toBeUndefined();
    expect(PRODUCT_MEDIA.dermashield.placeholder).toBeUndefined();
  });

  it("overrides legacy catalogue media without changing commerce data", () => {
    const legacy = {
      slug: "stressdefense",
      image: "https://legacy.example/dropper.jpg",
      hoverImage: "https://legacy.example/dropper-hover.jpg",
      video: "https://legacy.example/dropper-video.mp4",
      format: "Frosted glass dropper",
      size: "30ml",
      price: "$310.00 AUD",
    };
    const resolved = applyRegisteredPresentation(legacy);
    expect(resolved.image).toBe(PRODUCT_MEDIA.stressdefense.image);
    expect(resolved.hoverImage).toBeUndefined();
    expect(resolved.video).toBeUndefined();
    expect(resolved.format).toBe("30 mL airless serum pump");
    expect(resolved.size).toBe("30 mL");
    expect(resolved.price).toBe(legacy.price);
    expect(resolveProductImage("unknown-sku", legacy.image)).toBe(legacy.image);
  });

  it("uses the three-serum campaign image on desktop and Core portrait on mobile", () => {
    expect(HERO_MEDIA.desktop).toContain("reni-three-serum-hero_");
    expect(HERO_MEDIA.mobile).toBe(PRODUCT_MEDIA["neurovectrix-core"].image);
  });

  it("routes storefront catalogue and persisted-cart presentation through the registry", () => {
    const storefrontHook = readFileSync(resolve(process.cwd(), "client/src/hooks/useStorefrontProducts.ts"), "utf8");
    const cartContext = readFileSync(resolve(process.cwd(), "client/src/contexts/CartContext.tsx"), "utf8");
    const checkout = readFileSync(resolve(process.cwd(), "client/src/pages/CheckoutPage.tsx"), "utf8");
    const cartPage = readFileSync(resolve(process.cwd(), "client/src/pages/CartPage.tsx"), "utf8");
    const compare = readFileSync(resolve(process.cwd(), "client/src/pages/CompareProductsPage.tsx"), "utf8");
    expect(storefrontHook).toContain("applyRegisteredPresentation");
    expect(cartContext).toContain("withCanonicalCartImage");
    expect(checkout).toContain("resolveProductImage");
    expect(cartPage).toContain("productsBySlug.get(product.slug)");
    expect(compare).toContain("useStorefrontProducts");
  });
});
