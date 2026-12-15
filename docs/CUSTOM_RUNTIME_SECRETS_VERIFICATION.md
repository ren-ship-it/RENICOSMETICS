# Custom Runtime Secret Verification

**Date:** 23 September 2026  
**Scope:** Reni Cosmetics deployment candidate only. No publish, live database write, payment, refund, customer email, credential value disclosure, or checkout session creation was performed.

## Result

The native secure-secret form supports the custom server-only names `RENI_SESSION_SECRET` and `RENI_STRIPE_SECRET_KEY`. The reserved built-in names remain unchanged.

| Check | Result |
|---|---|
| `RENI_SESSION_SECRET` present | Yes |
| `RENI_SESSION_SECRET` meets the minimum 32-byte runtime rule | Yes |
| Development server starts without an injected replacement `JWT_SECRET` | Yes |
| `/api/health` responds from the configured server | Yes |
| `RENI_STRIPE_SECRET_KEY` present | Yes |
| Read-only Stripe authentication succeeds | Yes |
| Hosted Checkout session created | No, intentionally not attempted |

## Runtime precedence

The server now selects custom values in preference to legacy values. If either custom name is explicitly supplied but invalid, the process fails closed and does not silently fall back to the legacy value.

| Purpose | Preferred custom name | Legacy name used only when custom name is absent |
|---|---|---|
| Session signing | `RENI_SESSION_SECRET` | `JWT_SECRET` |
| Server-side Stripe API | `RENI_STRIPE_SECRET_KEY` | `STRIPE_SECRET_KEY` |

The runtime secret values are not recorded in this document or in source control.

## Safe owner procedure

Generate the session secret privately with a password manager or local cryptographically secure generator, then paste it only into the native secure-secret form. Use a stable secret of at least 32 bytes. Do not change it casually because prior signed sessions will no longer validate.

Before publishing, complete the pending staged hosted-Checkout verification using synthetic, non-deliverable details and without entering a payment method or submitting a payment. This remains a distinct check from the read-only authentication result.

## `.env.example` note

This project does not currently contain an `.env.example` file. The managed WebDev environment prohibits creating or editing `.env` and `.env.example` through source changes, so the authoritative configuration reference is [DEPLOYMENT.md](./DEPLOYMENT.md) and the native secure-secret form.
