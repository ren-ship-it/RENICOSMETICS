import { describe, expect, it } from "vitest";
import {
  DERMASHIELD_PROCEDURE_GUIDANCE,
  assertProductContentSafeForPublication,
  normaliseProductDirectionsForPublic,
  normaliseProductFaqsForPublic,
  normaliseProductHowToUseForPublic,
  normaliseProductSuitabilityForPublic,
} from "../shared/productContentSafety";

describe("DERMASHIELD public content safety", () => {
  const unsupported = "Suitable for sensitised, post-procedure, and compromised skin.";

  it("replaces an unsupported persisted direction with cautious procedure guidance", () => {
    expect(normaliseProductDirectionsForPublic("dermashield", ["Apply as the final AM and PM step.", unsupported])).toEqual([
      "Apply as the final AM and PM step.",
      DERMASHIELD_PROCEDURE_GUIDANCE,
    ]);
  });

  it("adds cautious procedure guidance when a legacy direction list contains no unsupported claim", () => {
    expect(normaliseProductDirectionsForPublic("dermashield", ["Apply as the final AM and PM step."])).toEqual([
      "Apply as the final AM and PM step.",
      DERMASHIELD_PROCEDURE_GUIDANCE,
    ]);
  });

  it("projects legacy catalogue how-to-use strings through the same public direction guard", () => {
    expect(normaliseProductHowToUseForPublic("dermashield", `Apply after serum. ${unsupported}`)).toBe(
      `Apply after serum. ${DERMASHIELD_PROCEDURE_GUIDANCE}`,
    );
  });

  it("does not change editable guidance for another product", () => {
    expect(normaliseProductDirectionsForPublic("stressdefense", [unsupported])).toEqual([unsupported]);
  });

  it("does not publish unsupported Dermashield suitability or FAQ claims", () => {
    expect(normaliseProductSuitabilityForPublic("dermashield", unsupported)).toBe(DERMASHIELD_PROCEDURE_GUIDANCE);
    expect(normaliseProductFaqsForPublic("dermashield", [{ question: "Is it suitable?", answer: unsupported }]))
      .toEqual([{ question: "Is it suitable?", answer: DERMASHIELD_PROCEDURE_GUIDANCE }]);
  });

  it("blocks an owner publication that would reintroduce the unsupported claim", () => {
    expect(() => assertProductContentSafeForPublication("dermashield", {
      directions: [unsupported],
      suitability: "",
      faqs: [],
    })).toThrow(/cannot be presented as suitable/i);
  });

  it("replaces unsupported structural-result and occlusive-routine directions with the conservative public routine", () => {
    expect(normaliseProductDirectionsForPublic("receptorlift", [
      "Use morning and evening. Full structural results accumulate over 8 to 12 weeks of consistent use.",
    ])).toEqual([
      "Use morning and evening as directed, and review the appearance and feel of skin over time. Individual cosmetic results vary.",
    ]);
    expect(normaliseProductDirectionsForPublic("stressdefense", [
      "Do not apply an occlusive moisturiser on top unless your skin is very dry.",
    ])).toEqual([
      "Apply STRESSDEFENSE after other PM serums, then follow with DERMASHIELD as the moisturising final step if it is part of your PM routine.",
    ]);
  });

  it("replaces unsupported StressDefense drop quantities with neutral dispenser guidance", () => {
    expect(normaliseProductDirectionsForPublic("stressdefense", ["Apply 3–4 drops to the face and neck."]))
      .toEqual(["Apply STRESSDEFENSE after other PM serums, then follow with DERMASHIELD as the moisturising final step if it is part of your PM routine."]);
    expect(() => assertProductContentSafeForPublication("stressdefense", { directions: ["Apply 3–4 drops."], faqs: [] }))
      .toThrow(/unsupported product-result or routine claim/i);
  });

  it("replaces unsupported saturation and occlusive FAQ guidance before it can reach public content", () => {
    expect(normaliseProductFaqsForPublic("neurovectrix-core", [{
      question: "Can I use it with other serums?",
      answer: "Avoid layering with other high-concentration peptide products in the same application to prevent saturation.",
    }])).toEqual([{
      question: "Can I use it with other serums?",
      answer: "Apply NEUROVÉCTRIX Core to clean skin first, allow it to absorb, then follow the stated routine order.",
    }]);
    expect(normaliseProductFaqsForPublic("stressdefense", [{
      question: "When should I use it?",
      answer: "Apply as the final step in your evening protocol after serums and before any occlusive moisturiser if used.",
    }])).toEqual([{
      question: "When should I use it?",
      answer: "Apply STRESSDEFENSE after other PM serums, then follow with DERMASHIELD as the moisturising final step if it is part of your PM routine.",
    }]);
  });

  it("blocks a public-content publication that reintroduces unsupported result or layering claims", () => {
    expect(() => assertProductContentSafeForPublication("receptorlift", {
      directions: ["Full structural results accumulate over 8 to 12 weeks of consistent use."],
      faqs: [],
    })).toThrow(/unsupported product-result or routine claim/i);
    expect(() => assertProductContentSafeForPublication("neurovectrix-core", {
      directions: [],
      faqs: [{ question: "Can I layer it?", answer: "Avoid layering to prevent saturation." }],
    })).toThrow(/unsupported product-result or routine claim/i);
  });
});

describe("R4-4 prohibited product claims", () => {
  it("names therapeutic, injectable, fat-reduction and endorsement wording", async () => {
    const { findProhibitedProductClaim } = await import("../shared/productContentSafety");
    for (const [text, term] of [
      ["A Botox alternative", "Botox"],
      ["Lifts lids without injection", "without injection"],
      ["Inhibits adipogenesis", "adipogenesis"],
      ["Reduces fat accumulation", "fat accumulation"],
      ["Periocular neuromodulation", "neuromodulation"],
      ["Clinically proven", "Clinically proven"],
      ["TGA-approved formula", "TGA-approved"],
      ["Treats acne", "Treats"],
    ] as const) expect(findProhibitedProductClaim("ok", text)).toBe(term);
    expect(findProhibitedProductClaim("Supports the look of firmer, smoother skin", null, undefined)).toBeNull();
  });

  it("ships no Phase 2 claim copy and no prohibited wording in the static catalogue bundle", async () => {
    const { PRODUCTS } = await import("../client/src/data/products");
    const { findProhibitedProductClaim } = await import("../shared/productContentSafety");
    for (const p of PRODUCTS) {
      const texts = [p.name, p.tagline, p.pathway, p.description, p.routineContext, p.resultsTimeline, p.clinicalCitation, ...(p.heroActives ?? []).flatMap(a => [a.name, a.mechanism]), p.howToUse] as Array<string | undefined>;
      expect(findProhibitedProductClaim(...texts), p.slug).toBeNull();
    }
    const source = (await import("node:fs")).readFileSync(new URL("../client/src/data/products.ts", import.meta.url), "utf8");
    for (const phrase of ["n=20", "Eyelid Lifting", "adipogenesis", "without injection", "cutometry", "Neck Tensioning"]) expect(source).not.toContain(phrase);
  });

  it("keeps product FAQ questions and answers (baselines and page fallbacks) free of prohibited wording, and refuses it at publication", async () => {
    const { PRODUCT_FAQ_BASELINES } = await import("../shared/productEditorialBaselines");
    const { findProhibitedProductClaim, assertProductContentSafeForPublication } = await import("../shared/productContentSafety");
    for (const [slug, faqs] of Object.entries(PRODUCT_FAQ_BASELINES)) {
      expect(findProhibitedProductClaim(...faqs.flatMap(f => [f.question, f.answer])), slug).toBeNull();
      expect(() => assertProductContentSafeForPublication(slug, { faqs })).not.toThrow();
    }
    const page = (await import("node:fs")).readFileSync(new URL("../client/src/pages/ProductPage.tsx", import.meta.url), "utf8");
    expect(page).not.toMatch(/botox/i);
    expect(() => assertProductContentSafeForPublication("neurovectrix-core", { faqs: [{ question: "Is it a topical alternative to Botox?", answer: "No." }] })).toThrow(/Botox/);
  });
});
