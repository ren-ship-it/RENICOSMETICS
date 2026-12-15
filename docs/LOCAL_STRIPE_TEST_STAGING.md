# Local Stripe Test Staging

## Purpose

This runbook starts a **separate local staging process** for controlled Stripe test-mode verification. It is not a production deployment and it does not share the production database, public origin, owner notifications, scheduler trigger, or live Stripe key.

## Guarded boundary

`shared/stagingSafety.ts` and `scripts/start-local-stripe-staging.sh` require all of the following before the process starts:

| Requirement | Required staging value |
|---|---|
| Process mode | `NODE_ENV=staging` and `RENI_STAGING_MODE=true` |
| Database | A loopback-only URL whose database name begins `reni_staging_` |
| Origin | `http://localhost`/`http://127.0.0.1` or a separately named HTTPS staging origin |
| Stripe key | `RENI_STRIPE_SECRET_KEY` starting `sk_test_` |
| Webhook | A staging-only `STRIPE_WEBHOOK_SECRET` |
| Session | A separate `RENI_SESSION_SECRET` with at least 32 bytes |
| Notifications/scheduler | `OWNER_EMAIL`, `BUILT_IN_FORGE_API_KEY`, and `HEARTBEAT_SECRET` absent |

The source rejects a staging process that does not meet these conditions. It does not alter production configuration.

## Email containment

Outbound email is blocked by default in staging. To permit one authorised transactional test email, all three settings are required in the staging process only:

```text
RENI_STAGING_TEST_EMAIL_DELIVERY=true
RENI_STAGING_EMAIL_ALLOWLIST=ren@theskinsciencecompany.com.au
RESEND_API_KEY=<separate staging credential>
```

No other recipient is permitted by the staging sender. Owner notifications remain blocked in staging even after test email delivery is enabled.

## Required owner/host configuration

The current project configuration is production-like and does **not** provide a separate hosted staging app, database, Stripe test key, test webhook, or isolated secret scope. Adding these values to the existing production project secret form would be unsafe because it can affect the public runtime.

A host-provided staging environment or a local owner-controlled environment must provide the values privately. Do not paste secrets into chat or source files.

## Start sequence

1. Create a disposable local MariaDB schema such as `reni_staging_checkout` bound to loopback only and migrate it.
2. Build the source: `pnpm build`.
3. Provide the separate staging variables through the local process environment.
4. Run `pnpm exec tsx scripts/staging-readiness.ts`; it must return `safe: true`.
5. Start `scripts/start-local-stripe-staging.sh`.
6. Confirm the local origin, Stripe test-mode key selection, and test webhook endpoint before creating a test Checkout session.
7. Do not submit a test payment or enable test email delivery until the owner approves the exact test payment and email step.
8. Tear down the local database after the test and retain only redacted results.

## Limit

The local process can prove controlled application behaviour but cannot receive a Stripe-hosted webhook without an owner-provided reachable staging origin and test-mode webhook endpoint. That hosted configuration remains an owner/host action.
