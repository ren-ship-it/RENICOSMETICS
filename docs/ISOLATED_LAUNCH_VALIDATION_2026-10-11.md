# Isolated Launch Validation — 11 October 2026

## Scope and safety boundary

This validation used a **new disposable local MariaDB service** only. It did not connect to, read from, or write to the production database.

- Service: local `mariadbd` bound to `127.0.0.1:3311`
- Datadir: `/tmp/reni-launch-audit-db`
- Fresh schemas, each migrated from the current project journal: `reni_audit`, `reni_admin_recovery`, `reni_content`, `reni_delivery`, and `reni_dashboard`
- Each schema contained 64 migrated tables.
- Test-only database URLs used the local host and port above. No production `DATABASE_URL` was passed to any isolated suite.
- No production DDL, data writes, orders, payments, refunds, customer emails, credential changes, or role changes were performed.

Separate schemas matter: a first shared-schema run showed that residual test data from the audit suite could shadow a Content Workspace static baseline. The final run assigned one newly migrated schema per stateful suite.

## Source changes made in this validation pass

These changes are **test and fixture reliability only**. They do not change customer, admin, CMS, commerce, database, payment, email, or provider runtime behaviour.

| File | Change |
|---|---|
| `server/audit-integrity.integration.test.ts` | Made the launch-readiness assertion independent from an ambient configured Stripe key, and asserted the default configured complimentary-gift order line in addition to the paid line. |
| `server/admin-password-recovery.integration.test.ts` | Allowed one additional specifically named, local-only disposable recovery schema: `reni_admin_recovery`. Arbitrary hostnames and schemas remain rejected. |
| `scripts/admin-sidekick-fixture-acceptance.mjs` | Updated a fixture locator to the current truthful customer disclosure label, **Ingredient information**. |

## Results

### Full ordinary project suite

| Check | Result |
|---|---:|
| `pnpm test` | **304 passed**, **77 skipped**, 41 passed files, 6 skipped files |
| `pnpm check` | Passed |
| `pnpm build` | Passed |
| Customer stylesheet integrity guard | Passed: customer CSS 83,258 bytes, admin CSS 55,132 bytes, 8 markers checked |
| `git diff --check` | Passed |

The 77 ordinary-suite skips are the environment-gated integration cases below. They were then run explicitly against the disposable local schemas.

### Environment-gated integration suite

| Suite | Dedicated local schema / endpoint | Tests | Result |
|---|---|---:|---:|
| Audit integrity | `reni_audit` | 63 | Passed |
| Admin password recovery | `reni_admin_recovery` | 3 | Passed |
| Content Workspace durable workflow | `reni_content` | 6 | Passed |
| Delivery configuration persistence | `reni_delivery` | 2 | Passed |
| Legacy dashboard-schema compatibility | `reni_dashboard` | 2 | Passed |
| Runtime health | local `http://127.0.0.1:3000` | 1 | Passed |
| **Total** | Separate disposable local infrastructure | **77** | **77 passed** |

### Sidekick validation

| Check | Result |
|---|---:|
| Contextual Sidekick / report / stale-response unit tests | 16 passed |
| Authenticated synthetic browser fixture | 23 of 23 passed |
| Fixture database writes | 0 |
| Fixture auth submissions | 0 |
| Fixture provider requests | 0 |
| Live model catalog check | `gpt-5-mini` present; 10 models reported |
| Read-only synthetic provider probe | Configured and reachable |

The fixture verifies command navigation, persistent Sidekick context, selected order/product state, bounded generated markdown, stale-response discard, unavailable/empty deterministic states, URL filter persistence, restricted-staff denial, delivery-settings controls, published product content rendering, mobile bounds, and accessible admin login/reset presentation.

The real provider probe used only the fixed synthetic prompt `Health check`; it did not supply customer data. Provider reachability does not prove correctness of a live, owner-authenticated dashboard request.

## Known non-failing warnings

- Vitest warns that three mocks in `server/audit.fixes.test.ts` are nested and will be hoisted. The suite passes today; this should be modernised before a future Vitest upgrade.
- Rollup reports comment-annotation warnings from `zod` dependencies.
- The build reports large lazy/admin chunks, including the Content Workspace bundle. This is a performance optimisation opportunity, not a failed build.

## Production boundary and remaining verification

- The published release marker remains **`rc-20261011-customer-media-consistency`**. This pass has no runtime change and was intentionally not published.
- A sandbox/local owner-account lookup cannot establish the identity, credential state, or sign-in result of the production account. **Production owner sign-in remains unverified** pending the exact user-visible error and a controlled owner-session check.
- Production database migration ledger, production schema parity, and production runtime/deployment logs were not changed or revalidated by this local-only test pass. **I cannot confirm them from the disposable database results.**
- Stripe Checkout, Resend delivery, public Sidekick generation in a real owner session, and full production checkout were deliberately not exercised. No ecommerce or security certification is implied.

## Cleanup

The temporary MariaDB service and `/tmp/reni-launch-audit-db` datadir are disposable and should be removed after any desired local investigation. They contain only synthetic test data.

## Owner and host launch gates

The project-controlled work listed below is complete. These are **not** claims that the production launch is certified or unblocked.

1. **Hosted Stripe staging handoff:** use an actual isolated Stripe staging credential and an isolated staging database to create one non-deliverable session. Do not use the live key or production database. The local integration suite used a simulated provider only.
2. **Production migration reconciliation:** the prior production ledger report identified an unknown migration hash and unmatched source migrations. Review that history and complete a tested production backup/restore before authorising any live migration.
3. **MFA:** enrol and test recovery for every staff account, set and preserve the MFA encryption key, then enable staff-MFA enforcement in host configuration.
4. **Heartbeat:** set the dedicated signing secret in secure runtime configuration, register the required jobs in the approved scheduler, and verify successful runs and failure alerting.
5. **Resend webhook:** register the signed delivery/bounce/complaint endpoint and validate it with a controlled provider event.
6. **Monitoring:** connect the existing monitoring configuration to an actual client/server SDK and verify a controlled non-customer error is captured.
7. **Private customer evidence:** keep customer-photo uploads unavailable until a private storage and access-control design is approved and validated.
