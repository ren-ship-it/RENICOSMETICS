import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, Check, Gift, Minus, Plus, ShoppingBag, Sparkles, Truck } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { isConfiguredComplimentaryGift } from "@shared/bundle";
import { useDeliveryConfiguration } from "@/hooks/useDeliveryConfiguration";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

function formatAud(value: number) {
  return `$${value.toFixed(2)} AUD`;
}

/**
 * A persistent, controlled mini-cart for the storefront. It is mounted once at
 * app level so every ordinary customer add-to-cart action can open the same
 * review surface without changing the current page.
 */
export default function CartDrawer() {
  const [location] = useLocation();
  const {
    items,
    count,
    pricing,
    isDrawerOpen,
    setDrawerOpen,
    closeCartDrawer,
    lastAddedItem,
    removeItem,
    updateQty,
  } = useCart();
  const { configuration } = useDeliveryConfiguration();
  const giftSlug = configuration.gift.productSlug;
  const freeShippingThreshold = configuration.shipping.freeDomesticThresholdCents / 100;

  // Prevent the drawer from covering a new page after a Buy Now or checkout navigation.
  useEffect(() => {
    closeCartDrawer();
  }, [location, closeCartDrawer]);

  const hasItems = items.length > 0;
  const merchandiseTotal = pricing.discountedMerchandiseTotal;
  const hasPurchasableItem = items.some(item => !isConfiguredComplimentaryGift(item, giftSlug));
  const shippingUnlocked = hasPurchasableItem && (
    freeShippingThreshold === 0 || merchandiseTotal >= freeShippingThreshold
  );
  const shippingProgress = freeShippingThreshold === 0
    ? 100
    : Math.min(100, Math.max(0, (merchandiseTotal / freeShippingThreshold) * 100));
  const shippingRemaining = Math.max(0, freeShippingThreshold - merchandiseTotal);
  const previousShippingUnlocked = useRef(shippingUnlocked);
  const hasInitialisedShippingState = useRef(false);
  const [showShippingCelebration, setShowShippingCelebration] = useState(false);

  // Celebrate only when a customer moves from not eligible to eligible. This
  // avoids replaying decorative motion whenever the drawer is opened later.
  useEffect(() => {
    if (!hasInitialisedShippingState.current) {
      hasInitialisedShippingState.current = true;
      previousShippingUnlocked.current = shippingUnlocked;
      return;
    }

    if (shippingUnlocked && !previousShippingUnlocked.current) {
      setShowShippingCelebration(true);
      const timer = window.setTimeout(() => setShowShippingCelebration(false), 2_600);
      previousShippingUnlocked.current = shippingUnlocked;
      return () => window.clearTimeout(timer);
    }

    previousShippingUnlocked.current = shippingUnlocked;
  }, [shippingUnlocked]);

  return (
    <Sheet open={isDrawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent
        id="cart-drawer"
        data-customer-overlay="cart"
        side="right"
        className="w-[min(100%,27rem)] max-w-none gap-0 border-l-0 bg-[#FAFAF8] p-0 sm:max-w-none"
      >
        <SheetHeader className="border-b px-6 py-6 pr-14" style={{ borderColor: "rgba(26,26,24,0.10)" }}>
          <SheetTitle className="text-2xl font-medium" style={{ color: "#202426" }}>
            Your cart{count > 0 ? ` (${count})` : ""}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Review the items in your cart, update quantities, and proceed to checkout.
          </SheetDescription>
        </SheetHeader>

        {lastAddedItem && hasItems && (
          <div
            className="mx-6 mt-5 flex items-center gap-2 px-3 py-2.5"
            role="status"
            aria-live="polite"
            style={{ background: "#EEF1F1", border: "1px solid #B7C3C4", color: "#405F69" }}
          >
            <Check size={14} aria-hidden="true" />
            <span className="text-xs leading-snug">
              <span className="font-medium">{lastAddedItem.name}</span> added to cart.
            </span>
          </div>
        )}

        {hasItems && (
          <div
            className={`mx-6 mt-5 ${showShippingCelebration ? "reni-shipping-unlock" : ""}`}
            role="status"
            aria-live="polite"
            data-shipping-unlocked={shippingUnlocked ? "true" : "false"}
          >
            <div className="flex items-center justify-between gap-3 text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "#405F69" }}>
              <span className="flex items-center gap-1.5">
                {showShippingCelebration ? <Sparkles size={13} aria-hidden="true" /> : <Truck size={13} aria-hidden="true" />}
                Australian free-shipping eligibility
              </span>
              <span>{shippingUnlocked ? "Unlocked" : `${formatAud(shippingRemaining)} away`}</span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full" style={{ background: "#D7E0E0" }} aria-label="Australian free-shipping threshold">
              <div className={`h-full rounded-full ${showShippingCelebration ? "reni-shipping-unlock-bar" : ""}`} style={{ width: `${shippingProgress}%`, background: "#405F69" }} />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "#4F5B5E" }}>
              {shippingUnlocked
                ? "Eligible for free Australian shipping. International rates apply."
                : `Add ${formatAud(shippingRemaining)} for free Australian shipping. International rates appear at checkout.`}
            </p>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-2">
          {!hasItems ? (
            <div className="flex min-h-[22rem] flex-col items-center justify-center px-3 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full" style={{ background: "rgba(26,26,24,0.06)" }}>
                <ShoppingBag size={20} style={{ color: "rgba(26,26,24,0.55)" }} aria-hidden="true" />
              </div>
              <h2 className="text-xl font-medium" style={{ color: "#202426" }}>Your cart is empty</h2>
              <p className="mt-2 max-w-[15rem] text-xs leading-relaxed" style={{ color: "#4F5B5E" }}>
                Explore the current Reni Cosmetics collection to begin your routine.
              </p>
              <button
                type="button"
                onClick={closeCartDrawer}
                className="mt-5 text-[10px] font-medium uppercase tracking-[0.16em] underline underline-offset-4 transition-opacity hover:opacity-60"
                style={{ color: "#1A1A18" }}
              >
                Continue shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: "rgba(26,26,24,0.09)" }} aria-label="Cart items">
              {items.map(item => {
                const complimentary = isConfiguredComplimentaryGift(item, giftSlug);
                const lineTotal = item.priceNum * item.quantity;

                return (
                  <li key={item.id} className="flex gap-3 py-5">
                    <div className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center overflow-hidden" style={{ background: "#F0EFEB" }}>
                      {complimentary ? (
                        <Gift size={20} style={{ color: "#405F69" }} aria-hidden="true" />
                      ) : (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-contain p-2"
                          onError={event => { event.currentTarget.style.visibility = "hidden"; }}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-tight" style={{ color: "#202426" }}>{item.name}</p>
                          <p className="mt-1 text-[10px] uppercase tracking-[0.12em]" style={{ color: "#596367" }}>
                            {complimentary ? "Complimentary gift" : item.size}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        {complimentary ? (
                          <span className="text-xs font-medium" style={{ color: "#405F69" }}>Included</span>
                        ) : (
                          <div className="flex items-center" style={{ border: "1px solid rgba(26,26,24,0.16)" }}>
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              className="flex h-8 w-8 items-center justify-center transition-colors hover:bg-black/[0.04] disabled:cursor-not-allowed disabled:opacity-35"
                              aria-label={`Decrease quantity of ${item.name}`}
                            >
                              <Minus size={11} style={{ color: "#1A1A18" }} />
                            </button>
                            <span className="w-8 text-center text-xs font-medium" aria-live="polite" aria-label={`Quantity: ${item.quantity}`} style={{ color: "#1A1A18" }}>
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, item.quantity + 1)}
                              className="flex h-8 w-8 items-center justify-center transition-colors hover:bg-black/[0.04]"
                              aria-label={`Increase quantity of ${item.name}`}
                            >
                              <Plus size={11} style={{ color: "#1A1A18" }} />
                            </button>
                          </div>
                        )}
                        <span className="text-xs font-medium" style={{ color: "#1A1A18" }}>
                          {complimentary ? "$0.00 AUD" : formatAud(lineTotal)}
                        </span>
                      </div>
                      {!complimentary && (
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="mt-3 text-[10px] font-medium uppercase tracking-[0.13em] underline underline-offset-4 transition-opacity hover:opacity-55"
                          style={{ color: "#4F5B5E" }}
                          aria-label={`Remove ${item.name} from cart`}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {hasItems && (
          <SheetFooter className="gap-4 border-t bg-[#F3F2ED] px-6 py-5" style={{ borderColor: "rgba(26,26,24,0.10)" }}>
            <div className="w-full space-y-2">
              {pricing.bundleDiscount > 0 && (
                <>
                  <div className="flex items-center justify-between text-xs" style={{ color: "#4F5B5E" }}>
                    <span>Individual product total</span>
                    <span>{formatAud(pricing.merchandiseSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs" style={{ color: "#405F69" }}>
                    <span>Complete Protocol saving</span>
                    <span>−{formatAud(pricing.bundleDiscount)}</span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: "rgba(26,26,24,0.12)" }}>
                <span className="text-[10px] font-medium uppercase tracking-[0.16em]" style={{ color: "#4F5B5E" }}>Subtotal</span>
                <span className="text-xl font-medium" style={{ color: "#202426" }}>{formatAud(pricing.discountedMerchandiseTotal)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              onClick={closeCartDrawer}
              className="flex w-full items-center justify-center gap-2 px-5 py-4 text-[11px] font-medium uppercase tracking-[0.16em] transition-opacity hover:opacity-82"
              style={{ background: "#1A1A18", color: "#FAFAF8" }}
            >
              Secure checkout <ArrowRight size={14} />
            </Link>
            <Link
              href="/cart"
              onClick={closeCartDrawer}
              className="w-full text-center text-[10px] font-medium uppercase tracking-[0.16em] underline underline-offset-4 transition-opacity hover:opacity-60"
              style={{ color: "#4F5B5E" }}
            >
              View full cart
            </Link>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
