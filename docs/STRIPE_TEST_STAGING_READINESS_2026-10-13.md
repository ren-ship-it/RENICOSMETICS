# Stripe Test Staging Readiness — 13 October 2026

## Scope and safety boundary

This is a **read-only readiness assessment**. No Stripe session, order, payment, refund, email, provider-setting change, credential change, database migration, production write, or scheduler action was performed.

The previous isolated test record is [ISOLATED_LAUNCH_VALIDATION_2026-10-11.md](./ISOLATED_LAUNCH_VALIDATION_2026-10-11.md), checkpoint **`db9df034`**. It documents the completed separate-schema, local-only suite and Sidekick fixture work.

## Current runtime facts

| Area | Read-only result | Meaning |
|---|---|---|
| Selected database URL | Remote TiDB host, not `localhost` | The current sandbox process is **not isolated**. Its database must be treated as production-like and is unsuitable for any test checkout or test order. No rows were queried in this assessment. |
| Selected Stripe runtime secret | Present, selected from `RENI_STRIPE_SECRET_KEY`, detected as **live mode** | A Stripe test-mode session must **not** be created from the current runtime process. |
| Selected Stripe test-mode key | Not selected / not present in current environment | An actual Stripe test credential has not been made available to a separate staging process. I cannot authenticate or create a test Checkout session without it. |
| Resend | Present in current runtime | Do not start a test checkout against this process. A paid webhook/outbox path can attempt transactional delivery. |
| Owner notification transport | Present in current runtime | Do not use the current process for test payment settlement. |
| Current app origin | `https://renicosmetics.com` | A staging process must explicitly set its own HTTPS `APP_URL`, otherwise Checkout success/cancel links would point to the public site. |
| Stripe webhook signing secret | Present in current runtime | This is not evidence of a separately configured Stripe **test-mode** webhook endpoint. |
| Resend webhook signing secret | Absent in current runtime | Delivery/bounce/complaint webhook validation remains unconfigured here. |
| Heartbeat secret | Absent in current runtime | Scheduler-triggered fulfilment or marketing jobs are not configured through this current process. No scheduler was changed. |

### Important interpretation

The remote database host name and selected live Stripe key are enough to make this process unsafe for controlled test orders. They do not prove every production deployment detail by themselves. The correct safe stance is to treat the current configuration as live and not use it for staging work.

## Disposable local database capability

A fresh local-only MariaDB environment **is supported** in this sandbox:

- `mariadbd`, `mariadb-install-db`, and `mysql` are installed.
- The previous validation successfully created a disposable service bound only to `127.0.0.1:3311` and migrated separate schemas.
- The previous temporary datadir, socket, and pid file are now absent; no prior test database service remains running.
- The isolated suites enforce specifically named local URLs for destructive integration tests. For example, the audit suite rejects non-local hosts and requires `/reni_audit` in `server/audit-integrity.integration.test.ts`.

This is sufficient for simulated-provider integration testing. It is not, by itself, a public HTTPS staging deployment or a real Stripe test-account configuration.

## Existing safe test coverage

The completed prior record establishes:

| Check | Result |
|---|---:|
| Ordinary project suite | 304 passed, 77 environment-gated cases skipped in ordinary mode |
| Separate local-only environment-gated suites | 77 of 77 passed |
| Checkout integration route | Exercised against an isolated database with mocked Stripe and mocked email |
| Sidekick unit/report/stale-response checks | 16 passed |
| Authenticated synthetic Sidekick browser fixture | 23 of 23 passed |
| Fresh 13 October synthetic Sidekick browser fixture re-run | 23 of 23 passed; 0 database writes, 0 authentication submissions, 0 provider requests |
| Current fixed synthetic provider probe | Configured and reachable (`{"configured":true,"reachable":true,"result":"reachable"}`) |
| Current Stripe/webhook/secret focused test command | 10 passed, 1 runtime-health case skipped because no isolated runtime origin was supplied |

The Sidekick probe used the fixed prompt `Health check` and no customer data. It only establishes availability of the configured model service. It does **not** establish correctness of a live owner-session dashboard request or any customer-data workflow.

## What a real hosted Stripe test requires

Before an actual hosted test Checkout session can be created safely, the owner or host administrator must provide a **separate staging configuration**, not alter the live configuration:

1. **A Stripe test-mode secret key** in the staging runtime only, selected through `RENI_STRIPE_SECRET_KEY`. It must begin with a Stripe test-mode prefix. The current selected key is live mode.
2. **A separate staging database**. It may be a disposable local database for local validation, but a hosted Stripe webhook test needs a separately hosted staging database that is never the remote currently selected URL.
3. **A separate HTTPS staging origin** in `APP_URL`, with the Stripe test Checkout success and cancel routes returning to that origin. The current origin resolves to the public domain.
4. **A test-mode Stripe webhook endpoint and test webhook signing secret** configured only for the staging origin. The source validates webhook signatures in `server/stripeWebhook.ts`; current presence of a signing secret does not verify a test-mode endpoint.
5. **Outward-effect containment**. The test process must not inherit production Resend, owner-notification, or scheduler credentials. At minimum, it needs no `RESEND_API_KEY`, no `OWNER_EMAIL`, no Forge notification credentials, no heartbeat trigger, and no production database URL.
6. **A fresh, explicitly test-only checkout email address and synthetic address details**, unless a controlled email send is separately authorised. No payment method should be entered until the owner approves the exact test payment step.

## Fulfilment, marketing, and email boundary

The current code has no dedicated `STAGING`/test-mode runtime guard that globally blocks outbound email or owner notifications. This is material:

- `settleCheckout` persists the order, stock changes, and `commerceOutbox` record in the selected database.
- `drainCommerceOutbox` sends the order confirmation through Resend, then can notify the owner after a successful delivery.
- Event and heartbeat code includes customer, marketing, owner-notification, and fulfilment-related actions.

In a staging process with `RESEND_API_KEY` absent, `sendEmail` fails closed and the outbox remains pending. That prevents customer delivery but does not produce a successful confirmation-email test.

A **controlled confirmation email only to `ren@theskinsciencecompany.com.au` is not safely enforceable with the current source**: the email recipient is the order's submitted `customerEmail`, and there is no staging-only recipient allowlist or redirect guard. Choosing Ren's address manually is not equivalent to an enforcement control.

### Safe decision point

Do not enable Resend for a real test order until either:

- the owner approves an explicit staging-only outbound-email allowlist/redirect design that permits only `ren@theskinsciencecompany.com.au`, or
- the owner approves the exact test order recipient and accepts the existing code's lack of technical recipient enforcement.

No code was changed in this assessment because adding that enforcement changes email-delivery behaviour and needs an explicit staging configuration decision.

## Recommended staged sequence after owner configuration

1. Provision the separate hosted staging runtime/database and test-only Stripe secret/webhook secret.
2. Verify a redacted status command shows: local or dedicated staging DB, test-mode Stripe key selected, staging `APP_URL`, and production email/notification/scheduler credentials absent.
3. Start with the existing mocked checkout/integration suites against that dedicated database.
4. Create one hosted Stripe **test-mode** Checkout session with a synthetic cart and synthetic address, then verify amount, currency, success/cancel URLs, and webhook signature handling.
5. Do not submit a card or payment unless the owner gives a separate explicit approval for that exact test payment.
6. Only after the staging-only email control is approved and configured, settle one authorised Stripe test payment and confirm exactly one transactional email to `ren@theskinsciencecompany.com.au`.
7. Delete/tear down the dedicated staging data and record results without copying customer or payment data into production.

## Current blockers and owner input

| Blocker | Needed owner/host action |
|---|---|
| No selected Stripe test-mode credential | Supply/configure a Stripe test-mode key in a separate staging runtime. Do not replace the live runtime key. |
| No separately configured hosted staging app/database | Provide or approve a dedicated staging origin and isolated database. |
| No verified staging test webhook | Configure a Stripe test webhook endpoint and signing secret for that staging origin. |
| No enforced test-email recipient limit | Approve an explicit staging-only allowlist/redirect design before transactional-email testing. |
| Production migration/backup state remains outside this assessment | Review the production migration ledger and complete the owner-controlled backup/restore plan before any production schema action. |
| Production owner sign-in | Still unverified. A sandbox lookup cannot confirm the live owner identity, password state, or reported login error. |

## Source references

- Stripe secret selection: `shared/runtimeSecrets.ts`
- Checkout persistence and hosted session creation: `server/commerce/checkout.ts`
- Webhook processing: `server/stripeWebhook.ts`
- Commerce outbox and transactional delivery: `server/commerce/worker.ts`
- Transactional email transport: `server/email/index.ts`
- Owner notification transport: `server/_core/notification.ts`
- Scheduled job endpoint/actions: `server/heartbeat.ts`
- Existing isolated validation: `docs/ISOLATED_LAUNCH_VALIDATION_2026-10-11.md`

## Implemented local staging safety boundary

The local staging process guard is implemented. It remains separate from the public runtime and does not change production configuration.

- `shared/stagingSafety.ts` rejects a process marked staging unless it uses a loopback `/reni_staging_*` database, a separate staging origin, `sk_test_` Stripe key, test webhook secret, dedicated session secret, and no owner-notification or scheduler credentials.
- `server/email/index.ts` blocks staging email by default. It permits only `ren@theskinsciencecompany.com.au` after an explicit one-address allowlist, explicit delivery enablement and a separate staging Resend credential are all present.
- `server/_core/notification.ts` returns `false` before any provider request in staging mode, so a test payment cannot trigger the production owner channel.
- `scripts/start-local-stripe-staging.sh` clears inherited owner, notification and heartbeat credentials before starting `node dist/index.js` in `NODE_ENV=staging`.

See [LOCAL_STRIPE_TEST_STAGING.md](./LOCAL_STRIPE_TEST_STAGING.md) for the reviewable local process plan and [STRIPE_TEST_STAGING_OWNER_HANDOFF_2026-10-13.md](./STRIPE_TEST_STAGING_OWNER_HANDOFF_2026-10-13.md) for the exact private staging configuration form. A hosted test Checkout remains blocked until the owner or host provides a separately configured reachable staging origin, database, Stripe test key and test webhook endpoint.
