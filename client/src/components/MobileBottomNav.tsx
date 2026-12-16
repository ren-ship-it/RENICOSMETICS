import { useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { Home, ShoppingBag, BookOpen, User, Search } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

const NAV_ITEMS = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/shop", icon: Search, label: "Shop" },
  { href: "/cart", icon: ShoppingBag, label: "Cart", isCart: true },
  { href: "/journal", icon: BookOpen, label: "Journal" },
  { href: "/account", icon: User, label: "Account" },
];

export default function MobileBottomNav() {
  const [location] = useLocation();
  const { count } = useCart();
  const navRef = useRef<HTMLElement>(null);

  // Publish the bar's rendered height (0 on desktop, where it is hidden) so other
  // bottom-anchored controls, such as the product sticky Add to Cart bar, sit
  // above it instead of underneath it.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--reni-mobile-nav-height", `${nav.getBoundingClientRect().height}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(nav);
    return () => { observer.disconnect(); root.style.removeProperty("--reni-mobile-nav-height"); };
  }, []);

  return (
    <nav
      ref={navRef}
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden"
      style={{
        background: "#1C2225",
        borderTop: "1px solid rgba(239,241,238,0.20)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
      aria-label="Mobile navigation"
    >
      <div className="flex items-center justify-around">
        {NAV_ITEMS.map(({ href, icon: Icon, label, isCart }) => {
          const isActive = location === href || (href !== "/" && location.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className="relative flex flex-col items-center justify-center gap-1 py-3 px-4 flex-1 min-w-0"
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
            >
              <div className="relative">
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2 : 1.5}
                  style={{ color: isActive ? "#FFFFFF" : "rgba(239,241,238,0.55)" }}
                />
                {isCart && count > 0 && (
                  <span
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center text-[9px] font-bold"
                    style={{ background: "#FFFFFF", color: "#1C2225" }}
                    aria-label={`${count} items in cart`}
                  >
                    {count > 9 ? "9+" : count}
                  </span>
                )}
              </div>
              <span
                className="text-[9px] tracking-[0.08em] uppercase font-medium truncate"
                style={{ color: isActive ? "#FFFFFF" : "rgba(239,241,238,0.55)" }}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
