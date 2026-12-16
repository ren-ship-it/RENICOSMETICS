# Financial integrity and reconciliation (Round 4, R4-5)

Synthetic data only, on local loopback databases: TiDB 8.5.3 (the production engine) and MariaDB. No production records, no real payments and no Stripe account were accessed. Accounting treatment (GST registration, gift-card liability and breakage, refund timing) is **not decided here**. Those are questions for the owner's accountant, and the reports say so on screen.

## 1. Where every admin money figure comes from

| Screen / figure | Source (code) | Definition | Reconciled by |
|---|---|---|---|
| Overview "Net order sales · AUD" | `getDashboardStats` → `dashboardNetSalesExpression` (`server/db.ts`) | All time. For confirmed orders (paymentStatus paid or refunded): total + gift card + store credit − recorded refunds, per order, floor 0. Label: "includes credit, less recorded refunds". | Test: equals the financial report's gross sales − "refunded to date" on the same orders, to the cent (2,400 synthetic orders) |
| Overview revenue chart | `getRevenueByDay` | Same expression, by UTC day | Existing test "groups sales by calendar day, includes credit and subtracts refunds" |
| Orders page "paid revenue" | `AdminOrders.tsx` | Card total of loaded orders with paymentStatus paid, for the loaded list only (the label says so) | Display aid only; not a report |
| Top products | `getTopProducts` | Units and line totals on orders with paymentStatus paid (fully refunded orders excluded) | Display aid; the financial report's product table is authoritative |
| Financial summary panel | `getFinancialReport` (`server/analytics/financialReport.ts`) | Gross, bundle discounts, shipping, paid by card / gift card / store credit, card and store-credit refunds by date recorded, net card receipts, GST estimate (1/11), not-counted pending/failed, integrity checks | Independent calculation over 2,400 seeded orders and 6 date ranges (`financial-report.integration.test.ts`) |
| **New:** "Balances customers can still spend" | `getOutstandingBalances` | As at now, using the checkout rules: gift cards active, unexpired and above zero (split purchased / promotional / type not recorded); expired cards that still hold a balance; store credit per customer (unexpired ledger, never below zero); loyalty points (no cash value; redemption is not offered); referral codes issued / used / rewards sent (issuance paused) | Independent calculation over 300 gift cards, 400 credit entries and 300 points entries |

## 2. Scenarios tested on TiDB and MariaDB

| Scenario | Result | Test |
|---|---|---|
| Two buyers for the last unit at once | One checkout only | `allows only one concurrent checkout for the last unit` |
| Duplicate and concurrent payment webhooks | Settled once | `settles duplicate and concurrent events exactly once` |
| Completed checkout, funds not yet received (delayed confirmation) | No order; stock and gift credit stay reserved; the reconciler does not release them | **New** `delayed confirmation…` |
| Delayed funds arrive (event delivered twice) | One order, with the gift card recorded | same |
| Delayed funds fail (event delivered twice) | Stock released once | same |
| Contradictory late success after release | Refused with "manual reconciliation required"; the webhook answers 503 so it stays visible; no order on released stock | same |
| Checkout expired | Stock and gift credit released exactly once | existing |
| Gift credit reserved | Reserved once; Stripe prices never negative | existing |
| Partial refund, repeated; then the remainder | Partial stays partial; idempotent; remainder only | existing |
| Concurrent refund requests | Capped at the refundable balance | existing |
| **Refund declined by the provider** | **Defect found and fixed** (section 3) | **New** `a refund the provider declines…` |
| Store-credit refund for an already settled return | No duplicate credit | existing |
| Admin sets status "Refunded" with no refund | **Now refused** (section 3) | **New** `order status cannot claim a refund…` |
| Admin cancels a paid order | Allowed. Admin is told that no money has been returned yet. Refunding then marks it refunded. | same |
| Financial report vs independent calculation | Equal for every figure and range | existing, plus the new dashboard and balances checks |
| Duplicated payment ID / value mismatch | Shown as integrity warnings | existing |

## 3. Defects found and fixed this round

1. **A refund declined by Stripe blocked every later refund of that order.** The refund intent stayed "pending" for ever. It reserved its amount against the refundable balance and the card allocation, so neither a card nor a store-credit refund could be issued again. The reconciler also retried it on every run and reported failure every time.
   - Fix: a new `failed` status (migration `0037_refund_failed_status.sql`, an enum append that is repeatable on TiDB and MariaDB). A provider-declined refund is recorded as failed with its Stripe refund ID kept. It no longer reserves value and is not retried.
   - The admin sees: "The provider declined this refund, so no money was returned…". The admin page starts a new request key after a decline.
   - The financial report already counts only succeeded refunds.
2. **The order status could be set to "Refunded" by hand without any money moving.** The status is now set only by the refund process.
3. **Cancelling a paid order looked complete.** It now warns that the refund is still to be issued. The customer cancellation email already says that any refund is confirmed separately.

## 4. Bundle (A$90 per set): still inactive

- The live rule is still the released `exact-one-set`. `per-complete-set` is implemented and tested but not active. Changing it needs the owner-only `bundle_policy` setting, which is audit-logged.
- `bundle-policy.test.ts` covers:
  - one set, two sets, an incomplete second set, a partial protocol
  - mixed quantities across duplicate lines, a gift in the basket, non-positive quantities
  - stacking with shipping and gift-card credit; GST at 1/11
  - full and partial refunds bounded by the amount charged
  - an unknown saved value falls back to the released rule
  - the released rule is unchanged for every case
- Integration test: the server applies only the owner setting, never the client's figure, with gift-card credit.
- **Known finding, still open (owner decision):** under the default packaging limit of 4 items, a single four-product set plus the complimentary gift is refused with "multi-parcel packing assessment". A launch-readiness item reports it. Either owner option (capacity 5, or multiple parcels) makes the set purchasable. Neither was activated.

## 5. Not verified (and why)

| Item | Status | What closes it |
|---|---|---|
| Stripe payouts and settlements vs "Net card receipts" | NOT VERIFIED: no Stripe account access. Stripe fees are not recorded in the app. | Owner or accountant: compare the period's Net card receipts with the Stripe balance report (gross charges − refunds), then account for fees separately |
| Production order, refund and gift-card ledgers | NOT VERIFIED: production was not accessed | Manus staging: run the financial summary for a closed month and check that the integrity warnings show 0; run `scripts/migration-preflight.mjs` before deploy (0037 will apply) |
| GST registration and treatment; gift-card breakage; liability recognition | Not decided. Accountant decision | Owner question list |
| Store-credit expiry ordering | No code issues expiring store credit today. If expiring credit is ever introduced, the balance rule (sum of unexpired entries) would need first-in-first-out allocation. | Revisit only if expiring credit is introduced |
