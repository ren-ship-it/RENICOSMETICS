/**
 * WishlistPage /wishlist
 *
 * Displays the customer's saved wishlist items (from localStorage, synced to DB
 * when authenticated). Allows adding to cart or removing individual items.
 */
import { Link } from "wouter";
import { Heart, ShoppingBag, Trash2, ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useWishlist } from "@/hooks/useWishlist";
import { useCart } from "@/contexts/CartContext";
import { useSEO } from "@/hooks/useSEO";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";

export default function WishlistPage() {
  useSEO({ title: "My Wishlist", description: "Your saved Reni Cosmetics products.", url: "/wishlist" });
  const { items, toggle } = useWishlist();
  const { addItem } = useCart();
  const { bySlug } = useStorefrontProducts();

  const handleAddToCart = (item: typeof items[0]) => {
    const product = bySlug.get(item.productSlug);
    addItem({
      id: item.productSlug,
      slug: item.productSlug,
      name: item.productName,
      price: product?.price ?? `$${item.productPrice?.toFixed(2)} AUD`,
      priceNum: item.productPrice ?? 0,
      image: product?.image ?? item.productImage ?? "",
      size: product?.size ?? "30ml",
    });
  };

  return (
    <PageErrorBoundary pageName="Wishlist">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <div className="container pt-28 pb-4">
          <Link href="/shop" className="flex items-center gap-2 text-xs" style={{ color: "rgba(45,44,44,0.45)" }}>
            <ArrowLeft size={12} />
            Back to Shop
          </Link>
        </div>

        <div className="container py-8 pb-24">
          <div className="flex items-center gap-3 mb-10">
            <Heart size={20} style={{ color: "#C4614A" }} />
            <h1 className="font-display text-2xl md:text-3xl" style={{ color: "#2D2C2C" }}>
              My Wishlist
            </h1>
            {items.length > 0 && (
              <span
                className="text-xs tracking-widest uppercase px-2 py-1 font-medium"
                style={{ background: "rgba(45,44,44,0.08)", color: "rgba(45,44,44,0.55)" }}
              >
                {items.length} {items.length === 1 ? "item" : "items"}
              </span>
            )}
          </div>

          {items.length === 0 ? (
            <div className="text-center py-24">
              <Heart size={40} className="mx-auto mb-4" style={{ color: "rgba(45,44,44,0.15)" }} />
              <p className="font-display text-xl mb-2" style={{ color: "#2D2C2C" }}>
                Your wishlist is empty
              </p>
              <p className="text-sm mb-8" style={{ color: "rgba(45,44,44,0.5)" }}>
                Save products you love by tapping the heart icon on any product page.
              </p>
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-8 py-3 text-[10px] tracking-widest uppercase font-medium"
                style={{ background: "#2D2C2C", color: "#EAEADF" }}
              >
                Explore the Collection
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                {items.map(item => {
                  const product = bySlug.get(item.productSlug);
                  return (
                    <div key={item.productSlug} className="group relative">
                      {/* Remove button */}
                      <button
                        type="button"
                        aria-label={`Remove ${item.productName} from wishlist`}
                        onClick={() => toggle(item)}
                        className="absolute top-3 right-3 z-10 p-1.5 rounded-full transition-opacity opacity-0 group-hover:opacity-100 focus:opacity-100"
                        style={{ background: "rgba(255,255,255,0.9)" }}
                      >
                        <Trash2 size={13} style={{ color: "#C4614A" }} />
                      </button>

                      <Link href={`/products/${item.productSlug}`} className="block">
                        <div
                          className="relative overflow-hidden mb-3"
                          style={{ aspectRatio: "1/1", background: "#F5F4EF" }}
                        >
                          {product?.image || item.productImage ? (
                            <img
                              src={product?.image ?? item.productImage}
                              alt={item.productName}
                              className="w-full h-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Heart size={32} style={{ color: "rgba(45,44,44,0.15)" }} />
                            </div>
                          )}
                        </div>
                        <p
                          className="text-[10px] tracking-widest uppercase font-medium mb-1"
                          style={{ color: "rgba(45,44,44,0.45)" }}
                        >
                          {product?.pathway ?? "Reni Cosmetics"}
                        </p>
                        <h2
                          className="text-sm font-medium leading-snug mb-1"
                          style={{ color: "#2D2C2C" }}
                        >
                          {item.productName}
                        </h2>
                        <p className="text-sm" style={{ color: "rgba(45,44,44,0.65)" }}>
                          {product?.price ?? (item.productPrice ? `$${item.productPrice.toFixed(2)} AUD` : "")}
                        </p>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleAddToCart(item)}
                        className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80"
                        style={{ border: "1px solid rgba(45,44,44,0.2)", color: "#2D2C2C" }}
                        aria-label={`Add ${item.productName} to cart`}
                      >
                        <ShoppingBag size={12} />
                        Add to Cart
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Add all to cart */}
              <div
                className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6"
                style={{ background: "#F5F4EF" }}
              >
                <p className="text-sm" style={{ color: "rgba(45,44,44,0.6)" }}>
                  {items.length} saved {items.length === 1 ? "product" : "products"} in your wishlist
                </p>
                <button
                  type="button"
                  onClick={() => items.forEach(item => handleAddToCart(item))}
                  className="flex items-center gap-2 px-8 py-3 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80"
                  style={{ background: "#2D2C2C", color: "#EAEADF" }}
                >
                  <ShoppingBag size={13} />
                  Add All to Cart
                </button>
              </div>
            </>
          )}
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
