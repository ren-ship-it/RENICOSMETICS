/**
 * RecommendationBlock
 *
 * A reusable horizontal product rail that:
 * - Renders a list of recommended products as cards
 * - Fires a "view" recommendation event on mount (IntersectionObserver)
 * - Fires "click" and "add_to_cart" events on interaction
 * - Supports wishlist heart icon on each card
 *
 * blockType values: "complete_protocol" | "frequently_bought" | "recently_viewed" | "cart_suggestion"
 */
import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { Heart, ShoppingBag } from "lucide-react";
import { track } from "@/lib/track";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/hooks/useWishlist";
import type { Product } from "@/data/products";

interface RecommendationBlockProps {
  title: string;
  subtitle?: string;
  products: Product[];
  blockType: string;
  sourceProductSlug?: string;
  sessionId?: string;
  className?: string;
}

export default function RecommendationBlock({
  title,
  subtitle,
  products,
  blockType,
  sourceProductSlug,
  sessionId,
  className = "",
}: RecommendationBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasTrackedView = useRef(false);
  const trackMutation = { mutate: (event: {eventType:string; recommendedProductSlug:string; blockType:string; sourceProductSlug?:string; sessionId?:string}) => { void track(`recommendation_${event.eventType}`, {productSlug:event.recommendedProductSlug, metadata:{blockType:event.blockType}}); } };
  const { addItem } = useCart();
  const { toggle, isWishlisted } = useWishlist();

  // Track "view" when the block scrolls into viewport
  useEffect(() => {
    if (!containerRef.current || products.length === 0) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && !hasTrackedView.current) {
          hasTrackedView.current = true;
          products.forEach(p => {
            trackMutation.mutate({
              eventType: "view",
              blockType,
              sourceProductSlug,
              recommendedProductSlug: p.slug,
              sessionId,
            });
          });
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, blockType, sourceProductSlug]);

  if (products.length === 0) return null;

  const handleClick = (slug: string) => {
    trackMutation.mutate({
      eventType: "click",
      blockType,
      sourceProductSlug,
      recommendedProductSlug: slug,
      sessionId,
    });
  };

  const handleAddToCart = (product: Product) => {
    addItem({
      id: product.slug,
      slug: product.slug,
      name: product.name,
      price: product.price,
      priceNum: product.priceNum,
      image: product.image,
      size: product.size ?? "30ml",
    });
    trackMutation.mutate({
      eventType: "add_to_cart",
      blockType,
      sourceProductSlug,
      recommendedProductSlug: product.slug,
      sessionId,
    });
  };

  return (
    <section ref={containerRef} className={`atelier-recommendation-block py-12 ${className}`} aria-label={title}>
      <div className="container">
        <div className="mb-6">
          <h2
            className="text-sm tracking-[0.2em] uppercase font-medium"
            style={{ color: "#202426" }}
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs mt-1" style={{ color: "rgba(45,44,44,0.5)" }}>
              {subtitle}
            </p>
          )}
        </div>

        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns: `repeat(${Math.min(products.length, 4)}, minmax(0, 1fr))`,
          }}
        >
          {products.map(product => (
            <div key={product.slug} className="group relative">
              {/* Wishlist heart */}
              <button
                type="button"
                aria-label={isWishlisted(product.slug) ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                onClick={() =>
                  toggle({
                    productSlug: product.slug,
                    productName: product.name,
                    productPrice: product.priceNum,
                    productImage: product.image,
                  })
                }
                className="absolute top-3 right-3 z-10 p-1.5 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
                style={{ background: "rgba(255,255,255,0.9)" }}
              >
                <Heart
                  size={14}
                  className={isWishlisted(product.slug) ? "fill-current" : ""}
                  style={{ color: isWishlisted(product.slug) ? "#C4614A" : "#2D2C2C" }}
                />
              </button>

              <Link
                href={`/products/${product.slug}`}
                onClick={() => handleClick(product.slug)}
                className="block"
              >
                {/* Product image */}
                <div
                  className="relative overflow-hidden mb-3"
                  style={{ aspectRatio: "1/1", background: "#EEF1F1" }}
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                  />
                  {product.badge && (
                    <span
                      className="absolute top-2 left-2 text-[9px] tracking-widest uppercase px-2 py-1 font-medium"
                      style={{ background: "#596B70", color: "#FFFFFF" }}
                    >
                      {product.badge}
                    </span>
                  )}
                </div>

                {/* Product info */}
                <div>
                  <p
                    className="text-[10px] tracking-widest uppercase font-medium mb-1"
                    style={{ color: "rgba(45,44,44,0.45)" }}
                  >
                    {product.pathway ?? "Reni Cosmetics"}
                  </p>
                  <h3
                    className="text-sm font-medium leading-snug mb-1"
                    style={{ color: "#202426" }}
                  >
                    {product.name}
                  </h3>
                  <p className="text-sm" style={{ color: "rgba(45,44,44,0.65)" }}>
                    {product.price}
                  </p>
                </div>
              </Link>

              {/* Add to cart */}
              <button
                type="button"
                onClick={() => handleAddToCart(product)}
                className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80"
                style={{ border: "1px solid #D4DCDD", color: "#202426" }}
                aria-label={`Add ${product.name} to cart`}
              >
                <ShoppingBag size={12} />
                Add to Cart
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
