/**
 * Crawler-visible, route-specific metadata and HTTP status for product pages.
 *
 * The React app updates metadata after JavaScript runs, but crawlers and social
 * scrapers read the initial HTML. This module resolves the correct status and
 * head tags on the server so that:
 *   - a genuinely missing product answers HTTP 404 with noindex,
 *   - an unreachable catalogue answers HTTP 503 (Retry-After) with noindex and is
 *     NEVER reported as a missing product,
 *   - a published product answers 200 with its own title, description,
 *     canonical URL and Open Graph/Twitter tags.
 */
import { PRODUCTS } from "../../client/src/data/products";

export const SITE_ORIGIN = "https://renicosmetics.com";

export interface PublicProductRow {
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  image?: string | null;
  status?: string | null;
  available?: boolean | null;
}

export type ProductRouteOutcome =
  | { status: 200; product: PublicProductRow | null }
  | { status: 404 }
  | { status: 503 };

/** Mirrors the storefront rule: explicit status shows; legacy available=false hides. */
export function isPubliclyListed(row: Pick<PublicProductRow, "status" | "available">): boolean {
  if (row.status === "live" || row.status === "coming_soon" || row.status === "out_of_stock") return true;
  return row.available !== false;
}

/**
 * @param rows  public catalogue rows, or null when the catalogue could not be read
 */
export function resolveProductRoute(slug: string, rows: PublicProductRow[] | null): ProductRouteOutcome {
  if (rows === null) return { status: 503 };
  if (rows.length === 0) {
    // Authoritative-but-empty: only the built-in Phase 1 slugs may be presented.
    return PRODUCTS.some(p => p.phase === 1 && p.slug === slug) ? { status: 200, product: null } : { status: 404 };
  }
  const row = rows.find(r => r.slug === slug && isPubliclyListed(r));
  return row ? { status: 200, product: row } : { status: 404 };
}

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function absolute(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return url.startsWith("/") ? `${SITE_ORIGIN}${url}` : null;
}

function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

function setTag(html: string, pattern: RegExp, replacement: string): string {
  return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

export interface HeadMeta {
  title: string;
  description: string;
  canonical: string;
  image?: string | null;
  robots: string;
  ogType?: string;
}

export function applyHeadMeta(html: string, meta: HeadMeta): string {
  let out = html;
  const t = esc(meta.title);
  const d = esc(meta.description);
  const c = esc(meta.canonical);
  out = setTag(out, /<title>[\s\S]*?<\/title>/, `<title>${t}</title>`);
  out = setTag(out, /<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${d}" />`);
  out = setTag(out, /<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${t}" />`);
  out = setTag(out, /<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${d}" />`);
  out = setTag(out, /<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${c}" />`);
  if (meta.ogType) out = setTag(out, /<meta property="og:type" content="[^"]*"\s*\/?>/, `<meta property="og:type" content="${esc(meta.ogType)}" />`);
  out = setTag(out, /<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${t}" />`);
  out = setTag(out, /<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${d}" />`);
  const image = absolute(meta.image);
  if (image) {
    out = setTag(out, /<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${esc(image)}" />`);
    out = setTag(out, /<meta name="twitter:image" content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${esc(image)}" />`);
  }
  out = setTag(out, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${c}" />`);
  out = out.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*"\s*\/?>\s*/g, "");
  out = setTag(out, /<meta name="robots" content="[^"]*"\s*\/?>/, `<meta name="robots" content="${esc(meta.robots)}" />`);
  return out;
}

export function productRouteHtml(html: string, slug: string, outcome: ProductRouteOutcome): { status: number; html: string; headers: Record<string, string> } {
  const canonical = `${SITE_ORIGIN}/products/${encodeURIComponent(slug)}`;
  if (outcome.status === 404) {
    return {
      status: 404,
      html: applyHeadMeta(html, { title: "Product not found | Reni Cosmetics", description: "This product is not available as a public Reni Cosmetics product page.", canonical, robots: "noindex,nofollow" }),
      headers: {},
    };
  }
  if (outcome.status === 503) {
    return {
      status: 503,
      html: applyHeadMeta(html, { title: "Product information temporarily unavailable | Reni Cosmetics", description: "Product information is temporarily unavailable. Please try again shortly.", canonical, robots: "noindex,nofollow" }),
      headers: { "Retry-After": "30" },
    };
  }
  const p = outcome.product;
  if (!p) return { status: 200, html, headers: {} };
  const description = truncate(p.description || p.tagline || `${p.name} — a Reni Cosmetics cosmetic skincare product.`, 300);
  return {
    status: 200,
    html: applyHeadMeta(html, { title: `${p.name}${p.tagline ? ` - ${p.tagline}` : ""} | Reni Cosmetics`, description, canonical, image: p.image, robots: "index,follow", ogType: "product" }),
    headers: {},
  };
}
