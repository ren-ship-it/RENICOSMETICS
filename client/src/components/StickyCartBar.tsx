import { useState, useEffect } from "react";
import { ShoppingBag } from "lucide-react";
import { useCart, CartItem } from "@/contexts/CartContext";

interface Props {
  product: Omit<CartItem, "quantity">;
  available: boolean;
  triggerRef: React.RefObject<HTMLElement | null>;
  quantity?: number;
}

export default function StickyCartBar({ product, available, triggerRef, quantity = 1 }: Props) {
  const { addItem, isInCart } = useCart();
  const [visible, setVisible] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting), { threshold: 0 });
    if (triggerRef.current) observer.observe(triggerRef.current);
    return () => observer.disconnect();
  }, [triggerRef]);

  if (!available) return null;
  const priceWithoutCurrency = product.price.replace(/\s+AUD$/i, "");
  const handleAdd = () => {
    for (let index = 0; index < quantity; index += 1) addItem(product);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
  };

  const actionLabel = added ? "Added to cart" : isInCart(product.id) ? "Add another" : "Add to cart";

  return (
    <div data-customer-overlay="sticky-cart" className="atelier-sticky-cart fixed left-0 right-0 z-50 transition-transform duration-300" style={{ bottom: "var(--reni-mobile-nav-height, 0px)", transform: visible ? "translateY(0)" : "translateY(calc(100% + var(--reni-mobile-nav-height, 0px)))", pointerEvents: visible ? "auto" : "none", visibility: visible ? "visible" : "hidden", transitionProperty: "transform, visibility" }}>
      <div className="flex md:hidden items-center gap-3 px-4 py-3">
        <div className="atelier-sticky-cart-image"><img src={product.image} alt={product.name} /></div>
        <div className="flex-1 min-w-0"><strong>{product.name}</strong><span>{product.price} · {product.size}</span></div>
        <button onClick={handleAdd}><ShoppingBag size={13} />{actionLabel}</button>
      </div>
      <div className="hidden md:flex items-center container py-3 gap-7">
        <span className="atelier-wordmark atelier-wordmark-light atelier-sticky-cart-logo" aria-label="Reni Cosmetics">RENI<small>COSMETICS</small></span>
        <div className="atelier-sticky-cart-rule" />
        <div className="atelier-sticky-cart-image"><img src={product.image} alt={product.name} /></div>
        <div className="flex-1 min-w-0"><strong>{product.name}</strong><span>{product.size}</span></div>
        <div className="atelier-sticky-cart-price"><strong>{priceWithoutCurrency}</strong><span>AUD</span></div>
        <div className="atelier-sticky-cart-rule" />
        <button onClick={handleAdd}><ShoppingBag size={14} />{actionLabel}</button>
      </div>
    </div>
  );
}
