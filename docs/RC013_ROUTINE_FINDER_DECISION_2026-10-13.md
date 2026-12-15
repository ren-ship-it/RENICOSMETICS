# RC-013 — Routine Finder Recommendation Decision

## Confirmed current behaviour

The current Routine Finder maps a shopper’s selected primary concern to one product, maps the secondary concern to another product, always adds DERMASHIELD™, and then adds NEUROVÉCTRIX™ Core for the “sensitive” and “very sensitive” selections. The `routine` answer changes the outcome only when it is `full`, which adds all four Phase 1 products. Results are displayed in a fixed protocol order rather than with the selected primary concern first.

For the recorded selection **primary: dullness/stress; secondary: dryness/barrier; age: 30s; very sensitive; routine: minimal (1–2 steps)**, the current rule yields:

1. NEUROVÉCTRIX™ Core — shown as “Start here” due to fixed ordering;
2. STRESSDEFENSE™;
3. DERMASHIELD™;
4. a three-product A$870.00 “full protocol” add-to-cart option.

This is deterministic source behaviour, not a medical assessment. It does not use a clinical measurement, diagnosis, biological information, or real health data. The phrase “match the protocol complexity to your lifestyle” is not currently fulfilled for the `minimal` selection.

## Decision required before a recommendation-policy change

No mapping or customer recommendation has been changed. The owner should approve one clear preference-only policy before code changes.

### Recommended preference-only policy

| Selected routine preference | Start here | Optional additions | What must not be inferred |
|---|---|---|---|
| Minimal / building from scratch | The product matching the chosen primary cosmetic concern | A separately labelled optional DERMASHIELD moisturising final step where the shopper wants one; a secondary-concern product as an optional next step | Skin condition, sensitivity suitability, medical outcome, biological compatibility, or treatment need |
| Moderate | The primary-concern product | The secondary-concern product and optional DERMASHIELD final step, each with its existing product-role explanation | That two products are required or individually suitable |
| Full protocol | The selected primary-concern product first, with the remaining current Phase 1 routine shown as optional to review | Full four-product routine only if the shopper elects to view or add it | Clinical personalisation or a guaranteed result |

“Sensitive” and age-range selections should not add an unrelated product. They may instead trigger neutral safety language already consistent with the site: review product-specific information, introduce a new cosmetic product carefully, and seek appropriate individual advice where needed.

Recommended result copy: **“Based on the routine preferences you selected, start with this product. You can review optional next steps below.”** This avoids diagnosis, biology, and claims of demonstrated individual suitability.

## Required test plan after approval

- the primary selected cosmetic concern is always the first card;
- `minimal` yields one clear starting product, not an automatic 3-step A$870 cart;
- optional products retain their existing published cosmetic-role explanations;
- `full` retains the owner-approved four-formula path;
- a sensitive or age answer does not silently add an unrelated formula;
- the exact same result is saved for an authenticated customer only after their own selection;
- no email is sent unless the shopper deliberately submits the email form; the existing **Skip** path remains;
- marketing consent remains separate from a transactional protocol-summary email;
- browser checks cover desktop/mobile result cards and no cart/payment/email submission.

## Evidence paths

- `client/src/pages/QuizPage.tsx`
- `client/src/data/products.ts`
- `client/src/pages/ProductPage.tsx`
