# Trading-day simulation, 100 synthetic journeys and one-person admin rehearsal (Round 4, R4-10)

Date: 2026-12-16. Environment: local loopback only. Synthetic data only. No production data, real payment,
real email or Manus checkpoint was used. Nothing here is hosted evidence.

## 1. What ran, and what kind of evidence it is

| Evidence kind | What it is | What it is not |
|---|---|---|
| Browser automation (Chromium) | Real clicks and taps through the production build (`dist/`, built with NODE_ENV unset) on desktop 1280x900 and iPhone 13 emulation | Not genuine iPhone Safari or Android Chrome. Real-device acceptance is still a Manus gate (R4-3) |
| Loopback payment stub | `scripts/e2e/trading-day/fake-stripe.cjs` answers the Stripe SDK calls the app makes (checkout sessions, refunds) and sends signed webhooks with a synthetic secret. A preload redirects only `api.stripe.com` to it | Not Stripe. Real Stripe test-mode behaviour (3-D Secure, card declines, A$0 and sub-A$0.50 totals, webhook retries) is a Manus/Stripe staging gate |
| Database reconciliation | Arithmetic between four independent records: the journeys, the stub's ledger, the database and the owner's finance report | Not an accountant's reconciliation, and not a Stripe payout reconciliation |
| Measured durations | Wall-clock time of each automated step | Not usability ratings. No usability rating is given anywhere in this document |

Database: `reni_sim` on MariaDB 10.11, freshly copied from `reni_dev` for each run. Phase 1 stock was set to 60 each, and the DB-only test product was removed.
Rate limits stayed on. Each journey sent its own `X-Forwarded-For` with `TRUST_PROXY_HOPS=1`, simulating separate customers behind one proxy hop.
Email providers stayed disabled. No message was sent.

Reproduce:
```
pnpm build   (NODE_ENV unset)
bash scripts/e2e/trading-day/day.sh
```
The run is deterministic: a seeded plan and loopback only. The committed copy reproduced the same totals: 159 PASS, 0 FAIL.

## 2. Results of the final run (2026-12-16 03:31–03:34 UTC)

### Admin morning (7/7)
- Signed in.
- Dashboard loaded.
- Issued an A$100 purchased gift card (1,096-day validity) and an A$300 promotional card.
- A purchased card with a 365-day expiry was refused with the Australian Consumer Law message.
- The orders page loaded.
- Total measured time: 9.7 s.

### 100 customer journeys (100/100 passed, 444 checks, 0 page errors)

| Journey | n | Phone / desktop | Passed | Median time |
|---|---|---|---|---|
| Browse (entry page → product; price and claim wording checked) | 10 | 5 / 5 | 10 | 1.5 s |
| Add to cart then abandon (half remove the item) | 12 | 7 / 5 | 12 | 2.7 s |
| Buy one product, AU | 28 | 14 / 14 | 28 | 3.9 s |
| Buy 2–3 different products, AU | 10 | 4 / 6 | 10 | 6.6 s |
| Complete Protocol set (one of each of the four) | 4 | 2 / 2 | 4 (blocked as expected, see §3) | 7.3 s |
| Over the parcel limit | 3 | 2 / 1 | 3 (2 blocked; 1 random cart had 3 items and paid) | 6.8 s |
| International (NZ, US, GB, SG, CA, JP, DE, HK, SD, FR) | 10 | 4 / 6 | 10 (SD refused: outside the Standard Parcel list) | 3.9 s |
| Cancel at provider, return, pay | 5 | 1 / 4 | 5 (same session reused, one order) | 5.6 s |
| Abandon at provider (session expires) | 4 | 2 / 2 | 4 (no order; stock released) | 3.4 s |
| Double-press Place Order | 2 | 0 / 2 | 2 (one session, one order) | 4.2 s |
| Gift card redeemed at checkout (A$100 and A$300) | 2 | 1 / 1 | 2 | 4.1 s |
| Contact enquiry | 4 | 2 / 2 | 4 (reference shown; ack email NOT sent) | 0.9 s |
| Track order (3 correct email, 3 wrong email) | 6 | 3 / 3 | 6 (wrong email reveals nothing) | 3.3 s |

Each purchase journey compared its own independently computed total with:
- the review screen
- the provider charge
- the database row

All three agreed for all 57 paid orders. The totals counted are the catalogue prices, the A$90 saving for exactly one complete set, free AU shipping at A$250 or more, A$19.95 international and gift-card credit. Paid: 57 orders, A$22,149.55 charged at the stub.

### Admin afternoon (17/17), through the real admin UI
- Advanced 5 orders to the next warehouse stage.
- Full refund (with restock) and a A$50 partial refund.
- The provider declined a A$37 refund. The UI said so ("no money was returned … balance unchanged"). A follow-up A$36 refund on the same order succeeded.
- Cancelling a paid order warned that no money had been returned yet.
- Setting "Refunded" without a refund was refused.
- All 4 enquiries were in the inbox.
- The `commerce_reconcile` scheduler job ran (outbox: 50 retrying, provider unavailable; nothing sent).
- The finance panel was visible.
- Total measured time: 41.7 s.

### End-of-day reconciliation (35/35)
- Journeys ↔ DB:
  - one order per paid journey, and no orphan orders
  - order total = provider charge = independent expectation, for every order
  - subtotal + shipping = total + gift card + store credit, for every order
  - line values minus the bundle saving = stored subtotal
  - the complimentary sample line is present exactly when the spend qualifies
- Provider ↔ DB:
  - completed sessions = orders (57)
  - charged A$22,149.55 = sum of order totals
  - the 4 expired sessions produced no order
  - checkout attempts: 57 paid, 4 released, 0 left reserved
  - each double-press produced one session
- Stock: for each product, 60 + movement ledger = on hand = 60 − units sold + units restocked by refund. These four checks passed only after fix D4 below.
- Gift cards: A$365 redeemed on orders = A$365 fall in card balances.
- Refunds:
  - succeeded card refunds A$396 in the DB = A$396 succeeded at the provider
  - the declined refund is recorded as failed and not counted
  - per-order refunded amounts match their refund records
  - each admin action is reflected exactly
- Notifications: 57 `order_paid`, 3 `refund` and 1 `order_cancelled` queued; none delivered (no real email).
- Owner's finance report (`finance.report`): 57 orders; gross A$22,514.55; card A$22,149.55; gift card A$365; card refunds A$396; bundle discounts A$0 (see §3); integrity counters all 0.

## 3. Defects found by the simulation and fixed (all retested)

| # | Found by | Defect | Fix | Test |
|---|---|---|---|---|
| D1 | Protocol-set and over-capacity journeys | An order over the parcel limit (4 items, counting the complimentary sample) failed only at Place Order, with "Payment could not be initiated. Please try again." Retrying could never work, and the server's real reason was hidden | The checkout details step now warns before details are entered and disables Continue and Place Order. The item count mirrors the server and includes the sample whenever the spend qualifies, even if the cart page was skipped. The public config exposes only `parcelLimit` (item limit), never weights. The checkout error now shows the server's customer-safe reason for PRECONDITION_FAILED or CONFLICT | `deliveryConfiguration.integration` (parcelLimit public, no weights); journeys; `server-message-fallback.cjs` (client check bypassed → server reason shown) |
| D2 | Browse journey #8 | The live NEUROVÉCTRIX Core FAQ asked "Is NEUROVÉCTRIX Core a topical alternative to Botox?" This names a prescription medicine in cosmetic marketing. FAQ questions were not covered by the claims guard | Reworded to "Is NEUROVÉCTRIX Core a medical treatment?" with the same answer in cosmetic wording. `assertProductContentSafeForPublication` now applies the prohibited-claim check to FAQ questions and answers, directions and suitability | `productContentSafety.test` (baselines clean, page has no "Botox", publication refused) |
| D3 | Admin rehearsal | Present in the immutable baseline. In Orders, the Full Refund confirmation rendered beneath the open order dialog. It was inert and could not be pressed, and a click at its button passed through to "Release to Pick Queue" and changed the order status | Replaced with a Radix AlertDialog that layers above the order dialog | Admin rehearsal (full refund now succeeds; no stray status change) |
| D4 | Stock reconciliation | Releasing an expired checkout reservation, and restocking on a full refund, changed on-hand stock without a movement record. The stock ledger did not add up to on-hand stock | Both now write a `stockAdjustments` row: `checkout_reservation_released` or `refund_restock` | `audit-integrity` (ledger rows on release and restock) |
| D5 | Scheduler call in the rehearsal | `POST /api/heartbeat` with `{"job": …}` in the body was rejected ("Missing job parameter"). The route sits before the app-wide JSON parser, so only `?job=` worked | A small JSON parser on that route only; the secret is still required | `heartbeat-route.test` (fails without the fix) |
| D6 | Purchase journeys | The order confirmation said "Standard delivery takes 2-5 business days", contradicting the configured "2–6 business days" | The confirmation now uses the owner's delivery settings (dispatch days and domestic and international estimates) | Journeys |

One test assertion was strengthened, not weakened. `customer-audit-regression` now expects `disabled={!tosAccepted || !shippingReady || needsPackingAssessment}`.

## 4. Findings that need an owner or Manus decision (not changed)

- **Flagship set cannot be bought under the default packaging setting (revenue).**
  - One set is 4 serums plus the complimentary sample: 5 items, over the default 4-item parcel limit with `unavailable_quote`. All 4 protocol-set journeys were refused (now with a clear message), and bundle discounts in the day's report are A$0.
  - With the limit set to 5 (simulation DB only, then restored to 4), the set sold correctly: A$1,190 − A$90 = A$1,100, sample included, free shipping. Review, provider, database and expectation all agreed.
  - Options:
    - raise the parcel limit to 5 after a physical pack test
    - switch over-capacity handling to multiple parcels
    - do not count the sample toward the parcel limit
  - Owner decision; not activated.
- **Gift card covering the whole order, or leaving under A$0.50.**
  - The app sends a A$0.00 (or sub-minimum) Stripe Checkout session and expects `no_payment_required` for A$0.
  - Real Stripe behaviour for these amounts is NOT VERIFIED.
  - Test both in Stripe test mode on Manus staging before gift cards are sold.
- **Complimentary sample on the checkout summary.** The sample line is added in the browser only on the cart page. A customer who goes from the cart drawer straight to checkout does not see it listed, although the server adds it to the order. Minor; not changed.
- **Production product FAQ content.** If the owner has published edited product FAQs in Content Workspace, check them for "Botox" or injectable comparisons. The new publication guard blocks future saves, but stored rows are not rewritten. NOT VERIFIED (no production access).
- **Sudan.** Refused today because SD is outside the Australia Post Standard Parcel allowlist. The separate editable exclusion stays inactive, as instructed.

## 5. Files
- Harness: `scripts/e2e/trading-day/` (`day.sh`, `env.example.sh` with synthetic placeholders only, `journeys.cjs`, `admin.cjs`, `reconcile.cjs`, `fake-stripe.cjs`, `fake-stripe-preload.cjs`, `protocol-cap5.cjs`, `server-message-fallback.cjs`)
- Evidence from the final run: `docs/release/evidence/trading-day/` (`journeys-result.json`, `admin-morning.json`, `admin-afternoon.json`, `admin-actions.json`, `reconcile-result.json`, `finance-report.json`). Every email address in these files is synthetic (`@sim.example.test`, `@example.test`).

## R4-11 rerun (after the independent-review fixes)
- Run: 2026-12-16, 03:55–03:58 UTC, on a fresh production build including the R4-11 changes. The Stripe-refund webhook alert (#6) was added after this build; it is covered by the integration suite.
- Result: **159 PASS, 0 FAIL**, unchanged:
  - admin morning
  - 100 journeys, 57 paid, A$22,149.55
  - admin afternoon: fulfilment of paid orders still works; the new closed-order and paid-only guards did not block any legitimate step
  - reconciliation 35/35
- Evidence: `evidence/trading-day/reconcile-result-r4-11-rerun.json`.
