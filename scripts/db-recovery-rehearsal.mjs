#!/usr/bin/env node
/**
 * Database upgrade and recovery rehearsal on DISPOSABLE databases with SYNTHETIC rows.
 *
 *   REHEARSAL_HOST=127.0.0.1 REHEARSAL_PORT=4001 node scripts/db-recovery-rehearsal.mjs
 *
 * Refuses any host other than loopback. Creates and drops only databases named rr_*.
 * Steps:
 *   1. Install the baseline schema (migrations up to BASELINE_LAST_IDX, the handover / Round 2 candidate).
 *   2. Seed synthetic rows into every table (generic filler driven by information_schema).
 *   3. Back up with mysqldump; restore into a second database; compare per-table checksums.
 *   4. Upgrade the original to the current chain; prove every pre-existing column value is unchanged and the
 *      new columns hold their documented values.
 *   5. Interrupted upgrade: on a restored copy, apply only the first statement of the first new migration,
 *      then re-run the full chain; it must finish and match step 4.
 *   6. Roll-forward from a rollback window: rows written by pre-upgrade code (deliveredAt only) remain
 *      recognisable, and the preflight still reports OK.
 * Prints a PASS/FAIL line per check and exits non-zero on any failure.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const host = process.env.REHEARSAL_HOST ?? "127.0.0.1";
const port = Number(process.env.REHEARSAL_PORT ?? 3399);
const BASELINE_LAST_IDX = Number(process.env.BASELINE_LAST_IDX ?? 33);
const ROWS = Number(process.env.REHEARSAL_ROWS ?? 25);
if (!["127.0.0.1", "localhost"].includes(host)) throw new Error("Rehearsal runs only against a loopback database.");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const url = db => `mysql://root@${host}:${port}/${db}`;
const admin = await mysql.createConnection({ host, port, user: "root", multipleStatements: true });
const [[{ v: engine }]] = await admin.query("SELECT VERSION() AS v");
console.log(`Engine: ${engine}`);
const recreate = async db => admin.query(`DROP DATABASE IF EXISTS \`${db}\`; CREATE DATABASE \`${db}\``);

/** Migrations folder truncated to the baseline set. */
function baselineFolder() {
  const dir = mkdtempSync(join(tmpdir(), "rr-baseline-"));
  cpSync(join(root, "drizzle"), dir, { recursive: true });
  const journal = JSON.parse(readFileSync(join(dir, "meta/_journal.json"), "utf8"));
  journal.entries = journal.entries.filter(e => e.idx <= BASELINE_LAST_IDX);
  writeFileSync(join(dir, "meta/_journal.json"), JSON.stringify(journal, null, 2));
  return dir;
}
async function migrateTo(db, folder) {
  const pool = mysql.createPool({ uri: url(db) });
  try { await migrate(drizzle(pool), { migrationsFolder: folder }); } finally { await pool.end(); }
}

/** Synthetic value for a column, deterministic per (table,row,column). */
function filler(col, i) {
  const t = col.DATA_TYPE.toLowerCase();
  const seed = `${col.TABLE_NAME}.${col.COLUMN_NAME}.${i}`;
  if (col.COLUMN_TYPE.startsWith("enum(")) return col.COLUMN_TYPE.slice(6, col.COLUMN_TYPE.indexOf("'", 6));
  if (["int", "bigint", "smallint", "mediumint", "tinyint"].includes(t)) return t === "tinyint" ? i % 2 : 1000 + i;
  if (["decimal", "double", "float"].includes(t)) return ((i * 137) % 9000) / 100 + 1;
  if (["timestamp", "datetime"].includes(t)) return new Date(Date.UTC(2026, 9, 1, 0, 0, 0) + i * 3_600_000);
  if (t === "date") return "2026-10-01";
  // TEXT-family columns get a valid JSON string: MariaDB stores JSON as LONGTEXT with a JSON_VALID check.
  if (["json", "text", "longtext", "mediumtext", "tinytext"].includes(t)) return JSON.stringify({ synthetic: true, i });
  const max = Math.min(Number(col.CHARACTER_MAXIMUM_LENGTH ?? 64), 40);
  const text = `syn-${createHash("sha1").update(seed).digest("hex")}`.slice(0, Math.max(1, max));
  return col.COLUMN_NAME.toLowerCase().includes("email") && max >= 25 ? `s${i}@example.test`.slice(0, max) : text;
}
async function seed(db) {
  const conn = await mysql.createConnection({ uri: url(db) });
  const [cols] = await conn.query(
    "SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, COLUMN_TYPE, CHARACTER_MAXIMUM_LENGTH, EXTRA FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations' ORDER BY TABLE_NAME, ORDINAL_POSITION");
  const byTable = new Map();
  for (const c of cols) { if (!byTable.has(c.TABLE_NAME)) byTable.set(c.TABLE_NAME, []); byTable.get(c.TABLE_NAME).push(c); }
  let inserted = 0, skipped = [];
  for (const [table, columns] of byTable) {
    const writable = columns.filter(c => !/auto_increment|generated/i.test(c.EXTRA));
    for (let i = 0; i < ROWS; i++) {
      const values = writable.map(c => filler(c, i));
      try {
        await conn.query(`INSERT INTO \`${table}\` (${writable.map(c => `\`${c.COLUMN_NAME}\``).join(",")}) VALUES (?)`, [values]);
        inserted++;
      } catch (e) { if (i === 0) skipped.push(`${table}: ${String(e.message).slice(0, 80)}`); break; }
    }
  }
  // Give the outbox a realistic delivered/undelivered mix for the 0034 backfill.
  await conn.query("UPDATE commerceOutbox SET deliveredAt = NULL WHERE MOD(CRC32(id), 3) = 0").catch(() => {});
  await conn.end();
  if (process.env.REHEARSAL_DEBUG) console.log(skipped.join("\n"));
  return { inserted, skipped, tables: byTable.size };
}
/** Per-table checksum over a fixed column list (the baseline columns), ordered deterministically. */
async function checksums(db, columnsByTable) {
  const conn = await mysql.createConnection({ uri: url(db), dateStrings: true });
  const out = {};
  for (const [table, columns] of Object.entries(columnsByTable)) {
    const list = columns.map(c => `\`${c}\``).join(",");
    const [rows] = await conn.query(`SELECT ${list} FROM \`${table}\` ORDER BY ${list}`);
    out[table] = { rows: rows.length, hash: createHash("sha256").update(JSON.stringify(rows)).digest("hex").slice(0, 16) };
  }
  await conn.end();
  return out;
}
async function columnMap(db) {
  const conn = await mysql.createConnection({ uri: url(db) });
  const [cols] = await conn.query(
    "SELECT TABLE_NAME AS t, COLUMN_NAME AS c, DATA_TYPE AS d FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations' ORDER BY TABLE_NAME, ORDINAL_POSITION");
  await conn.end();
  const map = {};
  for (const { t, c, d } of cols) if (!["text", "longtext", "mediumtext", "json", "blob"].includes(String(d).toLowerCase()) || true) (map[t] ??= []).push(c);
  return map;
}
const same = (a, b) => Object.keys(a).filter(t => a[t].hash !== b[t]?.hash || a[t].rows !== b[t]?.rows);

const baseline = baselineFolder();
try {
  // 1–2. Baseline install and synthetic data.
  await recreate("rr_base");
  await migrateTo("rr_base", baseline);
  const seeded = await seed("rr_base");
  const KEY_TABLES = ["orders", "orderItems", "customers", "giftCards", "commerceOutbox", "refundOperations", "checkoutAttempts", "storeCredit", "siteSettings"];
  const [counts] = await admin.query(`SELECT table_name AS t FROM information_schema.tables WHERE table_schema='rr_base'`);
  const empty = [];
  for (const t of KEY_TABLES) { const [[{ n }]] = await admin.query(`SELECT COUNT(*) AS n FROM rr_base.\`${t}\``); if (!Number(n)) empty.push(t); }
  check("key money, stock and email tables hold synthetic rows", empty.length === 0, empty.length ? "empty: " + empty.join(",") : KEY_TABLES.join(", "));
  check("baseline schema installed and seeded", seeded.inserted > 0, `${seeded.tables} tables, ${seeded.inserted} synthetic rows${seeded.skipped.length ? `, ${seeded.skipped.length} tables not fillable generically` : ""}`);
  const baselineColumns = await columnMap("rr_base");
  const before = await checksums("rr_base", baselineColumns);
  const [[{ n: deliveredBefore }]] = await admin.query("SELECT COUNT(*) AS n FROM rr_base.commerceOutbox WHERE deliveredAt IS NOT NULL");

  // 3. Backup and restore.
  const dump = join(mkdtempSync(join(tmpdir(), "rr-dump-")), "rr_base.sql");
  // TiDB rejects the savepoints mysqldump --single-transaction issues; the rehearsal databases are quiescent.
  // Production TiDB backups must use the provider snapshot / PITR or Dumpling, not this command.
  const isTidb = /TiDB/i.test(String(engine));
  const dumpArgs = [`-h${host}`, `-P${port}`, "-uroot", ...(isTidb ? [] : ["--single-transaction"]), "--skip-lock-tables", "--no-tablespaces", "--routines=false", "--triggers=false"];
  try { execFileSync("mysqldump", ["--column-statistics=0", ...dumpArgs, "rr_base"], { stdio: ["ignore", "pipe", "pipe"] }); dumpArgs.unshift("--column-statistics=0"); } catch {}
  writeFileSync(dump, execFileSync("mysqldump", [...dumpArgs, "rr_base"], { maxBuffer: 1 << 30 }));
  await recreate("rr_restore");
  execFileSync("mysql", [`-h${host}`, `-P${port}`, "-uroot", "rr_restore"], { input: readFileSync(dump) });
  const restored = await checksums("rr_restore", baselineColumns);
  check("backup restores byte-identical data (per-table checksums)", same(before, restored).length === 0, `${Object.keys(before).length} tables compared${same(before, restored).length ? "; differ: " + same(before, restored).join(",") : ""}`);
  const [[{ n: ledgerRestored }]] = await admin.query("SELECT COUNT(*) AS n FROM rr_restore.__drizzle_migrations");
  check("restore carries the migration ledger", Number(ledgerRestored) === BASELINE_LAST_IDX + 1, `${ledgerRestored} ledger rows`);

  // 4. Upgrade with data preservation.
  await migrateTo("rr_base", join(root, "drizzle"));
  const after = await checksums("rr_base", baselineColumns);
  const changed = same(before, after);
  check("upgrade preserves every pre-existing column value", changed.length === 0, changed.length ? "changed: " + changed.join(",") : `${Object.keys(after).length} tables unchanged`);
  const [[o]] = await admin.query("SELECT SUM(status='delivered') AS d, SUM(status='pending') AS p, SUM(deliveredAt IS NOT NULL) AS da FROM rr_base.commerceOutbox");
  check("0034 backfill: previously delivered rows read as delivered, others pending", Number(deliveredBefore) > 0 && Number(o.p) > 0 && Number(o.d) === Number(deliveredBefore) && Number(o.da) === Number(deliveredBefore), `delivered ${o.d}, pending ${o.p}`);
  const [[g]] = await admin.query("SELECT COUNT(*) AS n, SUM(kind='unspecified') AS u FROM rr_base.giftCards");
  check("0035: existing gift cards classified 'unspecified' (no balance or expiry change)", Number(g.n) > 0 && Number(g.n) === Number(g.u), `${g.u}/${g.n}`);

  // 5. Interrupted upgrade on a restored copy.
  await recreate("rr_interrupted");
  execFileSync("mysql", [`-h${host}`, `-P${port}`, "-uroot", "rr_interrupted"], { input: readFileSync(dump) });
  const journal = JSON.parse(readFileSync(join(root, "drizzle/meta/_journal.json"), "utf8"));
  const firstNew = journal.entries.find(e => e.idx === BASELINE_LAST_IDX + 1);
  const firstStatement = readFileSync(join(root, `drizzle/${firstNew.tag}.sql`), "utf8").split("--> statement-breakpoint")[0];
  await admin.query(`USE rr_interrupted; ${firstStatement}`);
  let rerunOk = true, rerunError = "";
  try { await migrateTo("rr_interrupted", join(root, "drizzle")); } catch (e) { rerunOk = false; rerunError = String(e.cause?.message ?? e.message).slice(0, 160); }
  check(`interrupted ${firstNew.tag} (first DDL applied, ledger not written) completes on re-run`, rerunOk, rerunError);
  if (rerunOk) {
    const interrupted = await checksums("rr_interrupted", baselineColumns);
    check("interrupted-then-resumed database matches the clean upgrade", same(after, interrupted).length === 0);
  }

  // 6. Rollback window then roll-forward.
  await admin.query("UPDATE rr_base.commerceOutbox SET deliveredAt = UTC_TIMESTAMP() WHERE status = 'pending' LIMIT 3");
  const [[w]] = await admin.query("SELECT COUNT(*) AS n FROM rr_base.commerceOutbox WHERE status='pending' AND deliveredAt IS NOT NULL");
  check("rollback window simulated: rows delivered by old code keep status 'pending'", Number(w.n) > 0, `${w.n} rows`);
  const preflight = execFileSync("node", [join(root, "scripts/migration-preflight.mjs"), "--json"], { env: { ...process.env, DATABASE_URL: url("rr_base") } }).toString();
  check("preflight after roll-forward reports OK with nothing to skip", JSON.parse(preflight).verdict === "OK");
} finally {
  rmSync(baseline, { recursive: true, force: true });
  if (!process.env.REHEARSAL_KEEP) for (const db of ["rr_base", "rr_restore", "rr_interrupted"]) await admin.query(`DROP DATABASE IF EXISTS \`${db}\``);
  await admin.end();
}
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed on ${engine}`);
process.exit(failed ? 1 : 0);
