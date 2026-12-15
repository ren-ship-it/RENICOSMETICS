# Stripe Test Staging — Owner/Host Handoff

## Purpose

Use this checklist to configure a **separate test staging runtime** for one controlled Stripe test checkout. It must not alter `renicosmetics.com`, its production database, live Stripe credentials, customer records, fulfilment services, or production email settings.

> Enter all secrets only in the host's secure environment-variable form. Do not paste them into chat, source control, browser URLs, screenshots, or support tickets.

## Private staging configuration form

Create or select a distinct staging service/environment, then complete these fields there.

| Secure field | Required value or rule | Verification before starting |
|---|---|---|
| `NODE_ENV` | `staging` | Exact value shown in the staging environment |
| `RENI_STAGING_MODE` | `true` | Exact value shown in the staging environment |
| `DATABASE_URL` | Separate staging database only; local uses a loopback database named `reni_staging_*` | Does not match the production database host or name |
| `APP_URL` | Separate staging URL only; local uses `http://127.0.0.1:<port>` or `http://localhost:<port>` | Does not equal `https://renicosmetics.com` |
| `RENI_SESSION_SECRET` | New staging-only value of at least 32 bytes | Marked present; never display it |
| `RENI_STRIPE_SECRET_KEY` | Stripe **test-mode** secret key only (`sk_test_…`) | Status confirms test mode; never display it |
| `STRIPE_WEBHOOK_SECRET` | Secret from the matching Stripe **test-mode** webhook endpoint | Marked present; never display it |
| `OWNER_EMAIL` | **Leave absent** | Absent |
| `BUILT_IN_FORGE_API_KEY` | **Leave absent** | Absent |
| `HEARTBEAT_SECRET` | **Leave absent** | Absent |
| `RESEND_API_KEY` | Leave absent for checkout/session and webhook testing | Absent |
| `RENI_STAGING_TEST_EMAIL_DELIVERY` | Leave absent or `false` until the exact email test is approved | Disabled |
| `RENI_STAGING_EMAIL_ALLOWLIST` | Leave absent until the exact email test is approved | Absent |

The application rejects a staging runtime that uses a non-loopback `reni_staging_*` database, public origin, live Stripe key, missing webhook secret, short session secret, or inherited owner/scheduler notification credentials.

## Stripe Dashboard setup (test mode only)

1. In the Stripe Dashboard, switch to **Test mode**.
2. Create a webhook endpoint for the separate staging HTTPS URL: `https://<staging-host>/api/stripe/webhook`.
3. Select only the events the application already handles for checkout settlement; do not attach the endpoint to the live domain.
4. Put the endpoint signing secret only in the staging `STRIPE_WEBHOOK_SECRET` field.
5. Confirm the staging service uses only the Stripe test secret key. Do not replace or edit the production key.

## Controlled test sequence

1. Build the current source and run `pnpm exec tsx scripts/staging-readiness.ts`. It must report `safe: true` without exposing any values.
2. Verify `/api/health` on the staging origin and confirm success/cancel URLs remain on that origin.
3. Create one test Checkout session using a synthetic cart and synthetic contact/address details. Do **not** enter a card or submit payment yet.
4. Review currency, amount, success/cancel URLs, and that the Stripe event reaches only the staging webhook.
5. Obtain explicit approval before submitting the exact Stripe **test** payment.
6. Only after separate approval for transactional email, use a dedicated staging Resend credential and set all three of these staging-only fields:
   - `RENI_STAGING_TEST_EMAIL_DELIVERY=true`
   - `RENI_STAGING_EMAIL_ALLOWLIST=ren@theskinsciencecompany.com.au`
   - `RESEND_API_KEY=<separate staging credential>`
7. Confirm one order confirmation reaches only `ren@theskinsciencecompany.com.au`, then tear down the test database and retain only redacted validation results.

## Current boundary

This handoff does not create a hosted staging origin, configure Stripe, add a secret, create an order, charge a card, send email, or change production. The missing owner/host inputs are a separate staging origin/database, a Stripe test-mode key, the matching test webhook endpoint/secret, and—only for the final controlled email check—a separate staging Resend credential.
