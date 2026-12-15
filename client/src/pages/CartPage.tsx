import { useEffect, useState, useMemo } from "react";
import { Link } from "wouter";
import { ShoppingBag, Minus, Plus, X, ArrowRight, Gift, Bookmark } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import ImageSkeleton from "@/components/ImageSkeleton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/hooks/useWishlist";
import { useSEO } from "@/hooks/useSEO";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { MINIMUM_ORDER_VALUE } from "@shared/shipping";
import { isConfiguredComplimentaryGift } from "@shared/bundle";
import { useDeliveryConfiguration } from "@/hooks/useDeliveryConfiguration";
import { trpc } from "@/lib/trpc";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import RecommendationBlock from "@/components/RecommendationBlock";
import { toast } from "sonner";

function CartRecentlyViewed() {
  const { slugs } = useRecentlyViewed();
  const { bySlug } = useStorefrontProducts();
  const recentProducts = useMemo(() =>
    slugs.map(s => bySlug.get(s)).filter((p): p is NonNullable<typeof p> => p != null).slice(0, 4)
  , [slugs, bySlug]);
  if (recentProducts.length === 0) return null;
  return (
    <div style={{ background: "#F5F4EF" }}>
      <RecommendationBlock
        title="Recently Viewed"
        products={recentProducts}
        blockType="recently_viewed"
      />
    </div>
  );
}

export default function CartPage() {
  const { items, count, total, pricing, removeItem, updateQty, clearCart, addItem } = useCart();
  const { toggle: wishlistToggle, isWishlisted } = useWishlist();
  const individualProductTotal = pricing.merchandiseSubtotal;
  const bundleDiscount = pricing.bundleDiscount;
  const totalNum = pricing.discountedMerchandiseTotal;
  const { configuration } = useDeliveryConfiguration();
  const shippingThreshold = configuration.shipping.freeDomesticThresholdCents / 100;
  const giftPolicy = configuration.gift;
  const freeShipping = totalNum >= shippingThreshold;
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const finalTotal = totalNum;
  const { products: allProducts, bySlug: productsBySlug } = useStorefrontProducts();
  const PHASE1_PRODUCTS = allProducts.filter(p => p.phase === 1);
  // C-12: Fetch recommendations based on current cart slugs.
  const cartSlugs = useMemo(() => items.map(i => i.slug).filter(Boolean), [items]);
  const { data: recommendations } = trpc.products.recommendations.useQuery(
    { slugs: cartSlugs, limit: 3 },
    { enabled: cartSlugs.length > 0 }
  );
  const meetsMinSpend = totalNum >= MINIMUM_ORDER_VALUE;

  // Gift eligibility mirrors the server's discounted-merchandise rule. Checkout adds it again authoritatively.
  const GWP_THRESHOLD = giftPolicy.thresholdCents / 100;
  const GWP_UNLOCKED = giftPolicy.enabled && totalNum >= GWP_THRESHOLD;
  const GWP_ITEM_ID = giftPolicy.productSlug;
  const gwpAlreadyInCart = items.some(i => i.slug === GWP_ITEM_ID || i.id === GWP_ITEM_ID);
  // Auto-add/remove GWP item when threshold is crossed
  useEffect(() => {
    if (GWP_UNLOCKED && !gwpAlreadyInCart) {
      addItem(
        { id: GWP_ITEM_ID, name: `${giftPolicy.displayName} — Complimentary gift`, price: "$0.00 AUD", priceNum: 0, image: "", size: giftPolicy.sizeLabel, slug: GWP_ITEM_ID },
        1,
        { openDrawer: false, announceItem: false },
      );
    } else if (!GWP_UNLOCKED && gwpAlreadyInCart) {
      removeItem(GWP_ITEM_ID);
    }
  }, [GWP_UNLOCKED, gwpAlreadyInCart, addItem, removeItem, giftPolicy.displayName, giftPolicy.sizeLabel, GWP_ITEM_ID]);

  useSEO({
    title: "Your Cart",
    description: "Review your Reni Cosmetics cart and proceed to checkout.",
    url: "/cart",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="Cart">
      <div className="min-h-screen atelier-cart-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <div className="container pt-28 pb-24">
          <div className="pt-8 pb-6 flex items-center justify-between">
            <h1 className="font-display text-3xl font-light" style={{ color: "#2D2C2C" }}>
              Your Cart {count > 0 && <span className="text-lg" style={{ color: "rgba(45,44,44,0.55)" }}>({count})</span>}
            </h1>
            {items.length > 0 && (
              <button
                onClick={() => setShowClearConfirm(true)}
                className="text-xs hover:opacity-60 transition-opacity"
                style={{ color: "rgba(45,44,44,0.6)" }}
              >
                Clear cart
              </button>
            )}
            {/* P0-06: Confirm dialog for clear cart */}
            <ConfirmDialog
              open={showClearConfirm}
              onOpenChange={setShowClearConfirm}
              title="Clear your cart?"
              description="All items will be removed. This cannot be undone."
              confirmLabel="Clear Cart"
              destructive
              onConfirm={() => { clearCart(); setShowClearConfirm(false); toast("Cart cleared"); }}
            />
          </div>

          {items.length === 0 ? (
            /* Empty state - editorial, premium */
            <div className="py-24 grid grid-cols-1 md:grid-cols-2 gap-12 items-center atelier-cart-empty">
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="reni-divider" />
                  <span className="reni-tag">Your Cart</span>
                </div>
                <h2
                  className="font-display font-light leading-tight mb-4"
                  style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
                >
                  Nothing here yet.
                  <br />
                  <em>Start your protocol.</em>
                </h2>
                <p className="text-sm mb-8 max-w-sm" style={{ color: "rgba(45,44,44,0.5)" }}>
                  Not sure where to begin? Use the 60-second Routine Finder to explore products by your cosmetic concerns and preferences.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Link href="/quiz">
                    <button className="btn-reni-dark flex items-center gap-2">
                      Find Your Protocol <ArrowRight size={13} />
                    </button>
                  </Link>
                  <Link href="/shop">
                    <button className="btn-reni-outline">Shop the Collection</button>
                  </Link>
                </div>
              </div>
              {/* Product thumbnails -- turn the empty state into a direct conversion surface */}
              <div className="hidden md:block">
                <p className="text-[10px] tracking-[0.16em] uppercase font-medium mb-4" style={{ color: "rgba(45,44,44,0.55)" }}>Start with these</p>
                <div className="space-y-3">
                  {PHASE1_PRODUCTS.filter(p => p.available).slice(0, 3).map(p => (
                    <div
                      key={p.id}
                      className="flex items-center gap-4 p-3"
                      style={{ background: "#FFFFFF", border: "1px solid rgba(45,44,44,0.08)" }}
                    >
                      <Link href={`/products/${p.slug}`}>
                        <div style={{ width: 56, height: 56, background: "#EAEADF", flexShrink: 0 }}>
                          <img src={p.image} alt={p.name} style={{ width: 56, height: 56, objectFit: "contain", padding: 6 }} />
                        </div>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: "#2D2C2C" }}>{p.name}</p>
                        <p className="text-xs" style={{ color: "rgba(45,44,44,0.45)" }}>{p.price}</p>
                      </div>
                      <button
                        onClick={() => addItem({ id: p.id, name: p.name, price: p.price, priceNum: p.priceNum, image: p.image, size: p.size, slug: p.slug })}
                        aria-label={`Add ${p.name} to bag`}
                        className="text-xs tracking-widest uppercase font-medium px-3 py-2 flex-shrink-0 transition-opacity hover:opacity-70"
                        style={{ background: "#2D2C2C", color: "#EAEADF" }}
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-16">

              {/* Cart items */}
              <div className="lg:col-span-2 space-y-0">
                {/* P1-13: Free shipping notice — conditional on threshold */}
                {freeShipping ? (
                  <div className="mb-6 p-4 flex items-center gap-2" style={{ background: "#EAEADF" }}>
                    <div className="w-1 h-1 rounded-full flex-shrink-0" style={{ background: "#6B7A3E" }} />
                    <span className="text-xs font-medium" style={{ color: "rgba(45,44,44,0.7)" }}>✓ Eligible for free Australian shipping; international rates apply</span>
                  </div>
                ) : (
                  <div className="mb-6 p-4" style={{ background: "#EAEADF" }}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>Free Australian shipping on orders from ${shippingThreshold.toFixed(2)}</span>
                      <span className="text-xs font-medium" style={{ color: "#2D2C2C" }}>${(shippingThreshold - totalNum).toFixed(2)} away</span>
                    </div>
                    <div className="h-1 w-full rounded-full overflow-hidden" style={{ background: "rgba(45,44,44,0.12)" }}>
                      <div
                        className="h-1 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, (totalNum / shippingThreshold) * 100)}%`, background: "#6B7A3E" }}
                      />
                    </div>
                  </div>
                )}

                {/* GWP Banner */}
                {giftPolicy.enabled && <div className="mb-4 p-3 flex items-center gap-3" style={{ background: GWP_UNLOCKED ? "#6B7A3E" : "#F2F2EC", border: `1px solid ${GWP_UNLOCKED ? "#6B7A3E" : "rgba(45,44,44,0.1)"}` }}>
                  <span className="text-lg" aria-hidden="true">{GWP_UNLOCKED ? "🎁" : "✨"}</span>
                  <div className="flex-1">
                    {GWP_UNLOCKED ? (
                      <p className="text-xs font-semibold" style={{ color: "#FAFAF7" }}>Complimentary gift unlocked. {giftPolicy.displayName} has been added to your order.</p>
                    ) : (
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.7)" }}>
                        Spend <strong style={{ color: "#2D2C2C" }}>${(GWP_THRESHOLD - totalNum).toFixed(2)} more</strong> to unlock {giftPolicy.displayName}.
                      </p>
                    )}
                  </div>
                </div>}

                {/* Upsell - Complete Your Protocol */}
                {(() => {
                  const cartIds = new Set(items.map(i => i.id));
                  const missing = PHASE1_PRODUCTS.filter(p => p.available && !cartIds.has(p.id));
                  if (missing.length === 0) return null;
                  return (
                    <div className="mb-6 p-4" style={{ background: "#F2F2EC", border: "1px solid rgba(45,44,44,0.08)" }}>
                      <p className="text-[10px] tracking-[0.18em] uppercase font-semibold mb-3" style={{ color: "rgba(45,44,44,0.45)" }}>
                        Complete Your Protocol
                      </p>
                      <div className="space-y-3">
                        {missing.map(p => (
                          <div key={p.id} className="flex items-center gap-3">
                            <div style={{ width: 48, height: 48, background: "#EAEADF", flexShrink: 0 }}>
                              <img src={p.image} alt={p.name} className="w-full h-full object-contain p-1" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-display text-xs font-medium truncate" style={{ color: "#2D2C2C" }}>{p.name}</div>
                              <div className="text-[10px]" style={{ color: "rgba(45,44,44,0.45)" }}>{p.price} · {p.size}</div>
                            </div>
                            <button
                              onClick={() => addItem({
                                id: p.id,
                                name: p.name,
                                price: p.price,
                                priceNum: parseFloat(p.price.replace(/[^0-9.]/g, "")),
                                image: p.image,
                                size: p.size,
                                slug: p.slug,
                              })}
                              aria-label={`Add ${p.name} to bag`}
                              className="flex-shrink-0 text-[10px] font-medium tracking-widest uppercase px-3 py-2 transition-opacity hover:opacity-75"
                              style={{ background: "#2D2C2C", color: "#EAEADF" }}
                            >
                              Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                  {/* Line items */}
                {items.map(item => {
                  const complimentary = isConfiguredComplimentaryGift(item, GWP_ITEM_ID);
                  // A malformed persisted gift is not checkout-eligible, but it must
                  // never create a virtual product-detail link for the sample SKU.
                  const giftDisplayLine = complimentary || (item.slug === GWP_ITEM_ID && Number(item.priceNum) === 0);
                  const itemHref = giftDisplayLine ? undefined : `/products/${item.slug}`;
                  return (
                  <div
                    key={item.id}
                    className="relative flex items-start gap-4 py-5"
                    style={{ borderBottom: "1px solid rgba(45,44,44,0.08)" }}
                  >
                    {/* P2-17: GWP badge */}
                    {complimentary && (
                      <div className="absolute top-2 right-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase" style={{ background: "#202426", color: "#F8F9F8" }} data-testid="cart-complimentary-gift-badge">
                          <Gift size={8} /> Free Gift
                        </span>
                      </div>
                    )}
                    {/* Image */}
                    {itemHref ? (
                      <Link href={itemHref} className="flex-shrink-0">
                        <ImageSkeleton
                          src={item.image}
                          alt={item.name}
                          containerStyle={{ width: 80, height: 80, background: "#F2F2EC" }}
                          objectFit="contain"
                          padding="0.5rem"
                        />
                      </Link>
                    ) : (
                      <div className="flex-shrink-0 flex items-center justify-center" style={{ width: 80, height: 80, background: "#F2F2EC" }} aria-hidden="true">
                        <Gift size={22} style={{ color: "#6B7A3E" }} />
                      </div>
                    )}

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {itemHref ? (
                            <Link href={itemHref}>
                              <span className="font-display text-sm font-medium" style={{ color: "#2D2C2C" }}>
                                {item.name}
                              </span>
                            </Link>
                          ) : (
                            <span className="font-display text-sm font-medium" style={{ color: "#2D2C2C" }}>
                              {item.name}
                            </span>
                          )}
                          <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.45)" }}>{item.size}</p>
                          {(() => {
                            const p = item.slug ? productsBySlug.get(item.slug) : undefined;
                            if (!p || p.stockQty === undefined || p.stockQty === null || p.lowStockThreshold === undefined || p.lowStockThreshold === null) return null;
                            if (p.stockQty > 0 && p.stockQty <= p.lowStockThreshold) {
                              return (
                                <p className="text-[10px] font-medium mt-1" style={{ color: "#B43C28" }}>
                                  Only {p.stockQty} left in stock
                                </p>
                              );
                            }
                            return null;
                          })()}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          {/* AUD-58: Save for later — moves item to wishlist */}
                          {!complimentary && (
                            <button
                              onClick={() => {
                                wishlistToggle({ productSlug: item.id, productName: item.name, productPrice: item.priceNum, productImage: item.image });
                                removeItem(item.id);
                                toast.success("Saved for later", { description: item.name });
                              }}
                              className="flex items-center gap-1 hover:opacity-60 transition-opacity"
                              aria-label="Save for later"
                              title="Save for later"
                            >
                              <Bookmark size={13} color={isWishlisted(item.id) ? "#6B7A3E" : "rgba(45,44,44,0.55)"} fill={isWishlisted(item.id) ? "#6B7A3E" : "none"} />
                              <span className="text-[10px] tracking-wide" style={{ color: "rgba(45,44,44,0.45)" }}>Save</span>
                            </button>
                          )}
                          <button
                            onClick={() => { removeItem(item.id); toast("Item removed", { description: item.name }); }}
                            className="hover:opacity-60 transition-opacity"
                            aria-label="Remove item"
                          >
                            <X size={14} color="rgba(45,44,44,0.6)" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        {complimentary ? (
                          <span className="text-xs font-medium" style={{ color: "#6B7A3E" }}>Included — one per eligible order</span>
                        ) : (
                        <div
                          className="flex items-center"
                          style={{ border: "1px solid rgba(45,44,44,0.15)" }}
                        >
                          <button
                            onClick={() => updateQty(item.id, item.quantity - 1)}
                            className="flex items-center justify-center w-8 h-8 hover:opacity-60 transition-opacity"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={11} color="#2D2C2C" />
                          </button>
                          {/* P2-05: aria-live announces qty changes to screen readers */}
                          <span
                            className="w-8 text-center text-xs font-medium"
                            style={{ color: "#2D2C2C" }}
                            aria-live="polite"
                            aria-label={`Quantity: ${item.quantity}`}
                          >
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQty(item.id, item.quantity + 1)}
                            className="flex items-center justify-center w-8 h-8 hover:opacity-60 transition-opacity"
                            aria-label="Increase quantity"
                          >
                            <Plus size={11} color="#2D2C2C" />
                          </button>
                        </div>
                        )}

                        {/* Line total */}
                        <span className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>
                          ${(item.priceNum * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              {/* Order summary */}
              <div className="lg:col-span-1">
                <div className="p-6" style={{ background: "#EAEADF", position: "sticky", top: "100px" }}>
                  <h2
                    className="font-display text-lg font-light mb-5"
                    style={{ color: "#2D2C2C" }}
                  >
                    Order Summary
                  </h2>

                  <div className="space-y-3 mb-5">
                    <div className="flex justify-between">
                      <span className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>{bundleDiscount > 0 ? "Individual product total" : "Subtotal"}</span>
                      <span className="text-xs font-medium" style={{ color: "#2D2C2C" }}>
                        ${individualProductTotal.toFixed(2)} AUD
                      </span>
                    </div>
                    {bundleDiscount > 0 && (
                      <>
                        <div className="flex justify-between">
                          <span className="text-xs" style={{ color: "#6B7A3E" }}>Complete Protocol bundle saving</span>
                          <span className="text-xs font-medium" style={{ color: "#6B7A3E" }}>−${bundleDiscount.toFixed(2)} AUD</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>Bundle subtotal</span>
                          <span className="text-xs font-medium" style={{ color: "#2D2C2C" }}>${totalNum.toFixed(2)} AUD</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between">
                      <span className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>Shipping</span>
                      <span className="text-xs font-medium" style={{ color: freeShipping ? "#6B7A3E" : "#2D2C2C" }}>
                        Calculated at checkout
                      </span>
                    </div>

                    <div className="w-full h-px" style={{ background: "rgba(45,44,44,0.12)" }} />
                    <div className="flex justify-between">
                      <span className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>Subtotal before shipping</span>
                      <div className="text-right">
                        <div className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>${finalTotal.toFixed(2)} AUD</div>
                        <div className="text-[10px]" style={{ color: "rgba(45,44,44,0.45)" }}>Prices in AUD. Australian prices include GST.</div>
                      </div>
                    </div>
                  </div>


                  {/* Gift note */}
                  <div className="mb-4">
                    <label className="block text-[10px] tracking-[0.15em] uppercase font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.5)" }}>
                      Gift Note (optional)
                    </label>
                    <textarea
                      placeholder="Add a personal message…"
                      rows={2}
                      className="w-full text-xs p-2.5 resize-none"
                      style={{ background: "rgba(45,44,44,0.06)", border: "1px solid rgba(45,44,44,0.12)", color: "#2D2C2C", fontFamily: "inherit", outline: "none" }}
                    />
                  </div>

                  <Link href={meetsMinSpend ? "/checkout" : "#"}>
                    <button
                      disabled={!meetsMinSpend}
                      className="w-full flex items-center justify-center gap-2 py-4 text-xs font-medium tracking-widest uppercase transition-all duration-200"
                      style={{
                        background: meetsMinSpend ? "#2D2C2C" : "rgba(45,44,44,0.25)",
                        color: "#EAEADF",
                        cursor: meetsMinSpend ? "pointer" : "not-allowed",
                      }}
                    >
                      Proceed to Checkout
                      <ArrowRight size={13} />
                    </button>
                  </Link>

                  {/* Trust badges */}
                  <div className="flex items-center justify-center gap-4 mt-5 pt-4" style={{ borderTop: "1px solid rgba(45,44,44,0.08)" }}>
                    {[
                      { icon: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z", label: "Secure Checkout" },
                      { icon: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15", label: "30-Day Returns" },
                      { icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6", label: "Australian Owned" },
                      { icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", label: "Topical Cosmetic Use" },
                    ].map(({ icon, label }) => (
                      <div key={label} className="flex flex-col items-center gap-1">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "rgba(45,44,44,0.55)" }}>
                          <path d={icon} />
                        </svg>
                        <span className="text-[9px] tracking-wider uppercase" style={{ color: "rgba(45,44,44,0.55)" }}>{label}</span>
                      </div>
                    ))}
                  </div>
                  <Link href="/shop" className="block text-center text-xs mt-4 hover:opacity-60 transition-opacity" style={{ color: "rgba(45,44,44,0.45)" }}>
                    Continue Shopping
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* C-12: "Complete Your Protocol" recommendations section */}
        {recommendations && recommendations.length > 0 && (
          <div className="container pb-20">
            <div className="pt-12 pb-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="reni-divider" />
                <span className="reni-tag">Complete Your Protocol</span>
              </div>
              <h2 className="font-display text-xl font-light" style={{ color: "#2D2C2C" }}>You may also need</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {recommendations.map(product => {
                const presentation = productsBySlug.get(product.slug);
                const image = presentation?.image ?? product.image ?? "";
                const size = presentation?.size ?? product.size ?? "";
                return (
                <div key={product.slug} className="group">
                  <Link href={`/products/${product.slug}`}>
                    <div className="aspect-square overflow-hidden mb-3" style={{ background: "#EAEADF" }}>
                      {image ? (
                        <img src={image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-xs" style={{ color: "rgba(45,44,44,0.3)" }}>No image</span>
                        </div>
                      )}
                    </div>
                    <h3 className="font-display text-sm font-medium" style={{ color: "#2D2C2C" }}>{product.name}</h3>
                    <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.5)" }}>{product.tagline}</p>
                    <p className="text-sm font-semibold mt-1" style={{ color: "#2D2C2C" }}>${product.price} AUD</p>
                  </Link>
                  <button
                    onClick={() => addItem({ id: product.slug, slug: product.slug, name: product.name, price: `$${product.price}`, priceNum: Number(product.price), size, image })}
                    aria-label={`Add ${product.name} to bag`}
                    className="mt-2 text-xs tracking-widest uppercase font-medium hover:opacity-60 transition-opacity"
                    style={{ color: "rgba(45,44,44,0.5)" }}
                  >
                    + Add to Cart
                  </button>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recently Viewed rail */}
        <CartRecentlyViewed />

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
