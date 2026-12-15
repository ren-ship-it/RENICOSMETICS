export type RegisteredProductSlug =
  | "neurovectrix-core"
  | "neurovectrix-eye"
  | "receptorlift"
  | "stressdefense"
  | "lipovectrix"
  | "dermashield";

export type ProductMediaProfile = {
  image: string;
  alt: string;
  format: string;
  size: string;
  /** Existing external media must not render for registered packaging SKUs. */
  suppressLegacyMedia: true;
  /** A text-only neutral placeholder is used until an SKU-specific portrait exists. */
  placeholder?: boolean;
};

const NEUTRAL_PLACEHOLDER_IMAGE = `data:image/svg+xml,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" width="960" height="1200" viewBox="0 0 960 1200" role="img" aria-labelledby="title desc">
    <title id="title">Product portrait pending</title>
    <desc id="desc">A neutral Reni Cosmetics placeholder until the matching product portrait is available.</desc>
    <rect width="960" height="1200" fill="#F1F0EC"/>
    <rect x="64" y="64" width="832" height="1072" fill="none" stroke="#D8D6CF" stroke-width="2"/>
    <text x="480" y="550" fill="#1A1A18" font-family="Arial, Helvetica, sans-serif" font-size="25" letter-spacing="7" text-anchor="middle">RENI COSMETICS</text>
    <text x="480" y="605" fill="#6A6964" font-family="Arial, Helvetica, sans-serif" font-size="16" letter-spacing="3" text-anchor="middle">PRODUCT PORTRAIT PENDING</text>
  </svg>`)} `;

/**
 * The owner-approved packaging source of truth. Catalogue API records can retain
 * their stored media for administration, but these public product presentations
 * intentionally override legacy packshots, hover imagery and videos by slug.
 */
export const PRODUCT_MEDIA: Record<RegisteredProductSlug, ProductMediaProfile> = {
  "neurovectrix-core": {
    image: "/manus-storage/reni-neurovectrix-core-airless-pump_ac5536bb.webp",
    alt: "NEUROVÉCTRIX Core 15 mL airless serum pump in the Reni Cosmetics packaging family",
    format: "15 mL airless serum pump",
    size: "15 mL",
    suppressLegacyMedia: true,
  },
  "neurovectrix-eye": {
    image: NEUTRAL_PLACEHOLDER_IMAGE,
    alt: "NEUROVÉCTRIX Eye-Lift product portrait pending",
    format: "10 mL airless serum pump",
    size: "10 mL",
    suppressLegacyMedia: true,
    placeholder: true,
  },
  receptorlift: {
    image: "/manus-storage/reni-receptorlift-airless-pump_ec266c0d.webp",
    alt: "RECEPTORLIFT 30 mL airless serum pump in the Reni Cosmetics packaging family",
    format: "30 mL airless serum pump",
    size: "30 mL",
    suppressLegacyMedia: true,
  },
  stressdefense: {
    image: "/manus-storage/reni-stressdefense-airless-pump_8592a280.webp",
    alt: "STRESSDEFENSE 30 mL airless serum pump in the Reni Cosmetics packaging family",
    format: "30 mL airless serum pump",
    size: "30 mL",
    suppressLegacyMedia: true,
  },
  lipovectrix: {
    image: NEUTRAL_PLACEHOLDER_IMAGE,
    alt: "LIPOVÉCTRIX product portrait pending",
    format: "20 mL airless serum pump",
    size: "20 mL",
    suppressLegacyMedia: true,
    placeholder: true,
  },
  dermashield: {
    image: "/manus-storage/reni-dermashield-airless-cream-pump_13e67772.webp",
    alt: "DERMASHIELD 50 mL airless cream pump in the Reni Cosmetics packaging family",
    format: "50 mL airless cream pump",
    size: "50 mL",
    suppressLegacyMedia: true,
  },
};

export const HERO_MEDIA = {
  desktop: "/manus-storage/reni-three-serum-hero_c72cf8f3.webp",
  mobile: PRODUCT_MEDIA["neurovectrix-core"].image,
  desktopAlt: "Reni Cosmetics three-serum airless pump campaign composition",
  mobileAlt: PRODUCT_MEDIA["neurovectrix-core"].alt,
} as const;

export function getProductMedia(slug: string | null | undefined): ProductMediaProfile | undefined {
  if (!slug) return undefined;
  return PRODUCT_MEDIA[slug as RegisteredProductSlug];
}

export function resolveProductImage(slug: string | null | undefined, fallback = ""): string {
  return getProductMedia(slug)?.image ?? fallback;
}

export function resolveProductAlt(slug: string | null | undefined, fallback: string): string {
  return getProductMedia(slug)?.alt ?? fallback;
}

export function applyRegisteredPresentation<T extends {
  slug: string;
  image: string;
  hoverImage?: string;
  video?: string;
  format: string;
  size: string;
}>(product: T): T {
  const profile = getProductMedia(product.slug);
  if (!profile) return product;

  return {
    ...product,
    image: profile.image,
    format: profile.format,
    size: profile.size,
    ...(profile.suppressLegacyMedia ? { hoverImage: undefined, video: undefined } : {}),
  };
}
