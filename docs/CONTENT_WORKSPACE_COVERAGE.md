# Connected Content Workspace Coverage Matrix

## Release model

The Content Workspace keeps its **draft, review, published, rollback, and revision records durably** in the existing database. It does not replace the current storefront layout with a generic page template. An owner publication projects only the connected fields into their existing rendered slots. Drafts and review revisions never reach the public site.

| Customer surface | Current baseline loaded on first edit | Published fields rendered in existing slots | Layout and commerce preserved | Status |
|---|---|---|---|---|
| Homepage | Modern Atelier campaign copy, SEO title/description, formula-detail copy, routine note, and named section visibility/order controls. | Hero eyebrow, headline, supporting copy, CTA, campaign image, formula-detail and routine-note slots. | Selector, registry imagery, collection gallery, comparison, routine interactions, cart, navigation and footer. The draft workspace preview reuses the actual `HeroSection` composition with draft values. | **Connected in place** |
| Phase 1 product pages | Canonical registry gallery image, current directions, INCI, live product FAQ baseline, formula body, SEO fields and existing product headline/tagline. | Gallery thumbnails/caption, directions, INCI, product FAQs, formula body, SEO fields, formula heading/tagline, and approved evidence sliders. | Product registry fallback, price, availability, cart, checkout, product structured data, accordions, reviews and recommendations. | **Connected in place** |
| Product evidence | Empty evidence ledger until staff add consented material. | Owner-approved before/after sliders, captions, timeframe, source and scope disclosure. | Existing ingredient-study and customer-beta distinction is retained until a reviewed replacement is published. | **Connected in place, owner publication gate** |
| Returns, shipping, privacy, and terms | The current rendered legal body is exported as the canonical first-edit baseline. | The matching policy **body is replaced** after owner publication. | Existing header/footer and route stay intact. Before any publication, the current legal wording remains the fallback. | **Connected replacement** |
| Footer and announcement ribbon | Existing Admin Settings values. | `footer_tagline` now renders in the footer; `announcement_bar_text` already renders in the shipping ribbon. | Links, newsletter consent/subscription, social links, ABN and legal links. | **Existing settings connected to renderers** |
| Journal, stockists, FAQs, reviews, press strip, media library | Existing editor data and public renderers. | Existing routes retain their current live behaviour. | Existing content and data contracts. | **Existing connected editor** |

## Product media and evidence workflow

1. Select a product in **Admin → Content → Workspace**. Its registry gallery, directions, INCI and FAQ baseline load without changing the live product page.
2. Upload a public-consented gallery, before, or after asset. Public assets are written only to the `content-public/` namespace and the storefront uses the controlled `/manus-storage/` route.
3. For evidence, provide the before/after pair, caption, scope, timeframe and source. Staff can save the record as draft or in review. A private supporting original may be uploaded separately; it stays under `private-evidence/` and is denied by the generic storage route.
4. Only the owner can mark evidence **Approved for publication**. A product cannot publish while any evidence record is unreviewed or an approved record is incomplete.
5. Publishing replaces the connected gallery/directions/INCI/FAQ/evidence slots in the existing product page. The public payload never includes `privateEvidenceKey`.

## Security and data boundaries

| Boundary | Control |
|---|---|
| Public reads | Explicit public projection only. Reserved Content Workspace documents and revision snapshots are filtered from generic policy and site-setting reads. |
| Generic admin paths | Reserved document/settings namespaces are filtered from list/get-all and rejected from generic write paths. |
| Draft integrity | Save, review, publish and rollback run with expected revision checks inside database transactions. Each revision is stored durably, independent of the operational audit log. |
| Private evidence | Original/private evidence uses `private-evidence/`; the generic storage proxy returns 404 and public projections omit its key. |
| Rich text | Server-side allow-list sanitisation removes executable markup, unsafe URLs and non-public image references. |
| Publishing | Owner only, with current credential/MFA policy inherited from the existing admin middleware. Later drafts keep the prior published snapshot live until a new owner publication. |

## Verified coverage

The isolated integration suite opens the current homepage baseline, changes one existing caption, requests review, publishes it and confirms a later draft cannot take the approved version down. It opens the current product baseline, verifies gallery/directions/INCI/FAQ content, blocks unreviewed evidence, blocks non-owner approval, and confirms an approved owner publication exposes no private key. It opens the rendered returns baseline and confirms an owner publication returns a replacement body. It also exercises optimistic locks, durable revisions, generic-path isolation and private-proxy denial.

The authenticated Playwright fixture covers the responsive Content Workspace and confirms the product media, directions, INCI, FAQ and evidence-review controls render alongside the persistent Sidekick without database writes, account changes or provider calls.
