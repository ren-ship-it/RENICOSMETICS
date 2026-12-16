# MANUS-STAGING-INSTRUCTIONS — Reni Cosmetics Round 4 candidate

These steps are for **Manus staging only**. They are not a production deployment. Going to production needs separate, explicit owner approval after every gate below is recorded as PASS.

- Branch: `claude/reni-cosmetics-commercial-completion-2026-12-16`
- Frozen candidate: see `docs/release/FREEZE_MANIFEST.md`
- Baselines:
  - Manus handover base: `2d33e263`
  - Immutable baseline commit in this branch: `92546f2`
  - Round 4 start: `91d9434`

Record every result (PASS / FAIL / NOT RUN, with the date and who ran it) in a copy of the table in §9.

## 0. Ground rules
- Use a **staging** database: a provider clone or a fresh database. Never the production database.
- Stripe in **test mode** only (`sk_test_…`). Email goes to owner-controlled test inboxes only.
- NÛRÊ is a separate brand and must remain unchanged.
- Do not change the owner-decision settings listed in `docs/release/OWNER_DECISIONS_ROUND4.md` during staging. The one exception is the parcel limit, and only on staging with a note.

## 1. Builder
1. Confirm the builder uses **pnpm 10.x**, via Corepack and `packageManager: pnpm@10.34.5`. `pnpm install --frozen-lockfile` must succeed.
   - pnpm 9 or earlier ignores the security overrides in `pnpm-workspace.yaml`. Do not build with it.
2. Build with `pnpm run build`, with NODE_ENV unset or `production` during the Vite build.
3. Open the published HTML source:
   - `/__manus__/debug-collector.js` must **not** be referenced. The Vite plugin injects it only in development builds.
   - Record whether the inline Manus runtime (about 367 KB per page) is present. See the Lighthouse report.

## 2. Runtime settings and secrets (server-only)
| Name | Requirement | How to check |
|---|---|---|
| `TRUST_PROXY_HOPS` | The number of proxies in front of the app (usually 1). With 0, every customer shares one rate-limit bucket. | Sign in as admin and call `system.requestOrigin` from two different networks. The two reported client addresses must differ, and neither may be the proxy address. |
| Instance count | Rate limits are held in memory, per instance | Record the number of instances. Limits are per instance (see `RATE_LIMIT_ARCHITECTURE.md`). |
| `HEARTBEAT_SECRET` | ≥32 random characters | A request with a wrong secret returns 401. |
| `MFA_ENCRYPTION_KEY`, `REQUIRE_STAFF_MFA` | Set per the security review | Staff sign-in prompts for MFA. |
| `RENI_STRIPE_SECRET_KEY` | **Test** key on staging | The admin payment-readiness panel shows test mode. |
| `RESEND_WEBHOOK_SECRET` / email key | Test domain or owner inbox | — |
| Stripe webhook events | `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `checkout.session.async_payment_failed`, **`refund.failed`, `refund.updated`, `charge.refund.updated`** | Stripe dashboard → endpoint → events. Without the refund events, a refund that fails after succeeding is not reported. |
| Copilot product snapshot | Rebuild once after deploy: Admin → Brand context → Sync products | The stored snapshot is rebuilt with Phase 1 products only. |

## 3. Database (staging clone)
1. **Back up first**, using the provider's native backup or `scripts/databaseBackup.mjs`, and record the backup id.
2. Run `DATABASE_URL=… node scripts/migration-preflight.mjs` (read-only):
   - **BLOCKED** (exit 2): stop. Reconcile the migration ledger on the clone first, as described in `docs/PRODUCTION_CHECKOUT_TABLES_BACKUP_MIGRATION_PLAN_2026-10-15.md` and `docs/release/DATABASE_ENGINE_COMPATIBILITY.md`.
   - **OK**: run `pnpm db:migrate`. Migrations 0032–0037 are additive.
3. From an app connection, `SELECT @@transaction_isolation` must return `READ-COMMITTED`.
4. Check these data rows, which the code cannot see:
   - `packaging_policy`: record the capacity (default 4). Owner decision: the flagship set plus sample is 5 items.
   - `faqs`: no row may contain "Botox", "injectable", "clinically proven", "TGA approved" or "medical". The global FAQ table is not covered by the publication guard (register F-16).
   - Phase 2 products (LIPOVECTRIX, Eye-Lift) are not visible on `/shop`, `/product/<slug>` or in search.
   - Gift-card and referral settings match the owner decisions.

## 4. Scheduler
Configure an external scheduler to `POST /api/heartbeat` with header `x-heartbeat-secret`, and `{"job":"<name>"}` in the body or `?job=<name>` in the query:
- **Every 15 minutes:** `commerce_reconcile`, `enquiry_notifications`
- **Hourly:** `cart_recovery`
- **Daily:**
  - `cart_recovery_24h`, `cart_recovery_72h`, `low_stock_alerts`, `token_purge`, `data_retention`
  - `review_prompt_emails`, `win_back`, `reorder_reminders`, `daily_fulfilment_summary`, `sidekick_brief`
- **Weekly:** `weekly_digest`
- **Do not schedule** `birthday_emails` or `post_quiz_followup`. They are inert (registers FR-23 and FR-24) until the owner decides.

Check: each call returns 200, and a second call within the window sends nothing twice.

## 5. Stripe test mode (record each order number)
1. Single product: AU address, card `4242…`. Check the webhook → paid → confirmation email → stock ledger row.
2. Order at ≥A$250: free shipping, and the complimentary sample appears on the order.
3. Flagship protocol set: the packing notice appears and Continue is disabled (expected until the owner decides).
4. Declined card (`4000 0000 0000 0002`): no order, and the stock is returned.
5. 3-D Secure card (`4000 0027 6000 3184`): async success and async failure.
6. Gift card covering the whole order (**A$0 total**) and an order leaving **less than A$0.50**. NOT VERIFIED locally; record what Stripe returns.
7. Admin refunds: full, partial, and over-refund refused. The finance panel matches the Stripe dashboard.
8. Abandon a checkout and let it expire: the reservation is released, with a `checkout_reservation_released` ledger row.

## 6. Real-device acceptance (required; not claimed fixed)
Follow `docs/release/ADD_TO_CART_INVESTIGATION.md` §5:
- iPhone Safari and Android Chrome, first visit, cold cache
- the first tap on Add to Cart must add the item
- repeat 10 times per device

## 7. Hosted checks
1. PageSpeed / Lighthouse for home and product pages, mobile and desktop. Compare with the local figures in `MISSING_ASSETS_AND_LIGHTHOUSE.md`.
2. Rerun `scripts/e2e/privacy-leak-scan.cjs` against the staging origin with staging sentinels. Expect 0 hits.
3. Check that `/robots.txt`, `/sitemap.xml` and a 404 route return the expected status codes.

## 8. Rollback (staging rehearsal)
Follow `docs/release/DEPLOY_AND_ROLLBACK.md`. The schema is additive, so code can roll back without a schema rollback. Freeze refunds during a rollback window (see `DATABASE_ENGINE_COMPATIBILITY.md`).

## 9. Results table (copy and fill)
```
GATE                                      RESULT   DATE   BY   NOTES
1 Builder pnpm 10 frozen install
1 No debug collector in published HTML
2 TRUST_PROXY_HOPS distinct client addresses
2 Instance count recorded
2 Heartbeat secret ≥32 / 401 on wrong secret
3 Backup id recorded
3 Migration preflight OK
3 Migrations 0032–0037 applied
3 READ-COMMITTED
3 packaging_policy recorded
3 FAQ rows free of prohibited wording
3 Phase 2 not public
2 Stripe refund events subscribed
2 Copilot product snapshot re-synced
4 Scheduler configured, no duplicate sends
5.1–5.8 Stripe test mode scenarios
6 Real-device first-click Add to Cart
7 Hosted Lighthouse
7 Privacy leak scan 0 hits
8 Rollback rehearsal
```
