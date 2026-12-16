# Deploy and rollback — Round 4 candidate

**Production deployment requires separate, explicit owner approval.** Before that approval, every gate in `MANUS-STAGING-INSTRUCTIONS.md` must be recorded as PASS on staging. These steps describe what Manus does after the approval. Development did not perform them.

## Deploy (after approval)
1. **Freeze refunds and admin edits** for the deploy window, about 15 minutes. Announce it to staff.
2. **Back up** the production database with the provider's native backup and record the backup id. Also run `scripts/databaseBackup.mjs` for an application-level archive. The archive is encrypted with AES-256-GCM and the tag length is pinned.
3. **Run the preflight** (read-only): `DATABASE_URL=<prod> node scripts/migration-preflight.mjs --json > preflight.json`.
   - Exit 2 (BLOCKED): **stop**. Reconcile the ledger on a clone first (`docs/PRODUCTION_CHECKOUT_TABLES_BACKUP_MIGRATION_PLAN_2026-10-15.md`).
   - Exit 0: continue.
4. **Migrate**: `pnpm db:migrate`. Migrations 0032–0037 are additive (new columns, tables, an enum append and indexes). No column is dropped or rewritten.
5. **Deploy the code**: build with pnpm 10 and a frozen lockfile, then publish through Manus.
6. **Smoke test**, within 10 minutes:
   - `/api/health` returns 200
   - home, shop and product pages load
   - a test-mode checkout reaches Stripe (use a test key on a preview if possible; otherwise check only that the checkout session is created, then cancel it)
   - admin sign-in with MFA works
   - one manual heartbeat `commerce_reconcile` call returns 200
   - Admin → Brand context → **Sync products** (rebuilds the copilot snapshot with Phase 1 products only)
7. **Unfreeze.** Watch the admin integrity counters and the outbox for 24 hours.

## Rollback
| Situation | Action |
|---|---|
| Code defect, schema fine | Republish the previous Manus version. The schema is additive, so the older code runs on the migrated schema; this was rehearsed against the 350f3a1 audit suite. **Freeze refunds during the rollback window.** Code before this round has the double-refund defect on TiDB (D2 in `DATABASE_ENGINE_COMPATIBILITY.md`). |
| Migration failed part-way | Migrations 0034–0037 are safe to re-run (`IF NOT EXISTS`; 0037 re-applies the same enum definition). Re-run `pnpm db:migrate` after fixing the cause. Do not hand-edit `__drizzle_migrations`. |
| Data damaged | Restore from the step 2 backup to a **new** database. Compare the order, refund and gift-card tables, then switch `DATABASE_URL`. Orders taken since the backup must be re-entered from Stripe. |
| Outbox rows from a rollback window | They are handled automatically: rows delivered by older code are marked delivered first, not resent (D8). |

Recovery evidence:
- `scripts/db-recovery-rehearsal.mjs`: 11/11 on TiDB 8.5.3 and MariaDB 10.11
- `docs/release/PRIVACY_SETTINGS_NOTIFICATIONS_VERIFICATION.md` §3: outbox recovery after a process kill

## After deploy (first week)
- Daily: the admin finance panel integrity warnings are 0, and the outbox has no stale rows.
- Real-device first-click Add to Cart acceptance, if it was not done on staging.
- Hosted PageSpeed rerun.
