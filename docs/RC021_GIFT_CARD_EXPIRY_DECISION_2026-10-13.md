# RC-021 — Gift Card Expiry Decision

## Verified current state

The public Gift Cards page makes two contradictory promises:

- its introduction says gift cards “never expire”; and
- its terms say they are valid for **3 years** from issue.

The server accepts an optional `expiresInDays` value from 1 to 3,650 days. If none is supplied, it stores no expiry date. The payment path rejects a card whose stored expiry has passed. Therefore the actual entitlement is determined per issued card, not by the public page alone.

No existing card, balance, expiry date, or financial entitlement has been changed.

## Compliance fact

For most consumer gift cards supplied on or after 1 November 2019, the ACCC says they must be redeemable for at least three years. It also says expiry terms must be clear and the expiry date must be prominently displayed. Exceptions exist, including some loyalty-program rewards and promotional cards. [1]

## Owner decision required

Choose one policy for **newly issued consumer gift cards**. Existing cards must retain their current stored expiry and balance unless a separate customer-remediation decision is approved.

1. **Recommended: fixed three-year expiry.** Issue each new consumer gift card with an expiry at least three years after supply, display the exact date in the issue email and balance checker, and make every public surface say “valid for 3 years from issue”. This aligns the existing terms with the common ACCC minimum.
2. **No-expiry policy.** Issue all new cards with no expiry and make every public surface say “no expiry date”. This is a more generous financial entitlement and must be approved deliberately.
3. **Class-specific policy.** Keep a documented consumer-card policy and separately define any eligible promotional or loyalty exception. Do not use one generic “never expire” statement for cards with different rules.

## Safe implementation after approval

- Enforce the approved policy server-side in `giftCardsRouter.adminIssue`; do not rely on the admin screen default.
- Render the same wording in the public card page, checkout, issue email and balance checker.
- Preserve all existing rows and their stored expiry values.
- Add isolated tests for a standard issued card, a valid card immediately before expiry, an expired card, a no-expiry card only if approved, and mismatched public copy.
- Do not issue, alter, cancel, refund or extend any real gift card during the change.

## Evidence paths

- `client/src/pages/GiftCardsPage.tsx`
- `server/loyalty.ts`
- `server/commerce/checkout.ts`

## References

[1]: https://www.accc.gov.au/business/advertising-and-promotions/gift-cards-and-discount-vouchers "ACCC — Gift cards and discount vouchers"
