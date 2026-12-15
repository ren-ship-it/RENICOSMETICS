# Owner-Ready Stripe Test Staging Secure Entry Form

## Safety boundary

> **Do not enter any of these values in the current `renicosmetics.com` production environment.** The current project’s native secret form targets that deployment; using it before a separate staging service/origin exists would be a production configuration change.

Create or select a **separate staging service/environment** first. Its database, origin and Stripe webhook must be dedicated to staging. The former disposable sandbox process on port 3315 is **stopped** and must not be treated as a current test target. Start a fresh, short-lived forwarded process only when the owner is privately ready to enter real test values; stop it again after the bounded test.

No secret form has been opened and no value has been requested or entered in this task.

## Step 1 — Establish isolated non-secret settings

Set these values in the staging service configuration, not in production:

| Field | Exact permitted rule | Reject if |
|---|---|---|
| `NODE_ENV` | `staging` | Any other value |
| `RENI_STAGING_MODE` | `true` | Missing or false |
| `DATABASE_URL` | A dedicated loopback/local database named `/reni_staging_<name>` for local validation, or a separately hosted staging database when the source guard is extended and reviewed for that host | It is production-like, points at the current remote database, or shares a production schema |
| `APP_URL` | The distinct staging origin only; for the current disposable process, `https://3315-i5osxsazgysrelj6pwidk-f07bee46.sg2.manus.computer` | It is `https://renicosmetics.com` or any live customer origin |
| `STAGING_PORT` | `3315` for the current disposable process | It differs from the forwarding port |
| `RENI_STAGING_FORWARDED_PORT` | `3315` for the current disposable process | It differs from `STAGING_PORT`/the actual listener port |
| `RENI_STAGING_TEST_EMAIL_DELIVERY` | Leave unset or `false` initially | `true` before separate email approval |
| `RENI_STAGING_EMAIL_ALLOWLIST` | Leave unset initially | Any value before separate email approval |

Leave these **absent** in staging: `OWNER_EMAIL`, `BUILT_IN_FORGE_API_KEY`, `HEARTBEAT_SECRET`, and `RESEND_API_KEY`.

## Step 2 — Process-only private secret entry for the disposable process

The native deployed-project secret card remains intentionally out of scope because it targets the live deployment. Do **not** place staging values there. The disposable process instead uses `scripts/start-local-stripe-staging-private.sh`, which prompts in a private owner-controlled terminal and keeps values only in the child-process environment. It neither writes a dotenv file nor prints values.

| Secret key | Owner enters | Validation rule | Purpose |
|---|---|---|---|
| `RENI_SESSION_SECRET` | A new staging-only random value | At least 32 bytes; never reuse production | Staging session signing |
| `RENI_STRIPE_SECRET_KEY` | Stripe **test-mode** secret key | Must begin `sk_test_` | Stripe test Checkout only |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the matching **Stripe test-mode** staging webhook | Must be present | Validates staged webhook events |

For a local-only session-secret generation step, run this only in a private terminal, then paste the result directly into the private process prompt:

```bash
openssl rand -base64 48
```

Do not send the generated value to chat or save it in a project file.

## Step 3 — Configure Stripe without touching live mode

1. Open Stripe Dashboard and switch to **Test mode**.
2. Create a webhook for the separate staging HTTPS origin: `https://<staging-origin>/api/stripe/webhook`.
3. Select only application checkout-settlement events already handled by this project.
4. Paste that endpoint’s signing secret only into the staging `STRIPE_WEBHOOK_SECRET` field.
5. Confirm the staging service uses its `sk_test_` key and its success/cancel URLs both return to the staging origin.

## Step 4 — Fail-closed preflight

Run the redacted local readiness check before a session is created:

```bash
pnpm exec tsx scripts/staging-readiness.ts
```

It must report `safe: true`. The code refuses staging startup unless all of these are true: staging mode is explicit, the database/origin are separate, the selected Stripe key is test mode, a webhook secret exists, the session secret is long enough, the forwarded URL port exactly matches the local listener, and owner-notification/scheduler credentials are absent.

## Step 5 — Controlled test sequence

1. Run the existing isolated test suites against synthetic data.
2. Create **one** Stripe test Checkout session with a synthetic cart and synthetic contact/address details. Do not pay yet.
3. Verify the amount, currency, success/cancel URLs and test webhook destination.
4. Obtain separate approval showing the exact test-payment payload before entering a Stripe test card.
5. Only after a separate email approval, add a **separate staging Resend credential** and exactly these fields:
   - `RENI_STAGING_TEST_EMAIL_DELIVERY=true`
   - `RENI_STAGING_EMAIL_ALLOWLIST=ren@theskinsciencecompany.com.au`
   - `RESEND_API_KEY=<separate staging credential>`
6. Confirm one transactional message reaches only the allowlisted inbox, then tear down the dedicated test data and retain redacted evidence only.

## Current blockers

No staging process or local staging database is currently running. A real Stripe test Checkout remains blocked until the owner privately enters a Stripe test-mode key and matching test webhook secret into a newly started isolated process. The email step is additionally blocked until a separate staging Resend credential is available and its one-address allowlist is deliberately enabled. No key, webhook, email credential, test checkout, order, payment or message has been used in this task.

## Evidence paths

- `shared/stagingSafety.ts`
- `scripts/start-local-stripe-staging.sh`
- `scripts/start-local-stripe-staging-private.sh`
- `scripts/staging-readiness.ts`
- `server/stagingSafety.test.ts`
- `server/stagingEmail.test.ts`
- `server/stagingNotification.test.ts`
