import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";

const readClientFile = (...segments: string[]) =>
  fs.readFileSync(path.resolve(__dirname, "..", "client", "src", ...segments), "utf-8");

describe("public content integrity", () => {
  it("does not publish placeholder advisor identities, institutions, or quotes", () => {
    const source = readClientFile("pages", "AdvisoryBoardPage.tsx");

    expect(source).not.toContain("[Name Pending]");
    expect(source).not.toContain("To be confirmed");
    expect(source).not.toContain("Advisory board members are independent");
    expect(source).toContain('title: "Scientific Standards"');
  });

  it("does not present an unavailable homepage film as a live experience", () => {
    const source = readClientFile("components", "HeroSection.tsx");

    expect(source).not.toContain("Brand Film");
    expect(source).not.toContain("Placeholder poster shown until a real video URL is configured");
    expect(source).toContain("FEATURED_SLUGS");
    expect(source).toContain("useStorefrontProducts");
    expect(source).toContain("A more");
  });

  it("retains the customer review and before-and-after modules on product pages", () => {
    const source = readClientFile("pages", "ProductPage.tsx");

    expect(source).toContain("ProductReviews");
    expect(source).toContain("BeforeAfterSlider");
    expect(source).toContain("Evidence context");
  });
});
