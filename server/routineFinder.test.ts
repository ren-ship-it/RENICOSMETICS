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
    expect(getRoutineFinderPlan({ concern: "stress", secondary: "expression", routine: "moderate" })).toMatchObject({
      recommendedSlugs: ["neurovectrix-core", "stressdefense"],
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
});
