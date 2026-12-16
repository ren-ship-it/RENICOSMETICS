# Privacy leakage, settings downstream and notification recovery (Round 4, R4-6)

Local synthetic database (`reni_dev` on MariaDB), local application on port 3411, email and other providers disabled (`RENI_BLOCK_EXTERNAL`). No production data, no real email.

## 1. Private-value leak scan

Script: `scripts/e2e/privacy-leak-scan.cjs`.

The scan seeded these sentinel private values:
- licence numbers (with "show publicly" off)
- the private certification record
- a synthetic customer: email, phone and street address
- an order for that customer
- an enquiry with its own email and phone
- the admin fixture email
- the session signing secret

It then visited 48 public routes as an anonymous visitor: every storefront page, both Phase 2 product URLs, the admin sign-in and recovery pages, `robots.txt`, `sitemap.xml` and a 404. It also called the public procedures directly: order tracking with the wrong email, product list, FAQ and settings.

Every response body, response header and rendered page was searched.

| Check | Result |
|---|---|
| 2,410 responses and rendered pages searched for 9 sentinels | **0 hits** |
| Positive control: switching "show licence numbers publicly" on | The licence number appears in the public settings response (1 hit). Off again: 0. The certification record: 0 in both states. |
| Order tracking with the wrong email | No order data returned. With the correct email, the customer sees only their own address (expected). |
| Server log after the scan, including an enquiry submission | 0 occurrences of any sentinel (emails, phones, address, licence, certification, admin email) |
| Analytics storage | Paths are allow-listed (`safePath` / `journeyPath`); query strings, referrers and search text are dropped by design, so a typed email or order number cannot be stored. Without consent, no events are stored (0 rows after the scan). |

Existing automated tests that still pass:
- licence private until the switch is on, certifications never public (`customer-communications.integration.test.ts`)
- the public settings filter (`publicSettings`)

The dev database was restored to its earlier values after the scan.

## 2. Settings: downstream effect

The admin settings page writes only the 23 registered settings (`shared/siteSettingsRegistry.ts`). Every setting that is not shown on the website carries the label "Stored only: not currently shown on the website", so the admin is not misled.

| Setting | Storefront effect | Verified by |
|---|---|---|
| Announcement bar, footer tagline, ABN, licence numbers, licence public switch | Yes | `scripts/settings-roundtrip-acceptance.cjs` (edit → save → reload → signed-out storefront), plus the 21 earlier round-trip checks |
| Instagram, Facebook, TikTok, YouTube | Yes (footer) | **Round 4 browser check:** a set YouTube link appears in the footer; a cleared Instagram link hides the icon; restored defaults return. Plus the integration test "a cleared social link stays cleared". |
| Enquiry acknowledgement switch | Yes (email and FAQ wording) | Integration tests: default off, nothing queued; on, queued once, confirms receipt only, states that the enquiry has not been reviewed |
| "Our Standard" strip (4), contact email, phone and address, business name and address, certifications | Stored only | Labelled "Stored only" in the admin page |

## 3. Notifications: retries, duplicates, provider failure, restart

| Scenario | Evidence |
|---|---|
| One email per business event | Test: deterministic id, a second queue is refused |
| A second drain never resends | Test |
| Crash after sending, before recording | Test: retried with the same provider idempotency key, so no duplicate email |
| Provider rejection | Test: backs off with the error recorded; fails after the attempt limit; staff can retry |
| Failing addresses cannot block newer emails | Test |
| Bounced or complained recipient | Test: not emailed; marked blocked |
| No provider configured | Test: waits without using attempts |
| **Real process restart (Round 4)** | An email was queued, then the server process was killed (`kill -9`) and restarted. The row was still `pending`, 0 attempts. The heartbeat job `commerce_reconcile` (authenticated with a synthetic secret) examined it and left it waiting with "Email provider is not configured", still 0 attempts. A wrong heartbeat secret returns 401. |

**Manus gate:** delivery after a restart depends on the scheduler calling `POST /api/heartbeat?job=commerce_reconcile` with `HEARTBEAT_SECRET` (at least 32 characters). No timer runs inside the application. On staging, confirm that the scheduled task exists and that its last run shows `ok: true`. Until then, queued emails are sent only when another event triggers a drain, or when staff use "Retry" in the email queue.

Providers stay disabled. No real email was sent.
