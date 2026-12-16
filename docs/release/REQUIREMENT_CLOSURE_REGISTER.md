# Requirement closure register — end of Round 4

**Baseline:** `requirements/REQUIREMENT_RECONCILIATION_BASELINE_R4-START.md`. It has 116 rows across FAQ, Routine Finder, financial, retention, handover and other requirements, each traced to its source.

This register records **every status that changed in Round 4**, with its evidence, followed by **what remains open**. Rows not listed here keep their baseline status.

## Status key
| Status | Meaning |
|---|---|
| CLOSED-VERIFIED | Implemented, with a test or recorded run that reproduces it |
| CLOSED-REHEARSED | Proven by a recorded synthetic run, not by a unit test |
| MANUS-GATE | Can only be proven on hosted Manus staging or production |
| OWNER-DECISION | Needs an owner or accountant decision; nothing is activated |
| OPEN | Not done |

## 1. Closed in Round 4
| ID | Requirement | Was | Now | Commit | Evidence |
|---|---|---|---|---|---|
| FR-18 | Cart reminders honour unsubscribe and carry a link | OPEN (defect) | CLOSED-VERIFIED | 34ef105 | `customer-communications` › "abandoned-cart stage reminders go through the marketing path…" |
| FR-22 | Reorder reminder once per order | OPEN (defect) | CLOSED-VERIFIED | 34ef105 (migration 0036) | `customer-communications` › "sends one reorder reminder per order…" |
| FR-20 | Review request only for valid orders | PARTIAL | CLOSED-VERIFIED | 00d8b06 | `customer-communications` › "asks for a review only on a paid, shipped order…" |
| R-03 | Primary concern first in every preference | OPEN (defect) | CLOSED-VERIFIED | 34ef105 | `routineFinder.test.ts` › "puts the primary concern first for every moderate combination" |
| R-10 | Customer told an email was sent only when it was | OPEN (defect) | CLOSED-VERIFIED | 34ef105 | Routine Finder toast and owner notice report the real send result |
| R-12 | Quiz add-to-cart respects confirmed availability | PARTIAL | CLOSED-VERIFIED | 34ef105 | Quiz add buttons use the product page's catalogue-confirmation gate |
| F-02 to F-07 / RENI-014-017-FAQ | FAQ editors show loading, error and Retry, never "No FAQs yet" on failure; no writes while the list is unknown | OPEN | CLOSED-VERIFIED | 34ef105 | `faq-admin-availability.test.ts` (3 tests); `AdminFAQ.tsx` and `AdminContent.tsx` unavailable states |
| F-11 | Copy does not claim "no automated replies" | PARTIAL | CLOSED-VERIFIED | 34ef105 | FAQ copy |
| RENI-022-EMPTY | Admin lists say "unavailable", never "empty" | PARTIAL | CLOSED-VERIFIED | 00d8b06 | `customer-audit-regression` › "RENI-022 admin lists never present an outage as empty" (products and customers), plus server `requireAdminData` |
| API rate limits (Round 4 §2) | Per-client and per-staff allowances; 429 recovery; forged headers refused | — | CLOSED-VERIFIED, plus MANUS-GATE for the hop count | da9d04a | `rate-limits` tests; `RATE_LIMIT_ARCHITECTURE.md` |
| CART-FIRST-CLICK | First Add to Cart works | MANUS-GATE | **Still MANUS-GATE**. Three tap-miss mechanisms were reproduced and corrected; the problem is not claimed fixed | cc02ff4 | `ADD_TO_CART_INVESTIGATION.md` |
| Phase 2 claims | Phase 2 never public; claim guard on every public write path | — | CLOSED-VERIFIED | f0d2c99, 00d8b06 | `audit-integrity` Phase 2 test; `content-workspace` claims test |
| Evidence imagery | Approval invalidated on replacement; unretouched only | — | CLOSED-VERIFIED | f0d2c99 | `content-workspace` › "persists and reloads a full product edit…" |
| FR-02 | Revenue figures agree or are labelled | PARTIAL | CLOSED-VERIFIED for dashboard vs finance report; other surfaces are labelled | 8844d63 | `FINANCIAL_RECONCILIATION.md`; dashboard net-sales test |
| Refund integrity | Declined refunds, status guards, returns, late failures | — | CLOSED-VERIFIED | 8844d63, 00d8b06 | `audit-integrity` refund tests (5) |
| Fulfilment guard | No shipping of refunded or unpaid orders | — | CLOSED-VERIFIED | 00d8b06 | `audit-integrity` › "order status cannot claim a refund…" |
| Stock ledger | Every stock movement recorded (reservation, release, refund restock) | — | CLOSED-VERIFIED | 33dc4ff | `audit-integrity` release and restock assertions; trading-day reconciliation |
| Notifications | Restart recovery, retries, providers disabled | — | CLOSED-REHEARSED | 470c51c | `PRIVACY_SETTINGS_NOTIFICATIONS_VERIFICATION.md` §3 |
| Privacy leakage | No private value on public routes | — | CLOSED-REHEARSED | 470c51c | Leak scan: 0 hits in 2,410 responses |
| Database engines | Fresh, upgrade, interrupted, backup and restore, roll-forward | — | CLOSED-REHEARSED on MariaDB, MySQL 8 and TiDB; MANUS-GATE for production | d7f117c, 18e5854 | `DATABASE_ENGINE_COMPATIBILITY.md` |
| Security | Semgrep ERROR 0; production audit 0; upload locked down | — | CLOSED-VERIFIED | 4e537e2, 00d8b06 | `SECURITY_DEPENDENCY_REVIEW.md` |
| CHECKPOINT not-done list | 100-customer rehearsal, trading day, one-person admin rehearsal, rollback drills, Codex and Manus instructions, AGENTS.md and CLAUDE.md | OPEN | CLOSED-REHEARSED (rehearsals) / CLOSED (documents) | 33dc4ff, R4-12 | `TRADING_DAY_SIMULATION.md`; root instruction files |
| Packing limit (D1 trading day) | Checkout tells the customer before payment | — | CLOSED-VERIFIED | 33dc4ff | Trading day; `deliveryConfiguration` test |
| Heartbeat body job | Job accepted in the body or the query | — | CLOSED-VERIFIED | 33dc4ff | `heartbeat-route.test.ts` |

## 2. Remaining: owner decisions (nothing activated)
See `OWNER_DECISIONS_ROUND4.md` for each of these.
- **FR-29 / A1:** flagship set packaging. **This blocks the A$1,100 order.**
- **FR-28:** A$90 per complete set (inactive).
- **FR-03:** GST and gift-card liability.
- **FR-08:** gift-card expiry default.
- **FR-10:** online gift-card purchase.
- **FR-13:** loyalty programme.
- **FR-15:** A$20 referral credit.
- **FR-16, FR-23, FR-24:** membership benefits, birthday email, post-quiz follow-ups (inert).
- **FR-27:** subscriptions.
- **F-08:** one FAQ editor contract.
- **F-13:** 2-hour cancellation promise.
- **R-11:** Routine Finder label wording.
- **CLAIMS-OWNER-ACTIONS**, assets MA-01 to MA-09, review photos.

## 3. Remaining: Manus gates (hosted only)
- `TRUST_PROXY_HOPS` and instance count; the heartbeat scheduler (FR-26)
- pnpm 10 builder; no debug collector in the published HTML
- Migration preflight and ledger reconciliation (SCHEMA-BACKUP); READ COMMITTED
- Real Stripe test-mode chain (PAYMENT-STAFF-READINESS), including A$0 and sub-A$0.50 totals and the refund webhook events
- Production `faqs` and `packaging_policy` rows (F-09)
- Real-device first-click Add to Cart (CART-FIRST-CLICK)
- Hosted Lighthouse; preview no-write (PREVIEW-NO-WRITE); B01–B07 visual checks

## 4. Remaining: open application work (not done in Round 4)
None of these blocks taking money correctly. All are recorded so they are not mistaken for done.

| ID | Item | Impact | Why not done |
|---|---|---|---|
| F-14 / SEO-SHELL / RENI-025 | `/faq`, journal and collection pages use the shared shell; unknown non-product paths return HTTP 200 (product routes are correct) | SEO quality | A server-side route-metadata extension; not commercial-critical |
| F-16 | Global FAQ table writes have no claim check (product FAQs do) | Claims risk if staff type prohibited wording | It needs the FAQ editor contract (F-08) first. **Mitigation:** check production rows per the Manus gate |
| F-15 | FAQ changes are not audit-logged or reflected in the AI context as the UI claims | Ops accuracy | Low impact |
| R-13 | Residual "personalised" wording in one toast | Copy | Owner wording (with R-11) |
| FR-04 | Export of the financial summary | Convenience | Low priority |
| FR-17, FR-19, FR-21 | Abandoned-cart consent capture, recovered marking, win-back cadence | Implemented, without dedicated tests | Covered indirectly by the communications suite |
| ANALYTICS-DEDUPE | The generic client `purchase` event can double-count in analytics (the journey path is unique) | Analytics only; money unaffected | Low |
| RENI-012-BUNDLES | Route-level bundle splitting | Performance | Measure on hosted Lighthouse first |
| RENI-023 | Action-specific error messages | UX | Proposal only |
| RENI-018/019/024, R-01/07/08/14, F-10, F-18, RC-017–020, Checkout-UX-001 | Implemented but not re-tested in Round 4 | — | Earlier-round implementations; not regressed (suites pass) |
| Sample line not shown when /cart is skipped | The order still receives the sample | Minor UX | Recorded in `TRADING_DAY_SIMULATION.md` |
