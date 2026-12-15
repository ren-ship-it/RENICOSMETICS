/**
 * Storefront product catalogue with the DATABASE as the source of truth.
 *
 * The static catalogue (client/src/data/products.ts) provides rich
 * presentational defaults; live DB rows override the mutable, admin-editable
 * fields (price, availability, stock, images, copy). If the DB is empty or
 * unreachable, the storefront falls back to the static catalogue, so it never
 * breaks. Admin edits therefore propagate to the storefront automatically.
 *
 * Status semantics:
 *   live          → product is purchasable (add-to-cart enabled)
 *   coming_soon   → product is visible but not yet purchasable
 *   out_of_stock  → product is visible but temporarily unavailable
 *
 * The `available` boolean on StorefrontProduct reflects purchasability only
 * (i.e. status === "live"). Products with status coming_soon or out_of_stock
 * are still returned in the list so they appear on the storefront with the
 * appropriate badge, but add-to-cart is disabled.
 */
import { useMemo } from "react";
import { PRODUCTS, type Product, type Active, type ProductSpec } from "@/data/products";
import { applyRegisteredPresentation } from "@/data/productMedia";
import { trpc } from "@/lib/trpc";
import { normaliseProductHowToUseForPublic } from "@shared/productContentSafety";
import { classifyCatalogue, type CatalogueStatus } from "@/lib/catalogueState";

export type ProductStatus = "live" | "coming_soon" | "out_of_stock";

export type StorefrontProduct = Product & {
  stockQty?: number;
  lowStockThreshold?: number;
  /** Derived from DB status field. True only when status === "live". */
  available: boolean;
  /**
   * True only when this product came from a live server row. Built-in fallback
   * presentation records are never confirmed stock, price or availability.
   */
  availabilityConfirmed?: boolean;
  /** The 3-state admin status. Defaults to "live" for static-catalogue products. */
  status: ProductStatus;
  /** Crossed-out RRP shown next to the retail price when set. Formatted as "$X.XX AUD". */
  compareAtPrice?: string;
  /** Bundle price for this product when purchased as part of a protocol bundle. */
  bundlePrice?: string;
  /** Short label for the bundle callout, e.g. "Complete Protocol Bundle". */
  bundleDescription?: string;
};

function formatPrice(value: unknown, fallback: string): string {
  if (value === null || value === undefined) return fallback;
  const n = Number(value);
  if (Number.isNaN(n)) return fallback;
  return `$${n.toFixed(2)} AUD`;
}

function formatPriceOptional(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const n = Number(value);
  if (Number.isNaN(n) || n <= 0) return undefined;
  return `$${n.toFixed(2)} AUD`;
}

function resolvePriceNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function publicHowToUse(slug: string, howToUse: string): string {
  return normaliseProductHowToUseForPublic(slug, howToUse) ?? howToUse;
}

type DbProduct = {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  pathway: string | null;
  format: string | null;
  size: string | null;
  price: string | null;
  compareAtPrice: string | null;
  available: boolean | null;
  status: string | null;
  bundlePrice: string | null;
  bundleDescription: string | null;
  image: string | null;
  hoverImage: string | null;
  badge: string | null;
  description: string | null;
  howToUse: string | null;
  fullInci: string | null;
  heroActives: unknown;
  phase: number | null;
  stockQty: number;
  lowStockThreshold: number | null;
  videoUrl: string | null;
};

const DEFAULT_SPEC: ProductSpec = {
  skinTypes: ["All skin types"],
  doesNotContain: [],
  countryOfOrigin: "Australia",
  shelfLife: "24 months unopened.",
  aicisCompliant: true,
};

function resolveStatus(db: Pick<DbProduct, "status" | "available" | "stockQty">): ProductStatus {
  // If the admin has explicitly set a status, use it.
  if (db.status === "coming_soon") return "coming_soon";
  if (db.status === "out_of_stock") return "out_of_stock";
  if (db.status === "live") return "live";
  // Legacy fallback: derive from available flag and stock.
  if (db.available === false) return "coming_soon";
  if (db.stockQty === 0) return "out_of_stock";
  return "live";
}

function merge(base: Product, db: DbProduct | undefined): StorefrontProduct {
  if (!db) {
    return applyRegisteredPresentation({ ...base, status: "live" });
  }
  const heroActives =
    Array.isArray(db.heroActives) && db.heroActives.length
      ? (db.heroActives as Active[])
      : base.heroActives;
  const status = resolveStatus(db);
  return applyRegisteredPresentation({
    ...base,
    name: db.name || base.name,
    tagline: db.tagline || base.tagline,
    pathway: db.pathway || base.pathway,
    format: db.format || base.format,
    size: db.size || base.size,
    price: formatPrice(db.price, base.price),
    // The numeric price is used by cart, bundle and checkout calculations. Keep
    // it in sync with the administrator-managed public price, not just its label.
    priceNum: resolvePriceNumber(db.price, base.priceNum),
    available: status === "live",
    status,
    compareAtPrice: formatPriceOptional(db.compareAtPrice),
    bundlePrice: formatPriceOptional(db.bundlePrice),
    bundleDescription: db.bundleDescription ?? undefined,
    image: db.image || base.image,
    hoverImage: db.hoverImage || base.hoverImage,
    badge: db.badge ?? base.badge,
    description: db.description || base.description,
    howToUse: publicHowToUse(db.slug, db.howToUse || base.howToUse),
    fullInci: db.fullInci || base.fullInci,
    heroActives,
    stockQty: db.stockQty,
    lowStockThreshold: db.lowStockThreshold ?? undefined,
    video: db.videoUrl ?? base.video,
    // Non-admin-editable fields: always use static defaults
    routineContext: base.routineContext,
    resultsTimeline: base.resultsTimeline,
    clinicalCitation: base.clinicalCitation,
    nextProductSlug: base.nextProductSlug,
    nextProductLabel: base.nextProductLabel,
    specs: base.specs,
  });
}

/** Build a StorefrontProduct from a DB-only row (created in admin, not in the static set). */
function fromDb(db: DbProduct): StorefrontProduct {
  const status = resolveStatus(db);
  return applyRegisteredPresentation({
    id: db.slug,
    slug: db.slug,
    name: db.name,
    tagline: db.tagline ?? "",
    pathway: db.pathway ?? "",
    format: db.format ?? "",
    size: db.size ?? "",
    price: formatPrice(db.price, "$0.00 AUD"),
    priceNum: parseFloat((db.price ?? "0").replace(/[^0-9.]/g, "")) || 0,
    phase: (db.phase === 2 ? 2 : 1),
    available: status === "live",
    status,
    compareAtPrice: formatPriceOptional(db.compareAtPrice),
    bundlePrice: formatPriceOptional(db.bundlePrice),
    bundleDescription: db.bundleDescription ?? undefined,
    image: db.image ?? "",
    hoverImage: db.hoverImage ?? undefined,
    heroActives: Array.isArray(db.heroActives) ? (db.heroActives as Active[]) : [],
    howToUse: publicHowToUse(db.slug, db.howToUse ?? ""),
    fullInci: db.fullInci ?? "",
    description: db.description ?? "",
    badge: db.badge ?? undefined,
    stockQty: db.stockQty,
    lowStockThreshold: db.lowStockThreshold ?? undefined,
    video: db.videoUrl ?? undefined,
    routineContext: "",
    resultsTimeline: "",
    clinicalCitation: "",
    specs: DEFAULT_SPEC,
  });
}

export function useStorefrontProducts() {
  const query = trpc.products.listPublic.useQuery(undefined, { staleTime: 30_000, retry: 1, retryDelay: 800 });

  const rows = query.data as unknown as DbProduct[] | undefined;
  const catalogue: CatalogueStatus = useMemo(
    () => classifyCatalogue({ isPending: query.isPending, isError: query.isError, rows }),
    [query.isPending, query.isError, rows],
  );

  const products = useMemo<StorefrontProduct[]>(() => {
    // No confirmed live rows (pending, failed or successfully empty): keep the
    // core Phase 1 presentation so browsing never breaks, but mark every record
    // as unconfirmed. Phase 2 presentation records stay excluded because no
    // source of truth can confirm they are purchasable.
    if (!rows || rows.length === 0) {
      return PRODUCTS
        .filter(p => p.phase === 1)
        .map(p => ({
          ...applyRegisteredPresentation({
            ...p,
            howToUse: publicHowToUse(p.slug, p.howToUse),
            status: "live" as ProductStatus,
          }),
          availabilityConfirmed: false,
        }));
    }
    // DB is authoritative once populated.
    // Filter: hide products where available === false AND status is not set
    // (i.e. legacy hidden products). Products with status coming_soon or
    // out_of_stock are still shown on the storefront.
    const staticBySlug = new Map(PRODUCTS.map(p => [p.slug, p]));
    return rows
      .filter(r => {
        // If admin explicitly set a status, always show (even coming_soon/out_of_stock)
        if (r.status === "coming_soon" || r.status === "out_of_stock" || r.status === "live") return true;
        // Legacy: available=false means hidden entirely
        if (r.available === false) return false;
        return true;
      })
      .map(r => {
        const base = staticBySlug.get(r.slug);
        const product = base ? merge(base, r) : fromDb(r);
        return { ...product, availabilityConfirmed: true };
      });
  }, [rows]);

  const bySlug = useMemo(() => new Map(products.map(p => [p.slug, p])), [products]);

  return {
    products,
    bySlug,
    isLoading: query.isLoading,
    isError: query.isError,
    /** Explicit catalogue state contract; see client/src/lib/catalogueState.ts. */
    catalogue,
    /** Re-run the catalogue request after an unavailable or stale state. */
    retry: () => { void query.refetch(); },
    isRetrying: query.isFetching && !query.isPending,
  };
}
