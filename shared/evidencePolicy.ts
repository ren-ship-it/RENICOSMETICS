/**
 * Publication rules for before/after evidence imagery managed in the content workspace.
 *
 * These rules record what the business has declared about an image. They do not establish that a claim is
 * lawful or that any regulator has approved it. The owner remains responsible for that judgement.
 */
export const EVIDENCE_IMAGE_ALTERATIONS = ["unknown", "unretouched", "retouched", "composite-or-generated"] as const;
export type EvidenceImageAlteration = typeof EVIDENCE_IMAGE_ALTERATIONS[number];

export const EVIDENCE_IMAGE_ALTERATION_LABELS: Record<EvidenceImageAlteration, string> = {
  unknown: "Not yet declared",
  unretouched: "Unretouched (no change beyond crop or uniform exposure)",
  retouched: "Retouched or digitally adjusted",
  "composite-or-generated": "Composite, AI-generated or illustrative",
};

/** Scopes that present a real person's result. These need consent and unaltered images. */
export const PERSON_RESULT_SCOPES = ["customer-product-result", "customer-beta"] as const;

type EvidenceLike = {
  scope: string;
  reviewStatus: string;
  imageAlteration?: EvidenceImageAlteration;
  consentConfirmed?: boolean;
};

/** Returns the reason an approved evidence record cannot be published, or null when it can. */
export function evidencePublicationProblem(entry: EvidenceLike): string | null {
  if (entry.reviewStatus !== "approved") return null;
  const alteration = entry.imageAlteration ?? "unknown";
  if (alteration === "unknown") {
    return "Declare whether each approved before / after image is unretouched, retouched or composite before publishing.";
  }
  if (alteration === "composite-or-generated" && entry.scope !== "ai-illustration") {
    return "Composite or generated imagery can only be published as an AI illustration, never as a result.";
  }
  const showsPersonResult = (PERSON_RESULT_SCOPES as readonly string[]).includes(entry.scope);
  if (showsPersonResult && alteration !== "unretouched") {
    return "Customer result imagery must be unretouched. Retouched images cannot be shown as a customer result.";
  }
  // R4-4: a disclosure is not substantiation. Before / after imagery offered as
  // evidence (ingredient study, supplier evidence) must be unretouched too; only
  // an AI illustration may be altered, and it is labelled as not a result.
  if (entry.scope !== "ai-illustration" && alteration !== "unretouched") {
    return "Evidence imagery must be unretouched. A disclosure does not make retouched imagery evidence; publish it only as an AI illustration.";
  }
  if (showsPersonResult && !entry.consentConfirmed) {
    return "Record that the person shown has given written consent for public use before publishing customer imagery.";
  }
  return null;
}

/** Customer-facing disclosure added beneath an approved image pair when it has been altered. */
export function evidenceAlterationDisclosure(alteration: EvidenceImageAlteration | undefined): string | null {
  if (alteration === "retouched") return "These images have been digitally adjusted.";
  if (alteration === "composite-or-generated") return "This is a composite or generated illustration, not a photograph of a result.";
  return null;
}
