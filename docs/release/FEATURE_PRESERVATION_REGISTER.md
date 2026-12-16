# Feature preservation register — immutable baseline `92546f2` to freeze

## Mechanical checks (re-runnable)
| Check | Baseline | Freeze | Result |
|---|---|---|---|
| Client routes (`path="…"` in `client/src/App.tsx`) | 83 | 83 | None removed, none added |
| tRPC procedures (server, excluding tests) | 239 | 246 | **None removed**; 7 added: `system.requestOrigin`, bundle policy get/set, finance `report`, `emailDelivery`, `retryEmail`, `retryNotification` |
| Deleted or renamed files (`git diff --diff-filter=DR`) | — | 0 | No file removed |
| NÛRÊ page `client/src/pages/NurePage.tsx` | — | unchanged | `git diff 92546f2..HEAD -- client/src/pages/NurePage.tsx` is empty |
| NÛRÊ copy or assets elsewhere | — | unchanged | No added or removed line outside `docs/` mentions NÛRÊ or NURE |
| Database | — | additive only | Migrations 0032–0037 add columns, tables, indexes and one enum member; nothing dropped |

## Intentional behaviour changes (each one tightens, nothing removed)
| Feature | Change | Why | Reversible by |
|---|---|---|---|
| Phase 2 products (LIPOVECTRIX, Eye-Lift) | Not served by public APIs, content workspace, waitlist or copilot | Unapproved claims (brief §4) | Owner approval, then phase 1 |
| Product, FAQ, bulk-import, AI-draft and workspace copy | Prohibited claim wording refused at publication | Cosmetic claims only | Reword the copy; the rule stays |
| Customer review photos | Storefront option hidden; upload refused unless `REVIEW_PHOTOS_ENABLED=true` | Consent, ownership and moderation are missing (owner decision C5) | Owner decision plus a build |
| New referral links | Paused (existing codes still work) | Owner decision FR-15 | Setting |
| Enquiry acknowledgement email | Default off | Owner decision B10 | Setting |
| Order status | "Refunded" set only by the refund process; refunded orders closed; fulfilment needs payment | Financial integrity | — |
| Checkout | A packing notice blocks orders above the parcel limit before payment (the server rule was already there) | Customer clarity | The parcel-limit setting (owner A1) |
| Exit-intent modal on touch | Waits 1 s without touch; any touch cancels | First-click Add to Cart mechanism | Code |
| Page transition | Opacity only (no transform) | Fixed bars anchored correctly | Code |
| Rate limits | Per-client and per-staff allowances; no automatic client retry on 4xx/429 | Shared-address lockouts | `rateLimits.ts` |
| Review request, reorder, cart reminders | Paid orders only; once per order; marketing consent and unsubscribe | Spam Act and complaints | — |
| Admin lists | "Unavailable" with Retry on failure instead of an empty state | Avoid duplicate entries during an outage | — |

## Functional confirmation by rehearsal
The trading-day simulation exercised the storefront, checkout, gift cards, admin fulfilment, refunds, inbox, heartbeat and finance panel end to end on the frozen code: 159 PASS, 0 FAIL (`TRADING_DAY_SIMULATION.md`). The full suite is 70 files and 566 tests on MariaDB and TiDB.
