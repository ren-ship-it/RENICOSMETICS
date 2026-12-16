# Security, dependency and test-integrity review (Round 4, R4-8)

## 1. Semgrep (1.189.0, ERROR severity)

Rule sets: `p/default`, `p/typescript`, `p/nodejsscan`. Excluded: `node_modules`, `dist`, test files.

| Finding | Files | Verdict |
|---|---|---|
| `node_password` / `node_secret` (10) | `shared/runtimeSecrets.ts`, `server/auth/adminPasswordReset.ts`, `server/auth/mfaEncryption.ts`, `server/email/webhook.ts`, `shared/stagingSafety.ts` | **False positives.** The rule matches identifiers. Each is an environment variable *name* (`"RENI_SESSION_SECRET"`), a token audience or purpose label, a validation message, or a cipher call. No secret value is in source. |
| `gcm-no-tag-length` (1) | `scripts/databaseBackup.mjs` | **Fixed.** The tag was always 16 bytes; the cipher and decipher now pin `authTagLength: 16`. |
| Rule timeouts (9) on large files | `drizzle/schema.ts`, `server/db.ts`, `server/routers.ts`, `server/content/workspaceRouter.ts` | Re-run with a 300 s timeout: **0 findings, 0 errors**. |
| Partial-parse notices (2) | `AdminQA.tsx`, `shared/types.ts` | Semgrep parser limits (TS type-only syntax). TypeScript compiles them. |

Result: **0 open ERROR findings.**

## 2. Dependency audit (pnpm 10.34.5, frozen lockfile)

| Scope | Result |
|---|---|
| Production (`pnpm audit --prod`) | **0 vulnerabilities** |
| All (including dev and build tooling) | 10 advisories: 2 high, 7 moderate, 1 low |

All 10 are in tooling that does not run in the production server:
- `vite` 7.3.6 dev server (5; launch-editor issues are Windows/dev-only)
- `@vitest/mocker` (2; test runner)
- `source-map-js` (via the Tailwind Vite plugin, build time)
- `postcss-selector-parser` (Tailwind typography, build time)
- `semver` 6 (Babel, build time)

**Not upgraded:** the brief requires the frozen lockfile to be preserved. Recommended follow-up, as a separate approved change: Vite ≥ 7.3.7 and Vitest ≥ 4.1.12, then re-run the full suite.

## 3. `pnpm-workspace.yaml`

- It holds the security `overrides` (follow-redirects, body-parser, dompurify, ip-address, qs, katex, nanoid, esbuild) and the `wouter@3.7.1` patch. It has no `packages:` list; it is a settings-only workspace file.
- `pnpm install --frozen-lockfile` with pnpm 10.34.5 (the `packageManager` pin): **up to date**. The lockfile header carries the same overrides and patch hash.
- **Compatibility, not claimed.** pnpm 10 reads overrides from `pnpm-workspace.yaml`. pnpm 9 and earlier read them from `package.json` → `pnpm.overrides`. A builder on an older pnpm may either fail the frozen install with a config mismatch, or install without the overrides. **Manus gate:** confirm that the Manus builder uses pnpm 10.x (Corepack honours `packageManager`), and that a frozen install succeeds there.

## 4. Review of auth, sessions, payments, uploads and isolation

Already covered by passing tests, and re-run this round:
- staff MFA requirement and enrolment
- staff cookies invalidated when the MFA factor or credentials change
- recent-authentication requirement for sensitive settings
- staff role permission matrix (every forbidden procedure returns FORBIDDEN)
- Stripe and Resend signature verification over raw bodies
- the webhook rate-limit exemption
- forged forwarding headers (R4-2)
- strict login, recovery and discount limits
- refund caps and idempotency
- customer order detail ownership

Round 4 checks:

| Area | Result |
|---|---|
| Customer procedures taking an id (order detail, addresses, protocol entries, subscriptions) | Every one is scoped to the signed-in customer in its `WHERE` clause or by an explicit ownership check |
| Admin media upload | Admin only; image content types; 5 MB cap; filename sanitised. Admin-declared type is trusted (staff-only); noted, not changed. |
| Content workspace upload | Fixed JPEG/PNG/WebP list; bytes validated; metadata stripped; private evidence stored separately |
| **Review photo upload: defect fixed** | It was a **public** procedure: anyone could write images to object storage against any review id, with no checks on content or count. Now:<br>- signed-in customers only<br>- the review must be pending and less than 30 minutes old<br>- at most 4 photos per review<br>- bytes must match the declared type, and metadata (including GPS) is stripped<br>- its own rate limit (12 per 10 minutes) |
| **Review photo option in the form: switched off** | `reviews.submit` returns no id, so the form's "Upload photos (max 4)" never attached anything, which silently failed the customer. Photos were also never displayed. Customer imagery needs consent and moderation, so the option is hidden (`REVIEW_PHOTOS_ENABLED = false`). Re-enabling is an owner decision. |
| Private values in API, HTML, metadata, analytics and logs | 0 leaks (R4-6 scan) |

## 5. Test integrity (baseline `92546f2` → now)

| Check | Result |
|---|---|
| Test files deleted | **0** |
| Test files added | 16 |
| Tests run | 435 at baseline → **558** (all passing on TiDB 8.5 and MariaDB; 0 skipped in the full run) |
| `.only`, `.todo`, `xit` | 0 |
| `describe.skip` | Only the database-gated integration suites, which are skipped when their test database variable is absent. `verify-all.sh` sets every one, and the full run reports 0 skipped. |
| `expect(` lines removed | 6. Each was replaced by an equivalent or stronger assertion (below). |

Changed assertions (disclosed):

1. `admin-password-recovery.test.ts` and `contextual-sidekick.test.ts`: the limiter source checks now read `rateLimits.ts`, where R4-2 moved the registrations. Assertion text unchanged, plus a check that `installApiRateLimits` is wired.
2. `audit-integrity.integration.test.ts`: the fault injection uses a helper that renames the table on TiDB, which has no triggers. Same assertion.
3. `content-workspace.integration.test.ts`: `getAll()` was `{}` and now returns registered public defaults (settings registry). The new assertion is that every key is a registered public key and no workspace record is present.
4. `customer-audit-regression.test.ts` (3): source-text guards follow moved code (outbox worker, catalogue states, Phase 2 comment). The new strings are stricter.
5. Earlier rounds (already disclosed): the Routine Finder ordering expectation was corrected; dashboard fixture timing; the catalogue-states e2e waits for a settled state.
6. Round 4 tightening:
   - `evidence-policy.test.ts`: retouched supplier or ingredient imagery is now blocked
   - the enquiry-acknowledgement test waits for the background send instead of racing it
