# First-click Add to Cart investigation (Round 4)

**Status: not claimed fixed.**

Three mechanisms that make a first tap miss were reproduced in synthetic Chromium and corrected. One further mechanism (the consent banner) is expected behaviour and was left unchanged. No mechanism has been confirmed as the cause seen in the field: that needs genuine iPhone Safari and Android Chrome acceptance on Manus (section 5).

Evidence kind: Playwright Chromium against a local **production build** (`vite build` + `node dist/index.js`) on loopback, with a synthetic database. Phone runs use the iPhone 13 descriptor with touch on Chromium. This is **not** WebKit and **not** a real device. Script: `scripts/e2e/add-to-cart-matrix.cjs [baseUrl]`.

## 1. How the cart works (facts that limit the possible causes)

- The cart is held in the browser (`localStorage` key `reni_cart_v1`, `CartContext.addItem`). Adding to cart makes **no** server request, so a 429, a 500 or being offline cannot make `addItem` fail. This is verified in S05, S06 and S08.
- The server sees the cart only at checkout, where prices, stock, bundle rules and shipping are recalculated server-side. S11 confirmed that checkout shows the added line at A$295.00.
- So a first-click failure is a **UI delivery problem**: the tap does not reach the button, or the button moves. It is not a cart-logic problem.

## 2. Reproduced mechanisms

| # | Mechanism | Reproduction | Fix | After |
|---|---|---|---|---|
| M1 | **Exit-intent modal opens under the tap.** On touch devices the email modal (full screen, z-100) opens on scroll signals, including any single scroll step of 200px or more upwards. A shopper who reads below the button and flicks back up to it opens the modal at the moment they tap. The tap lands on the backdrop and closes the modal, and **nothing is added**. It fires once per 30 days, so in practice only on a **first visit**. | S19: first visit, flick up, tap → landed on `overlay:exit-intent`, cart empty. S20: same pattern with the modal already seen this month → added. | Scroll and back-button signals now wait 1 s with no touch before opening. Any touch cancels the pending open. The desktop (cursor leaves the top of the window) and 30 s inactivity signals are unchanged. | S19 → landed on `add-button`, cart 1 line |
| M2 | **The button moves ~94px when product data fails.** The "We couldn't confirm live availability…" notice was inserted **above** the quantity selector and button. Under the pre-Round-4 retry policy this happened about 7 s after load (3 retries at 1 s, 2 s and 4 s), when a shopper is likely reaching for the button; the 429 storm from rate limiting caused exactly this. | S05 (product data 500) and S06 (all API 429): layout shift +94px | When the product is purchasable, the notice now appears **below** the Add to Cart button. It stays in its original position when purchase is blocked. | Layout shift 0 in S05 and S06 |
| M3 | **The sticky Add to Cart bar was unusable on phones.** `PageTransition` applied `transform: translateY(0)` to every storefront page. A transform makes the wrapper the containing block for `position: fixed`, so the sticky bar sat at the end of the document, not the bottom of the screen. The mobile menu was affected the same way. Once that was corrected, the bar sat **under** the mobile bottom navigation, and taps on it landed on "Journal". | S13: the tap could not reach the bar; Playwright reported the bottom-nav link intercepting the pointer | The transition is now opacity-only (the admin area was already exempt for this reason). The bottom nav publishes its height (`--reni-mobile-nav-height`) and the sticky bar sits above it. | S13 → added |

Not changed (expected behaviour, recorded for acceptance):

- **M4 Cookie consent banner.** On a first visit the banner (z-60, 72px above the bottom edge on phones) covers about the lower quarter of the screen until the visitor chooses.
  - S16: a tap on a button positioned under it lands on the banner. S17: after answering, the same tap adds.
  - The banner is visible, so this is a visible obstruction rather than a hidden intercept.
  - Owner option: make the banner more compact on phones. This is a design decision, not applied.
- **M5 30-second inactivity signal.** A visitor who reads for 30 s without touching sees the exit-intent modal open (S21). It is on screen before they tap, so it is visible rather than a hidden intercept. Left unchanged as a marketing decision.
- **Header not sticky.** `html` and `body` both set `overflow-x: hidden`, which turns `body` into a scroll container, so the `sticky top-0` navigation never sticks (desktop and phone). The fix is one line (`overflow-x: clip` on body), but it would visibly change the header across the storefront, so it is listed as an **owner decision**, not applied.

## 3. Full matrix (production build, after fixes)

| ID | Condition | First action adds? | Notes |
|---|---|---|---|
| S01 | Desktop cold, healthy | Yes | Drawer opened; no layout shift |
| S02 | Phone cold, healthy, tap | Yes | |
| S03 | Phone, 400 kbps, 400 ms RTT, 4× CPU, tap at first visibility | Yes | Button visible after 33.7 s on this throttle |
| S04 | Product data delayed 4 s, tap during loading | Yes | |
| S05 | Product data HTTP 500 | Yes | Shift 0 (was +94px) |
| S06 | Every API call 429 | Yes | Shift 0 (was +94px) |
| S07 | Application bundle delayed 3 s | Yes | |
| S08 | Offline after load, then add | Yes | The cart is local |
| S09 | Two taps 60 ms apart | 1 line, quantity 1 | Second tap lands on the opened drawer. No duplicate. |
| S10 | Desktop double-click | 1 line, quantity 1 | No duplicate |
| S11 | Shop → product (in-app) → add → checkout | Yes | Checkout shows the line and A$295.00 |
| S12 | Add, close drawer, add again, reload | Quantity 2, kept after reload | |
| S13 | Phone sticky bar | Yes | Failed before the fix |
| S14 | Shop quick view add | Yes | |
| S15 | Garbage or expired customer session cookie | Yes | |
| S16 | First visit, consent open, button in thumb zone | **No** (tap lands on banner) | Expected; see M4 |
| S17 | Consent answered, same tap | Yes | |
| S18 | Read below, scroll back slowly, tap | Yes | |
| S19 | Read below, quick flick back, tap (first visit) | Yes | Failed before the fix (M1) |
| S20 | Same, modal already seen | Yes | |
| S21 | 30 s without touching, then tap | No (modal already visible) | Expected; see M5 |

Before the fixes:

- S13 failed (dev server and production build).
- S19 failed (production build).
- S05 and S06 shifted +94px (dev server).

Dev-server runs (unbundled Vite) are not used as timing evidence. S03 did not finish on the dev server within 60 s.

## 4. Rate-limit causation

**Not proven.**

- What is established: under the old retry policy, a visitor over the limit got the catalogue failure notice about 7 s after load, which moved the button (M2). With `TRUST_PROXY_HOPS=0`, every visitor shared one allowance, so this could hit many customers at once (`RATE_LIMIT_ARCHITECTURE.md`, RL-1).
- What is not established: that this was the cause seen in the field. No production logs were examined.

## 5. Required acceptance on Manus (genuine devices)

Run each item on a genuine iPhone (Safari, current iOS) and a genuine Android phone (Chrome). Use a **fresh private window** for each first-visit item and record a screen recording.

1. **First visit.**
   - Answer the consent banner.
   - Scroll past Add to Cart, flick back up and tap it once.
   - The item is added on the first tap, the drawer opens, and the badge shows 1.
2. **First visit, without answering the banner.**
   - Scroll so the button is above the banner and tap it.
   - The item is added on the first tap.
3. **Sticky bar.**
   - Scroll well below the main button.
   - The sticky bar is visible **above** the bottom navigation, and one tap adds the item.
4. **Slow network.** Enable a slow network (iOS developer Network Link Conditioner "3G", or Chrome remote devtools "Slow 3G"). Tap as soon as the button appears; it adds on the first tap.
5. **Airplane mode** after the page loads: tap adds, and the cart survives a reload.
6. **Double tap.** Double-tap the button. Record the resulting quantity (expected 1).
7. **Checkout.**
   - Proceed to checkout.
   - The line, the price and the A$ total are correct.
   - Do not complete a real payment.
8. **Verdict.** If any first tap fails, note the device, OS, browser version and the exact gesture, and keep the recording. That is the evidence needed to close or reopen this item.
