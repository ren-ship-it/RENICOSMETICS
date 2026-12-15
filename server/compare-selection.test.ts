import { describe, expect, it } from "vitest";
import { normaliseCompareSelection } from "../client/src/lib/compareSelection";

const catalogue = [
  { slug: "neurovectrix-core" },
  { slug: "receptorlift" },
  { slug: "stressdefense" },
  { slug: "dermashield" },
];

describe("comparison selection normalisation", () => {
  it("drops unknown and blank tokens before deduplicating and applying the selection cap", () => {
    expect(
      normaliseCompareSelection(
        "not-a-product, dermashield, neurovectrix-core, dermashield, receptorlift, stressdefense",
        catalogue,
      ),
    ).toEqual(["dermashield", "neurovectrix-core", "receptorlift"]);
  });

  it("preserves valid selections in their first valid order", () => {
    expect(
      normaliseCompareSelection("neurovectrix-core,receptorlift,stressdefense", catalogue),
    ).toEqual(["neurovectrix-core", "receptorlift", "stressdefense"]);
  });

  it("keeps canonical slug matching case-sensitive", () => {
    expect(
      normaliseCompareSelection("NEUROVECTRIX-CORE,neurovectrix-core", catalogue),
    ).toEqual(["neurovectrix-core"]);
  });
});
