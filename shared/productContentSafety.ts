export const DERMASHIELD_PROCEDURE_GUIDANCE = "We cannot confirm suitability after a procedure or for a diagnosed skin condition. Seek individual advice before using a new cosmetic product in those circumstances.";

const unsupportedDermashieldSuitabilityPattern = /\b(?:is\s+)?(?:suitable|safe|recommended|appropriate|ideal)\s+for\s+[^.!?]{0,100}\b(?:sensiti[sz]ed|sensitive|post[-\s]?procedure|compromised(?:\s+(?:skin|barrier))?)\b/i;
const unsupportedProductRoutineClaimPattern = /\b(?:full\s+structural\s+results?|prevent\s+saturation|(?:before|do\s+not\s+apply)\s+(?:an?|any)\s+occlusive\s+moisturi[sz]er)\b/i;
const unsupportedStressDefenseDropPattern = /\b(?:apply\s+)?(?:\d+\s*(?:to|[-–])\s*\d+|several)\s*drops?\b/i;

const CONSERVATIVE_PUBLIC_ROUTINE_COPY: Record<string, string> = {
  receptorlift: "Use morning and evening as directed, and review the appearance and feel of skin over time. Individual cosmetic results vary.",
  stressdefense: "Apply STRESSDEFENSE after other PM serums, then follow with DERMASHIELD as the moisturising final step if it is part of your PM routine.",
  "neurovectrix-core": "Apply NEUROVÉCTRIX Core to clean skin first, allow it to absorb, then follow the stated routine order.",
};

export function isUnsupportedDermashieldSuitabilityClaim(value: string): boolean {
  return unsupportedDermashieldSuitabilityPattern.test(value);
}

export function isUnsupportedProductRoutineClaim(value: string): boolean {
  return unsupportedProductRoutineClaimPattern.test(value);
}

function normaliseProductRoutineCopy(slug: string, value: string): string {
  return isUnsupportedProductRoutineClaim(value) || (slug === "stressdefense" && unsupportedStressDefenseDropPattern.test(value))
    ? (CONSERVATIVE_PUBLIC_ROUTINE_COPY[slug] ?? "Follow the stated cosmetic routine order and review the appearance and feel of skin over time. Individual cosmetic results vary.")
    : value;
}

export function normaliseProductDirectionsForPublic(slug: string, directions: string[]): string[] {
  const routineSafeDirections = directions.map(direction => normaliseProductRoutineCopy(slug, direction));
  if (slug !== "dermashield") return routineSafeDirections;

  const safeDirections = routineSafeDirections.filter(direction => !isUnsupportedDermashieldSuitabilityClaim(direction));
  const alreadyCautious = safeDirections.some(direction => /cannot confirm suitability after a procedure/i.test(direction));

  return !alreadyCautious
    ? [...safeDirections, DERMASHIELD_PROCEDURE_GUIDANCE]
    : safeDirections;
}

/** Apply the public direction guard to the legacy catalogue string without mutating its editable source. */
export function normaliseProductHowToUseForPublic(slug: string, howToUse?: string | null): string | null {
  if (!howToUse) return howToUse ?? null;
  const directions = howToUse.split(/\.\s+/).map(direction => direction.trim()).filter(Boolean);
  return normaliseProductDirectionsForPublic(slug, directions)
    .map(direction => /[.!?]$/.test(direction) ? direction : `${direction}.`)
    .join(" ");
}

export function normaliseProductSuitabilityForPublic(slug: string, suitability?: string | null): string | null {
  if (!suitability) return suitability ?? null;
  return slug === "dermashield" && isUnsupportedDermashieldSuitabilityClaim(suitability)
    ? DERMASHIELD_PROCEDURE_GUIDANCE
    : suitability;
}

export function normaliseProductFaqsForPublic(
  slug: string,
  faqs: Array<{ question: string; answer: string }>,
): Array<{ question: string; answer: string }> {
  return faqs.map(faq => {
    if (isUnsupportedDermashieldSuitabilityClaim(faq.answer) && slug === "dermashield") {
      return { ...faq, answer: DERMASHIELD_PROCEDURE_GUIDANCE };
    }
    return { ...faq, answer: normaliseProductRoutineCopy(slug, faq.answer) };
  });
}

export function assertProductContentSafeForPublication(
  slug: string,
  product?: {
    directions?: string[];
    suitability?: string | null;
    faqs?: Array<{ question: string; answer: string }>;
  },
): void {
  if (!product) return;
  const entries = [
    ...(product.directions ?? []),
    product.suitability ?? "",
    ...(product.faqs ?? []).map(faq => faq.answer),
  ];
  // FAQ questions are public too: a question can name a prescription medicine or make a claim by itself.
  const prohibited = findProhibitedProductClaim(...entries, ...(product.faqs ?? []).map(faq => faq.question));
  if (prohibited) throw new Error(`Product content cannot include "${prohibited}". Use cosmetic wording only.`);
  if (entries.some(entry => isUnsupportedProductRoutineClaim(entry) || (slug === "stressdefense" && unsupportedStressDefenseDropPattern.test(entry)))) {
    throw new Error("Product content cannot publish unsupported product-result or routine claims.");
  }
  if (slug === "dermashield" && entries.some(isUnsupportedDermashieldSuitabilityClaim)) {
    throw new Error("DERMASHIELD cannot be presented as suitable for sensitised, post-procedure, or compromised skin without verified product evidence.");
  }
}

/**
 * R4-4: wording that presents a cosmetic as a medicine or procedure (therapeutic,
 * injectable, fat-reduction or muscle-acting claims, regulatory endorsements).
 * Applied server-side to every public product text field, so no admin path can
 * publish it; it never rewrites copy, it only refuses the save.
 */
const PROHIBITED_PRODUCT_CLAIM_PATTERN = /\b(?:cures?|treats?|treatment\s+of|heals?|without\s+(?:injections?|needles|surgery)|botox|injectables?|fat\s+(?:loss|burning|reduction|accumulation)|adipo\w*|lipoly\w*|neuromodulat\w*|muscle[-\s]relax\w*|clinically\s+proven|tga[-\s](?:approved|registered|listed)|medical[-\s]grade)\b/i;

export function findProhibitedProductClaim(...texts: Array<string | null | undefined>): string | null {
  for (const text of texts) {
    const match = text ? PROHIBITED_PRODUCT_CLAIM_PATTERN.exec(text) : null;
    if (match) return match[0];
  }
  return null;
}
