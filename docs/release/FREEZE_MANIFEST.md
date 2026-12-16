# Freeze manifest — Round 4 final candidate

| Item | Value |
|---|---|
| Branch | `claude/reni-cosmetics-commercial-completion-2026-12-16` (never merged into main; not published) |
| Frozen candidate | The branch commit titled **"R4-12: final registers, instructions and freeze"**. Its exact hash is recorded outside the repository in `RENI_ROUND4_FREEZE.txt` and in the checksum file, because a commit cannot contain its own hash. |
| Last code change | `00d8b06` (R4-11). R4-12 changes documentation only. |
| Manus handover base | `2d33e263` |
| Immutable baseline | `92546f2` |
| Round 4 start | `91d9434` |
| Node / pnpm | Node 22; pnpm 10.34.5 (`packageManager`) |

## Verification at freeze
| Check | Result |
|---|---|
| TypeScript (`pnpm check`) | OK |
| Full suite, MariaDB 10.11 | 70 files, **566 / 566** passed |
| Full suite, TiDB 8.5.3 | 70 files, **566 / 566** passed |
| Trading day (100 journeys, admin rehearsal, reconciliation) | 159 PASS, 0 FAIL (on the R4-11 code) |
| Independent review | 11 findings: 9 fixed, 2 recorded as Manus gate or deploy step (`INDEPENDENT_REVIEW_REPORT.md`) |
| Clean-extract verification | Recorded in `RENI_ROUND4_FREEZE.txt` (frozen install, type check and suite from the archive) |

## Archive set (delivered alongside the repository, not inside it)
- `RENI_ROUND4_FINAL.zip`: a clean clone of the branch at the frozen commit, including `.git`. It excludes `node_modules`, `dist` and local simulation output.
- `RENI_ROUND4_CUMULATIVE.patch`: `git diff 92546f2..<freeze>`
- `RENI_ROUND4_INCREMENTAL.patch`: `git diff 91d9434..<freeze>`
- `RENI_ROUND4_FINAL.sha256`: SHA-256 of the three files above
- `RENI_ROUND4_FREEZE.txt`: the freeze hash and the clean-extract results

## Index of release documents
| Deliverable (brief §14) | File |
|---|---|
| Requirement closure register | `REQUIREMENT_CLOSURE_REGISTER.md` (+ `requirements/` baseline) |
| Changed-files register | `CHANGED_FILES_REGISTER.md` |
| Feature preservation register | `FEATURE_PRESERVATION_REGISTER.md` |
| Claims and imagery registers | `../compliance/OWNER_CLAIMS_APPROVAL_REGISTER.md`, `../compliance/CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md` |
| Missing assets and Lighthouse | `MISSING_ASSETS_AND_LIGHTHOUSE.md` |
| Financial reconciliation | `FINANCIAL_RECONCILIATION.md` |
| Customer and admin rehearsal evidence | `TRADING_DAY_SIMULATION.md`, `evidence/trading-day/` |
| Security and dependencies | `SECURITY_DEPENDENCY_REVIEW.md` |
| Rate limits | `RATE_LIMIT_ARCHITECTURE.md`, `RATE_LIMIT_AUDIT_CHECKLIST.md` |
| First-click Add to Cart | `ADD_TO_CART_INVESTIGATION.md` |
| Privacy, settings and notifications | `PRIVACY_SETTINGS_NOTIFICATIONS_VERIFICATION.md` |
| Database engines and recovery | `DATABASE_ENGINE_COMPATIBILITY.md` |
| Manus compatibility | `MANUS_COMPATIBILITY_REPORT.md` |
| Independent review | `INDEPENDENT_REVIEW_REPORT.md` |
| Owner decisions | `OWNER_DECISIONS_ROUND4.md` |
| Deploy and rollback | `DEPLOY_AND_ROLLBACK.md` |
| Instructions | `/CODEX-ACCEPTANCE-INSTRUCTIONS.md`, `/MANUS-STAGING-INSTRUCTIONS.md`, `/CLAUDE.md`, `/AGENTS.md` |
