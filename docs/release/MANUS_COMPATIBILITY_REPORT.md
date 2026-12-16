# Manus compatibility report — Round 4 candidate

Everything here was verified **locally**: on MariaDB 10.11, MySQL 8 and TiDB 8.5.3, on a local production build, and with Chromium. Nothing was verified on Manus, because the hosted site, production data and the Manus builder were not accessible from development. Each row therefore ends in a staging check (`MANUS-STAGING-INSTRUCTIONS.md`).

| Area | Local result | Risk on Manus | Staging check |
|---|---|---|---|
| Package manager | pnpm 10.34.5 with a frozen lockfile: up to date. Overrides are in `pnpm-workspace.yaml` | A pnpm 9 builder ignores or rejects the overrides | §1.1 |
| Build mode | `vite build` with NODE_ENV unset gives a correct production bundle. With `NODE_ENV=development` during the build, the debug collector is injected | Collector in the published HTML | §1.3 |
| Inline Manus runtime | About 367 KB inline per page (local Lighthouse) | Performance | §7.1 / owner D5 |
| Database engine | TiDB 8.5.3: all migrations, READ COMMITTED, full suite 566/566 | TiDB Serverless isolation not confirmed | §3.3 |
| Migration ledger | The preflight detects the silent-skip hazard. An October-style ledger is BLOCKED | Production ledger state unknown | §3.2 |
| Migrations 0032–0037 | Additive and safe to re-run; rehearsed with interrupted runs, roll-forward and backup/restore | — | §3.2 |
| Proxy and rate limits | Correct with `TRUST_PROXY_HOPS=1` and distinct X-Forwarded-For values (100 journeys, 0 rate-limit failures) | With 0, everyone shares one bucket; limits are per instance | §2 |
| Scheduler | `/api/heartbeat` accepts the job in the body or the query; secret ≥32 characters | No scheduler, so no reminders, reconciliation or alerts | §4 |
| Stripe | Loopback stub: checkout, webhooks, refunds, declined and late-failed refunds, A$0 settle | Real API behaviour for A$0 and under A$0.50; refund events not subscribed | §2, §5 |
| Email | Providers disabled; the outbox survives restarts; suppression and unsubscribe work | Sending domain and DNS | §5.1 |
| Object storage | Not available locally (`/manus-storage` 404). Uploads were tested for validation only | Asset delivery | §7 |
| Real devices | Chromium device emulation only | First-click Add to Cart | §6 |
| Copilot snapshot | Phase 1 only once re-synced | Stale snapshot | §2 (sync after deploy) |
| Secrets | `RENI_*` custom names preferred; a blank value fails closed; a leak scan found 0 private values | — | §2, §7.2 |

**Conclusion:** no code-level incompatibility is known. The candidate is ready for **Manus staging**, not for production. Production needs the staging table in `MANUS-STAGING-INSTRUCTIONS.md` §9 completed and explicit owner approval.
