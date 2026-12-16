import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evidenceAlterationDisclosure, evidencePublicationProblem } from "../shared/evidencePolicy";

const approved = (over: Record<string, unknown>) => ({ scope: "customer-product-result", reviewStatus: "approved", imageAlteration: "unretouched" as const, consentConfirmed: true, ...over });

describe("before / after evidence publication rules", () => {
  it("lets draft or in-review records be saved without declarations", () => {
    expect(evidencePublicationProblem({ scope: "customer-beta", reviewStatus: "draft" })).toBeNull();
    expect(evidencePublicationProblem({ scope: "customer-beta", reviewStatus: "review" })).toBeNull();
  });

  it("blocks approved imagery whose alteration status has not been declared, including legacy records", () => {
    expect(evidencePublicationProblem({ scope: "ingredient-study", reviewStatus: "approved" })).toMatch(/Declare whether/);
    expect(evidencePublicationProblem(approved({ imageAlteration: "unknown" }))).toMatch(/Declare whether/);
  });

  it("never lets retouched or composite imagery be shown as a customer result", () => {
    expect(evidencePublicationProblem(approved({ imageAlteration: "retouched" }))).toMatch(/must be unretouched/);
    expect(evidencePublicationProblem(approved({ scope: "customer-beta", imageAlteration: "retouched" }))).toMatch(/must be unretouched/);
    expect(evidencePublicationProblem(approved({ imageAlteration: "composite-or-generated" }))).toMatch(/only be published as an AI illustration/);
    expect(evidencePublicationProblem(approved({ scope: "supplier-evidence", imageAlteration: "composite-or-generated" }))).toMatch(/AI illustration/);
  });

  it("requires recorded consent for imagery of a person", () => {
    expect(evidencePublicationProblem(approved({ consentConfirmed: false }))).toMatch(/written consent/);
    expect(evidencePublicationProblem(approved({}))).toBeNull();
  });

  it("allows a disclosed alteration only on an AI illustration and tells customers about it", () => {
    // Round 4 tightening: a disclosure is not substantiation, so retouched evidence imagery is blocked in every evidence scope.
    expect(evidencePublicationProblem(approved({ scope: "supplier-evidence", imageAlteration: "retouched", consentConfirmed: false }))).toMatch(/disclosure does not make retouched imagery evidence/);
    expect(evidencePublicationProblem(approved({ scope: "ingredient-study", imageAlteration: "retouched", consentConfirmed: false }))).toMatch(/must be unretouched/);
    expect(evidencePublicationProblem(approved({ scope: "ingredient-study", imageAlteration: "unretouched", consentConfirmed: false }))).toBeNull();
    expect(evidencePublicationProblem(approved({ scope: "ai-illustration", imageAlteration: "retouched", consentConfirmed: false }))).toBeNull();
    expect(evidencePublicationProblem(approved({ scope: "ai-illustration", imageAlteration: "composite-or-generated", consentConfirmed: false }))).toBeNull();
    expect(evidenceAlterationDisclosure("retouched")).toMatch(/digitally adjusted/);
    expect(evidenceAlterationDisclosure("composite-or-generated")).toMatch(/not a photograph of a result/);
    expect(evidenceAlterationDisclosure("unretouched")).toBeNull();
  });

  it("is enforced at publish time and shown on the storefront", () => {
    const router = readFileSync("server/content/workspaceRouter.ts", "utf8");
    expect(router).toContain("evidencePublicationProblem(entry)");
    expect(router).toContain('imageAlteration: z.enum(EVIDENCE_IMAGE_ALTERATIONS).default("unknown")');
    const page = readFileSync("client/src/pages/ProductPage.tsx", "utf8");
    expect(page).toContain("evidenceAlterationDisclosure(evidence.imageAlteration)");
  });

  it("keeps the unused legacy before / after pairs and Phase 2 claim copy off the storefront", () => {
    const usages = ["client/src/pages/ProductPage.tsx", "client/src/pages/HomePage.tsx", "client/src/App.tsx"]
      .map(file => { try { return readFileSync(file, "utf8"); } catch { return ""; } }).join("\n");
    expect(usages).not.toContain("BEFORE_AFTER_DATA");
    const storefront = readFileSync("client/src/hooks/useStorefrontProducts.ts", "utf8");
    expect(storefront).toContain(".filter(p => p.phase === 1)");
  });
});
