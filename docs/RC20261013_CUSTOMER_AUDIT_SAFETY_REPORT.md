# Customer Audit Safety Release — Scoped Evidence Report

**Release:** `rc-20261013-customer-audit-safety`  
**Checkpoint:** `9de79415a7d4db80675c91d730648115d0e2c2b9`  
**Published public verification:** `https://renicosmetics.com/api/health` and `/release.json` both returned the release marker on propagation attempt 6.

## Scope completed

The checkpoint consolidated low-risk, source-proven corrections from the customer audit:

- Routine Finder copy now uses cosmetic concern/preference language and keeps the existing `/quiz` CTA.
- About skip navigation now reaches a focusable `main#main-content` by keyboard.
- Account, return, glossary and Routine Finder form labels/validation were improved without changing their endpoints or submission behaviour.
- Dermashield public directions now sanitise a stale database catalogue override through a public projection without changing the owner-editable database source. The rendered product page showed cautious procedure wording and no unsupported suitability claim.
- Product context links, quick-view focus restoration, sticky price format, routine layering order, missing-product handling and malformed complimentary-gift links were corrected.
- Privacy update date, sitemap static route, 404 recovery copy and `llms.txt` shipping facts were aligned with published policy.
- NURE and Wholesale copy no longer asserts unsupported launch dates, therapeutic concentration, finished-product clinical validation, efficacy, outcomes, trade pricing or training.

## Commands and exact results

| Check | Result |
|---|---|
| `pnpm vitest run server/customer-audit-regression.test.ts server/productContentSafety.test.ts` | **2 files / 88 tests passed** |
| `pnpm check` | Passed |
| `pnpm build` | Passed |
| `node scripts/verify-customer-stylesheet.mjs` | Passed: customer CSS **83,258 bytes**, admin CSS **55,132 bytes**, **8** required markers |
| `git diff --check` | Passed |
| `node scripts/atelier-route-acceptance.mjs` | **25 / 25 passed** |

The production build retained pre-existing advisory warnings from `zod` annotation parsing and large generated bundles. These were warnings, not build failures.

## Browser acceptance coverage

The 25 passing checks covered canonical shop cards/quick view, dry-skin discovery, controlled cart drawer, keyboard focus restoration, About skip link, all four published product pages, Dermashield directions/FAQ, context links, sticky price, cart/checkout with no Stripe session, empty-cart Routine Finder CTA, account modes, return/status/glossary/Routine Finder labels, AM layering, malformed gift routing, privacy header, shipping links, comparison, customer/admin recovery separation, and desktop/mobile navigation. Desktop viewport was **1440×1000**; mobile coverage was **390×844**. No payment, order, email or authentication form was submitted.

## Changed-file inventory

The following files differ from the prior published checkpoint `9a0ebac7`:

1. `client/index.html`
2. `client/public/__manus__/version.json`
3. `client/public/llms.txt`
4. `client/public/release.json`
5. `client/src/App.tsx`
6. `client/src/components/IngredientsSection.tsx`
7. `client/src/components/ProductQuickView.tsx`
8. `client/src/components/StickyCartBar.tsx`
9. `client/src/data/products.ts`
10. `client/src/pages/AboutPage.tsx`
11. `client/src/pages/AccountPage.tsx`
12. `client/src/pages/CartPage.tsx`
13. `client/src/pages/LayeringGuidePage.tsx`
14. `client/src/pages/NotFound.tsx`
15. `client/src/pages/NurePage.tsx`
16. `client/src/pages/PrivacyPage.tsx`
17. `client/src/pages/ProductPage.tsx`
18. `client/src/pages/QuizPage.tsx`
19. `client/src/pages/ReturnsPortalPage.tsx`
20. `client/src/pages/ShopPage.tsx`
21. `client/src/pages/TheProtocolPage.tsx`
22. `client/src/pages/WholesalePage.tsx`
23. `docs/MASTER_ECOMMERCE_AUDIT_STATUS_2026-10-13.md`
24. `docs/RC010_DELIVERY_ELIGIBILITY_PROPOSAL_2026-10-13.md`
25. `docs/RC012_PROTOCOL_PROMOTION_DECISION_2026-10-13.md`
26. `docs/RC013_ROUTINE_FINDER_DECISION_2026-10-13.md`
27. `docs/STRIPE_TEST_STAGING_OWNER_HANDOFF_2026-10-13.md`
28. `docs/STRIPE_TEST_STAGING_READINESS_2026-10-13.md`
29. `scripts/atelier-route-acceptance.mjs`
30. `server/_core/index.ts`
31. `server/content/workspaceRouter.ts`
32. `server/customer-audit-regression.test.ts`
33. `server/db.ts`
34. `server/productContentSafety.test.ts`
35. `shared/productContentSafety.ts`

This report, plus the three pre-existing RC-010/012/013 decision records and the new RC-021/022 records, is documentation only. It makes no production configuration, commercial-policy, payment, database, email, credential, role or entitlement change.

## Recovered isolated-validation evidence

The 11 October disposable-MariaDB evidence is preserved in `ISOLATED_LAUNCH_VALIDATION_2026-10-11.md`, checkpoint `db9df034`:

- ordinary suite: **304 passed**, **77 environment-gated skipped**;
- dedicated local-only schemas: **77 / 77 passed**;
- Sidekick unit/report/stale-response tests: **16 passed**;
- authenticated synthetic Sidekick browser fixture: **23 / 23 passed**, with zero database writes, auth submissions or provider requests.

The disposable database was bound only to `127.0.0.1:3311` and used synthetic schemas. It does not verify production schema, owner sign-in, hosted Stripe Checkout, webhook delivery or live email behaviour.
