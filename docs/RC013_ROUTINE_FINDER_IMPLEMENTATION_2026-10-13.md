# RC-013 — Routine Finder Preference Mapping Implementation

## Implemented behaviour

The Routine Finder is a **cosmetic preference guide**, not a diagnosis, biological assessment or suitability prediction.

| Selected preference | Displayed recommendation |
|---|---|
| Minimal or building | One current product mapped from the primary cosmetic concern. A different secondary concern appears separately as an optional addition. |
| Moderate | Primary-concern product plus a different secondary-concern product. Other current products appear as optional additions. |
| Full | The four current Phase 1 products. No optional-addition section is shown. |

The product mapping uses only existing approved roles:

| Cosmetic concern | First product |
|---|---|
| Expression-line appearance | NEUROVÉCTRIX™ Core |
| Firmness appearance | RECEPTORLIFT™ |
| Dullness / evening-routine preference | STRESSDEFENSE™ |
| Dryness / moisturising support | DERMASHIELD™ |

## Deliberate boundaries

- Age and sensitivity answers no longer affect product output and were removed from this customer flow.
- No medical suitability, diagnostic, biological, age-based or sensitivity-based inference is made.
- No quiz answer is sent to analytics or AI services by this change.
- No email is sent unless the shopper voluntarily submits an address. The existing email gate and Skip action remain.
- Existing product routes, prices, cart handlers and availability rules are unchanged.

## Evidence

- `server/routineFinder.test.ts`: four deterministic mapping cases, including a check that age/sensitivity values do not alter the plan.
- `scripts/atelier-route-acceptance.mjs`: synthetic browser coverage for minimal and full preferences, without form or email submission.
