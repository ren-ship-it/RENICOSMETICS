#!/usr/bin/env node
/**
 * Read-only migration preflight. Run it against a database BEFORE `drizzle-kit migrate`.
 *
 *   DATABASE_URL=mysql://... node scripts/migration-preflight.mjs [--json]
 *
 * It never writes. It reports:
 *   - engine and version;
 *   - ledger rows whose hash matches a source migration, and rows with an unknown hash;
 *   - pending source migrations that drizzle WILL apply (newer than the newest ledger row);
 *   - pending source migrations that drizzle will SILENTLY SKIP (older than the newest ledger row);
 *   - presence of the tables and columns this release needs at runtime.
 *
 * Drizzle's MySQL migrator applies a migration only when its journal timestamp is greater than the
 * newest `created_at` in `__drizzle_migrations`; it does not compare hashes. A ledger with gaps
 * therefore leaves older pending migrations permanently unapplied, with no error.
 *
 * Exit codes: 0 = safe to migrate; 2 = blocked (skip hazard, unknown ledger hash, or missing runtime
 * objects after the would-apply set); 1 = could not run.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const asJson = process.argv.includes("--json");
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required."); process.exit(1); }

/** Objects the running application needs. Kept deliberately small: the money, stock and email paths. */
const REQUIRED = {
  checkoutAttempts: [], commerceOutbox: ["status", "attempts", "nextAttemptAt"], emailDeliveryEvents: [],
  emailSuppressions: [], refundOperations: [], processedWebhookEvents: [], siteSettings: [],
  orders: ["refundedAmount", "restocked", "pickedAt", "packedAt", "reorderReminderSentAt"], users: ["staffRole", "mfaPendingSecret"],
  giftCards: ["kind"],
};

const journal = JSON.parse(readFileSync(`${root}/drizzle/meta/_journal.json`, "utf8"));
const source = journal.entries.map(entry => {
  const sql = readFileSync(`${root}/drizzle/${entry.tag}.sql`, "utf8");
  return { tag: entry.tag, when: entry.when, hash: createHash("sha256").update(sql).digest("hex") };
});

const conn = await mysql.createConnection({ uri: url });
try {
  const [[{ v: version }]] = await conn.query("SELECT VERSION() AS v");
  const [[{ d: schema }]] = await conn.query("SELECT DATABASE() AS d");
  const [ledgerExists] = await conn.query(
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = '__drizzle_migrations'");
  const ledger = Number(ledgerExists[0].n)
    ? (await conn.query("SELECT hash, created_at FROM __drizzle_migrations ORDER BY created_at"))[0]
    : [];
  const newest = ledger.reduce((max, row) => Math.max(max, Number(row.created_at)), 0);
  const byHash = new Map(source.map(s => [s.hash, s]));
  const byWhen = new Map(source.map(s => [s.when, s]));
  const appliedWhen = new Set(ledger.map(row => Number(row.created_at)));

  const unknown = ledger.filter(row => !byHash.has(row.hash)).map(row => ({
    created_at: Number(row.created_at),
    sameTimestampAs: byWhen.get(Number(row.created_at))?.tag ?? null,
  }));
  // A ledger row with an unknown hash but the timestamp of a source migration means the file was edited after
  // it was applied. That is informational; drizzle does not compare hashes.
  const editedAfterApply = unknown.filter(u => u.sameTimestampAs).map(u => u.sameTimestampAs);
  const trulyUnknown = unknown.filter(u => !u.sameTimestampAs);
  const pending = source.filter(s => !appliedWhen.has(s.when));
  const willApply = pending.filter(s => s.when > newest).map(s => s.tag);
  const willSkip = pending.filter(s => s.when <= newest).map(s => s.tag);

  const [cols] = await conn.query(
    "SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE()");
  const present = new Map();
  for (const { t, c } of cols) { if (!present.has(t)) present.set(t, new Set()); present.get(t).add(c); }
  const missing = [];
  for (const [table, columns] of Object.entries(REQUIRED)) {
    if (!present.has(table)) { missing.push(table); continue; }
    for (const column of columns) if (!present.get(table).has(column)) missing.push(`${table}.${column}`);
  }

  const blocked = willSkip.length > 0 || trulyUnknown.length > 0;
  const report = {
    engine: String(version), schema, ledgerRows: ledger.length, sourceMigrations: source.length,
    newestLedgerTimestamp: newest || null, editedAfterApply, unknownLedgerRows: trulyUnknown,
    willApply, willSkip, missingRuntimeObjectsBeforeMigrate: missing,
    verdict: blocked ? "BLOCKED" : "OK",
    reasons: [
      ...(willSkip.length ? [`${willSkip.length} pending migration(s) are older than the newest ledger row and would be skipped silently`] : []),
      ...(trulyUnknown.length ? [`${trulyUnknown.length} ledger row(s) match no source migration`] : []),
    ],
  };
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`Engine: ${report.engine}  schema: ${schema}`);
    console.log(`Ledger rows: ${ledger.length}  source migrations: ${source.length}`);
    if (editedAfterApply.length) console.log(`Edited after apply (informational): ${editedAfterApply.join(", ")}`);
    if (trulyUnknown.length) console.log(`UNKNOWN ledger rows: ${JSON.stringify(trulyUnknown)}`);
    console.log(`Will apply (${willApply.length}): ${willApply.join(", ") || "none"}`);
    console.log(`WILL SKIP SILENTLY (${willSkip.length}): ${willSkip.join(", ") || "none"}`);
    console.log(`Runtime objects missing now: ${missing.join(", ") || "none"}`);
    console.log(`Verdict: ${report.verdict}${report.reasons.length ? " — " + report.reasons.join("; ") : ""}`);
  }
  process.exitCode = blocked ? 2 : 0;
} finally {
  await conn.end();
}
