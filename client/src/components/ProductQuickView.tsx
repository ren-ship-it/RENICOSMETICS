import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Check, ShoppingBag, X } from "lucide-react";
import { Link } from "wouter";
import type { StorefrontProduct } from "@/hooks/useStorefrontProducts";

interface ProductQuickViewProps {
  product: StorefrontProduct | null;
  step?: string;
  added: boolean;
  isInCart: boolean;
  onAdd: (product: StorefrontProduct) => void;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLElement | null>;
}

export default function ProductQuickView({ product, step, added, isInCart, onAdd, onClose, returnFocusRef }: ProductQuickViewProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!product) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.setTimeout(() => {
        if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
      }, 0);
    };
  }, [product, onClose, returnFocusRef]);

  if (!product) return null;
  const purchasable = product.status === "live" || (!product.status && product.available);
  const detailHref = `/products/${product.slug}`;
  const addLabel = added ? "Added to Cart" : isInCart ? "Add Another" : "Add to Cart";

  return createPortal(
      <div
        data-customer-overlay="quick-view"
        className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={onClose}
    >
      <section
        aria-modal="true"
        aria-labelledby="quick-view-title"
        role="dialog"
        className="relative w-full max-w-4xl max-h-[100dvh] overflow-y-auto bg-[#FAFAF8] shadow-2xl sm:max-h-[90vh]"
        onMouseDown={event => event.stopPropagation()}
      >
        <button
          ref={closeButtonRef}
          type="button"
          aria-label="Close quick view"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center border transition-colors hover:bg-black hover:text-white"
          style={{ background: "rgba(250,250,248,0.92)", borderColor: "rgba(26,26,24,0.14)", color: "#1A1A18" }}
          onClick={onClose}
        >
          <X size={17} />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
          <div className="min-h-[18rem] bg-[#EDF0F3] p-8 sm:p-12">
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-contain"
              decoding="async"
            />
          </div>

          <div className="p-7 sm:p-10">
            <span className="reni-section-label mb-4 block">
              {step ? `Step ${step} · ` : ""}{product.pathway}
            </span>
            <h2 id="quick-view-title" className="text-3xl font-medium leading-tight" style={{ color: "#202426" }}>
              {product.name}
            </h2>
            <p className="mt-2 text-sm" style={{ color: "#4F5B5E" }}>{product.tagline}</p>

            <div className="mt-6 grid grid-cols-2 gap-3 border-y py-4 text-xs" style={{ borderColor: "rgba(26,26,24,0.10)", color: "#4F5B5E" }}>
              <div><span className="block text-[9px] uppercase tracking-[0.16em]" style={{ color: "#596367" }}>Format</span>{product.format}</div>
              <div><span className="block text-[9px] uppercase tracking-[0.16em]" style={{ color: "#596367" }}>Size</span>{product.size}</div>
            </div>

            <p className="mt-5 text-sm leading-relaxed" style={{ color: "#4F5B5E" }}>{product.description}</p>
            <p className="mt-4 text-xs leading-relaxed" style={{ color: "#4F5B5E" }}>
              <span className="font-medium" style={{ color: "#202426" }}>Use: </span>{product.howToUse}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-2xl font-medium" style={{ color: "#202426" }}>{product.price}</div>
              {purchasable ? (
                <button
                  type="button"
                  onClick={() => onAdd(product)}
                  className={`inline-flex items-center justify-center gap-2 px-6 py-3 text-[10px] font-medium uppercase tracking-widest transition-colors ${added ? "reni-cart-pulse" : ""}`}
                  style={{ background: added ? "#405F69" : "#202426", color: "#F8F9F8" }}
                >
                  {added ? <Check size={13} /> : <ShoppingBag size={13} />}
                  {addLabel}
                </button>
              ) : (
                <span className="text-[10px] font-medium uppercase tracking-widest" style={{ color: "#596367" }}>Currently unavailable</span>
              )}
            </div>
            <Link href={detailHref} className="mt-5 inline-flex text-[10px] font-medium uppercase tracking-[0.15em] underline underline-offset-4 hover:opacity-60" style={{ color: "#4F5B5E" }} onClick={onClose}>
              View full details
            </Link>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
