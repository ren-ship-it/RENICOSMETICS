import { createConnection } from "mysql2/promise";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.log(JSON.stringify({ databaseConfigured: false, ledgerChecked: false }));
  process.exit(0);
}

const expectedMigrations = (await readdir(path.resolve("drizzle")))
  .filter(name => /^\d{4}_.+\.sql$/.test(name))
  .sort();
const journal = JSON.parse(await readFile(path.resolve("drizzle/meta/_journal.json"), "utf8"));
const migrationHashes = new Map(await Promise.all(expectedMigrations.map(async name => [
  name.replace(/\.sql$/, ""),
  createHash("sha256").update(await readFile(path.resolve("drizzle", name))).digest("hex"),
])));

let connection;
try {
  connection = await createConnection(databaseUrl);
  const [rows] = await connection.query(
    "SELECT hash, created_at FROM __drizzle_migrations ORDER BY created_at",
  );
  const appliedWhen = new Set((Array.isArray(rows) ? rows : []).map(row => Number(row.created_at)));
  const appliedTags = journal.entries
    .filter(entry => appliedWhen.has(Number(entry.when)))
    .map(entry => entry.tag);
  const pendingTags = journal.entries
    .filter(entry => !appliedWhen.has(Number(entry.when)))
    .map(entry => entry.tag);
  const appliedHashes = new Set((Array.isArray(rows) ? rows : []).map(row => String(row.hash)));
  const hashMatchedMigrations = [...migrationHashes.entries()]
    .filter(([, hash]) => appliedHashes.has(hash))
    .map(([name]) => name);
  const hashPendingMigrations = [...migrationHashes.entries()]
    .filter(([, hash]) => !appliedHashes.has(hash))
    .map(([name]) => name);
  const knownSourceHashes = new Set(migrationHashes.values());
  const unknownLedgerHashCount = (Array.isArray(rows) ? rows : [])
    .filter(row => !knownSourceHashes.has(String(row.hash))).length;
  const appliedCount = appliedTags.length;
  console.log(JSON.stringify({
    databaseConfigured: true,
    databaseReachable: true,
    ledgerChecked: true,
    expectedMigrationCount: expectedMigrations.length,
    ledgerRowCount: Array.isArray(rows) ? rows.length : 0,
    timestampMatchedMigrationCount: appliedCount,
    countMatchesSource: hashMatchedMigrations.length === expectedMigrations.length && unknownLedgerHashCount === 0,
    sourceLatestMigration: expectedMigrations.at(-1) ?? null,
    latestAppliedRecorded: appliedCount > 0,
    appliedMigrations: appliedTags,
    pendingMigrations: pendingTags,
    hashMatchedMigrationCount: hashMatchedMigrations.length,
    hashPendingMigrationCount: hashPendingMigrations.length,
    hashPendingMigrations,
    unknownLedgerHashCount,
  }));
} catch {
  console.log(JSON.stringify({
    databaseConfigured: true,
    databaseReachable: false,
    ledgerChecked: false,
    expectedMigrationCount: expectedMigrations.length,
    sourceLatestMigration: expectedMigrations.at(-1) ?? null,
  }));
  process.exitCode = 1;
} finally {
  await connection?.end();
}
