# Changed-files register — Round 4

- Cumulative vs immutable baseline `92546f2`: 186 files changed, 52727 insertions(+), 831 deletions(-)
- Round 4 (`91d9434..HEAD`): 116 files changed, 23627 insertions(+), 427 deletions(-) (before the R4-12 documentation commit)
- Status: A added, M modified, D deleted, R renamed. "Commits" lists the Round 4 steps that touched the file.
- NÛRÊ: no NÛRÊ file appears (see `FEATURE_PRESERVATION_REGISTER.md`).

## Commerce (money) (4)

| St | File | Commits |
|---|---|---|
| M | `server/commerce/checkout.ts` | R4-10 |
| M | `server/commerce/deliveryConfiguration.ts` | R4-10 |
| M | `server/commerce/refunds.ts` | R4-5,R4-10,R4-11 |
| M | `server/commerce/worker.ts` | DB |

## Server (35)

| St | File | Commits |
|---|---|---|
| M | `server/_core/index.ts` | R4-2 |
| M | `server/_core/rateLimits.ts` | R4-2,R4-8 |
| M | `server/_core/systemRouter.ts` | R4-2 |
| M | `server/admin-password-recovery.test.ts` | R4-2 |
| M | `server/ai/brandContext.ts` | R4-4 |
| M | `server/ai/proposals.ts` | R4-11 |
| M | `server/analytics/financialReport.ts` | R4-5 |
| M | `server/analytics/pseudonymise.ts` | R4-2 |
| M | `server/audit-integrity.integration.test.ts` | Production-engine,R4-4,R4-5,R4-8,R4-10,R4-11 |
| M | `server/cart/router.ts` | R4-1 |
| M | `server/content-workspace.integration.test.ts` | R4-4,R4-11 |
| M | `server/content/router.ts` | R4-1 |
| M | `server/content/workspaceRouter.ts` | R4-4,R4-8,R4-11 |
| M | `server/contextual-sidekick.test.ts` | R4-2 |
| M | `server/customer-audit-regression.test.ts` | R4-10,R4-11 |
| M | `server/customer-communications.integration.test.ts` | DB,R4-1,R4-4,R4-11 |
| M | `server/dashboard-schema-compat.integration.test.ts` | Production-engine |
| M | `server/db.ts` | Production-engine,R4-4 |
| M | `server/deliveryConfiguration.integration.test.ts` | R4-10 |
| M | `server/events/index.ts` | R4-1,R4-11 |
| M | `server/evidence-policy.test.ts` | R4-4 |
| A | `server/faq-admin-availability.test.ts` | R4-1 |
| M | `server/financial-report.integration.test.ts` | R4-5 |
| A | `server/heartbeat-route.test.ts` | R4-10 |
| M | `server/heartbeat.ts` | R4-1,R4-10,R4-11 |
| M | `server/photoReviews.ts` | R4-8,R4-11 |
| A | `server/productClaimGuard.ts` | R4-11 |
| M | `server/productContentSafety.test.ts` | R4-4,R4-10 |
| A | `server/rate-limit-architecture.test.ts` | R4-2 |
| M | `server/rate-limits.test.ts` | R4-2 |
| A | `server/request-policy.test.ts` | R4-2 |
| M | `server/returns.ts` | R4-11 |
| M | `server/routers.ts` | R4-1,R4-4,R4-5,R4-11 |
| M | `server/routineFinder.test.ts` | R4-1 |
| M | `server/stripeWebhook.ts` | R4-11 |

## Shared rules (4)

| St | File | Commits |
|---|---|---|
| M | `shared/evidencePolicy.ts` | R4-4 |
| M | `shared/productContentSafety.ts` | R4-4,R4-10 |
| M | `shared/productEditorialBaselines.ts` | R4-10 |
| M | `shared/routineFinder.ts` | R4-1 |

## Database (11)

| St | File | Commits |
|---|---|---|
| M | `drizzle/0005_tranquil_jack_power.sql` | Production-engine |
| M | `drizzle/0006_warm_unus.sql` | Production-engine |
| M | `drizzle/0010_lyrical_donald_blake.sql` | Production-engine |
| M | `drizzle/0034_commerce_outbox_delivery_state.sql` | DB |
| M | `drizzle/0035_gift_card_kind.sql` | DB |
| A | `drizzle/0036_reorder_reminder_marker.sql` | R4-1 |
| A | `drizzle/0037_refund_failed_status.sql` | R4-5 |
| A | `drizzle/meta/0036_snapshot.json` | R4-1 |
| A | `drizzle/meta/0037_snapshot.json` | R4-11 |
| M | `drizzle/meta/_journal.json` | R4-1,R4-5 |
| M | `drizzle/schema.ts` | R4-1,R4-5 |

## Storefront UI (16)

| St | File | Commits |
|---|---|---|
| M | `client/src/components/ExitIntentModal.tsx` | R4-3 |
| M | `client/src/components/FinancialSummaryPanel.tsx` | R4-5 |
| M | `client/src/components/MobileBottomNav.tsx` | R4-3 |
| M | `client/src/components/PageTransition.tsx` | R4-3 |
| M | `client/src/components/StickyCartBar.tsx` | R4-3 |
| M | `client/src/components/WriteReviewModal.tsx` | R4-8 |
| M | `client/src/data/products.ts` | R4-4 |
| M | `client/src/hooks/useDeliveryConfiguration.ts` | R4-10 |
| M | `client/src/index.css` | R4-3 |
| A | `client/src/lib/requestPolicy.ts` | R4-2 |
| M | `client/src/main.tsx` | R4-2 |
| M | `client/src/pages/CheckoutPage.tsx` | R4-2,R4-10,R4-11 |
| M | `client/src/pages/FAQPage.tsx` | R4-1 |
| M | `client/src/pages/OrderConfirmationPage.tsx` | R4-10 |
| M | `client/src/pages/ProductPage.tsx` | R4-3,R4-4,R4-10 |
| M | `client/src/pages/QuizPage.tsx` | R4-1 |

## Admin UI (5)

| St | File | Commits |
|---|---|---|
| M | `client/src/pages/admin/AdminContent.tsx` | R4-1 |
| M | `client/src/pages/admin/AdminCustomers.tsx` | R4-11 |
| M | `client/src/pages/admin/AdminFAQ.tsx` | R4-1 |
| M | `client/src/pages/admin/AdminOrders.tsx` | R4-5,R4-10 |
| M | `client/src/pages/admin/AdminProducts.tsx` | R4-11 |

## Scripts and harness (22)

| St | File | Commits |
|---|---|---|
| M | `scripts/databaseBackup.mjs` | R4-8 |
| A | `scripts/db-recovery-rehearsal.mjs` | DB |
| A | `scripts/e2e/add-to-cart-matrix.cjs` | R4-3 |
| M | `scripts/e2e/catalogue-states.cjs` | R4-3 |
| A | `scripts/e2e/privacy-leak-scan.cjs` | R4-6 |
| A | `scripts/e2e/rate-limit/admin-idle.cjs` | R4-2 |
| A | `scripts/e2e/rate-limit/amplify.cjs` | R4-2 |
| A | `scripts/e2e/rate-limit/measure.cjs` | R4-2 |
| A | `scripts/e2e/rate-limit/toast429.cjs` | R4-2 |
| A | `scripts/e2e/trading-day/.gitignore` | R4-10 |
| A | `scripts/e2e/trading-day/admin.cjs` | R4-10 |
| A | `scripts/e2e/trading-day/day.sh` | R4-10 |
| A | `scripts/e2e/trading-day/env.example.sh` | R4-10 |
| A | `scripts/e2e/trading-day/fake-stripe-preload.cjs` | R4-10 |
| A | `scripts/e2e/trading-day/fake-stripe.cjs` | R4-10 |
| A | `scripts/e2e/trading-day/journeys.cjs` | R4-10 |
| A | `scripts/e2e/trading-day/protocol-cap5.cjs` | R4-10 |
| A | `scripts/e2e/trading-day/reconcile.cjs` | R4-10 |
| A | `scripts/e2e/trading-day/server-message-fallback.cjs` | R4-10 |
| M | `scripts/migrate-dev-dbs.sh` | Production-engine |
| A | `scripts/migration-preflight.mjs` | Production-engine,R4-1 |
| M | `scripts/verify-all.sh` | Production-engine,R4-2,R4-4,R4-11 |

## Documentation (19)

| St | File | Commits |
|---|---|---|
| M | `docs/compliance/CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md` | R4-4 |
| A | `docs/compliance/OWNER_CLAIMS_APPROVAL_REGISTER.md` | R4-4 |
| A | `docs/release/ADD_TO_CART_INVESTIGATION.md` | R4-3 |
| A | `docs/release/DATABASE_ENGINE_COMPATIBILITY.md` | DB,R4-5 |
| A | `docs/release/FINANCIAL_RECONCILIATION.md` | R4-5 |
| A | `docs/release/INDEPENDENT_REVIEW_REPORT.md` | R4-11 |
| A | `docs/release/MISSING_ASSETS_AND_LIGHTHOUSE.md` | R4-9 |
| A | `docs/release/PRIVACY_SETTINGS_NOTIFICATIONS_VERIFICATION.md` | R4-6 |
| A | `docs/release/RATE_LIMIT_ARCHITECTURE.md` | R4-2 |
| A | `docs/release/RATE_LIMIT_AUDIT_CHECKLIST.md` | R4-2 |
| A | `docs/release/SECURITY_DEPENDENCY_REVIEW.md` | R4-8 |
| A | `docs/release/TRADING_DAY_SIMULATION.md` | R4-10,R4-11 |
| A | `docs/release/evidence/trading-day/admin-actions.json` | R4-10 |
| A | `docs/release/evidence/trading-day/admin-afternoon.json` | R4-10 |
| A | `docs/release/evidence/trading-day/admin-morning.json` | R4-10 |
| A | `docs/release/evidence/trading-day/finance-report.json` | R4-10 |
| A | `docs/release/evidence/trading-day/journeys-result.json` | R4-10 |
| A | `docs/release/evidence/trading-day/reconcile-result-r4-11-rerun.json` | R4-11 |
| A | `docs/release/evidence/trading-day/reconcile-result.json` | R4-10 |
