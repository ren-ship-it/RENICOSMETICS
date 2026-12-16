# AGENTS.md — rules for coding agents working on Reni Cosmetics

Read this before changing anything in this repository. `CLAUDE.md` carries the same rules. If the two ever differ, the stricter rule applies.

## What this is
- Reni Cosmetics (cosmetic skincare, Australia).
- Stack: React 19 + Vite 7 (client); Express + tRPC 11 (server); Drizzle ORM over mysql2.
- Hosted on Manus. Production runs on TiDB Serverless (MySQL protocol). Local verification uses MariaDB 10.11 and TiDB 8.5.
- Package manager: **pnpm 10.34.5**, pinned in `packageManager`. Security overrides live in `pnpm-workspace.yaml`. Always install with `pnpm install --frozen-lockfile`.

## Hard rules
1. **NÛRÊ is a separate brand.** Do not edit `client/src/pages/NurePage.tsx` or any NÛRÊ copy, assets or records.
2. **No production access from development.** No production database, no live Stripe keys, no real customer emails. Tests and rehearsals use synthetic data on loopback databases only.
3. **Do not publish, merge into `main`, force-push, or create Manus checkpoints.** Production deployment needs separate, explicit owner approval.
4. **Do not activate unapproved business rules.**
   - The bundle "A$90 per complete set" rule stays inactive. The released "exact-one-set" A$90 rule is the active one.
   - Shipping exclusions, gift-card expiry defaults, the referral credit, the loyalty programme and the parcel limit are owner decisions (see `docs/release/OWNER_DECISIONS_ROUND4.md`).
5. **Cosmetic claims only.**
   - Never describe a product as therapeutic, injectable, medical, "clinically proven", regulator-approved, or an alternative to a medical procedure.
   - Never invent studies, results, testimonials or approvals.
   - Phase 2 products (LIPOVECTRIX, Eye-Lift) stay unpublished.
   - `shared/productContentSafety.ts` enforces this at publication. Do not weaken its patterns; reword the copy instead.
6. **Authentic assets only.** Do not generate packaging, before/after or clinical imagery. Missing assets are listed in `docs/release/MISSING_ASSETS_AND_LIGHTHOUSE.md`.
7. **Do not weaken tests.**
   - If an expectation must change, the commit message must say so and explain why.
   - New behaviour needs a test that fails without the change.
8. **Do not claim the first-click Add to Cart problem is fixed.** It needs acceptance on real devices on Manus (`docs/release/ADD_TO_CART_INVESTIGATION.md`).

## Verify
```bash
pnpm install --frozen-lockfile
pnpm check                                   # TypeScript
# Synthetic loopback DB (MariaDB/MySQL/TiDB on 127.0.0.1:$DB_PORT, root, no password):
DB_PORT=3399 bash scripts/migrate-dev-dbs.sh
DB_PORT=3399 bash scripts/verify-all.sh      # prints TSC OK, Test Files, Tests; non-zero exit on failure
```
- Integration suites skip when their `*_TEST_DATABASE_URL` is not set; `verify-all.sh` sets them all.
- Expected at freeze: **70 test files, 566 tests, all passing on MariaDB and on TiDB**.

## Where things are
- Checkout, pricing, refunds and gift cards: `server/commerce/`, `shared/pricing*`, `shared/deliveryConfiguration.ts`.
- Durable email and outbox: `server/commerce/worker.ts`. Scheduled jobs: `server/heartbeat.ts` (`POST /api/heartbeat`, secret ≥32 characters).
- Rate limits: `server/_core/rateLimits.ts`. Read `docs/release/RATE_LIMIT_ARCHITECTURE.md` before changing them.
- Migrations: `drizzle/`. Run `node scripts/migration-preflight.mjs` (read-only) before any `drizzle-kit migrate` against a real database.
- Release evidence: `docs/release/`. Compliance registers: `docs/compliance/`.
