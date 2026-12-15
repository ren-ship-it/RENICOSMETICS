# Packaging Media Deployment Candidate

**Candidate fingerprint:** `rc-20260923-packaging-media`  
**Prepared:** 23 September 2026  
**Publication status:** **Deployed successfully after checkpoint `7792859b`**

## Scope completed in source

The storefront now uses a typed slug-based media registry at `client/src/data/productMedia.ts`. The registry maps the owner-approved three-serum campaign image to the desktop homepage hero and the Core airless-pump portrait to the mobile hero. It maps the four currently available products to their approved product portraits: NEUROVÉCTRIX Core 15 mL airless serum pump, RECEPTORLIFT 30 mL airless serum pump, STRESSDEFENSE 30 mL airless serum pump, and DERMASHIELD 50 mL airless cream pump.

The registry is applied when static and API catalogue records are presented. It also normalises persisted cart items by slug without changing the customer’s quantity or price. Storefront consumers covered by this route include the homepage, Shop, search, product pages and structured data, quick view, recommendations, comparison, quiz and routine flows, bundle, account and wishlist surfaces, cart drawer, saved cart, full cart, checkout, and admin previews. Eye-Lift and Lipovectrix remain unavailable; no substitute portrait or old rollerball/pen image is displayed as if it were their finished packaging.

Customer-facing routine content was also updated to remove old rollerball, drop-count and obsolete dispenser instructions. The three currently available serum products use airless serum-pump wording, while DERMASHIELD uses airless cream-pump wording. No new dosage or efficacy claim was introduced.

## Validation completed

| Check | Result | Evidence |
|---|---:|---|
| TypeScript | Passed | `pnpm check` |
| Unit/regression suite | 274 passed; 64 intentionally skipped integration cases | `pnpm test` |
| Production build | Passed | `pnpm build` |
| Packaging browser acceptance | 8 of 8 passed | `scripts/packaging-media-acceptance.mjs` |
| Desktop hero | Passed | Approved campaign image present |
| Mobile hero | Passed | Core airless-pump portrait present |
| Product pages | Passed | All four current product pages show the registry portrait and matching structured-data image |
| Legacy saved cart | Passed | Image normalised by slug; quantity and price unchanged |
| Cart drawer | Passed | Shows the normalised image and shipping eligibility state |
| Existing cart smoke check | Passed | `scripts/cart-related-image-smoke.mjs` confirms visible Core media on the product and home surfaces, cart drawer controls, and shipping-unlock state |
| Conflicting dispenser wording scan | No remaining matches in active source | Read-only search over customer source |

The release fingerprint is `rc-20260923-packaging-media`. After the checkpoint, both `https://renicosmetics.com` and the project domain reported that fingerprint through `/api/health` and `/release.json`. The image-only media delta deployed without a database migration.

The only intentionally retained legacy image URL is a synthetic `legacy.example` value inside the packaging acceptance test. It proves saved-cart normalisation and is never rendered as customer content. No known old packaging URL remains in active customer-facing source.

## Read-only provider and launch checks

Read-only authentication checks succeeded for the configured Stripe and Resend credentials. No Checkout session, charge, refund, customer email, or campaign email was created. The custom runtime session and Stripe-secret variables were present in the environment, and the existing legacy variables were also present. The runtime resolver gives the explicit custom Reni variables priority and fails closed when an explicitly supplied custom value is invalid.

The public branded and project domains both returned HTTPS validation success and HTTP 200 for `/health` at `rc-20260923-packaging-media`. This confirms that the packaging candidate is live on both verified origins.

## Pre-existing launch-readiness gaps

A read-only database ledger comparison found **32 source migration files** but only **16 source hashes matched in the connected database**, with **16 source migrations pending** and **one database migration hash not found in the current source tree**. The pending source set is `0005` through `0015`, plus `0027_audit_integrity`, `0028_session_journeys`, `0029_launch_readiness`, `0030_mfa_encryption`, and `0031_launch_operations`. This is an unsafe migration state. A tested database backup and migration-history review are required before any live migration or before enabling source features that depend on the unmatched schema.

Staff MFA enforcement is not enabled and the MFA encryption key is missing. The heartbeat signing secret is missing, and the only visible Manus schedule is a paused, one-off Stripe reminder rather than an active commerce-job schedule. The Resend webhook signing secret is missing. An error-monitoring DSN is present, but no Sentry/error-monitoring SDK integration was found in the server or client source. Customer photo uploads remain intentionally unavailable until a private-storage design is implemented; the public storage proxy should only serve approved public assets.

> Local tests and the checks in this document are not production security certification. The media source deployed automatically after its saved checkpoint. No live database migration, secret change, payment, refund, or email delivery action was performed.

## Required owner decisions before broader commerce launch

1. Review the database’s unknown migration hash and the 16 pending source migrations. Take and test a backup before approving any migration run.
2. Configure and test MFA enrolment/recovery, then enable staff MFA enforcement and set the separate MFA encryption key.
3. Configure the heartbeat signing secret and register the required scheduled jobs. Confirm actual successful runs and alerts.
4. Configure and verify the signed Resend webhook for delivery, bounce, and complaint events.
5. Connect the existing monitoring DSN to a real client/server monitoring SDK, then verify a controlled non-customer error is captured.
6. Before relying on database-backed launch features, reconcile the migration history in staging and verify the affected operational flows. The new packaging media is already live on both domains at `rc-20260923-packaging-media`.
