# Product Metadata, Checkout and Mobile Safety Report — 13 October 2026

## Scope

This report records the safe, public-facing correction pass for the confirmed product-page metadata/routine-copy defects, empty checkout state, and RC-030 mobile overlap/contrast defect. It does **not** represent a live purchase, Stripe webhook, email delivery, production database migration, refund, order creation, credential change, or provider configuration change.

## Corrections

| Area | Confirmed issue | Implemented correction | Preserved behaviour |
|---|---|---|---|
| Product structured metadata | Product JSON-LD, Open Graph and Twitter images were relative paths rather than canonical absolute URLs. | The SEO helper resolves product, social and Organization image values to absolute `https://renicosmetics.com/...` URLs. | Canonical product image assets, approved product titles, AUD prices and availability remain unchanged. |
| Product routine copy | RECEPTORLIFT’s HowTo claimed “Full structural results”; Core FAQ referred to “prevent saturation”; STRESSDEFENSE referred to use before/without an occlusive moisturiser. | Visible accordion content, JSON-LD and CMS/public content projection use conservative cosmetic-routine copy. Publication rejects the identified unsupported result/routine wording. | Existing product order, underlying four product facts, pricing and purchase controls remain unchanged. |
| Empty checkout | An empty cart at `/checkout` rendered only a brief line and a back link, without global footer or a primary heading. | Added the existing customer navigation/footer shell, semantic `h1`, collection recovery link and Routine Finder link. | No payment session is created, no checkout form is submitted, and the non-empty checkout flow is unchanged. |
| Mobile Back-to-top | At 320×740 its centre was under the fixed mobile navigation, so a centre tap could activate Account. | Added a scoped mobile clearance rule above the bottom navigation and safe area. | Desktop placement and existing focus/click handling remain unchanged. |
| Footer email field | Placeholder was `rgb(89, 99, 103)` on the graphite footer (`rgb(28, 34, 37)`), a 2.61:1 contrast ratio. | Applied the existing light footer token: `rgb(191, 201, 202)`. | Subscription endpoint and email collection behaviour remain unchanged; no form was submitted. |

## Evidence and validation

| Check | Result |
|---|---|
| Failure-first focused tests | Confirmed the metadata, routine-copy and empty-checkout regressions before the correction. |
| Product/public-copy and staging guards | 5 files / 112 tests passed: product copy safety, customer source regression, admin recovery source guard, staging safety and staging email containment. |
| Full unit suite | 46 files / 345 tests passed. Six environment-gated integration files / 78 tests skipped because the ordinary run intentionally had no disposable integration database URL. Expected mocked-error logs and existing Vitest mock-placement warnings occurred, but no test failed. |
| Browser acceptance | 32/32 local customer checks passed at desktop 1440×1000, mobile 390×844 and compact mobile 320×740. The suite verified all four live PDPs’ AUD Offer prices, absolute product/social image metadata, rendered directions, empty checkout shell, no payment iframe/session submission, keyboard skip navigation, and RC-030 centre-tap safety. |
| RC-030 measured geometry | Back-to-top y=616–660; mobile navigation y=676.6–740; centre hit-test reached the button. A centre click scrolled to top without route navigation. |
| RC-030 measured contrast | Footer placeholder `rgb(191, 201, 202)` on `rgb(28, 34, 37)` = **9.52:1**. |
| Type/CSS/integrity | TypeScript check passed; customer stylesheet guard passed (`customerStylesheetBytes=83658`, `adminStylesheetBytes=54578`, 8 markers); `git diff --check` passed. |

## Isolated staging status

The sandbox-forwarded process URL is <https://3315-i5osxsazgysrelj6pwidk-f07bee46.sg2.manus.computer>. It is **not approved for a test checkout**: health and manifest currently expose mismatched release markers, and the declared local disposable MariaDB listener at `127.0.0.1:3312` was not reachable during this pass.

The keyless guard was re-run with the intended loopback schema shape and exact forwarded origin. It failed closed only because all three required private values are absent: Stripe test-mode secret key, webhook signing secret and 32+ byte staging session secret. Test email delivery is disabled, no allowlist/Resend credential is active, and the launcher unsets owner notification, heartbeat and platform-key variables. No secret values were read, shown or changed.

There is no browser-based private secret-entry form available in this task. The existing process-local terminal launcher accepts secrets using hidden `read -s` prompts, but it is not an owner-facing form and must not be treated as a secure remote handoff mechanism.

## Boundaries retained

- No production database write, migration or schema change.
- No real payment, order, refund, webhook or customer/staging email.
- No credentials, roles, passwords, MFA or provider settings changed.
- No unverified product results, clinical evidence, prices or ingredient claims added.
