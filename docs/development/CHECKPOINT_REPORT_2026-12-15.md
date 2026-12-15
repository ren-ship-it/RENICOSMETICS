# Reni Cosmetics — development checkpoint (15 Dec 2026)

Scope: Reni Cosmetics only. NÛRÊ is a separate Reni Brands property: **no NÛRÊ work was done and its page is untouched.**
This is a checkpoint, not a frozen release candidate. Large parts of the assignment are NOT done (see "Not done").

## Baseline and isolation
- Source: handover `source_snapshot/` (all SHA-256 sums verified OK). Dev repo commit 1 = immutable snapshot.
- Archive defects repaired and recorded as separate commits: missing `pnpm-workspace.yaml` (overrides + wouter patch rebuilt from the lockfile); secret-redaction placeholders had corrupted two test files (replaced with obviously fake synthetic values).
- No production credentials existed in the environment. All runs used `env -i` with synthetic secrets, a disposable **MariaDB 10.11** (loopback:3399, scratch datadir; schema targets MySQL/TiDB, so this is not proof of TiDB behaviour), and browser traffic to non-local hosts aborted. Archived launchers were not executed.
- Missing from the archive (not invented): product/hero/packaging images served from `/manus-storage/*` (500 in isolation), production data, Git history.

## Delivered
| Item | Result | Evidence |
|---|---|---|
| Catalogue state contract (loading / ready / empty / unavailable / stale; found / loading / unavailable / missing) | Implemented in `client/src/lib/catalogueState.ts`, hook and ProductPage. Outage no longer shows "Product not found"; retry works; fallback never asserts InStock to crawlers; empty authoritative catalogue blocks purchase; missing is noindex. | 7 unit tests + 9 real-browser checks (`scripts/e2e/catalogue-states.cjs`) |
| First-click Add to Cart | **Not reproduced** in 7 conditions (desktop/mobile, delayed APIs, catalogue 500, empty, DB-only slug, healthy). No cart logic changed. Cause remains unconfirmed. | Playwright runs |
| Bundle pricing | Single switch `ACTIVE_BUNDLE_POLICY` in `shared/bundle.ts`. Proposed A$90-per-complete-set rule implemented and tested but **inactive** (default `exact-one-set`). | `server/bundle-policy.test.ts` (10 tests) |
| Admin list filters (new finding) | Orders/products: `.where()` calls overwrote each other (status+search, date range). Customers: `conditions.join(" AND ")` on SQL fragments. Fixed with `and()`. Orders defect reproduced failing before the fix on the real DB; customers/products fixed from code reading, tests pass after. | `server/admin-orders-filters.integration.test.ts` |
| RENI-022 admin unavailable-vs-empty | Admin orders/products/customers/messages lists return SERVICE_UNAVAILABLE instead of `[]` when no DB handle; AdminOrders has loading / unavailable+Retry / stale-labelled / empty-vs-filtered states and a list-limit scope label; nav counts show "–" when unknown instead of 0. Shared public helpers unchanged. | tsc + suite (UI states not yet browser-tested) |
| Destination exclusions (RC-010) | Already present: admin control in LaunchOperations and server enforcement inside the single Stripe session path (`commerce/checkout.ts`), covered by existing integration tests. Defaults NOT changed. | existing tests pass |
| DB readiness | `checkoutAttempts`, `commerceOutbox`, `emailDeliveryEvents` exist; fresh migration of all 32 migrations succeeds. October "missing tables" finding is stale for this schema. Upgrade-from-baseline / backup-restore / interrupted-migration not yet exercised. | drizzle-kit migrate |

## Verification actually run (final state of this checkpoint)
`tsc --noEmit` clean; Vitest against real local DBs: 54 files passed, 1 skipped; admin-recovery integration passed separately (the two suites share a schema and race if run together — use `scripts/verify-all.sh`). Not run: lint, production build, Lighthouse/axe, Semgrep/Gitleaks, dependency audit.

## NOT done (honest list)
Referral/loyalty/gift-card copy qualification and expiry policy; Routine Finder re-verification; CMS/FAQ historical patch recovery (RENI-014/017); Contact success announcement/focus and notification-vs-persistence semantics and duplicate-enquiry protection; transactional email durability review; analytics purchase de-duplication and capped-list report scopes; SEO shell / true HTTP 404 status; performance measurement; accessibility/mobile sweeps; the 100-customer rehearsal, trading-day simulation and one-person admin rehearsal; backup/restore and rollback drills; security scans; Codex/Manus acceptance instructions; AGENTS.md/CLAUDE.md updates. NÛRÊ registration intentionally excluded per owner instruction.

## Owner decisions needed (nothing below was activated)
1. RC-012: approve A$90 per complete set? (flip `ACTIVE_BUNDLE_POLICY`; one line, tests already cover it.)
2. RC-010: add `SD` (Sudan — Australia Post reports service suspended) to default exclusions? Mechanism exists; default list untouched.
3. RC-021 three-year gift-card expiry for new cards; RC-022 referral status — still need approval before any change.
4. Real image/packaging originals required for rendered acceptance.

## Reproduce
`scripts/dev-app.sh restart` (app on 127.0.0.1:3411 against the synthetic DB), `scripts/verify-all.sh`, `node scripts/e2e/catalogue-states.cjs`.
