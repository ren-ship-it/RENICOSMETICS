import { journeySignal } from "@/lib/journey";
import ShoppingFeedback from "@/components/ShoppingFeedback";
import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Check, Eye, ShoppingBag, ArrowRight, MapPin } from "lucide-react";
import { useStorefrontProducts, type StorefrontProduct } from "@/hooks/useStorefrontProducts";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import NotifyMeModal from "@/components/NotifyMeModal";
import { useCart } from "@/contexts/CartContext";
import { useSEO } from "@/hooks/useSEO";
import { analytics } from "@/lib/track";
import { CONSENT_EVENT } from "@/lib/consent";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { useWishlist } from "@/hooks/useWishlist";
import RecommendationBlock from "@/components/RecommendationBlock";
import ProductQuickView from "@/components/ProductQuickView";
import { matchesStorefrontSearch, PROTOCOL_BUNDLE_DISCOUNT_AUD } from "@shared/bundle";
import { HERO_MEDIA } from "@/data/productMedia";

// Protocol step per slug
const STEP: Record<string, string> = {
  "neurovectrix-core": "01",
  "receptorlift": "02",
  "stressdefense": "03",
  "dermashield": "04",
};

function RecentlyViewedRail() {
  const { slugs } = useRecentlyViewed();
  const { bySlug } = useStorefrontProducts();
  const recentProducts = useMemo(() =>
    slugs
      .map(s => bySlug.get(s))
      .filter((p): p is NonNullable<typeof p> => p != null)
      .slice(0, 4)
  , [slugs, bySlug]);
  if (recentProducts.length === 0) return null;
  return (
    <div style={{ background: "#FAFAF8" }}>
      <RecommendationBlock
        title="Recently Viewed"
        products={recentProducts}
        blockType="recently_viewed"
      />
    </div>
  );
}

export default function ShopPage() {
  const [filter, setFilter] = useState("All");
  const [location, navigate] = useLocation();
  const search = useSearch();
  const [notifyProduct, setNotifyProduct] = useState<{ name: string; slug: string } | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);
  const quickViewTriggerRef = useRef<HTMLElement | null>(null);
  const { addItem, isInCart } = useCart();
  const { trackAddToCart } = useAnalytics();
  const { isWishlisted, toggle: toggleWishlist } = useWishlist();
  const { products, isLoading } = useStorefrontProducts();
  const filters = useMemo(() => {
    const hasPublishedOrUpcomingPhaseTwo = products.some(
      product => product.phase === 2 && (product.status === "live" || product.status === "coming_soon")
    );
    return hasPublishedOrUpcomingPhaseTwo ? ["All", "Phase 1", "Phase 2"] : ["All"];
  }, [products]);

  useSEO({
    title: "Shop Reni Cosmetics | Phase 1 Skincare Routine",
    description: "Shop the current four-product Phase 1 cosmetic routine with clear ingredient information, practical use guidance and free Australian shipping on orders of $250 AUD or more.",
    url: "/shop",
    image: HERO_MEDIA.desktop,
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const searchQuery = useMemo(() => {
    return new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
  }, [search]);

  const filtered = products.filter(product => {
    const matchesPhase = filter === "All" || (filter === "Phase 1" ? product.phase === 1 : product.phase === 2);
    return matchesPhase && matchesStorefrontSearch(product, searchQuery);
  });

  useEffect(() => {
    const record=()=>{if(searchQuery && !isLoading) analytics.search(searchQuery,filtered.length);};
    record();window.addEventListener(CONSENT_EVENT,record);return()=>window.removeEventListener(CONSENT_EVENT,record);
  }, [searchQuery, isLoading, filtered.length]);

  const addProductToCart = (product: StorefrontProduct) => {
    const isPurchasable = product.status === "live" || (!product.status && product.available);
    if (!isPurchasable) {
      setNotifyProduct({ name: product.name, slug: product.slug });
      return;
    }
    const priceNum = parseFloat(product.price.replace(/[^0-9.]/g, ""));
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      priceNum,
      image: product.image,
      size: product.size,
      slug: product.slug,
    });

    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1800);
  };

  const handleAddToCart = (e: React.MouseEvent, product: StorefrontProduct) => {
    e.preventDefault();
    e.stopPropagation();
    addProductToCart(product);
  };

  return (
    <PageErrorBoundary pageName="Shop">
      <div className="min-h-screen atelier-shop-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* ── Page header ─────────────────────────────────────────── */}
        <div className="container pt-28 pb-10">
          <span className="reni-section-label mb-4 block">The Collection</span>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <h1
                className="font-display font-light leading-tight"
                style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                Shop All Products
              </h1>
              <p className="mt-3 max-w-lg" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.48)", lineHeight: "1.7" }}>
                Four Phase 1 cosmetic products are currently available. Each has a clear place in the Reni AM and PM routine.
              </p>
            </div>
            <Link href="/quiz">
              <button className="btn-reni-outline" style={{ padding: "0.75rem 1.5rem", whiteSpace: "nowrap" }}>
                Find Your Protocol <ArrowRight size={12} className="ml-1" />
              </button>
            </Link>
          </div>
        </div>

        <div className="container">
          <hr className="reni-thin-rule" />
        </div>

        {/* ── Filters ─────────────────────────────────────────────── */}
        <div className="container py-6">
          {filters.length > 1 && (
            <div className="flex items-center gap-0">
              {filters.map(f => (
                <button
                  key={f}
                  data-journey="filter" onClick={() => {setFilter(f);journeySignal("filter","filter")}}
                  className="px-5 py-2.5 text-[10px] tracking-widest uppercase font-medium transition-all"
                  style={{
                    background: filter === f ? "#1A1A18" : "transparent",
                    color: filter === f ? "#FAFAF8" : "rgba(26,26,24,0.45)",
                    border: "1px solid rgba(26,26,24,0.12)",
                    marginRight: "-1px",
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
          {searchQuery && (
            <div className="mt-5 flex flex-wrap items-center gap-3" aria-live="polite">
              <p className="text-sm" style={{ color: "rgba(26,26,24,0.65)" }}>
                {filtered.length} {filtered.length === 1 ? "result" : "results"} for <strong style={{ color: "#1A1A18" }}>“{searchQuery}”</strong>
              </p>
              <button
                type="button"
                onClick={() => navigate("/shop")}
                className="text-[10px] tracking-widest uppercase underline underline-offset-4 hover:opacity-60 transition-opacity"
                style={{ color: "rgba(26,26,24,0.55)" }}
              >
                Clear search
              </button>
            </div>
          )}
        </div>

        {/* ── Gallery grid ────────────────────────────────────────── */}
        <div className="container pb-20">
          {isLoading && (
            <div className="grid gap-px" style={{ background: "rgba(26,26,24,0.08)", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))" }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} style={{ background: "#FFFFFF" }}>
                  <div className="reni-shimmer" style={{ aspectRatio: "3/4", background: "rgba(26,26,24,0.04)" }} />
                  <div className="p-5 flex flex-col gap-3">
                    <div className="reni-shimmer" style={{ height: 12, width: "60%", background: "rgba(26,26,24,0.04)" }} />
                    <div className="reni-shimmer" style={{ height: 20, width: "80%", background: "rgba(26,26,24,0.04)" }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && filtered.length > 0 && (
            <div className="grid gap-px" style={{ background: "rgba(26,26,24,0.08)", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))" }}>
              {filtered.map(product => (
                <div key={product.id} className="flex flex-col" style={{ background: "#FFFFFF" }}>
                  <div className="relative group">
                    <Link href={`/products/${product.slug}`} className="block">
                      <div
                        className="relative overflow-hidden"
                        style={{ aspectRatio: "3/4", background: "#EDF0F3" }}
                      >
                      <img
                        src={product.image}
                        alt={product.name}
                        className="absolute inset-0 w-full h-full object-contain p-8 transition-transform duration-700 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                      {/* Protocol step */}
                      {STEP[product.slug] && (
                        <div
                          className="absolute top-4 left-4 text-[9px] font-medium tracking-[0.2em] uppercase"
                          style={{ color: "rgba(26,26,24,0.35)" }}
                        >
                          Step {STEP[product.slug]}
                        </div>
                      )}
                      {/* Status overlay — shown for coming_soon or out_of_stock */}
                      {(product.status === "coming_soon" || product.status === "out_of_stock" || (!product.status && !product.available)) && (
                        <div
                          className="absolute inset-0 flex items-center justify-center"
                          style={{ background: "rgba(250,250,248,0.65)" }}
                        >
                          <span
                            className="text-[10px] font-medium tracking-[0.2em] uppercase px-4 py-2"
                            style={{ background: "#1A1A18", color: "#FAFAF8" }}
                          >
                            {product.status === "coming_soon" ? "Coming Soon" : product.status === "out_of_stock" ? "Out of Stock" : "Phase 2"}
                          </span>
                        </div>
                      )}
                      </div>
                    </Link>
                      <button
                        type="button"
                        onClick={(event) => { quickViewTriggerRef.current = event.currentTarget; setQuickViewProduct(product); }}
                      className="absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap border px-4 py-2 text-[9px] font-medium uppercase tracking-[0.15em] opacity-100 transition-colors hover:bg-[#1A1A18] hover:text-[#FAFAF8] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                      style={{ background: "rgba(250,250,248,0.94)", borderColor: "rgba(26,26,24,0.18)", color: "#1A1A18" }}
                      aria-label={`Quick view ${product.name}`}
                    >
                      <Eye size={12} /> Quick view
                    </button>
                  </div>

                  <Link href={`/products/${product.slug}`} className="block">
                    <div className="px-5 pt-5 pb-2">
                      <hr className="reni-thin-rule mb-4" />
                      <h3
                        className="font-display font-medium leading-tight"
                        style={{ fontSize: "1.0625rem", color: "#1A1A18", letterSpacing: "-0.01em" }}
                      >
                        {product.name}
                      </h3>
                      <p className="mt-1 min-h-10 text-xs leading-snug" style={{ color: "rgba(26,26,24,0.45)" }}>
                        {product.tagline}
                      </p>
                      <div className="mt-4 flex items-baseline gap-2">
                        <span className="font-display font-light" style={{ fontSize: "1.125rem", color: "#1A1A18" }}>{product.price}</span>
                        {product.compareAtPrice && (
                          <span className="text-[10px] line-through" style={{ color: "rgba(26,26,24,0.35)" }}>{product.compareAtPrice}</span>
                        )}
                      </div>
                    </div>
                  </Link>

                  {/* Add to cart — outside Link */}
                  <div className="mt-auto px-5 pb-5">
                    {(() => {
                      const isPurchasable = product.status === "live" || (!product.status && product.available);
                      const btnLabel = addedId === product.id
                        ? "Added to Cart"
                        : isPurchasable
                          ? (isInCart(product.id) ? "Add Another" : "Add to Cart")
                          : product.status === "coming_soon" ? "Notify Me" : "Join Waitlist";
                      return (
                        <button
                          onClick={(e) => handleAddToCart(e, product)}
                          className={`w-full flex items-center justify-center gap-2 py-3 mt-4 text-[10px] font-medium tracking-widest uppercase transition-all ${addedId === product.id ? "reni-cart-pulse" : ""}`}
                          style={{
                            background: addedId === product.id
                              ? "rgba(26,26,24,0.75)"
                              : isPurchasable ? "#1A1A18" : "transparent",
                            color: isPurchasable ? "#FAFAF8" : "rgba(26,26,24,0.45)",
                            border: isPurchasable ? "none" : "1px solid rgba(26,26,24,0.15)",
                          }}
                        >
                          {isPurchasable && (addedId === product.id ? <Check size={11} /> : <ShoppingBag size={11} />)}
                          {btnLabel}
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!isLoading && filtered.length === 0 && (
            <div className="py-16 text-center" style={{ borderTop: "1px solid rgba(26,26,24,0.10)", borderBottom: "1px solid rgba(26,26,24,0.10)" }}>
              <h2 className="font-display text-2xl font-light" style={{ color: "#1A1A18" }}>No products match that search.</h2>
              <p className="mt-3 text-sm mx-auto max-w-md" style={{ color: "rgba(26,26,24,0.60)", lineHeight: "1.7" }}>
                Try a product name, an ingredient or a cosmetic concern. You can also use the routine finder to explore the current collection.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => navigate("/shop")} className="btn-reni-outline">Clear Search</button>
                <Link href="/quiz" className="btn-reni-dark">Find Your Protocol <ArrowRight size={12} className="ml-1" /></Link>
              </div>
            </div>
          )}

          {/* Bundle link */}
          <div className="mt-10 text-center">
            <Link href="/bundle">
              <span
                className="text-xs tracking-[0.18em] uppercase font-medium cursor-pointer hover:opacity-60 transition-opacity"
                style={{ color: "rgba(26,26,24,0.45)", borderBottom: "1px solid rgba(26,26,24,0.18)", paddingBottom: "2px" }}
              >
                Shop the Complete Bundle and save ${PROTOCOL_BUNDLE_DISCOUNT_AUD} AUD
              </span>
            </Link>
          </div>
        </div>


        {/* ── Stockist banner ─────────────────────────────────────── */}
        <section style={{ background: "#1A1A18" }}>
          <div className="container py-14">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="flex items-start gap-5">
                <MapPin size={20} style={{ color: "rgba(250,250,248,0.25)", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <span className="reni-section-label mb-2 block" style={{ color: "#D7E0DF" }}>
                    Trade &amp; Retail Enquiries
                  </span>
                  <h2
                    className="font-display font-light mb-2"
                    style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#FAFAF8", letterSpacing: "-0.02em" }}
                  >
                    Become a Stockist
                  </h2>
                  <p className="text-sm max-w-md" style={{ color: "#D7E0DF", lineHeight: "1.7" }}>
                    Contact Reni Cosmetics to discuss current wholesale and stockist enquiries.
                  </p>
                </div>
              </div>
              <div className="shrink-0 flex flex-col sm:flex-row gap-3">
                <Link href="/stockists">
                  <button className="btn-reni-outline-light">
                    Apply Now <ArrowRight size={12} className="ml-1" />
                  </button>
                </Link>
                <Link href="/contact">
                  <button className="btn-reni-outline-light">
                    Enquire
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <RecentlyViewedRail />
        <ShoppingFeedback />
        </main>
        <Footer />

        <NotifyMeModal
          productName={notifyProduct?.name ?? ""}
          productSlug={notifyProduct?.slug}
          isOpen={!!notifyProduct}
          onClose={() => setNotifyProduct(null)}
        />
        <ProductQuickView
          product={quickViewProduct}
          step={quickViewProduct ? STEP[quickViewProduct.slug] : undefined}
          added={quickViewProduct ? addedId === quickViewProduct.id : false}
          isInCart={quickViewProduct ? isInCart(quickViewProduct.id) : false}
          onAdd={addProductToCart}
          onClose={() => setQuickViewProduct(null)}
          returnFocusRef={quickViewTriggerRef}
        />
      </div>
    </PageErrorBoundary>
  );
}
