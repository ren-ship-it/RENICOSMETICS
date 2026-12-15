export const COMPARE_SELECTION_LIMIT = 3;

type CatalogueEntry = { slug: string };

/**
 * Resolves a compare query against the currently available storefront catalogue.
 * Matching intentionally remains case-sensitive because product slugs are canonical IDs.
 */
export function normaliseCompareSelection(
  rawSlugs: string,
  catalogue: Iterable<CatalogueEntry>,
  limit = COMPARE_SELECTION_LIMIT,
): string[] {
  const availableSlugs = new Set(Array.from(catalogue, product => product.slug));
  const selection: string[] = [];

  for (const rawSlug of rawSlugs.split(",")) {
    const slug = rawSlug.trim();
    if (!slug || !availableSlugs.has(slug) || selection.includes(slug)) continue;

    selection.push(slug);
    if (selection.length === limit) break;
  }

  return selection;
}
