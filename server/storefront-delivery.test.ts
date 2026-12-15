import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

const project = (...parts: string[]) => path.resolve(__dirname, "..", ...parts);
const read = (...parts: string[]) => fs.readFileSync(project(...parts), "utf-8");

describe("storefront delivery and transparency safeguards", () => {
  it("keeps full INCI editable and clearly marked as public product content", () => {
    const source = read("client", "src", "pages", "admin", "AdminProducts.tsx");

    expect(source).toContain('register("fullInci")');
    expect(source).toContain("Public ingredient list");
    expect(source).toContain("shown on the product page");
  });

  it("uses a compact mobile consent action layout without removing preference controls", () => {
    const source = read("client", "src", "components", "CookieConsentBanner.tsx");

    expect(source).toContain("max-w-3xl");
    expect(source).toContain("grid grid-cols-2");
    expect(source).toContain("bottom-[72px] md:bottom-0");
    expect(source).toContain("Manage preferences");
    expect(source).toContain("Save preferences");
  });
  // Superseded by destination-shipping and browser route-delivery tests.


  it("keeps administrator-managed prices consistent with the cart-facing numeric price", () => {
    const source = read("client", "src", "hooks", "useStorefrontProducts.ts");

    expect(source).toContain("function resolvePriceNumber");
    expect(source).toContain("priceNum: resolvePriceNumber(db.price, base.priceNum)");
  });
});
