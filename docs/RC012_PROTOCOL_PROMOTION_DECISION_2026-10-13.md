# RC-012 — Protocol Bundle Promotion Decision

## Confirmed current rule

The four published Phase 1 products total **A$1,190.00** individually. The current bundle saving is **A$90.00**, so one complete set displays at **A$1,100.00**. These values are defined in `shared/bundle.ts` and used by Cart, Cart Drawer, Checkout, server checkout/session creation, order persistence, and order-email rendering.

The existing calculation deliberately applies the A$90.00 saving only when the paid cart contains **exactly one** of each of the four protocol SKUs and no other paid SKU. The function returns zero when any protocol SKU has a quantity other than one. `BundlePage` currently adds one to each existing protocol line rather than creating a separately priced bundle line.

Consequences of the current source rule:

| Paid cart | Merchandise subtotal | Current saving | Current discounted total |
|---|---:|---:|---:|
| One of each Phase 1 product | A$1,190.00 | A$90.00 | A$1,100.00 |
| One complete set + one additional Core | A$1,485.00 | A$0.00 | A$1,485.00 |
| Two of each Phase 1 product | A$2,380.00 | A$0.00 | A$2,380.00 |
| Click “Add bundle to cart” twice | Four product line quantities become 2 | A$0.00 | A$2,380.00 |

This exactly explains the audit observation. It is not a display-only issue: client cart calculation and server checkout use the shared `getBundlePricing` rule.

## Decision needed before a promotion change

The existing source comment says the saving must not “silently stack”, but it does not establish a customer-facing policy for extra items or two complete protocols. I cannot confirm that a multiple-bundle discount is authorised from the current published promotion copy alone.

Choose one policy:

1. **Recommended if owner intends “A$90 off each complete four-formula protocol”:** retain A$90.00 for every complete set in the cart, even when an extra product remains. Examples: one set plus an extra Core = A$1,395.00; two complete sets = A$2,200.00. The cart, drawer, checkout and email should state “2 complete protocol bundle savings” when applicable.
2. **Retain the current exact-cart rule:** no code change. Update the bundle button/copy to state clearly that the A$90.00 saving applies only to one exact four-product set and is removed when quantities change. This is less intuitive when the page’s “Add bundle” action itself increases quantities.
3. **One discounted set only per order:** retain A$90.00 whenever the cart contains at least one of each four formulas, but cap the saving at one A$90.00 discount. This resolves the extra-Core case but does not offer A$2,200.00 for two sets. It still needs explicit owner approval.

No promotion rule, price, order, payment, or production configuration has been changed.

## Safe implementation path after decision

For option 1, replace the exact-one predicate in `calculateBundleDiscount` with a complete-set count derived from the lowest quantity across the four protocol SKU lines. Preserve the zero-price gift exclusion and server-owned price lookup. The shared helper will keep Cart, Cart Drawer, Checkout, server session, order records and confirmation email aligned.

Required isolated tests before publication:

- one set = A$90.00;
- one set + one Core = A$90.00;
- two complete sets = A$180.00;
- incomplete second set = only one A$90.00 saving;
- unrelated paid product does not erase an earned complete-set saving unless the approved policy says so;
- zero-price complimentary gift does not affect the count;
- client cart and server checkout calculate the identical discount;
- browser fixture verifies “Add bundle to cart” twice and no payment/email/order is submitted.

## Evidence paths

- `shared/bundle.ts`
- `client/src/pages/BundlePage.tsx`
- `client/src/contexts/CartContext.tsx`
- `client/src/pages/CartPage.tsx`
- `client/src/components/CartDrawer.tsx`
- `client/src/pages/CheckoutPage.tsx`
- `server/commerce/checkout.ts`
- `server/events/index.ts`
