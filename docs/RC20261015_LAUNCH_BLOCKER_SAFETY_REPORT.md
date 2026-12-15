# RC-20261015 Launch-Blocker Safety Report

**Release candidate:** `rc-20261015-launch-blocker-safety`  
**Scope:** confirmed public customer/UI, cosmetic-copy, privacy and checkout-integrity corrections only.  
**Production data changes:** none. No production migration, order, payment, refund, email, credential, role or provider configuration action was performed.

## Implemented corrections

| Area | Confirmed issue | Correction | Preserved behaviour |
|---|---|---|---|
| Layering Guide | Texture/Wait metadata could clip at 320px. | Metadata stacks before the `sm` breakpoint. | AM/PM routine content and routes. |
| Protocol | The shop CTA was blue rather than the approved neutral Atelier control style. | Replaced the blue fill with the existing porcelain/graphite control pair. | `/shop` destination and CTA label. |
| STRESSDEFENSE directions | Public data could state an unverified `3–4 drops` dispenser amount. | Public directions, FAQ and HowTo paths normalise numeric/several-drop wording to neutral routine guidance; publication rejects it. | Product, price, availability and routine order. |
| Barrier Care journal article | The article names DERMASHIELD but could display STRESSDEFENSE as an unrelated referenced formula. | Fallback and published-row projection now map that exact article only to DERMASHIELD, without writing the production row. | Article URL, body and owner content. |
| Privacy / legacy chat | Privacy said a public AI chat existed, while the customer widget is retired. | Fallback and published policy display say that no public chat is offered; legacy chat procedures are staff-only. | The separate authorised-staff Sidekick path. |
| Empty checkout | The populated checkout view lacked a document-level heading. | Added a screen-reader-only `h1` without visual change. | Checkout fields and payment flow. |
| Complimentary gift | A locally persisted zero-price gift could retain quantity above the one-per-order cap before the next normalisation. | Eligible configured gifts are normalised to one line at quantity one; duplicate/ineligible lines are removed; cart/drawer no longer offer quantity controls; server rejects non-zero gift price and aggregated quantity other than one. | Paid lines, shipping, threshold policy, and server-owned gift inclusion. |
| Public polish | 404 Routine Finder count was stale, Science/Terms captions were faint, and the desktop PDP sticky cart used an older logo component. | Removed stale count, raised caption contrast, and used the existing approved customer wordmark treatment in the desktop sticky bar. | All URLs, page content and product media. |

## Validation performed

| Check | Result | Boundary |
|---|---:|---|
| Focused Vitest | **4 files / 125 tests passed** | Delivery config, product public-copy guard, retired-chat authorization and customer source regressions. |
| Full Vitest | **46 files / 349 tests passed; 6 files / 79 tests skipped** | Skips are environment-gated integration suites when their separate URL/database variables are absent. Expected mocked-error logs exercise failure paths; no test failed. |
| Isolated transactional lifecycle | **65 / 65 passed** | Dedicated disposable local MariaDB schema at `127.0.0.1:3307/reni_audit`; simulated payment/email/provider only. Includes duplicate/non-zero gift rejection, stock reservation, totals, webhook deduplication and refund boundary cases. The local database was stopped afterward. |
| Customer browser acceptance | **35 / 35 passed** | Local `127.0.0.1:3000`; desktop 1440×1000, the existing mobile matrix, and a dedicated 320×740 Layering Guide check. No payment, checkout submission or email. |
| TypeScript | **Passed** | `pnpm check`. |
| Production bundle | **Passed** | `pnpm build`; pre-existing Vite advisory remains for chunks above 500 kB, not a build failure. |
| Customer stylesheet guard | **Passed** | `customerStylesheetBytes=83658`, `adminStylesheetBytes=54578`, 8 required markers. |
| Diff integrity | **Passed** | `git diff --check`. |

## Redacted production readiness observations

These are read-only checks. They do **not** certify production ecommerce operations.

| Area | Confirmed status | Limitation / action required |
|---|---|---|
| Owner account | The supplied owner address has **admin / owner** role and a password credential. MFA is currently **not enabled**. | No password, hash, token or recovery link was read. Owner should enrol MFA after successful recovery/sign-in. |
| Login and recovery | Current source preserves the admin-only recovery route, short-lived purpose-bound token validation, reset-time session invalidation and no auto-login. | Production recovery/email acceptance was not retried, so this report cannot confirm current delivery. |
| Session-secret guard | Source selects `RENI_SESSION_SECRET` with fail-closed validation and refuses invalid explicitly supplied custom values. | The public health endpoint intentionally does not expose secret presence/source, so **I cannot confirm the deployed secret source or stability from public evidence**. |
| Checkout / inventory / totals | Current source canonicalises products server-side, locks stock during reservation, recomputes totals and gift eligibility server-side, and uses checkout keys plus signed webhook idempotency. The isolated lifecycle test passed. | The production schema exposes `orders`, `orderItems`, `products` and `processedWebhookEvents`, but read-only inspection confirmed **`checkoutAttempts`, `commerceOutbox`, and `emailDeliveryEvents` are absent**. A live checkout using the current checkout path cannot be certified and may fail until a reviewed production migration/backup plan adds the required tables. No production migration was run. |
| Stripe webhooks | `processedWebhookEvents` exists in production, and source tests cover duplicate-event settlement. | Hosted Stripe test-key/webhook testing remains unperformed because no separate test credentials/origin were supplied. |
| Transactional email | Source returns `false` for missing provider configuration, provider rejection or timeout and preserves fail-closed suppression checks; unit and simulated lifecycle coverage passed. | `emailDeliveryEvents` is absent in production, so event-audit/delivery status cannot be confirmed. Provider configuration and real delivery were not probed or changed. |

## Safe staging handoff

No staging process or disposable staging database remains running. The owner must use a separate, short-lived test process only after private credentials are ready:

1. Start from the process-only guide: `docs/STRIPE_TEST_STAGING_SECURE_ENTRY_FORM_2026-10-13.md`.
2. Use a fresh loopback-only `reni_staging_*` database and an exact forwarded sandbox origin/port.
3. In a private terminal, run `scripts/start-local-stripe-staging-private.sh`. It prompts without writing a `.env` file or printing values.
4. Enter only a new 32+ byte staging `RENI_SESSION_SECRET`, Stripe `sk_test_...` key and matching test webhook secret.
5. Run `pnpm exec tsx scripts/staging-readiness.ts`. Continue only if it returns `safe: true`.
6. Verify one synthetic checkout session before any test payment. A Stripe test payment requires a separate review of the exact payload.
7. For the already owner-authorised test inbox only, enable staging email only after a separate staging Resend credential is available, with the exact allowlist `ren@theskinsciencecompany.com.au`; then send one controlled transactional message and stop/tear down staging.

No production secret card should be used for those values. No real test key, webhook secret, Resend credential, checkout session, payment, order or email was used in this pass.

## Pending owner decisions

The following financial/integration policy changes remain deliberately unimplemented:

- **RC-010:** supported-country/carrier eligibility, including Sudan/AQ treatment.
- **RC-012:** exact-basket bundle rule versus multiple-set promotion handling.
- **RC-021:** gift-card expiry rule and legal review.
- **RC-022:** referral programme activation/redemption terms.

See the existing decision documents in `docs/` for their evidence and options.
