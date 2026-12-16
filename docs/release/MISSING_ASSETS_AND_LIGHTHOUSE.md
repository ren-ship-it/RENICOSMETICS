# Missing-asset register and Lighthouse (Round 4, R4-9)

No packaging, product or result imagery was generated. Only authentic owner assets are used. Where an authentic asset is missing, the site shows a neutral, labelled placeholder or leaves the asset out.

## 1. Missing-asset register

| Ref | Asset | Where it is needed | Current state | What the owner needs to supply |
|---|---|---|---|---|
| MA-01 | NEUROVÉCTRIX Eye-Lift product portrait (10 mL airless pump) | Product page and catalogue, once released | Neutral "Product portrait pending" placeholder. The product is Phase 2 and unavailable. | Authentic packshot (front, transparent or on white; at least 1600 px) |
| MA-02 | LIPOVÉCTRIX product portrait (20 mL airless pump) | Same | Same | Same |
| MA-03 | Flagship four-product protocol set image (Core, RECEPTORLIFT, STRESSDEFENSE, DERMASHIELD together) | Bundle page, home hero, social share image | The hero and `og:image` use the owner-approved **three-serum** composition (DERMASHIELD not in frame). The bundle page shows the four individual portraits. | An authentic four-product composition, if the owner wants one image for the set |
| MA-04 | Before/after evidence (4 legacy pairs, BA-01 to BA-04) | Product pages (managed evidence) | Not shown. No originals, consent or retouching record. | See `docs/compliance/OWNER_CLAIMS_APPROVAL_REGISTER.md` §2 |
| MA-05 | Customer review photos | Reviews | Switched off (R4-8): no consent capture or moderation, and photos were never displayed | An owner decision to enable, plus a consent and moderation design |
| MA-06 | Product videos and hover images (legacy) | Product cards and pages | Suppressed for all products (`suppressLegacyMedia`). The legacy files do not match the approved packaging. | Authentic video or hover shots in the approved packaging, if wanted |
| MA-07 | Journal article imagery | Journal | Re-uses the RECEPTORLIFT portrait (`journalIngredients`) | Editorial imagery, if wanted |
| MA-08 | Formulator's Journal videos | Journal (hidden section) | The section is hidden until videos exist | Videos. Reword the "topical neuromodulators" teaser before enabling (claims register). |
| MA-09 | Legacy CloudFront texture image `serum-texture_4f73333f.jpg` | `IngredientsShowcase.tsx` | The component is **not imported by any page**, so it is not shown | None. Remove in a later clean-up. |

Assets in use (authentic, owner-approved per `docs/PACKAGING_MEDIA_DEPLOYMENT_CANDIDATE.md`):
- four Phase 1 airless pump portraits
- the three-serum hero
- the cropped wordmarks and transparent logos
- favicon and touch icon

All are served from `/manus-storage/...` on Manus. **Locally these return HTTP 500**, because the Manus storage proxy is not available in this environment. Their presence on the hosted site is a Manus gate.

## 2. Lighthouse (13.x, local production build)

Environment: local production build on port 3421 (`vite build` with `NODE_ENV` unset, as the `build` script runs; server started with `NODE_ENV=production`). Chromium 1243 headless. Default Lighthouse throttling: mobile is simulated slow 4G with 4× CPU; desktop uses the desktop preset.

| Page | Form factor | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|
| Home `/` | Mobile | 69 | 97 | 92 | 100 | 4.1 s | 0 | 320 ms |
| Home `/` | Desktop | 97 | 97 | 92 | 100 | 0.8 s | 0 | 10 ms |
| Product `/products/neurovectrix-core` | Mobile | 66 | 100 | 92 | 92 | 4.1 s | 0 | 440 ms |
| Product `/products/neurovectrix-core` | Desktop | 97 | 100 | 92 | 92 | 0.9 s | 0 | 10 ms |

A first run used a build that inherited `NODE_ENV=test` from the test shell. That build included the Manus debug collector, which is meant for development only, and scored lower on mobile (home 56, product 39, product LCP 13.1 s). The table above is the representative production build. If Manus ever builds with `NODE_ENV=development` or `test`, the debug collector would ship to customers. **Manus gate:** confirm that the published HTML has no `/__manus__/debug-collector.js` tag.

**Why local mobile still understates the hosted site (measured):**
1. The local Express server sends **no compression**. The main script is transferred at 912 KB, against about 244 KB gzipped.
2. All product and hero images return 500 locally (no Manus storage proxy). LCP falls on text, and the console errors cause the best-practices deductions (`errors-in-console`).

**Real findings (these apply to hosted too):**
- **Inline `manus-runtime` script: 367 KB (uncompressed) in every HTML page.** It is injected by `vite-plugin-manus-runtime`, a Manus integration that was preserved and not changed. Question for Manus: is the runtime required on the published customer site, or only in the editor preview? It is also the source of the "unload is not allowed" permissions-policy console message.
- **Main bundle 912 KB** (about 244 KB gzip). Lighthouse estimates large unused JavaScript on the product page. Recommendation (a refactor, not a defect; not done this round): split shared vendor code out of `index-*.js`.
- Accessibility (home): `color-contrast` flags the decorative folio numeral "01" (#A2A9AA on white, 2.38:1). It is `aria-hidden="true"` decoration, which WCAG 1.4.3 exempts. Not changed. #858D8E would give 3.4:1 if the owner prefers a clean report.
- SEO (product): `link-text` flags the Afterpay "Learn more" link. It already has an accessible name ("Learn more about paying with Afterpay (opens in a new tab)"). Not changed.

**Hosted comparison: NOT VERIFIED.** This environment's network policy refuses `renicosmetics.com` (proxy 403), so no hosted run was possible.

Manus gate: run PageSpeed Insights (mobile and desktop) on the staging URL for `/` and `/products/neurovectrix-core`. Record the scores, LCP, CLS and TBT next to the table above, and confirm `content-encoding: gzip` or `br` on HTML and JavaScript.
