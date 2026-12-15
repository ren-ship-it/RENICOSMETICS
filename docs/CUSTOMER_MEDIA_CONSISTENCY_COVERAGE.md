# Customer media and Modern Atelier consistency coverage

**Candidate release:** `rc-20261011-customer-media-consistency`  
**Scope:** customer-facing visual and content consistency only. No production database writes, migrations, provider changes, credentials, customer emails, checkout submissions, payments or refunds were performed.

## What was reviewed and connected

| Surface | Current source of truth | Verified outcome in this pass | Deliberately preserved |
|---|---|---|---|
| Home campaign | `HERO_MEDIA` and `PRODUCT_MEDIA` in `client/src/data/productMedia.ts` | Graphite Modern Atelier split composition, registry-backed selector images and intrinsic mobile product portrait remain in place. The 320, 390, 443, 768 and 1440 viewport audit requires `object-fit: contain` and rejects copy/product overlap or clipping. | Existing home campaign CMS copy/image override route and commerce links. |
| Navigation, footer and customer shell | `Navbar.tsx`, `Footer.tsx`, `index.css` | Existing Modern Atelier header, wordmark, controls, footer links and mobile navigation were retained. | Search, account, cart, consent and newsletter behaviour. |
| Search and Shop | `shared/bundle.ts`, `ShopPage.tsx` | Customer concern search now maps the existing cosmetic language for dry skin, moisturising and barrier to DERMASHIELD without adding medical claims. The stockist callout now uses readable cool-neutral text. | Catalogue availability, price, filter, quick view and cart state. |
| Live product pages | `useStorefrontProducts.ts`, `productMedia.ts`, `ProductPage.tsx` | Core, RECEPTORLIFT, STRESSDEFENSE and DERMASHIELD continue to resolve to the canonical airless media registry across PDP, related-product cards and sticky purchase bar. Legacy beige/olive suitability styling was replaced with neutral Atelier treatment. Only owner-reviewed evidence records can render. | API catalogue facts, product pricing, stock, cart, checkout, reviews, structured data and CMS editorial overrides. |
| Product visual evidence | `server/content/workspaceRouter.ts`, `ProductPage.tsx` | Public evidence requires a reviewed record and a visible source category/disclosure. The old static `beforeAfterData.ts` is not imported by any customer route. | Owner Content Workspace upload, caption, review and publication workflow. Private originals remain private. |
| Bundle | `shared/bundle.ts`, `BundlePage.tsx` | The exact four-product, A$90 bundle calculation remains authoritative. The page now uses canonical product objects and airless portraits in a restrained editorial layout. | Add-to-cart, Buy It Now, price and shipping logic. |
| About | `AboutPage.tsx`, `HERO_MEDIA`, `PRODUCT_MEDIA` | Removed the legacy `hero-bg-1` background composition. The hero now uses the approved Phase 1 group image, while the collection area uses all four current registry packshots. | Route, SEO, product links and verified owner content. |
| Quiz | `QuizPage.tsx` | Removed legacy Unicode option icons and olive progress treatment. Options, focus and CTA now use the thin-line neutral system. | Existing quiz logic and result recommendations. |
| Journal index and articles | `journal.ts`, `JournalPage.tsx`, `JournalArticlePage.tsx` | Registry images are contained in an editorial media panel rather than enlarged/cropped background covers. Fallback reading time is computed from the rendered fallback body, not a stale static label. | Existing URLs, database-authored article content, categories and any verified editor-supplied article image. |
| Policies and support | `ReturnsPolicyPage.tsx`, `PrivacyPage.tsx`, `TermsPage.tsx`, `PolicyContentOverride.tsx` | Customer legal prose is scoped to DM Sans rather than mixed Cormorant/Georgia headings. Policy wording is not rewritten except for the privacy brand description being clarified as topical cosmetic skincare. | The policy-content override system and current published policy body. |
| Legacy information routes | System, Science, Layering Guide, Protocol, Membership, Stockists, FAQ and Terms page sources | Warm cream, olive and low-opacity legacy surfaces were replaced or overridden by porcelain, graphite, cool-neutral and blue-accent Atelier tokens. Membership tier display labels are customer-safe while preserving existing tier identifiers in data. | Existing routes, linked help content and user-state logic. |
| Customer portals and feedback | `CartDrawer.tsx`, `ProductQuickView.tsx`, dialogs, consent, exit intent, toast provider and search overlay | The overlay audit confirms DM Sans typography and readable foreground tokens. The route audit now waits for a visible, viewport-bound cart drawer before accepting a screenshot. | Consent settings, form behaviour, cart quantities and checkout navigation. |
| Emails | `server/email/templates.ts` | The shared customer email shell remains aligned with the customer serif wordmark and the current neutral visual language. | Resend delivery configuration and templates’ transactional content. No email was sent. |

## Canonical current packaging facts

The registry is the public presentation source. Its current data is:

| Slug | Registry size | Registry format | Registry asset |
|---|---:|---|---|
| `neurovectrix-core` | 15 mL | 15 mL airless serum pump | `reni-neurovectrix-core-airless-pump_ac5536bb.webp` |
| `receptorlift` | 30 mL | 30 mL airless serum pump | `reni-receptorlift-airless-pump_ec266c0d.webp` |
| `stressdefense` | 30 mL | 30 mL airless serum pump | `reni-stressdefense-airless-pump_8592a280.webp` |
| `dermashield` | 50 mL | 50 mL airless cream pump | `reni-dermashield-airless-cream-pump_13e67772.webp` |

No registry/display mismatch was found in the current four live-product paths. DERMASHIELD’s 50 mL label is visible in the rendered product capture. This environment does not have OCR tooling, so I cannot independently machine-verify every small printed label from source pixels; the verified statement above is about the typed public registry and its rendered product paths.

Eye-Lift and LIPOVÉCTRIX remain unavailable with neutral placeholders. They are not surfaced as purchasable formulas.

## CMS, API and persisted-content boundaries

- Storefront catalogue presentation still normalises API rows through `useStorefrontProducts.ts` and the slug media registry. This prevents legacy stored hover/video/image URLs from replacing the approved packaging on live Phase 1 product surfaces.
- Published Content Workspace product text, gallery and evidence data still takes precedence where the existing public projection permits it. This pass did not overwrite persisted editor content.
- Journal database records still take precedence over static fallback articles. The article layout now contains whatever approved image the existing record supplies rather than treating it as a CSS background cover.
- The existing review gate still controls whether evidence becomes public. Unverified legacy before/after files remain dormant source data, not a customer-route import.
- Private evidence remains outside public storage. No database or storage migration was run.

## Rendered verification

| Check | Result |
|---|---|
| Customer contrast sweep | **29 desktop + 29 mobile routes, 3,403 measured visible text runs, 3,403 passing, 0 failing, no horizontal overflow.** Decorative `aria-hidden` folio text is excluded from meaningful-text measurement. Image/gradient/canvas/translucent layered backgrounds remain screenshot-inspected rather than DOM-calculated. |
| Route visual audit | **40 screenshots** covering home, shop, Core, DERMASHIELD, About, Bundle, Quiz, Journal, Journal article, returns, account, System, Science, layering, stockists, terms, protocol, membership, FAQ and open cart drawer at desktop/mobile. Every audited page reported no horizontal overflow. The audit waits for the lazy route loading shell to clear before capture. |
| Hero geometry audit | **5 viewports**: 320×650, 390×650, 443×610, 768×900 and 1440×1000. All passed the intrinsic/full-pump, no-overlap, no-clipping and registry-selector checks. |
| Overlay audit | **7 portal states**: cart drawer, quick view, search result, exit intent, toast root, cookie consent and related overlay typography. It does not submit a payment or customer email. |
| Focused tests | **4 files, 87 tests passed.** Covers customer audits, packaging registry, email shell configuration and Journal reading-time fallback. |
| Full test suite | **41 files passed, 6 intentionally skipped; 304 tests passed, 77 skipped.** The skipped integration tests require explicitly supplied isolated database infrastructure and were not pointed at production. |
| Typecheck / build | `pnpm check` passed. `pnpm build` passed. Build emitted existing Rollup comment and chunk-size warnings but no build failure. |

## Remaining limits and owner/provider work

1. **Production persisted overrides:** no production records were changed in this pass. A future owner-created CMS override can change a published image or copy within its approved existing field. The public renderer preserves that authority.
2. **Printed packaging text:** registry sizes/formats and rendered paths are verified. I cannot confirm every tiny physical label by automated OCR in this workspace because no OCR binary is installed.
3. **Original evidence provenance:** I cannot confirm the provenance of dormant legacy before/after files. They are not imported by customer routes. Only owner-reviewed published evidence can render publicly.
4. **Pre-existing launch controls:** `todo.md` retains the unrelated checkout staging verification, migration-ledger/backup review and MFA/heartbeat/webhook/monitoring/private-photo-storage controls. They were not changed or claimed complete by this customer-facing visual release.
5. **No production certification claim:** local and isolated fixture coverage verifies source behaviour, not a production payment, email-delivery, provider or security certification.
