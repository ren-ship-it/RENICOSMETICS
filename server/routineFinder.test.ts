import { describe, expect, it } from "vitest";
import { getRoutineFinderPlan } from "../shared/routineFinder";

describe("Routine Finder preference mapping", () => {
  it("starts a minimal preference with one product for the primary cosmetic concern", () => {
    expect(getRoutineFinderPlan({ concern: "barrier", secondary: "firmness", routine: "minimal" })).toMatchObject({
      recommendedSlugs: ["dermashield"],
      optionalSlugs: ["receptorlift"],
    });
  });

  it("keeps a moderate preference concern-first while showing other products as optional", () => {
    // Corrected in Round 4: this expectation previously encoded protocol order (Core first), contradicting both
    // the test title and the RC013 decision that the primary selected concern is always the first card.
    expect(getRoutineFinderPlan({ concern: "stress", secondary: "expression", routine: "moderate" })).toMatchObject({
      recommendedSlugs: ["stressdefense", "neurovectrix-core"],
      optionalSlugs: ["receptorlift", "dermashield"],
    });
  });

  it("shows all current products only when the shopper chooses a full routine", () => {
    expect(getRoutineFinderPlan({ concern: "firmness", secondary: "barrier", routine: "full" })).toMatchObject({
      recommendedSlugs: ["neurovectrix-core", "receptorlift", "stressdefense", "dermashield"],
      optionalSlugs: [],
    });
  });

  it("does not turn an age or sensitivity value into a product recommendation", () => {
    const baseline = getRoutineFinderPlan({ concern: "expression", secondary: "stress", routine: "minimal" });
    expect(getRoutineFinderPlan({ concern: "expression", secondary: "stress", routine: "minimal", age: "50plus", sensitivity: "compromised" } as any)).toEqual(baseline);
  });

  it("puts the primary concern first for every moderate combination", () => {
    const concerns = ["expression", "firmness", "stress", "barrier"];
    const slug = { expression: "neurovectrix-core", firmness: "receptorlift", stress: "stressdefense", barrier: "dermashield" } as Record<string, string>;
    for (const concern of concerns) for (const secondary of concerns) {
      const plan = getRoutineFinderPlan({ concern, secondary, routine: "moderate" });
      expect(plan.recommendedSlugs[0]).toBe(slug[concern]);
      expect(plan.recommendedSlugs).toHaveLength(concern === secondary ? 1 : 2);
    }
  });
});
