# RC-010 — Delivery Eligibility Review and Owner Decision

## Confirmed current behaviour

A read-only browser check on 13 October 2026 found that checkout offers the A$19.95 international rate and the default “up to 15 business days” estimate for **Antarctica (`AQ`)** and **Sudan (`SD`)** before customer details or payment are submitted. No personal information, payment, order, or database mutation was made in this check.

The source trace explains this outcome:

- `shared/shippingPolicy.ts` builds the checkout country list from a broad ISO-country-code list and defaults `excludedCountries` to an empty array.
- `shippingQuote` returns the flat international rate for every listed non-Australian code unless it appears in `excludedCountries`.
- The server `shipping.quote` procedure and checkout-session creation both use that same `shippingQuote` function, so an exclusion is enforced again before a payment session can be created.
- The current policy can represent exclusions, and the legacy Launch Operations screen has a comma-separated `excludedCountries` field. The primary Admin Delivery Configuration screen does **not** currently expose the exclusion list.

Australia Post states that it has **temporarily suspended all postal services to and from Sudan due to civil unrest**. [1] This confirms that `SD` should not remain eligible for an Australia-Post-based checkout quote. I cannot confirm carrier eligibility for `AQ` from the available source; it requires the selected carrier's current service advice.

## Owner decision required

No live country, rate, or shipping-policy change has been made. The owner should choose one of these policies after confirming current carrier service coverage:

1. **Managed exclusions (smallest compatible change).** Retain the approved A$19.95 rate for carrier-confirmed destinations and add unsupported ISO codes, starting with `SD`, to the existing exclusion field. Add the same owner-only exclusion control to **Admin > Settings > Shipping, delivery and complimentary gift** so the customer checkout and server session flow remain aligned.
2. **Carrier-confirmed allowlist (stronger control).** Ship only to a documented list of carrier-confirmed destination codes; all other countries return “Shipping is unavailable for this destination.” This is safer operationally but is a material reduction in international coverage and needs the owner’s explicit approved list.

I recommend the first option as the immediate reversible correction, followed by the second option only if the carrier process can supply and maintain a verified destination list.

## Reviewable implementation and test plan (not implemented)

If the owner approves **managed exclusions**, implement only these changes:

1. Add an owner-only “Unavailable international destinations” multi-select/search control to the existing Admin Delivery Configuration, backed by the already-validating `shipping.excludedCountries` schema. Preserve the existing rate fields and the A$250 Australian free-shipping threshold.
2. Keep `shippingQuote` as the single authority. It already rejects excluded destinations in both the public quote and server checkout-session path.
3. Add isolated tests that configure `excludedCountries: ["SD"]`, verify the checkout quote is unavailable, verify session creation rejects the same country, and verify an allowed control country still receives the approved A$19.95 rate. Add a fixture-browser check showing a customer-visible unavailable message with no payment submission.
4. Recheck the owner-approved carrier list at each carrier-policy change. Do not present a generic international delivery estimate as carrier eligibility evidence.

If the owner approves an **allowlist**, add an explicit `supportedCountries` configuration only after a verified carrier list is supplied. Do not infer it from the browser country list, a flat rate, or a prior order.

## Sources

[1]: https://auspost.com.au/disruptions-and-updates/international-service-updates "Australia Post international service updates"

## Evidence paths

- `shared/shippingPolicy.ts`
- `server/commerce/shipping.ts`
- `server/commerce/checkout.ts`
- `client/src/pages/CheckoutPage.tsx`
- `client/src/components/AdminDeliveryConfiguration.tsx`
- `client/src/components/LaunchOperations.tsx`
