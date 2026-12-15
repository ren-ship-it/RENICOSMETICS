export const ROUTINE_FINDER_PRODUCT_ORDER = [
  "neurovectrix-core",
  "receptorlift",
  "stressdefense",
  "dermashield",
] as const;

export type RoutineFinderProductSlug = (typeof ROUTINE_FINDER_PRODUCT_ORDER)[number];

export type RoutineFinderAnswers = {
  concern?: string;
  secondary?: string;
  routine?: string;
};

export type RoutineFinderPlan = {
  recommendedSlugs: RoutineFinderProductSlug[];
  optionalSlugs: RoutineFinderProductSlug[];
  rationale: string;
};

const CONCERN_TO_PRODUCT: Record<string, RoutineFinderProductSlug> = {
  expression: "neurovectrix-core",
  firmness: "receptorlift",
  stress: "stressdefense",
  barrier: "dermashield",
};

function ordered(slugs: Iterable<RoutineFinderProductSlug>): RoutineFinderProductSlug[] {
  const selected = new Set(slugs);
  return ROUTINE_FINDER_PRODUCT_ORDER.filter(slug => selected.has(slug));
}

/**
 * A transparent preference-based product ordering. It deliberately does not infer
 * medical suitability, biological characteristics, or a need for a multi-product
 * regimen from age or sensitivity data.
 */
export function getRoutineFinderPlan(answers: RoutineFinderAnswers): RoutineFinderPlan {
  const primary = CONCERN_TO_PRODUCT[answers.concern ?? ""] ?? "neurovectrix-core";
  const secondary = CONCERN_TO_PRODUCT[answers.secondary ?? ""];
  const optional = secondary && secondary !== primary ? [secondary] : [];

  if (answers.routine === "full") {
    return {
      recommendedSlugs: [...ROUTINE_FINDER_PRODUCT_ORDER],
      optionalSlugs: [],
      rationale: "You selected a full routine preference, so this view shows the four current cosmetic steps. Review each product’s current information and use guidance before choosing what to include.",
    };
  }

  if (answers.routine === "moderate") {
    const recommended = ordered([primary, ...optional]);
    return {
      recommendedSlugs: recommended,
      optionalSlugs: ROUTINE_FINDER_PRODUCT_ORDER.filter(slug => !recommended.includes(slug)),
      rationale: "Your primary cosmetic concern is shown first. Your secondary concern is included as an additional option for a considered two-step starting routine.",
    };
  }

  return {
    recommendedSlugs: [primary],
    optionalSlugs: optional,
    rationale: "You selected a minimal starting preference, so this plan begins with one product aligned to your primary cosmetic concern. Any additional product is optional and can be considered later.",
  };
}
