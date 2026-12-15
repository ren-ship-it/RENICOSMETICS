# Owner Decision Summary — RC-010, RC-012, RC-013, RC-021 and RC-022

No decision in this document has been implemented. No commercial rule, price, entitlement, country list, referral, gift card, payment, email or database record has changed.

## RC-010 — Carrier-supported countries

**Verified:** checkout currently offers the A$19.95 flat international rate to a broad ISO list unless excluded. Australia Post currently says Sudan service is suspended; Antarctica eligibility was not confirmed. [1]

**Recommended decision:** retain the existing A$19.95 policy for carrier-confirmed destinations and use the existing exclusion mechanism, beginning with `SD`. Add an owner-only exclusion control to Admin Delivery Settings. Do not move to a broad allowlist unless the carrier supplies a verified maintainable list.

**After approval:** test source quote, server checkout rejection, allowed control country and browser error display with no payment.

## RC-012 — Exact basket bundle rule and multi-set option

**Verified:** one exact set of the four Phase 1 products is A$1,190 less A$90 = A$1,100. The current code grants no saving for an extra product or two full sets.

**Decision choices:**

1. **Recommended if each full set should receive the advertised saving:** A$90 per complete set, calculated from the lowest quantity of each Phase 1 SKU; an extra Core does not erase the first set’s saving.
2. Keep the exact-one-set rule and make the limitation explicit in copy.
3. One A$90 discount maximum per order even if two sets are present.

**After approval:** use one shared helper for cart, drawer, checkout, order and email; test one set, one set plus extra Core, two sets, incomplete second set, unrelated paid items and gift exclusion.

## RC-013 — Routine Finder preference mapping

**Verified:** selected primary concern does not always appear first; “minimal” can show three products; sensitive/age answers can add Core even though they are not a cosmetic-concern match.

**Recommended decision:** make the selected primary cosmetic concern the one “start here” card. For minimal, show only that card and clearly labelled optional next steps. For moderate, show the primary concern then optional secondary/DERMASHIELD. For full, present all four as a reviewable optional routine. Do not infer skin condition, clinical suitability, biology or expected result.

**After approval:** fixture-test each preference path, mobile/desktop ordering, consent separation and no email/cart/payment submission without an affirmative customer action.

## RC-021 — Gift expiry

**Verified:** public copy conflicts: “never expire” and three years. Server supports either no expiry or any optional 1–3,650-day expiry. For most consumer gift cards, the ACCC requires at least three years and clear displayed expiry terms. [2]

**Recommended decision:** issue new standard consumer cards with a fixed three-year expiry and display the exact date. Preserve every current card’s stored balance and expiry. A no-expiry policy is possible but is a deliberate financial entitlement.

## RC-022 — Referral status

**Verified:** the public referral page pauses new links, but existing checkout settlement can issue A$20 store credit to a qualifying referrer; the Loyalty page instead advertises 100 referral points without reviewed automatic implementation.

**Recommended immediate decision:** remain paused, preserve existing rewards/balances and remove or qualify new-referral/100-point promises until the programme’s value, eligibility, reversals, expiry, fraud controls and terms are approved. A$20 credit and points should not coexist by accident.

## References

[1]: https://auspost.com.au/disruptions-and-updates/international-service-updates "Australia Post international service updates"

[2]: https://www.accc.gov.au/business/advertising-and-promotions/gift-cards-and-discount-vouchers "ACCC — Gift cards and discount vouchers"
