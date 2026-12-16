# Database engine compatibility and recovery evidence

Date: 2026-12-16. Disposable local databases with synthetic rows only. Production was not accessed.

## Engines tested

| Engine | How it was run | Role |
|---|---|---|
| TiDB 8.5.3 (`pingcap/tidb:v8.5.3`, unistore, single node) | Docker on loopback | Exact version recorded for production in `PRODUCTION_CHECKOUT_TABLES_BACKUP_MIGRATION_PLAN_2026-10-15.md` (TiDB Serverless `8.0.11-TiDB-v8.5.3`). Same SQL layer; not the Serverless storage tier. |
| TiDB 7.5.1 | Docker on loopback | Earlier LTS, for comparison only |
| MySQL 8.0.46 | Docker on loopback | Generic MySQL 8.0 |
| MariaDB 10.11.14 | Local process | Development engine used in Rounds 1–3 |

The local TiDB uses the default `sql_mode` (`ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,…`) and `REPEATABLE-READ`, matching the recorded production values. A local TiDB container is **not** proof of TiDB Serverless behaviour (resource limits, connection limits, TLS, latency). That remains a Manus gate.

## Findings and changes

| # | Finding | Engines | Evidence | Change |
|---|---|---|---|---|
| D1 | Migrations 0005, 0006 and 0010 (all in the original Manus baseline) use `DEFAULT ('…')` on JSON and TEXT columns. TiDB 8.5.3 rejects the syntax, so a fresh install stopped at 0005. The October production ledger records 0005–0015 as pending, which fits this. | TiDB 7.5, TiDB 8.5.3 | `dbtools/replay.py` replay: 4 failures before, 0 after | 0005: `DEFAULT (JSON_ARRAY())`, which means the same. 0006 / 0010: no default on two TEXT columns. 0010's column becomes `varchar(2048) DEFAULT ''` in 0011; 0006's column is never inserted by the application. |
| D2 | **Money defect.** Two concurrent Stripe refunds for one order both reached Stripe. Only one was recorded locally. | TiDB only | `audit-integrity › caps concurrent refund intents`: failed on TiDB (2 provider calls) before the change, passed 3/3 after; passes on MariaDB either way. The previous candidate 350f3a1 also fails it on TiDB. | `server/db.ts`: every pool connection runs `SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED`. Cause: under REPEATABLE READ, TiDB serves plain reads after `SELECT … FOR UPDATE` from the snapshot taken at BEGIN, so the refund that won the lock was invisible to the one that waited. |
| D3 | Production ledger hazard. Drizzle applies a migration only if its timestamp is newer than the newest ledger row; it never compares hashes. With the October ledger (0005–0015 pending, later ones applied, one unknown hash), `drizzle-kit migrate` would **silently skip 0005–0015**. | All | `scripts/migration-preflight.mjs` on a simulated October ledger: BLOCKED, 11 to skip, 1 unknown hash | New read-only preflight. Exit code 2 blocks the deploy. The reconciliation itself is an owner-approved production task (see MANUS-STAGING-INSTRUCTIONS). |
| D4 | TiDB DDL is not transactional, so a deploy interrupted inside 0034 could not be re-run ("duplicate column"). | TiDB (and MariaDB) | Rehearsal step 5 | 0034 and 0035 use `ADD COLUMN IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`. Not yet applied in production. |
| D5 | MySQL 8.0 rejects `ADD COLUMN IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` (baseline migrations 0025 and 0026, and later 0034, 0035 and 0036; 0037 uses a plain MODIFY COLUMN and is portable). | MySQL 8.0 only | Replay: 6 failures (0025/0026) | None. MySQL 8.0 is not the production engine; TiDB and MariaDB accept the clause. **Do not deploy to stock MySQL 8.0** without rewriting these statements. |
| D6 | Test harness: the audit suite injects faults with triggers, which TiDB does not support. | TiDB | Whole file failed in setup | Test-only. Triggers are kept on MariaDB/MySQL; on TiDB the table is renamed for the duration. Assertions are unchanged. |
| D7 | TiDB rounds fractional seconds when storing `timestamp(0)`; MariaDB truncates. A dashboard fixture row stamped "now" could fall after the report's own "now". | TiDB | Reproduced deterministically when the fixture column was already dropped | Test fixture dated one second earlier. Production effect: an order placed in the last half-second can be left out of a live report until the next refresh. |
| D8 | Outbox rows delivered by pre-0034 code during a rollback window keep `status='pending'`. They are never re-sent, because `deliveredAt` is checked, but they would trip the stale-outbox launch check. | All | Rehearsal step 6 and comms test | The drain marks them delivered first. |

## Full suite results by engine (`scripts/verify-all.sh`, `DB_PORT=…`)

| Engine | Result |
|---|---|
| MariaDB 10.11 | 66/66 files passed |
| TiDB 8.5.3 | 66/66 files passed after D1, D2, D6, D7 (before: 2 files failed) |

## Recovery rehearsal (`scripts/db-recovery-rehearsal.mjs`), 11/11 on TiDB 8.5.3 and on MariaDB 10.11

1. The baseline schema (migrations up to 0033, the Round 2 / handover candidate) installs, and all 63 tables are seeded with 1,557 synthetic rows. Key money, stock and email tables are non-empty.
2. Backup (mysqldump) then restore into a new database: per-table checksums are identical across 63 tables, and the ledger is carried. On TiDB, `--single-transaction` is not usable (savepoint error). Production TiDB backups must use the provider snapshot / PITR or Dumpling.
3. Upgrade to the current chain: every pre-existing column value is unchanged (63 tables). The 0034 backfill marks only previously delivered rows as delivered. 0035 classifies every existing gift card as `unspecified` and changes no balance or expiry.
4. Interrupted 0034 (first DDL applied, ledger not written) completes on re-run and matches the clean upgrade.
5. Rollback window, then roll-forward: the preflight reports OK and nothing is skipped.

## Code rollback

The previous candidate's own audit suite (350f3a1) was run against a database migrated to the current chain:

- **MariaDB:** 67/67.
- **TiDB:** 66/69. Two failures are tests of features 350f3a1 does not have. The third is D2, the double-refund defect, which the old code still has on TiDB.

**Rolling back code to 350f3a1 or earlier is schema-safe but brings back D2.** Freeze refunds during any rollback window.

## Manus gates that remain

- Run `node scripts/migration-preflight.mjs` read-only against the production database and record the output. Do not deploy on BLOCKED.
- Ledger reconciliation on a provider clone, with owner approval (per the October plan).
- Confirm the session isolation change takes effect on TiDB Serverless:
  `SELECT @@transaction_isolation` from an app connection should return `READ-COMMITTED`.
- Run the concurrent-refund check against a Serverless staging clone.
