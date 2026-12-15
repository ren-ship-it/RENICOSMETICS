# Production checkout tables: backup and minimal-migration plan

**Status:** review-only. **No production backup, export, DDL, migration, seed, credential, or record change has been performed.**

## Decision requested

This plan is designed to restore the missing persistence required by checkout reservation, durable commerce notifications, and Resend delivery-event handling. It is **not authorised to run** until the owner approves the backup/restore evidence, migration-history reconciliation, and the exact execution window.

> Do **not** run the SQL in this document manually. The current migration ledger is divergent, so a manual fragment could create tables while leaving the Drizzle ledger and earlier dependencies unresolved.

## Timestamped read-only evidence

| Check | Result | Evidence time (UTC) |
|---|---|---|
| Production engine | TiDB Serverless `8.0.11-TiDB-v8.5.3`, MySQL 8.0 compatible; `REPEATABLE-READ`; strict SQL mode | 2026-10-15 05:36:49 |
| Existing related tables | `orders`, `users`, and `processedWebhookEvents` exist as InnoDB / `utf8mb4_unicode_ci` | 2026-10-15 05:39:10 |
| Missing operational tables | `checkoutAttempts`, `commerceOutbox`, `emailDeliveryEvents`, `emailSuppressions`, `accountClaims`, and `refundOperations` were absent from the same information-schema query | 2026-10-15 05:39:10 |
| Supporting columns from migration 0027 | `orders.refundedAmount`, `orders.restocked`, `users.mfaPendingSecret`, and `users.mfaPendingExpiresAt` were absent | 2026-10-15 05:39:10 |
| Ledger reconciliation | 32 source migration files; 17 ledger rows; 16 source hashes match; 16 source migrations pending; 1 ledger hash has no matching source file | 2026-10-15 05:37:35 |
| Current table-size metadata | `orders` and `processedWebhookEvents` report 0 rows; `users` reports 1 row. These are information-schema metadata estimates, not customer-data reads. | 2026-10-15 05:39:10 |

The runtime dependencies are real:

- `checkoutAttempts` is the server-owned reservation and idempotency record for Stripe checkout creation and settlement.
- `commerceOutbox` is the durable at-least-once notification queue. Payment settlement writes it in the same database transaction.
- `emailDeliveryEvents` stores idempotent Resend webhook events. `emailSuppressions` is a required adjacent dependency for bounce/complaint suppression.
- `processedWebhookEvents` already exists and remains the duplicate Stripe-event guard. It must not be replaced or cleared.

## Source artefacts locked for review

| File | SHA-256 |
|---|---|
| `drizzle/0027_audit_integrity.sql` | `722d29a13faf7f66b3df25047ae0c1824b0b380366edb1e3521ff09f1ba291dd` |
| `drizzle/0031_launch_operations.sql` | `11831c58a37903f6cd03865bda58894d07e429ecc32bc1bb1d84db1180c1029a` |

`0027_audit_integrity.sql` and `0031_launch_operations.sql` are **not independently runnable production instructions**: migrations `0005`–`0015` are also pending, and the ledger has one unknown hash. Their ordered effects must first be reconciled in a disposable clone.

## Proposed minimal target schema (review only)

The following records the exact source-compatible objects required for the three named tables and their mandatory email-suppression dependency. It has **no foreign keys**: all relationships are logical values/JSON snapshots, and adding speculative foreign keys would change failure behaviour.

```sql
-- Review only. Do not run directly in production.
CREATE TABLE `checkoutAttempts` (
  `id` varchar(36) NOT NULL,
  `requestHash` varchar(64) NOT NULL,
  `orderNumber` varchar(32) NOT NULL,
  `sessionId` varchar(128),
  `status` enum('reserved','paid','released') NOT NULL DEFAULT 'reserved',
  `snapshot` json NOT NULL,
  `expiresAt` timestamp NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `checkoutAttempts_id` PRIMARY KEY (`id`),
  CONSTRAINT `checkoutAttempts_orderNumber_unique` UNIQUE (`orderNumber`),
  CONSTRAINT `checkoutAttempts_sessionId_unique` UNIQUE (`sessionId`)
);

CREATE TABLE `commerceOutbox` (
  `id` varchar(100) NOT NULL,
  `kind` varchar(32) NOT NULL,
  `payload` json NOT NULL,
  `deliveredAt` timestamp,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `commerceOutbox_id` PRIMARY KEY (`id`)
);

CREATE TABLE `emailDeliveryEvents` (
  `id` varchar(128) NOT NULL,
  `messageId` varchar(128) NOT NULL,
  `eventType` varchar(48) NOT NULL,
  `recipients` json NOT NULL,
  `occurredAt` timestamp NOT NULL,
  `receivedAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `emailDeliveryEvents_id` PRIMARY KEY (`id`)
);
CREATE INDEX `delivery_received` ON `emailDeliveryEvents` (`receivedAt`);

CREATE TABLE `emailSuppressions` (
  `email` varchar(254) NOT NULL,
  `reason` enum('hard_bounce','complaint') NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `emailSuppressions_email` PRIMARY KEY (`email`)
);
```

**Indexes/constraints:** these are intentionally only the source-defined primary and unique constraints plus `delivery_received`. No additional index or foreign key is proposed without a tested query plan. The checkout and outbox code uses primary-key lookups and the existing schema source does not define secondary indexes for its status scans.

## Bounded, approval-gated runbook

### 1. Reconcile before any production write

1. In a fresh, access-restricted disposable clone, restore a provider-native snapshot of the production schema and data.
2. Record the clone's engine version, schema hash, table list, migration ledger, `SHOW CREATE TABLE` for the affected and dependency tables, and aggregate row counts. Do not put customer data, connection strings, or credentials in the record.
3. Apply the complete ordered migration chain in the clone only. Investigate every error from `0005`–`0015`, `0027`, `0028`, `0029`, `0030`, and `0031` rather than skipping it.
4. Re-run isolated checkout, webhook-idempotency, outbox, delivery-event, and admin-recovery tests against that clone. Use simulated providers only; do not create a paid session or send customer email.
5. Produce a second schema/ledger diff. The owner must approve that diff and the clone restore result before production is scheduled.

### 2. Backup and PITR acceptance criteria

Before authorising DDL, the owner/provider must demonstrate all of the following for the exact production database:

- a native encrypted snapshot exists and its provider backup identifier/location is recorded in a restricted operations record (not this repository);
- point-in-time recovery capability, region, retention period, and access owner are confirmed from the provider's current console or support record;
- a restore has completed into a fresh isolated database, and only schema hashes plus aggregate counts are compared to the pre-backup baseline;
- the restore database is destroyed after evidence is retained according to the provider's policy;
- the team records the recovery-point timestamp and planned change window.

**Current status:** provider-native backup, PITR retention, encryption-at-rest details, and a restore drill are **UNKNOWN** from this task. No claim is made that they are configured.

### 3. Production rollout, only after approval

1. Put a time-boxed change window and owner rollback contact in the operations record.
2. Take and verify the approved native backup/PITR recovery point.
3. Run the exact read-only preflight queries from the clone against production: engine/version, table presence, `SHOW CREATE TABLE`, relevant indexes, migration ledger, and aggregate counts. Abort if anything differs from the reviewed baseline.
4. Use the reviewed migration mechanism that preserves the Drizzle ledger. Do **not** hand-insert ledger hashes and do **not** run the SQL fragment above independently.
5. Run only schema checks first: required tables/columns/indexes present, `SHOW CREATE TABLE` matches reviewed DDL, and ledger state matches the reconciled plan.
6. Deploy the compatible runtime, then run non-charging checks only: public health/release manifest, an unauthenticated checkout-readiness rejection path, a signed-webhook signature-rejection path, and outbox/email-status reads with no email submission.
7. Observe logs and aggregate queue/event counts for the agreed interval. Do not enqueue, charge, refund, fulfil, or email any test customer.

### 4. Rollback

- **Before traffic reaches new persistence:** stop the rollout, return the previous application runtime, and preserve all migration logs. A DBA/provider may drop a newly created table only if the reviewed post-DDL aggregate count proves it is empty and the backup is verified.
- **After any operational row exists:** do **not** drop tables or restore over production. Return only to a runtime compatible with the new schema, retain the tables and records, and use provider PITR only under the separately approved incident process.
- No rollback path alters existing `orders`, `users`, `processedWebhookEvents`, prices, stock, entitlements, or customer records.

## Expected recovery and remaining limits

If the full migration reconciliation succeeds, the missing tables restore durable checkout reservation, order-notification outbox, and delivery-event/suppression persistence. They do **not** themselves prove Stripe test checkout, signed provider webhook delivery, Resend delivery, backup recovery, MFA, monitoring, or a live payment workflow.

Owner approval is still required for: the provider-native backup/PITR proof, clone restore proof, ledger reconciliation, production window, and execution. A separate Stripe test-mode key, webhook secret, isolated staging database/origin, and private owner-entry mechanism are still required for a real sandbox payment test.
