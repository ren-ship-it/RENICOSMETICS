# CODEX-ACCEPTANCE-INSTRUCTIONS — independent acceptance of the Round 4 candidate

You are an independent reviewer. Do not trust the claims in `docs/release/`; reproduce them.

Rules:
- Work offline on synthetic data.
- Do not use any production credential, live Stripe key or real email address.
- Do not push, publish or merge.
- Report each step as PASS, FAIL or NOT RUN, with the command output.

## 1. Archive integrity
```bash
sha256sum -c RENI_ROUND4_FINAL.sha256          # every line: OK
unzip -q RENI_ROUND4_FINAL.zip -d reni && cd reni
git log --oneline -1                            # must equal the hash in RENI_ROUND4_FREEZE.txt (title "R4-12: …")
git status --porcelain                          # must be empty
```

## 2. Patches
- `RENI_ROUND4_CUMULATIVE.patch` = `git diff 92546f2..<freeze>`
- `RENI_ROUND4_INCREMENTAL.patch` = `git diff 91d9434..<freeze>`

Regenerate both and compare them with `cmp`.

## 3. Install and type check
```bash
corepack enable && pnpm --version               # 10.34.5
pnpm install --frozen-lockfile                  # must not modify pnpm-lock.yaml
pnpm check
```

## 4. Full suite on two engines
Start a disposable server on loopback with root access and no password:
- MariaDB 10.11+ or MySQL 8, on port 3399
- TiDB 8.5, on port 4001

Then:
```bash
DB_PORT=3399 bash scripts/migrate-dev-dbs.sh && DB_PORT=3399 bash scripts/verify-all.sh
DB_PORT=4001 bash scripts/migrate-dev-dbs.sh && DB_PORT=4001 bash scripts/verify-all.sh
```
Expected on each engine: `TSC OK`, every test file passed, every test passed. The counts are in `FREEZE_MANIFEST.md`.

## 5. Things to check yourself
1. **NÛRÊ is unchanged.** `git diff 92546f2..HEAD -- client/src/pages/NurePage.tsx` is empty, and the diff adds no NÛRÊ copy or assets.
2. **Test integrity.**
   - `git diff 92546f2..HEAD -- '*.test.ts'`: list every removed or relaxed `expect`.
   - Each one must be explained in `docs/release/SECURITY_DEPENDENCY_REVIEW.md` §5 or in a commit message.
3. **Claims.** `shared/productContentSafety.ts` refuses:
   - therapeutic, injectable or "clinically proven" wording
   - regulator-endorsement wording
   - "alternative to Botox" style wording

   Check this in product copy and FAQs. Phase 2 products are not served by public procedures.
4. **Inactive rules stay inactive.**
   - Bundle "per complete set" is off.
   - New referral links are paused.
   - The enquiry acknowledgement is off by default.
   - Sudan is refused at checkout.
5. **Money paths.** Read `server/commerce/checkout.ts`, `refunds.ts` and `worker.ts`. Look for:
   - double refunds and refunds above the amount paid
   - stock leaks on expiry or release
   - gift-card double spend
   - webhook replay

   The audit integration suite covers these. Try to break them.
6. **Rate limits.** `server/_core/rateLimits.ts`: a forged `X-Forwarded-For` must not give a fresh allowance when `TRUST_PROXY_HOPS=1`.

## 6. Optional: trading-day simulation
`scripts/e2e/trading-day/day.sh` needs the following:
- a `reni_dev` database with the catalogue seeded (`pnpm seed:products`)
- a fixture owner account (`pnpm admin:create owner.fixture@example.test '<synthetic password>' Owner`, then set the same values in `admin.cjs`)
- a production build (`npx vite build && npx esbuild …`, the `build` script with NODE_ENV unset)
- Playwright with Chromium

The run uses a loopback Stripe stub; no real provider is called. Compare `out/reconcile-result.json` with `docs/release/evidence/trading-day/reconcile-result.json`. Order numbers will differ; the check results must not.

## 7. Report template
```
STEP                                   RESULT   NOTES
1 checksums / commit / clean tree
2 patches reproduce
3 frozen install / tsc
4 MariaDB suite (files/tests)
4 TiDB suite (files/tests)
5.1 NÛRÊ unchanged
5.2 test-integrity diff explained
5.3 claims guard
5.4 inactive rules
5.5 money paths (findings)
5.6 rate limits
6 trading day (optional)
MATERIAL DEFECTS FOUND: <list with file:line, scenario, severity>
```
