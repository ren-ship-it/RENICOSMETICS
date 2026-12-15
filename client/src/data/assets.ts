import { HERO_MEDIA, PRODUCT_MEDIA } from "./productMedia";

/**
 * Centralised brand asset URLs - single swap-point for CDN changes.
 *
 * Logo variant naming convention:
 *   logoFullCream    - "RENI COSMETICS" wordmark + icon, cream (#EAEADF), transparent bg
 *                      → Navbar (transparent/dark state), Footer, dark sections
 *   logoFullDark     - "RENI COSMETICS" wordmark + icon, dark (#2D2C2C), transparent bg
 *                      → Navbar (scrolled/white state), light sections, SEO/OG metadata
 *   logoIconCream    - Drop icon only, cream (#EAEADF), transparent bg
 *                      → BrandStory, dark-bg icon-only placements
 *   logoIconDark     - Drop icon only, dark (#2D2C2C), transparent bg
 *                      → Favicon, light-bg icon-only placements
 *   logoWordmarkCream - "RENI COSMETICS" text only, cream, transparent bg
 *                      → Hero watermark overlay, narrow dark-bg placements
 *   logoWordmarkDark  - "RENI COSMETICS" text only, dark, transparent bg
 *                      → Narrow light-bg placements, print, email footers
 *
 * All logos have been processed to remove solid backgrounds (transparent PNG).
 */

const CDN  = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663375502795";
const CDN2 = "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW";

export const ASSETS = {
  // ── Official brand logos - transparent PNGs (Jun 2026) ───────────────────
  /**
   * Official full wordmarks cropped to their visible alpha bounds for customer
   * navigation and footer use. Keep the original square transparent assets
   * below for legacy/admin placements that have their own measured geometry.
   */
  logoCustomerCream: `/manus-storage/reni-wordmark-cream-cropped_7d0f34f7.png`,
  logoCustomerDark: `/manus-storage/reni-wordmark-dark-cropped_ffabb8b9.png`,
  /** Full logo: wordmark + icon - cream - transparent bg - for dark backgrounds */
  logoFullCream:     `/manus-storage/logo-full-cream-transparent_41328a2d.png`,
  /** Full logo: wordmark + icon - dark - transparent bg - for light backgrounds */
  logoFullDark:      `/manus-storage/logo-full-dark-transparent_4b1a7335.png`,
  /** Icon only - dark - transparent bg - for light backgrounds */
  logoIconDark:      `/manus-storage/logo-icon-dark-transparent_41895b97.png`,
  /** Icon only - cream - transparent bg - for dark backgrounds (alias to full cream) */
  logoIconCream:     `/manus-storage/logo-full-cream-transparent_41328a2d.png`,
  /** Wordmark only - cream - transparent bg (alias to full cream) */
  logoWordmarkCream: `/manus-storage/logo-full-cream-transparent_41328a2d.png`,
  /** Wordmark only - dark - transparent bg (alias to full dark) */
  logoWordmarkDark:  `/manus-storage/logo-full-dark-transparent_4b1a7335.png`,

  // ── Backwards-compat aliases ────────────────────────────────────────────────────
  /** @deprecated use logoFullCream */
  logoCream: `/manus-storage/logo-full-cream-transparent_41328a2d.png`,
  /** @deprecated use logoFullDark */
  logoDark:  `/manus-storage/logo-full-dark-transparent_4b1a7335.png`,

  // ── Other brand imagery ───────────────────────────────────────────────────
  brandStoryProduct:  `${CDN}/mGILbKUCGqEqLspJ.jpg`,
  brandStoryTexture:  `${CDN}/SyHuyeCsFeEPTkhN.jpg`,
  brandStoryWhiteIcon:`${CDN}/BLChaTVelCndBUOt.png`,
  /** Approved current-range defaults. Admin-published article images remain untouched. */
  scienceBg:          HERO_MEDIA.desktop,
  featuredProduct:    PRODUCT_MEDIA.dermashield.image,
  journalIngredients: PRODUCT_MEDIA.receptorlift.image,
  featuredLabelDark:  `${CDN}/qCooMEEiTbFjrbIa.png`,
  featuredLabelLight: `${CDN}/jJbLuiBwvuSLIXug.png`,
  seoDefault:         `${CDN}/qiRyrUiSwYwLhIls.jpg`,
} as const;
