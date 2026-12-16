# Independent review — Round 4 (R4-11)

## Method
- **Reviewer:** a separate agent with a fresh context. It did not see the development conversation, the reports or the claims made in them, and was given only the repository and the commit range `91d9434..33dc4ff`.
- **Mode:** read-only. The reviewer was asked for material defects only, each with file:line, a failure scenario, severity and confidence.
- **Result:** 11 findings, plus one schema note.
- **Triage:** every finding that could lose money, mislead staff about money, publish prohibited claims, or ship goods incorrectly was fixed. Each fix has a test that fails without it. The remaining findings are configuration gates or minor; they are recorded below with the reason.

## Findings and outcomes
| # | Finding (reviewer's severity) | Outcome | Evidence |
|---|---|---|---|
| 1 | A return whose card refund is declined can never be refunded: fixed key `return:<id>` plus a UNIQUE `returnId` (major) | **Fixed.** The declined operation gives up its return link. A new attempt for the same return gets its own key (`return:<id>:<n>`), while a live attempt keeps its key, so it stays idempotent. Legacy failed rows are released. | `audit-integrity` › "a declined card refund for a return is reported to staff and the return can be refunded again" |
| 2 | A refund the reconciler finds declined is recorded silently (major) | **Fixed.** On decline, an order timeline note and a high-severity operations alert naming the order are written in one transaction, at most once. | same test (timeline and alert assertions) |
| 3 | The claim guard covers only `products.create` and `products.update`; bulk import and AI-draft approval bypass it (major) | **Fixed.** The guard moved to `server/productClaimGuard.ts` and is applied to bulk import (phase 1 rows) and to AI `product_update` drafts at review, before approval. | `audit-integrity` › "keeps Phase 2 records out of public product APIs…" (bulk import and AI draft assertions) |
| 4 | The content workspace can publish claims (title, body, sections, hero, SEO, captions) and Phase 2 product content (major) | **Fixed.** Home and product surfaces are scanned in full before publishing. Product content publishes only for a phase 1 product, and `publicSurface` never serves content for a non-public product. Policy pages are not scanned, because legal text legitimately uses words such as "treatment of". | `content-workspace` › "refuses prohibited claims anywhere on a marketing surface…" |
| 5 | Status changes can ship refunded, cancelled or unpaid orders, including bulk shipping (major, existed before this round) | **Fixed.** A fully refunded order is closed. Fulfilment statuses (processing through delivered) need `paymentStatus = paid`, for single changes and bulk shipping alike. Bulk shipping reports skipped orders. A cancelled but paid order can still be reopened. | `audit-integrity` › "order status cannot claim a refund that did not happen…" (closed-order and unpaid assertions) |
| 6 | A card refund that fails after succeeding is not handled (major, plausible, existed before) | **Fixed (alerting).** `refund.failed`, `refund.updated` and `charge.refund.updated` webhooks raise one critical alert and an order note. Figures are **not** reversed automatically; the correction is a staff decision. **Manus gate:** subscribe these events on the Stripe endpoint. | `audit-integrity` › "a refund Stripe later reports as failed raises one critical alert and an order note" |
| 7 | Review photo upload is still open although the feature is off; no ownership check; pending photos are public (minor/major) | **Fixed.** Upload is refused unless `REVIEW_PHOTOS_ENABLED=true` (off by default; owner decision C5). `getByReview` returns photos only for approved reviews. The ownership model is left for when the owner re-enables the feature. | `audit-integrity` › "review photo upload…" |
| 8 | `TRUST_PROXY_HOPS` defaults to 0, so one bucket is shared behind the proxy (major, config-dependent) | **Not changed: Manus gate.** It is already a gate, and a production start-up warning exists. Failing start-up would risk an outage on a missing variable. | `MANUS-STAGING-INSTRUCTIONS.md` §2 |
| 9 | Back-in-stock waitlist accepts Phase 2 slugs and emails "Shop now" for them (minor) | **Fixed.** Sign-up only for public products. The restock event and the manual notify skip non-phase-1 products. | `audit-integrity` › Phase 2 test (waitlist assertions) |
| 10 | The copilot product snapshot is not rebuilt on deploy (minor, plausible) | **Not changed: deploy step.** Admin → Brand context → Sync products after deploy. Each sync writes a history row, so it is not run on every start. | `DEPLOY_AND_ROLLBACK.md` step 6 |
| 11 | "Checkout expired. Contact support…" keeps the same attempt key, so Pay repeats the error (minor) | **Fixed (client).** Both expiry messages start a new attempt. The server still keeps an unresolved reservation for reconciliation, by design. | `customer-audit-regression` › "Checkout expiry recovery" |
| — | Schema note: no `drizzle/meta/0037_snapshot.json` | **Fixed.** The snapshot was added; `drizzle-kit generate` reports "No schema changes". | — |

## Areas the reviewer found sound
- Release and restock ledger rows
- Failed-refund maths in `processRefund`
- Finance report balances (no personal data)
- Migration 0037
- `publicConfig` (no weights exposed)
- Heartbeat authentication order
- Checkout parcel gating (the server stays authoritative)
- AdminOrders refund dialog
- The claim guard logic, including the block on moving a product from phase 2 to 1

Test integrity: nothing weakened or skipped. One expectation was corrected, the Routine Finder one, which encoded a defect.

## Retest after the fixes
- MariaDB 10.11: 70 files, 566 tests passed. TiDB 8.5: 70 files, 566 tests passed. TSC OK. (This includes the review-request check below.)
- Also fixed from the requirement register: review requests are sent only for orders still paid (FR-20); admin Products and Customers show "unavailable" with Retry on a load failure, never "No products yet" (RENI-022).
- Trading day rerun on a fresh production build: see `TRADING_DAY_SIMULATION.md` §R4-11 rerun.
