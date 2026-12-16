# Owner claims approval register

Prepared 2026-12-16 (Round 4). Internal working register for the owner. It is not legal or regulatory advice. Nothing here says that the TGA, the ACCC or any other body has approved a product, claim or image. No study is invented: where copy cites a study, the "Evidence on file" column records whether that study exists in the repository or the handover. **None does.**

Status values:

- `UNAPPROVED`: the copy is not approved by the owner and is not shown to customers.
- `PENDING OWNER`: shown to customers as cautious appearance wording. Still needs owner sign-off and a basis held on file.
- `APPROVED`: the owner has signed it off, and the evidence reference is recorded. **No row is APPROVED yet.**

The owner fills in the last two columns. The application does not read this file.

## 1. Phase 2 product copy removed from the shipped application (P2)

In Round 4, the Phase 2 text below was taken out of `client/src/data/products.ts` and `client/src/pages/ProductPage.tsx`. The application ships neutral placeholders ("To be confirmed before release."). The original wording is kept here **verbatim**, so the owner can decide on it without it reaching the public JavaScript bundle.

### P2-EYE: NEUROVÉCTRIX™ Eye-Lift (slug `neurovectrix-eye`, phase 2, unavailable)

| Ref | Field | Original text (verbatim) | Category | Evidence on file | Owner decision | Evidence reference |
|---|---|---|---|---|---|---|
| P2-EYE-01 | tagline | Periocular Neuromodulation Concentrate | T (neuromodulation) | None | UNAPPROVED | |
| P2-EYE-02 | pathway | Periocular neuromodulation | T | None | UNAPPROVED | |
| P2-EYE-03 | hero active: Eyelid Lifting Complex | Targets the upper eyelid musculature to produce a measurable lifting of the eyelid aperture — reducing the appearance of hooded or heavy lids without injection | T (muscle action; implies a procedure alternative) | None | UNAPPROVED | |
| P2-EYE-04 | hero active: Periocular Repair Complex | Reduces crow's feet, dark circles, and periorbital discolouration through targeted peptide activity | U | None | UNAPPROVED | |
| P2-EYE-05 | hero active: Puffiness Reduction Factor | Reduces periorbital fluid accumulation and puffiness through targeted tetrapeptide activity | T / U | None | UNAPPROVED | |
| P2-EYE-06 | routineContext | Applied after NEUROVÉCTRIX™ Core in both AM and PM routines. Replaces Core for the periocular area — do not apply Core directly to the eye contour. | A (directions) | n/a | UNAPPROVED | |
| P2-EYE-07 | resultsTimeline | Visible eyelid lifting in 28 days. Measurable reduction in periorbital puffiness within 2 weeks. | U | None | UNAPPROVED | |
| P2-EYE-08 | clinicalCitation | Independent clinical studies, n=20 subjects, 28-day application. Eyelid area measured by validated imaging technology. | U (study cited, none on file) | **None. The study report, sponsor, protocol and whether the finished formula was tested are all unknown.** | UNAPPROVED | |
| P2-EYE-09 | suitability "yes" line | You can see crow's feet, hooded lids, or puffiness around your eyes that standard eye creams have not addressed | U (implied superiority) | None | UNAPPROVED | |
| P2-EYE-10 | suitability "yes" line | You want a precision formula designed specifically for the periocular area, not a face serum applied near the eyes | A | n/a | UNAPPROVED | |

### P2-LIPO: LIPOVÉCTRIX™ (slug `lipovectrix`, phase 2, unavailable)

| Ref | Field | Original text (verbatim) | Category | Evidence on file | Owner decision | Evidence reference |
|---|---|---|---|---|---|---|
| P2-LIPO-01 | tagline | Contour & Jawline Concentrate | A | n/a | UNAPPROVED | |
| P2-LIPO-02 | pathway | Adipose modulation / contouring | T (fat tissue) | None | UNAPPROVED | |
| P2-LIPO-03 | hero active: Adipose Modulation Complex | Inhibits the biological pathway that drives fat accumulation in the lower face, reducing adipogenesis and limiting ECM disorganisation | T | None | UNAPPROVED | |
| P2-LIPO-04 | hero active: Neck Tensioning Factor | Increases the structural proteins responsible for skin tension in the neck, producing a measurable reduction in sagging within 28 days | U / T | None | UNAPPROVED | |
| P2-LIPO-05 | hero active: Contour Remodelling Support | Remodels face contour and activates longevity proteins for sustained structural improvement | T / U | None | UNAPPROVED | |
| P2-LIPO-06 | hero active: Anti-Inflammatory Botanical | Reduces inflammation in the lower face and supports a more defined appearance | T (inflammation) | None | UNAPPROVED | |
| P2-LIPO-07 | routineContext | Applied to the jawline, jowl area, and neck after your serum step, before DERMASHIELD™. PM use recommended for optimal results. | A (directions) | n/a | UNAPPROVED | |
| P2-LIPO-08 | resultsTimeline | Measurable reduction in neck sagging in 28 days. Full contouring effect builds over 8 to 12 weeks of consistent use. | U | None | UNAPPROVED | |
| P2-LIPO-09 | clinicalCitation | Independent clinical study, n=20 subjects, 56-day PM application. Neck skin laxity measured by validated cutometry. | U (study cited, none on file) | **None. The study report, sponsor, protocol and whether the finished formula was tested are all unknown.** | UNAPPROVED | |
| P2-LIPO-10 | suitability "yes" line | You can see your jawline softening, jowls forming, or your neck losing its definition | A / U | n/a | UNAPPROVED | |
| P2-LIPO-11 | suitability "yes" line | You want a specialist lower-face formula, not a general serum applied to the jaw | A | n/a | UNAPPROVED | |

Category codes are the same as in `CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md`: A appearance, U unsupported efficacy, T possible therapeutic wording.

### What the owner needs to decide before either product is released

1. For each study cited in P2-EYE-08 and P2-LIPO-09, provide the full report. Confirm whether it tested the **finished Reni formula** or a supplier ingredient. An ingredient study can be described only as ingredient information, never as a result of the product. The storefront already labels it that way for managed evidence (`managedEvidenceDisclosure`).
2. Rewrite every T row as appearance wording (for example "the look of", "appears"), or withdraw it. A cosmetic cannot be presented as acting on muscle, fat tissue or inflammation.
3. Approve the replacement copy and record the evidence reference here. Then enter it through the product admin. The server refuses therapeutic wording in public product copy (section 3), so a T row cannot be published unchanged by any admin route.

## 2. Before / after imagery (4 unpublished legacy pairs)

These are unchanged from Round 3 and are still **not imported** anywhere in the application. Full paths are in `CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md` section 1a.

| Ref | Product | Zone | Original | Consent | Retouching declared | Owner decision |
|---|---|---|---|---|---|---|
| BA-01 | NEUROVÉCTRIX Core | Forehead | Not supplied | Not supplied | Not declared | UNAPPROVED (not shown) |
| BA-02 | RECEPTORLIFT | Jawline / cheek | Not supplied | Not supplied | Not declared | UNAPPROVED (not shown) |
| BA-03 | STRESSDEFENSE | Under-eye | Not supplied | Not supplied | Not declared | UNAPPROVED (not shown) |
| BA-04 | DERMASHIELD | Redness / cheek | Not supplied | Not supplied | Not declared | UNAPPROVED (not shown) |

## 3. Safeguards in the application (Round 4)

| Safeguard | Where | Test |
|---|---|---|
| Public product APIs return only phase 1 records: `products.bySlug`, `products.listPublic`, recommendations and the Routine Finder email. | `server/db.ts` `getPublicProductBySlug`; `server/routers.ts` | `audit-integrity.integration.test.ts` "keeps Phase 2 records out of public product APIs…" |
| The admin AI brand context includes only phase 1 live products. Unapproved Phase 2 copy cannot be repeated into drafts. | `server/ai/brandContext.ts` | TSC; source review |
| Product create and update refuse therapeutic, injectable, fat-reduction, "clinically proven" and regulator-endorsement wording in any public text field of a phase 1 record. The check runs on the merged record, so moving a Phase 2 record into phase 1 with its old copy is also refused. | `findProhibitedProductClaim` in `shared/productContentSafety.ts`; `assertNoProhibitedProductClaim` in `server/routers.ts` | same integration test; `productContentSafety.test.ts` |
| The static catalogue bundle ships no Phase 2 claim text. | `client/src/data/products.ts`, `ProductPage.tsx` | `productContentSafety.test.ts` "ships no Phase 2 claim copy…"; a production build grep found none |
| Evidence imagery must be unretouched. Retouched or composite imagery can be published only as an AI illustration. A disclosure does not make it evidence. | `shared/evidencePolicy.ts` | `evidence-policy.test.ts` |
| Replacing the before image, after image, private evidence file or source category of an approved record returns it to review, for every role including the owner. It cannot be published again until it is re-approved. The public page keeps the previously published version until then. | `invalidateReplacedEvidence` in `server/content/workspaceRouter.ts` | `content-workspace.integration.test.ts` |
| Only the owner can approve evidence. Approval needs a declared alteration status and, for customer or beta imagery, recorded consent. | `assertEvidenceReviewAuthority`, `evidencePublicationProblem` | existing tests |

Limits of these safeguards (honest scope):

- The prohibited-wording check is a word list. It catches the known therapeutic terms. It does not judge whether an appearance claim is substantiated. That is an owner decision, recorded in this register.
- Copy managed through the CMS or content workspace (pages, FAQ, journal) is not run through the product word list. It is covered by the owner review workflow, not by an automatic block.
- Production database contents were not accessed. If production product rows for phase 2 carry the original `heroActives` text, it stays in the database, but it is no longer served by any public route. Manus gate: confirm with `SELECT slug, phase, status FROM products WHERE phase <> 1`.

## 4. Questions for the owner (copy-paste)

1. Do the studies cited for Eye-Lift (n=20, 28 days) and LIPOVÉCTRIX (n=20, 56 days, cutometry) exist? If they do, were they on the finished Reni formula or on a supplier ingredient? Please supply the reports.
2. Should the Phase 2 copy be rewritten as appearance-only wording now, or held until release?
3. For each legacy before/after pair (BA-01 to BA-04): supply the originals, written consent and retouching records, or confirm that the pair is retired.
4. Please approve or edit each Phase 1 appearance claim in `CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md` section 2a, and name where the basis for each is held.
