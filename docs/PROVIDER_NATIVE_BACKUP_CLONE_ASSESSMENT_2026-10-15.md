# Provider-native backup and clone assessment — 15 October 2026

## Approved scope and boundary

The owner approved **only** the protected provider-native backup and isolated restore/clone phase described in `PRODUCTION_CHECKOUT_TABLES_BACKUP_MIGRATION_PLAN_2026-10-15.md` (SHA-256 `24b76c0aa461bd46b10a7151bf7de825d7d2132110bcec700139317a9038f530`).

No production DDL, migration, backup export, snapshot, clone, restore, application deployment, payment, email, credential, role, or provider configuration change was performed in this assessment.

## Redacted target identity evidence

| Check | Actual evidence | Result |
|---|---|---|
| Deployed site identity | Public `https://renicosmetics.com/api/health` returned `status: ok` and release `rc-20261015-carrier-destination-safety` at 2026-10-15 07:07 UTC. | **YES** — public runtime is the expected Reni Cosmetics release. |
| Database binding | The managed `webdev_execute_sql` facility for this same Reni project returned `project_database_binding: bound` and a successful connected query. | **YES** — the inspected database is bound to this managed project. |
| Engine | Managed query returned TiDB Serverless `8.0.11-TiDB-v8.5.3-serverless`, MySQL 8.0-compatible, `REPEATABLE-READ`. | **YES** — target engine identified without exposing a database name, host, URL, or credentials. |
| Live-runtime-to-database cryptographic proof | The public health endpoint deliberately exposes only release/status; managed SQL is project-scoped. No safe provider control-plane correlation or database endpoint is exposed to this task. | **UNKNOWN** — project binding is evidenced, but a stronger provider-console identity proof was not available. |

## Native backup/restore capability discovery

| Required capability | Evidence | Result |
|---|---|---|
| Provider-native encrypted snapshot | The available project tools expose managed SQL and project status only. No snapshot/backup action is available. | **UNKNOWN / unavailable to this task** |
| Isolated provider-native clone/restore | No clone/restore action is exposed by the managed project tools. | **UNKNOWN / unavailable to this task** |
| PITR, recovery point, retention, encryption-at-rest, region and access restriction | No provider console, TiDB connector, provider API connector, or control-plane credential is available. | **UNKNOWN** |
| Provider backup identifier/location | No backup was started, so no identifier or location exists to record. | **NOT APPLICABLE** |

The configured connector inventory has no TiDB connector. The available local `scripts/databaseBackup.mjs` was **not used**: it explicitly refuses remote database hosts and would create an application-managed export, not the approved provider-native protected backup.

Because a protected provider-native snapshot and isolated restore cannot be initiated or verified through the available tools, work stopped **before** any export, backup, clone, restore, migration, or live mutation.

## Current redacted baseline (read-only)

At 2026-10-15 07:08 UTC, a managed read-only query reported:

- 53 tables in the bound database;
- 17 migration-ledger rows and 17 distinct recorded migration hashes;
- `orders`, `processedWebhookEvents`, and `users` present;
- `checkoutAttempts`, `commerceOutbox`, `emailDeliveryEvents`, `emailSuppressions`, `accountClaims`, and `refundOperations` absent;
- information-schema aggregate estimates of 0 `orders`, 0 `processedWebhookEvents`, and 1 `users` row.

No customer rows, password hashes, connection details, credentials, raw backup content, or secret values were selected or retained.

## Clone-only reconciliation status

| Item | Result |
|---|---|
| Protected provider-native snapshot | **NOT VERIFIED** |
| Isolated provider-native restore | **NOT VERIFIED** |
| Production restore/schema aggregate comparison | **NOT VERIFIED** |
| PITR/recovery-point/retention verification | **NOT VERIFIED** |
| Unknown ledger hash reconciliation | **NOT VERIFIED** — requires the isolated provider clone. |
| Pending migration reconciliation | **NOT VERIFIED** — no migration was run. |
| Clone-only simulated checkout/idempotency/outbox/email/admin-recovery tests | **NOT RUN** — no provider clone exists. |

A static, source-only reconciliation manifest is recorded in `CLONE_ONLY_MIGRATION_RECONCILIATION_MANIFEST_2026-10-15.json`. It is **not** evidence of a production restore or provider backup.

## Exact blocker and required provider action

An authorised operator with access to the existing managed TiDB provider console must create an encrypted snapshot or verified recovery point and restore it to an access-restricted, isolated clone in the same provider account/region. Before any application process starts against that clone, the operator must confirm that live Stripe/Resend credentials, outbound email, webhooks, schedules, stock sync, fulfilment and public networking are absent or disabled.

The operator should then provide only redacted evidence through the restricted operations channel: backup status, recovery-point time, retention, encryption/access controls, clone status, and a clone connection mechanism. Do not send connection strings, secrets, backup identifiers, raw backups, or customer data in chat or commit them to this repository.
