import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";

const readProductPage = () =>
  fs.readFileSync(path.resolve(__dirname, "..", "client", "src", "pages", "ProductPage.tsx"), "utf-8");

describe("premium product page layout", () => {
  it("keeps the approved evidence-led customer journey in the shared product page", () => {
    const source = readProductPage();

    expect(source).toContain("Formula architecture");
    expect(source).toContain("Visual evidence");
    expect(source).toContain("The details should be easy to find");
    expect(source).toContain("Is this formula right for you?");
    expect(source).toContain("You May Also Like");
    expect(source).toContain("Useful answers before you begin");
    expect(source).toContain("productFaq.map");
    expect(source.indexOf("You May Also Like")).toBeGreaterThan(source.indexOf('id="full-inci"'));
    expect(source.indexOf("You May Also Like")).toBeLessThan(source.indexOf("SECTION 4c: Results Timeline"));
  });

  it("retains real proof and customer-help modules while removing the injectable comparison table", () => {
    const source = readProductPage();

    expect(source).toContain("BeforeAfterSlider");
    expect(source).toContain("ProductQASection");
    expect(source).toContain("ProductReviews");
    expect(source.indexOf("ProductQASection productSlug")).toBeLessThan(source.indexOf("ProductReviews productSlug"));
    expect(source).not.toContain("vs. the alternatives");
    expect(source).not.toContain("const COMPARISON");
  });

  it("sends the selected quantity into the shared cart action", () => {
    const productSource = readProductPage();
    const cartSource = fs.readFileSync(
      path.resolve(__dirname, "..", "client", "src", "contexts", "CartContext.tsx"),
      "utf-8"
    );

    expect(productSource).toContain("}, qty);");
    expect(cartSource).toContain("quantity?: number");
    expect(cartSource).toContain("const safeQuantity = Math.max(1, Math.min(10, Math.floor(quantity) || 1));");
  });

  it("does not present an unsupported dispatch countdown as a fulfilment promise", () => {
    const source = readProductPage();

    expect(source).not.toContain('timeZone: "Australia/Melbourne"');
    expect(source).not.toContain("setInterval(() => setDispatchClock(new Date()), 60_000)");
    expect(source).not.toContain("Dispatch within");
    expect(source).not.toContain("const aestOffset = 10 * 60");
  });

  it("does not show a subscription discount unless checkout can fulfil it", () => {
    const source = readProductPage();

    expect(source).not.toContain("Subscribe price:");
    expect(source).not.toContain("SAVE {SUB_DISCOUNT_PCT}%");
    expect(source).not.toContain("Delivered every 8 weeks. Cancel anytime from your account.");
  });
});
