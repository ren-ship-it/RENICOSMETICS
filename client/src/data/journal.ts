/**
 * Journal article data (presentational defaults / seed source).
 *
 * The storefront prefers DB-backed posts (admin-managed) and falls back to this
 * list when the journal table is empty. `scripts/seedContent.ts` imports this to
 * populate the DB so the existing articles become editable in admin.
 */
import { ASSETS } from "./assets";

export const JOURNAL_SCIENCE_IMG = ASSETS.scienceBg;
export const JOURNAL_FORMULATION_IMG = ASSETS.featuredProduct;
export const SERUM_TEXTURE_IMG = ASSETS.journalIngredients;

/** Replaces only the three legacy seed-image filenames. Custom administrator-published
 * article artwork is returned unchanged. */
function resolveJournalImage(image: string | null): string {
  if (!image) return JOURNAL_SCIENCE_IMG;
  if (image.includes("journal-science-cover-")) return JOURNAL_SCIENCE_IMG;
  if (image.includes("journal-formulation-cover-")) return JOURNAL_FORMULATION_IMG;
  if (image.includes("journal-ingredients-cover-")) return SERUM_TEXTURE_IMG;
  return image;
}

export const CATEGORY_COLORS: Record<string, string> = {
  Science: "#596B70",
  Formulation: "#506166",
  Protocol: "#5B6670",
  Results: "#4E6974",
  Ingredients: "#4E6974",
};

export interface Article {
  id: string;
  category: string;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
  image: string;
  body: string[];
  relatedProductIds: string[];
}

/** Estimate reading time from the rendered article body. Displayed CMS metadata is
 * deliberately not trusted here because it can become stale after an editor shortens
 * an article. Dates, title, body and other owner-published fields stay untouched. */
export function estimateJournalReadTime(body: string[]): string {
  const words = body.join(" ").trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

export const ARTICLES: Article[] = [
  {
    id: "why-one-pathway-per-product-matters",
    category: "Science",
    title: "Why Focused Formulas Need Clear Use Guidance",
    excerpt: "A clear product role and use guidance can make a skincare routine easier to understand and follow.",
    date: "February 2026",
    readTime: "1 min read",
    image: JOURNAL_SCIENCE_IMG,
    relatedProductIds: ["neurovectrix-core", "stressdefense"],
    body: [
      "A longer ingredient list does not, by itself, tell a customer whether a formula suits their routine.",
      "Reni organises its Phase 1 products so each one has a defined place in the AM and PM ritual. This makes application order and product selection easier to understand.",
      "Ingredient research can help explain a formulation approach, but it does not demonstrate a result for a finished cosmetic product. Review the product page, its current ingredient-information status and use guidance before adding a new step.",
      "Patch test new products and adjust a routine gradually, particularly if your skin is easily irritated.",
    ],
  },
  {
    id: "science-of-circadian-skincare",
    category: "Formulation",
    title: "AM and PM Skincare: A Simpler Routine",
    excerpt: "A practical guide to keeping daytime and evening skincare steps simple, consistent and comfortable.",
    date: "February 2026",
    readTime: "1 min read",
    image: JOURNAL_FORMULATION_IMG,
    relatedProductIds: ["stressdefense", "dermashield"],
    body: [
      "Many people prefer a lighter routine in the morning and a more considered routine in the evening. The best structure is the one you can follow consistently.",
      "In the Reni ritual, AM and PM steps are clearly labelled so customers can see where each product fits. Daytime use guidance includes SPF where appropriate.",
      "A cosmetic routine should be comfortable and practical. Introduce one product at a time, follow the stated directions and review how your skin looks and feels over time.",
      "Ingredient research is useful context, but individual cosmetic results vary.",
    ],
  },
  {
    id: "snap8-vs-argireline",
    category: "Ingredients",
    title: "Peptide Terminology: How to Read Product Information",
    excerpt: "How to evaluate peptide terminology and distinguish ingredient research from finished-product evidence.",
    date: "January 2026",
    readTime: "1 min read",
    image: SERUM_TEXTURE_IMG,
    relatedProductIds: ["neurovectrix-core"],
    body: [
      "Peptide names can sound highly technical. A product page should explain what a term means for cosmetic use, rather than imply that an ingredient study is proof of a finished-product result.",
      "When comparing products, look for the current ingredient-information status, intended use, application instructions and a transparent distinction between supplier research and finished-product evidence.",
      "Reni provides product-specific routine guidance for expression-line areas. It is a topical cosmetic routine, not an injectable or medical procedure.",
      "If you have a medical concern or a known sensitivity, seek individual advice before introducing a new product.",
    ],
  },
  {
    id: "how-to-layer-actives-without-conflict",
    category: "Protocol",
    title: "How to Layer Products with Care",
    excerpt: "Practical layering guidance for introducing products thoughtfully and avoiding unnecessary routine complexity.",
    date: "January 2026",
    readTime: "1 min read",
    image: JOURNAL_SCIENCE_IMG,
    relatedProductIds: ["neurovectrix-core", "receptorlift", "stressdefense", "dermashield"],
    body: [
      "A straightforward routine usually begins with clean, dry skin, then moves from lighter formulas to richer ones unless product-specific directions say otherwise.",
      "Allow each layer to settle before the next. If you are introducing new products, add them gradually and patch test first.",
      "Use the Reni AM and PM product guidance as a starting point. Do not assume a product is compatible with every other product in your cabinet.",
      "Customers with a diagnosed skin condition or a concern about product suitability should seek individual professional advice.",
    ],
  },
  {
    id: "inflammaging-hidden-driver-structural-aging",
    category: "Science",
    title: "Why Routine Consistency and Barrier Care Matter",
    excerpt: "A cosmetic-care perspective on consistency, moisturising and protecting the appearance of skin.",
    date: "December 2025",
    readTime: "1 min read",
    image: JOURNAL_FORMULATION_IMG,
    relatedProductIds: ["dermashield"],
    body: [
      "Skin can look dull or feel uncomfortable after environmental exposure, a busy routine or over-complicated product use. A consistent cosmetic routine can help customers focus on gentle cleansing, moisturising and sun protection.",
      "DERMASHIELD is presented as a moisturising final step in the Reni ritual for the appearance of comfortable, well-conditioned skin.",
      "This information is about topical cosmetic use. It does not describe treatment or prevention of a medical condition.",
      "Review product ingredients, patch test new formulas and seek individual advice if you have a diagnosed skin condition.",
    ],
  },
];

/** Correct confirmed stale DB editorial associations without mutating published records. */
const RELATED_PRODUCT_CORRECTIONS: Record<string, string[]> = {
  "inflammaging-hidden-driver-structural-aging": ["dermashield"],
};

/** Reconstruct an Article from a DB row (content blob -> paragraphs). */
export function articleFromDb(row: {
  slug: string; title: string; category: string | null; excerpt: string | null;
  content: string | null; image: string | null; readTime: string | null;
  relatedProductSlugs: unknown; publishedAt: Date | null; createdAt: Date;
}): Article {
  return {
    id: row.slug,
    category: row.category ?? "Journal",
    title: row.title,
    excerpt: row.excerpt ?? "",
    date: (row.publishedAt ?? row.createdAt) ? new Date(row.publishedAt ?? row.createdAt).toLocaleDateString("en-AU", { month: "long", year: "numeric" }) : "",
    readTime: estimateJournalReadTime((row.content ?? "").split(/\n\n+/).filter(Boolean)),
    image: resolveJournalImage(row.image),
    body: (row.content ?? "").split(/\n\n+/).filter(Boolean),
    relatedProductIds: RELATED_PRODUCT_CORRECTIONS[row.slug] ?? (Array.isArray(row.relatedProductSlugs) ? (row.relatedProductSlugs as string[]) : []),
  };
}
