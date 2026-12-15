# Customer Audit Accessibility Release Report — 13 October 2026

## Release candidate

- **Planned public marker:** `rc-20261013-customer-audit-accessibility`
- **Status when this report was written:** source validated locally; checkpoint/publication still pending.
- **Scope:** safe customer corrections only. No production database migration or write, payment, order, refund, customer email, credential, role or provider configuration change was made.

## Corrected customer issues

1. **Routine Finder language and mapping**
   - Empty-cart wording now describes a 60-second Routine Finder for cosmetic concerns and preferences, retaining its `/quiz` CTA.
   - The quiz no longer makes age/sensitivity-based product inferences. Minimal/building preferences begin with one primary-concern product; a different secondary concern is optional; the current four-product view is only shown for an explicit full-routine preference.
2. **Skip navigation**
   - The global skip link now targets one focusable, content-only `main#main-content` per customer route. Navigation and footer are outside that landmark.
   - Browser coverage activates Skip with keyboard and requires the next Tab to remain in primary content.
3. **Utility-page consistency and claims**
   - Loyalty/Gift Card H1s use the current DM Sans-first hierarchy with a selective display italic.
   - The Gift Card page no longer asserts “never expire”; it defers exact terms to issuance.
   - Wholesale now uses policy-aligned privacy wording and describes trade terms as discussed after review.
4. **RC-020 contrast correction**
   - The settled public failure was reproduced: Wholesale’s eyebrow rendered `rgb(64, 86, 90)` on `rgb(26, 26, 24)` because a broad legacy inline-colour override changed an intended dark-hero foreground.
   - Wholesale and NÛRÊ now use explicit accessible dark-surface foregrounds outside that legacy selector. NÛRÊ’s outlined status CTA also has an accessible border/text treatment.
   - Gift-card amount buttons expose `aria-pressed`; selected and action states use the graphite/porcelain pair with a visible keyboard focus treatment.

## Measured contrast evidence

Measurements use settled local desktop pages at **1440 × 900 CSS px**, with the nearest solid rendered background. All are above the **4.5:1 normal-text** target.

| State | Foreground | Background | Ratio |
|---|---:|---:|---:|
| Wholesale hero eyebrow | rgb(213, 223, 222) | rgb(26, 26, 24) | 12.81:1 |
| Wholesale hero description | rgb(220, 229, 227) | rgb(26, 26, 24) | 13.58:1 |
| NÛRÊ hero eyebrow | rgb(213, 223, 222) | rgb(26, 26, 24) | 12.81:1 |
| NÛRÊ hero subtitle | rgb(213, 223, 222) | rgb(26, 26, 24) | 12.81:1 |
| NÛRÊ outlined CTA | rgb(243, 245, 242) | rgb(26, 26, 24) | 15.90:1 |
| Selected A$100 gift-card amount | rgb(243, 245, 242) | rgb(32, 36, 38) | 14.28:1 |
| Gift-card request action | rgb(243, 245, 242) | rgb(32, 36, 38) | 14.28:1 |

**Visual evidence:** settled screenshots were manually inspected for Wholesale, NÛRÊ and the selected A$100 state. Transient loading frames were excluded. The screenshots are delivered alongside this report from `/tmp/rc020-local-final/`.

## Validation

| Gate | Result |
|---|---|
| Focused Vitest | **3 files / 95 tests passed** |
| Full Vitest | **46 files / 336 tests passed**; **6 environment-gated files / 78 tests skipped** |
| Customer browser acceptance | **28 / 28 passed** at desktop 1440 × 1000 plus dedicated mobile skip checks; includes settled contrast, Routine Finder different-answer, utility-page, checkout-no-submit and keyboard skip coverage |
| TypeScript | `pnpm check` passed |
| Production build | `pnpm build` passed |
| Customer stylesheet guard | passed: customer stylesheet 83,258 bytes; admin stylesheet 55,132 bytes; 8 required markers |
| Diff whitespace | `git diff --check` passed |
| Isolated staging guard | keyless preflight failed closed as designed; synthetic-placeholder staging preflight reported `safe: true` with outbound email disabled |

The full test run printed expected mocked failure-path logs for webhook/outbox/email/heartbeat scenarios and three pre-existing Vitest mock-hoisting warnings; none represents a failed test. Vite retained its existing advisory warnings for chunks above 500 kB; the build completed successfully.

## Isolated staging status

- Disposable MariaDB schema: `reni_staging_forwarded_rc013`, bound to `127.0.0.1:3312` only.
- Temporary forwarded process: `https://3315-i5osxsazgysrelj6pwidk-f07bee46.sg2.manus.computer` on port `3315`.
- The process has only non-functional test placeholders, no Resend credential, no delivery allowlist and no owner/platform/heartbeat credential inheritance.
- It is **not** an end-to-end Stripe staging proof. The owner must privately supply a Stripe **test-mode** key and matching test webhook secret through the process-only private prompt before a controlled test checkout. A separate staging Resend credential and the explicit one-address allowlist remain required before any email test.

## Exact scoped changed-file inventory

- `client/index.html`
- `client/public/release.json`
- `client/src/components/Footer.tsx`
- `client/src/components/Navbar.tsx`
- `client/src/components/PageTransition.tsx`
- `client/src/hooks/useStorefrontProducts.ts`
- `client/src/pages/AboutPage.tsx`
- `client/src/pages/AccountPage.tsx`
- `client/src/pages/AdvisoryBoardPage.tsx`
- `client/src/pages/BatchTransparencyPage.tsx`
- `client/src/pages/BundlePage.tsx`
- `client/src/pages/CartPage.tsx`
- `client/src/pages/CheckoutPage.tsx`
- `client/src/pages/CompareProductsPage.tsx`
- `client/src/pages/ContactPage.tsx`
- `client/src/pages/FAQPage.tsx`
- `client/src/pages/GiftCardsPage.tsx`
- `client/src/pages/HelpPage.tsx`
- `client/src/pages/Home.tsx`
- `client/src/pages/IngredientGlossaryPage.tsx`
- `client/src/pages/JournalArticlePage.tsx`
- `client/src/pages/JournalPage.tsx`
- `client/src/pages/LayeringGuidePage.tsx`
- `client/src/pages/LoyaltyPage.tsx`
- `client/src/pages/NotFound.tsx`
- `client/src/pages/NurePage.tsx`
- `client/src/pages/OrderConfirmationPage.tsx`
- `client/src/pages/PrivacyPage.tsx`
- `client/src/pages/ProductPage.tsx`
- `client/src/pages/ProtocolMembershipPage.tsx`
- `client/src/pages/ProtocolTrackerPage.tsx`
- `client/src/pages/QuizPage.tsx`
- `client/src/pages/ReferralPage.tsx`
- `client/src/pages/ResetPasswordPage.tsx`
- `client/src/pages/ReturnsPolicyPage.tsx`
- `client/src/pages/ReturnsPortalPage.tsx`
- `client/src/pages/SciencePage.tsx`
- `client/src/pages/ShippingPage.tsx`
- `client/src/pages/ShopPage.tsx`
- `client/src/pages/StockistsPage.tsx`
- `client/src/pages/SubscriptionsPage.tsx`
- `client/src/pages/SystemPage.tsx`
- `client/src/pages/TermsOfUsePage.tsx`
- `client/src/pages/TermsPage.tsx`
- `client/src/pages/TheProtocolPage.tsx`
- `client/src/pages/TrackOrderPage.tsx`
- `client/src/pages/UnsubscribePage.tsx`
- `client/src/pages/VerifyEmailPage.tsx`
- `client/src/pages/WholesalePage.tsx`
- `client/src/pages/WishlistPage.tsx`
- `docs/MASTER_ECOMMERCE_AUDIT_STATUS_2026-10-13.md`
- `docs/RC013_ROUTINE_FINDER_IMPLEMENTATION_2026-10-13.md`
- `docs/RC20261013_CUSTOMER_AUDIT_ACCESSIBILITY_RELEASE_REPORT.md`
- `docs/STRIPE_TEST_STAGING_SECURE_ENTRY_FORM_2026-10-13.md`
- `scripts/atelier-route-acceptance.mjs`
- `scripts/staging-readiness.ts`
- `scripts/start-local-stripe-staging-private.sh`
- `scripts/start-local-stripe-staging.sh`
- `server/_core/index.ts`
- `server/customer-audit-regression.test.ts`
- `server/routineFinder.test.ts`
- `server/stagingSafety.test.ts`
- `shared/routineFinder.ts`
- `shared/stagingSafety.ts`

## Unverified / deliberately not performed

- No live purchase, Stripe test purchase, webhook delivery, order creation, fulfillment action or email delivery.
- No verification of real test-provider credentials, Stripe webhook receipt or Resend delivery.
- No claim that the public site has this marker until post-publication health and manifest propagation are checked.
