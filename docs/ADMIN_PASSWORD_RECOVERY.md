# Administrator Password Recovery

**Release candidate:** `rc-20260923-admin-recovery-email-compat`
**Scope:** An administrator-only password recovery flow. It does not alter customer authentication, roles, MFA settings, database schema, Stripe, or product data.

## Owner steps

1. Open [the admin sign-in page](https://renicosmetics.com/admin/login).
2. Select **Forgot your password? Reset it securely**.
3. Use the existing admin email address. The request screen always gives the same confirmation response, whether or not an eligible account exists.
4. Open the one-time link in the recovery email. The link expires after one hour.
5. Choose and confirm a new password in the private admin form. It must contain at least eight characters, including a letter and a number.
6. Select **Save new password**, then return to the admin sign-in page. The flow never signs the owner in automatically.

## Security controls

The request endpoint is limited to five recovery operations per IP address every fifteen minutes. It only issues a link for an existing admin account with a local password and returns the same response for all email addresses. The URL is fixed to `https://renicosmetics.com`, never derived from a request host.

The reset token is signed, expires after one hour, has a dedicated issuer, audience and purpose, and includes the current administrator credential version. The password update checks the account's role, previous password hash and MFA state in one conditional database update. Consequently, two simultaneous submissions of the same link cannot both succeed. A successful password change preserves the role and MFA configuration but changes the credential version, invalidating prior first-party admin sessions. It creates no new session.

The reset page is excluded from storefront analytics, marked `noindex,nofollow`, served with `Referrer-Policy: no-referrer` and `Cache-Control: no-store`, and removes the token from the browser URL after a successful reset. Tokens, password hashes and secrets are not logged.

## Verification

`pnpm check`, `pnpm test` and `pnpm build` passed. The test suite reported **36 passed test files, 3 skipped test files, 283 passed tests and 67 skipped tests**. The local browser acceptance check verified the recovery link, private request/reset pages, no-referrer and no-store response headers, no analytics requests, and generic handling of an invalid token. The database-backed concurrency integration test remains guarded for the pre-existing isolated `reni_audit` environment; its local database service was unavailable during this change and was not restarted or provisioned.

## Production repair evidence

The initial live request failed before email delivery because the production `users` table predates two pending-MFA enrolment columns selected by the first recovery query. The recovery and first-party admin session lookups now select only stable existing columns and provide pending-MFA values in memory. A subsequent live request reached the email layer but did not contact Resend because the production database also lacks the optional `emailSuppressions` table. The final compatibility change handles only Drizzle-wrapped missing-table errors and only for the administrator password-recovery email. All other transactional, marketing, consent, unsubscribe and database errors remain fail-closed. No migration, account, role, MFA setting, password or provider credential was changed.

## Delivery status

The public release was verified at `rc-20260923-admin-recovery-email-compat`. One authorised recovery request was then made for the existing owner account. **Resend accepted delivery.** No token or recovery link is stored in this document or surfaced to staff. The owner must open the one-time email link and personally choose, confirm and submit the new password.
