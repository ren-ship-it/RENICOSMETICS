# Clinical imagery and claims register

Prepared 2026-12-16 from the source in this branch. It is an internal working register. It is not legal advice and does not state that any regulator has approved any claim or image. Nothing in this register has been approved by the owner unless the "Owner decision" column says so.

The reference material named in the brief could not be fetched from this environment. The network proxy refused tga.gov.au, accc.gov.au and auspost.com.au. The categories below follow the brief's wording, not an independent reading of that guidance.

- TGA: https://www.tga.gov.au/resources/guidance/determining-if-your-product-cosmetic-or-therapeutic-good
- ACCC: https://www.accc.gov.au/business/advertising-and-promotions/false-or-misleading-claims

## Categories used

| Code | Meaning |
|---|---|
| A | Cosmetic appearance claim, worded about appearance or feel. Still needs owner approval. |
| U | Efficacy claim with no evidence on file for the finished product (unsupported). |
| T | Wording that describes a physiological effect or a condition. A possible therapeutic claim. |
| E | Genuine clinical evidence for the finished product. **None is on file.** |
| D | Digitally altered imagery: retouched, composite or generated. |
| V | Unverified imagery: provenance, consent and alteration status unknown. |

## 1. Before / after imagery

### 1a. Legacy hard-coded pairs (`client/src/data/beforeAfterData.ts`)

`BEFORE_AFTER_DATA` is **not imported anywhere** in the application, so none of these images is shown to customers. All eight files are on the Manus CloudFront bucket. No original, model release, consent record, capture date or retouching record exists in the repository or the handover.

| Product | Zone | Before file | After file | Code | Status |
|---|---|---|---|---|---|
| NEUROVÉCTRIX Core | Forehead | `.../fiWabj6oJEMnYrutYEZXeW/neurovectrix-before-v2-FnkTqjh5vupd2zPnS5mGzW.png` | `.../neurovectrix-after-v2-CtQdCj7VUxrFXiowf6ghyW.png` | V (possible D) | Not shown. Do not publish. |
| RECEPTORLIFT | Jawline / cheek | `.../ba-rl-jawline-before-v3-BfhfWBcPTghtnnaxk6uL5n.webp` | `.../ba-rl-jawline-after-v3-J4imPeK69s9xgPAc3G8zNS.webp` | V (possible D) | Not shown. Do not publish. |
| STRESSDEFENSE | Under-eye | `.../stressdefense-before-287hqeLRL2fC28qAZk4G6c.png` | `.../stressdefense-after-dZEAcJBzAAfweT6gtZnpLv.png` | V (possible D) | Not shown. Do not publish. |
| DERMASHIELD | Redness / cheek | `.../ba-ds-redness-before-v3-QtFTKfAbTJmDdxFyHp8Ta3.webp` | `.../ba-ds-redness-after-v3-ea4iDojALdgJZfY6GcL4zd.webp` | V (possible D); redness also touches T | Not shown. Do not publish. |

Full host and path prefix: `https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/`

"Possible D" means the file names carry version suffixes (v2, v3), which points to more than one edit pass. That is an inference from the names only. It is not evidence either way.

**To publish any of these**, the owner needs, per pair:

1. the unedited originals;
2. the identity of the person shown and their written consent for public use;
3. capture dates and conditions (lighting, camera, distance);
4. the product used and how often it was used;
5. a declaration of any retouching.

Without these, the pairs should stay unpublished.

### 1b. Managed evidence (content workspace)

This is the only route by which before / after imagery reaches the storefront (`ProductPage.tsx`, `data-journey="managed-evidence"`). Controls in place:

| Control | Where |
|---|---|
| Source category is required: customer product result, customer beta, supplier evidence, ingredient study, or AI illustration. Each category has a fixed customer-facing label and disclosure. | `workspaceRouter.ts` schema; `ProductPage.tsx` `managedEvidenceLabel` / `managedEvidenceDisclosure` |
| Review status: draft, in review, approved. Only the owner can set or change approved records. | `assertEvidenceReviewAuthority` |
| Only approved records can be published, and they need both images, a caption and a source. | `assertProductContentSafeForPublication` |
| **New this round:** an image alteration declaration (not yet declared, unretouched, retouched, or composite/generated) and a consent checkbox. | `shared/evidencePolicy.ts`, `ContentWorkspace.tsx` |
| **New:** publishing is refused when alteration is undeclared. | `evidencePublicationProblem` |
| **New:** publishing is refused when customer or beta imagery is anything other than unretouched. | same |
| **New:** publishing is refused when customer or beta imagery has no consent recorded. | same |
| **New:** publishing is refused when composite or generated imagery is filed under any category other than AI illustration. | same |
| **New:** retouched and composite imagery carry a customer-facing disclosure under the image. | `evidenceAlterationDisclosure` |
| The editor shows the reason a record cannot yet be approved. | `data-evidence-blocker` |
| **Round 4:** evidence imagery in any category other than AI illustration must be unretouched. A disclosure does not turn retouched imagery into evidence. | `evidencePublicationProblem` |
| **Round 4:** replacing an approved record's image, private evidence file or source category returns it to review, for the owner too. The public page keeps the previous version until it is re-approved. | `invalidateReplacedEvidence` (`workspaceRouter.ts`) |

Existing records stored before this change read as "not yet declared". They stay visible if already published, because the storefront still shows any approved record. They cannot be published again until the owner declares their alteration status. In the synthetic databases there were no such records. Whether production holds any is unknown, because production was not accessed.

Tests:
- `server/evidence-policy.test.ts`
- `server/content-workspace.integration.test.ts`: a live database run proves rejection for an undeclared record, for retouched customer imagery and for missing consent, and then a successful publish.

## 2. Product claim copy

### 2a. Phase 1 products (shown to customers)

I scanned the rendered text of 17 storefront pages in a browser (`/`, shop, protocol, science, about, FAQ, bundle, ingredients, journal, quiz, the four product pages, advisory board, gift cards, loyalty) for clinical, therapeutic and absolute wording. Every match was a limiting disclaimer, such as "not presented as a finished-product clinical trial" or "does not diagnose, treat, cure or prevent a medical condition". One caution line used "treatment area"; it now reads "application area".

| Product | Rendered claims | Code | Note |
|---|---|---|---|
| NEUROVÉCTRIX Core | "appearance of expression lines", "smoother-looking finish" | A | Botox FAQ explicitly denies equivalence. |
| RECEPTORLIFT | "firmer-looking, more supported appearance" | A | |
| STRESSDEFENSE | "rested-looking complexion", "comfortable, hydrated feel" | A | |
| DERMASHIELD | "dry-feeling skin", "appearance of conditioned skin" | A | Eczema / rosacea FAQ denies treatment. |
| All four | "Study context" panel: ingredient-study information is context, not finished-product evidence | A, no E | No finished-product evidence is on file. |

These are all appearance claims. Each still needs owner approval and, for the ACCC test, a reasonable basis held on file.

### 2b. Phase 2 products (LIPOVÉCTRIX, NEUROVÉCTRIX Eye-Lift): unpublished

**Round 4:** the Phase 2 claim text has been **removed from the application source**. The originals are kept verbatim, with the owner decision columns, in `OWNER_CLAIMS_APPROVAL_REGISTER.md` (P2-EYE, P2-LIPO). The cited studies (n=20) are not on file.

Every route that could expose Phase 2 copy was checked:

| Route | Before Round 4 | Now |
|---|---|---|
| Public JS bundle (`client/src/data/products.ts`, `ProductPage.tsx` suitability lines) | Claim text shipped in the bundle, even though not rendered | Removed; test plus production build grep |
| `products.bySlug` (public tRPC) | Returned phase 2 DB rows, including `heroActives` | Phase 1 only (`getPublicProductBySlug`); integration test |
| `products.listPublic` | Phase 1 only | Unchanged; integration test |
| Recommendations and the Routine Finder email | Looked up by slug with no phase filter | Phase 1 only |
| Admin AI brand context (drafting) | Included every `status = live` product, Phase 2 included | Phase 1 only |
| Product page route meta, sitemap and structured data | 404 for phase 2; excluded from the sitemap | Unchanged (verified) |
| Storefront lists, search, navbar, Science and Glossary | Phase 1 filter | Unchanged (existing tests) |
| Admin product create/update | Could publish any wording to a phase 1 record | Therapeutic wording refused; moving phase 2 to phase 1 with the old copy is refused |
| `ProductSystemSection.tsx` (unused component) | Names the products only, no claims | Unchanged |
| Journal video teaser "How topical neuromodulators work…" | Hidden by `(false as boolean) &&` | Unchanged. Reword before enabling. |

### 2c. Unused components containing claim wording (not rendered)

- `ScienceSection.tsx`: "reverses neurogenic inflammation" (T).
- `StatsBar.tsx`: "Clinically Calibrated" (U).
- `ProductSystemSection.tsx`: none of the three is imported by any page.

Recommendation: delete them in a later clean-up, so they cannot be re-mounted by accident. They are left in place this round to avoid unrelated churn.

## 3. Owner actions

1. Decide per legacy pair (1a): supply the originals, consent and retouching records, or retire the pair.
2. Approve or edit the Phase 1 appearance claims (2a), and hold the basis for each on file.
3. Before Phase 2: rewrite the 2b copy or provide the evidence.
4. For any customer imagery: collect written consent and keep the unedited originals as private evidence (the "Upload private evidence" control).
