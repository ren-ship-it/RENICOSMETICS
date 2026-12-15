# RC-022 — Referral and Loyalty Status Decision

## Verified current state

The public Referral page says that new referral links are temporarily unavailable and directs customers with existing rewards to support.

The paid-order settlement code still contains an existing-referral path. For a valid unused referral code, a non-self-referring first order can grant the referrer **A$20 store credit** and mark that code used. The public post-purchase panel also describes that A$20 benefit.

The Loyalty page separately advertises “Refer a friend — 100 points”, but the reviewed settlement path does not automatically create a 100-point loyalty transaction. The two public programmes are therefore not aligned.

No referral code, store credit, loyalty balance, checkout rule, order, payment, email or customer record has been changed.

## Owner decision required

Choose one explicit programme state.

1. **Recommended immediate state: paused.** Keep the referral page’s pause notice, preserve every existing referral, reward and store-credit balance, and remove or qualify all new-referral and 100-point acquisition promises until the programme is formally relaunched. Existing referral-code settlement remains a financial rule and should be separately reviewed before use.
2. **Resume A$20 store-credit referrals.** Make the public copy consistently describe the existing A$20 referrer credit. Before enabling new-link creation, approve eligibility, first-order definition, duplicate-account handling, self-referral prevention, credit expiry, cancellation/refund reversal, fraud review and customer terms.
3. **Replace with loyalty points.** Define the exact number of points, redemption value, approval/settlement point, reversals, expiry and customer terms. Implement this only after the A$20 store-credit rule is retired or explicitly allowed to coexist.

## Safe implementation after approval

- Put one server-owned programme configuration behind all customer copy and settlement behaviour.
- Keep self-referral prevention and first-order checks server-side.
- Add isolated tests for a valid first referral, self-referral rejection, repeat-order rejection, refund/cancellation treatment, paused link creation and exact customer copy.
- Preserve existing balances and do not retrospectively change a customer’s earned credit or points.

## Evidence paths

- `client/src/pages/ReferralPage.tsx`
- `client/src/pages/LoyaltyPage.tsx`
- `client/src/pages/OrderConfirmationPage.tsx`
- `server/commerce/checkout.ts`
- `server/loyalty.ts`
