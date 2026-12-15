import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { ShoppingBag, Menu, X, ChevronDown, User, ChevronRight, ArrowRight, Search } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { matchesStorefrontSearch } from "@shared/bundle";

function AtelierWordmark({ light = false }: { light?: boolean }) {
  return (
    <span className={`atelier-wordmark ${light ? "atelier-wordmark-light" : ""}`} aria-label="Reni Cosmetics">
      RENI<small>COSMETICS</small>
    </span>
  );
}

// ─── Nav structure ────────────────────────────────────────────────────────────

type NavItem =
  | { label: string; href: string; desc?: string }
  | { label: string; heading: true };

interface NavGroup {
  label: string;
  items: NavItem[];
  activeOn: string[];
  /** If true, renders as a wide mega-menu panel */
  mega?: boolean;
}

const PRODUCTS: { label: string; href: string; desc: string }[] = [
  { label: "NEUROVÉCTRIX™ Core", href: "/products/neurovectrix-core", desc: "Expression-line appearance" },
  { label: "RECEPTORLIFT™", href: "/products/receptorlift", desc: "Firmness appearance" },
  { label: "STRESSDEFENSE™", href: "/products/stressdefense", desc: "Evening skincare" },
  { label: "DERMASHIELD™", href: "/products/dermashield", desc: "Moisturising finish" },
];

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Shop",
    mega: true,
    activeOn: ["/shop", "/bundle", ...PRODUCTS.map(p => p.href)],
    items: [
      { label: "Shop All", href: "/shop" },
      { label: "The Bundle", href: "/bundle" },
      { label: "Products", heading: true },
      ...PRODUCTS,
    ],
  },
  {
    label: "The Protocol",
    activeOn: ["/system", "/layering-guide", "/quiz"],
    items: [
      { label: "The System",         href: "/system" },
      { label: "Layering Guide",     href: "/layering-guide" },
      { label: "Find Your Protocol", href: "/quiz" },
    ],
  },
  {
    label: "Science",
    activeOn: ["/science", "/journal", "/ingredients"],
    items: [
      { label: "Our Science",        href: "/science" },
      { label: "Journal",            href: "/journal" },
      { label: "Protocol Reference", href: "/ingredients" },
    ],
  },
  {
    label: "About",
    activeOn: ["/about", "/contact", "/stockists", "/help", "/faq", "/shipping"],
    items: [
      { label: "About Reni",  href: "/about" },
      { label: "Contact Us",  href: "/contact" },
      { label: "Stockists",   href: "/stockists" },
      { label: "Help Centre", href: "/help" },
      { label: "FAQ",         href: "/faq" },
    ],
  },
];

const DARK_HERO_PAGES = ["/", "/bundle", "/system", "/science", "/faq", "/stockists"];

// ─── Standard dropdown panel ──────────────────────────────────────────────────

function StandardDropdown({
  items,
  location,
  onClose,
}: {
  items: NavItem[];
  location: string;
  onClose: () => void;
}) {
  return (
    <div
      className="absolute top-full left-0 mt-2 py-2 min-w-[210px] z-50"
      style={{
        background: "#FFFFFF",
        border: "1px solid rgba(26,26,24,0.08)",
        boxShadow: "0 8px 32px rgba(0,0,0,0.08)",
      }}
    >
      {items.map((item, i) => {
        if ("heading" in item) {
          return (
            <div
              key={`h-${i}`}
              className="px-5 pt-4 pb-1.5 text-[9px] tracking-[0.2em] uppercase font-semibold"
              style={{ color: "rgba(45,44,44,0.38)" }}
            >
              {item.label}
            </div>
          );
        }
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href}>
            <span
              className="block px-5 py-2.5 text-[11px] font-medium tracking-widest uppercase cursor-pointer transition-opacity hover:opacity-60"
              style={{
              color: isActive ? "#1A1A18" : "rgba(26,26,24,0.60)",
              fontWeight: isActive ? 600 : 500,
              borderLeft: isActive ? "2px solid #1A1A18" : "2px solid transparent",
              }}
              onClick={onClose}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

// ─── Mega-menu panel (Shop) ───────────────────────────────────────────────────

function MegaMenu({
  items,
  location,
  onClose,
}: {
  items: NavItem[];
  location: string;
  onClose: () => void;
}) {
  const topLinks = items.filter(
    (i): i is { label: string; href: string; desc?: string } =>
      !("heading" in i) && !PRODUCTS.find(p => p.href === i.href)
  );
  const products = PRODUCTS;

  return (
    <div
      className="absolute top-full z-50"
      style={{
        left: 0,
        marginTop: "8px",
        width: "min(680px, 90vw)",
        background: "#FFFFFF",
        border: "1px solid rgba(26,26,24,0.08)",
        boxShadow: "0 8px 32px rgba(0,0,0,0.08)",
      }}
    >
      <div className="grid grid-cols-3 gap-0">
        {/* Left col: Shop All + Bundle + CTA */}
        <div
          className="flex flex-col justify-between p-6"
          style={{ borderRight: "1px solid rgba(26,26,24,0.07)", background: "#F7F7F5" }}
        >
          <div className="flex flex-col gap-1">
            <div
              className="text-[9px] tracking-[0.2em] uppercase font-semibold mb-3"
              style={{ color: "rgba(45,44,44,0.38)" }}
            >
              Browse
            </div>
            {topLinks.map(({ label, href }) => {
              const isActive = location === href;
              return (
                <Link key={href} href={href}>
                  <span
                    className="block py-2 text-[11px] font-medium tracking-widest uppercase cursor-pointer transition-opacity hover:opacity-60"
                    style={{
                      color: isActive ? "#1A1A18" : "rgba(26,26,24,0.65)",
                      fontWeight: isActive ? 600 : 500,
                      borderLeft: isActive ? "2px solid #1A1A18" : "2px solid transparent",
                      paddingLeft: "8px",
                    }}
                    onClick={onClose}
                  >
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Mini CTA */}
          <Link href="/quiz">
            <span
              className="flex items-center gap-2 text-[10px] font-semibold tracking-widest uppercase cursor-pointer mt-6 transition-opacity hover:opacity-70"
              style={{ color: "#2D2C2C" }}
              onClick={onClose}
            >
              Find Your Protocol
              <ArrowRight size={11} />
            </span>
          </Link>
        </div>

        {/* Right two cols: Products grid */}
        <div className="col-span-2 p-6">
          <div
            className="text-[9px] tracking-[0.2em] uppercase font-semibold mb-4"
            style={{ color: "rgba(45,44,44,0.38)" }}
          >
            Products
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1">
            {products.map(({ label, href, desc }) => {
              const isActive = location === href;
              return (
                <Link key={href} href={href}>
                  <div
                    className="py-2.5 cursor-pointer transition-opacity hover:opacity-70 group"
                    style={{
                      borderLeft: isActive ? "2px solid #6B7A3E" : "2px solid transparent",
                      paddingLeft: "10px",
                    }}
                    onClick={onClose}
                  >
                    <div
                      className="text-[11px] font-medium tracking-wider uppercase leading-tight"
                      style={{
                        color: isActive ? "#1A1A18" : "rgba(26,26,24,0.80)",
                        fontWeight: isActive ? 600 : 500,
                      }}
                    >
                      {label}
                    </div>
                    <div
                      className="text-[10px] mt-0.5 leading-tight"
                      style={{ color: "rgba(45,44,44,0.42)" }}
                    >
                      {desc}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Mobile expandable group ──────────────────────────────────────────────────

function MobileGroup({
  group,
  location,
  onClose,
}: {
  group: NavGroup;
  location: string;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const links = group.items.filter(
    (i): i is { label: string; href: string; desc?: string } => !("heading" in i)
  );

  return (
    <div>
      <button
        className="flex items-center justify-between w-full text-left"
        onClick={() => setOpen(v => !v)}
      >
        <span className="font-display text-3xl font-light" style={{ color: "#1A1A18" }}>
          {group.label}
        </span>
        <ChevronRight
          size={18}
          style={{
            color: "rgba(234,234,223,0.5)",
            transform: open ? "rotate(90deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
          }}
        />
      </button>

      {open && (
        <div
          className="mt-3 ml-4 flex flex-col gap-3 border-l pl-4"
          style={{ borderColor: "rgba(234,234,223,0.12)" }}
        >
          {links.map(({ label, href }) => (
            <Link key={href} href={href}>
              <span
                className="block text-sm font-medium cursor-pointer hover:opacity-60 transition-opacity"
          style={{
            color: location === href ? "#1A1A18" : "rgba(26,26,24,0.55)",
            fontWeight: location === href ? 600 : 400,
          }}
                onClick={onClose}
              >
                {label}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Navbar ───────────────────────────────────────────────────────────────────

export default function Navbar() {
  const [scrolled, setScrolled]   = useState(false);
  const [menuOpen, setMenuOpen]   = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [location] = useLocation();
  const { count, addCount, openCartDrawer, isDrawerOpen } = useCart();
  const [cartPulse, setCartPulse] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { products } = useStorefrontProducts();

  // Predictive search results — filter in-memory, max 6 results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return products.filter(product => matchesStorefrontSearch(product, q)).slice(0, 6);
  }, [searchQuery, products]);

  const closeSearch = useCallback((restoreFocus = false) => {
    setSearchOpen(false);
    setSearchQuery("");
    if (!restoreFocus) return;

    window.setTimeout(() => {
      const trigger = searchTriggerRef.current;
      if (trigger?.isConnected && trigger.getClientRects().length > 0) {
        trigger.focus({ preventScroll: true });
      }
    }, 0);
  }, []);

  // Cart pulse
  useEffect(() => {
    if (addCount === 0) return;
    setCartPulse(true);
    const t = setTimeout(() => setCartPulse(false), 600);
    return () => clearTimeout(t);
  }, [addCount]);

  // Scroll detection
  useEffect(() => {
    const updateScrolledState = () => {
      const next = window.scrollY > 60;
      setScrolled(current => current === next ? current : next);
    };
    updateScrolledState();
    const onScroll = () => updateScrolledState();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [location]);

  // Click-outside closes dropdown
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Route change closes everything
  useEffect(() => {
    setMenuOpen(false);
    setOpenGroup(null);
    setSearchOpen(false);
    setSearchQuery("");
  }, [location]);

  // Focus search input when overlay opens
  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  // Escape closes the active search overlay and restores its trigger.
  useEffect(() => {
    if (!searchOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSearch(true);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [closeSearch, searchOpen]);

  const handleGroupClick = useCallback((label: string) => {
    setOpenGroup(prev => (prev === label ? null : label));
  }, []);

  const navBg = "#FFFFFF";
  const textColor = "#3B4244";
  const iconColor = "#3B4244";
  const activeUnderlineColor = "#1C2225";

  return (
    <>
      <nav
        data-site-navigation
        ref={navRef}
        className="sticky top-0 z-50"
        style={{
          background: navBg,
          borderBottom: "1px solid #D8DEDE",
        }}
      >
        <div className="container">
          <div className="flex items-center justify-between" style={{ height: "76px", gap: 0 }}>

            <Link href="/">
              <AtelierWordmark />
            </Link>

            {/* Desktop Nav — centred between logo and icons */}
            <div className="hidden md:flex items-center flex-1 justify-center" style={{ gap: "clamp(20px, 2.5vw, 40px)", paddingLeft: "clamp(24px, 3vw, 56px)", paddingRight: "clamp(16px, 2vw, 32px)"}}>
              {NAV_GROUPS.map(group => {
                const isActive = group.activeOn.some(
                  p => location === p || location.startsWith(p + "/")
                );
                const isOpen = openGroup === group.label;

                return (
                  <div
                    key={group.label}
                    className="relative"
                  >
                    <button
                      className="flex items-center gap-1.5 text-[11px] font-medium tracking-widest uppercase transition-all duration-200 hover:opacity-60 whitespace-nowrap"
                      style={{
                        color: textColor,
                        borderBottom: isActive ? `1px solid ${activeUnderlineColor}` : "none",
                        paddingBottom: isActive ? "3px" : "0",
                        fontWeight: isActive ? 600 : 500,
                        background: "none",
                        cursor: "pointer",
                      }}
                      onClick={() => handleGroupClick(group.label)}
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                    >
                      {group.label}
                      <ChevronDown
                        size={11}
                        style={{
                          transition: "transform 0.2s",
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                        }}
                      />
                    </button>

                    {isOpen && (
                      group.mega
                        ? <MegaMenu items={group.items} location={location} onClose={() => setOpenGroup(null)} />
                        : <StandardDropdown items={group.items} location={location} onClose={() => setOpenGroup(null)} />
                    )}
                  </div>
                );
              })}

              {/* CTA pill */}
              <Link href="/quiz">
                <span
                  className="text-[10px] font-medium tracking-[0.12em] uppercase cursor-pointer px-4 py-2.5 hover:opacity-70 transition-opacity whitespace-nowrap"
                  style={{
                    color: "#F3F5F2",
                    background: "#1C2225",
                    display: "inline-block",
                  }}
                >
                  Find Your Protocol
                </span>
              </Link>
            </div>

            {/* Right icons */}
            <div className="flex items-center gap-4 md:gap-5">
              {/* Search icon — hidden on mobile, shown on desktop */}
              <button
                ref={searchTriggerRef}
                aria-label="Search products"
                className="hidden md:block hover:opacity-60 transition-opacity"
                onClick={() => setSearchOpen(true)}
              >
                <Search size={18} color={iconColor} />
              </button>
              <Link href="/account" className="hidden md:block">
                <button aria-label="My account" className="hover:opacity-60 transition-opacity">
                  <User size={18} color={iconColor} />
                </button>
              </Link>
              <button
                type="button"
                aria-label={`Open cart (${count} items)`}
                aria-haspopup="dialog"
                aria-expanded={isDrawerOpen}
                {...(isDrawerOpen ? { "aria-controls": "cart-drawer" } : {})}
                className="relative hover:opacity-60 transition-opacity"
                onClick={openCartDrawer}
                style={{
                  transform: cartPulse ? "scale(1.18)" : "scale(1)",
                  transition: "transform 300ms cubic-bezier(0.34,1.56,0.64,1), opacity 160ms",
                }}
              >
                <ShoppingBag size={18} color={iconColor} />
                {count > 0 && (
                <span
                  className="absolute -top-1.5 -right-1.5 flex items-center justify-center text-[9px] font-semibold"
                  style={{
                    width: 16,
                    height: 16,
                    background: "#1A1A18",
                    color: "#FAFAF8",
                    borderRadius: "50%",
                    transform: cartPulse ? "scale(1.25)" : "scale(1)",
                    transition: "transform 300ms cubic-bezier(0.34,1.56,0.64,1)",
                  }}
                >
                    {count > 9 ? "9+" : count}
                  </span>
                )}
              </button>

              {/* Hamburger */}
              <button
                type="button"
                className="md:hidden"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Menu"
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
              >
                {menuOpen
                  ? <X size={22} color={iconColor} />
                  : <Menu size={22} color={iconColor} />
                }
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile full-screen menu — white overlay, clean list */}
      <div
        id="mobile-menu"
        data-customer-overlay="mobile-menu"
        className="fixed inset-0 z-40 flex flex-col overflow-y-auto"
        style={{
          background: "#FFFFFF",
          opacity: menuOpen ? 1 : 0,
          pointerEvents: menuOpen ? "all" : "none",
          transform: menuOpen ? "translateX(0)" : "translateX(100%)",
          transition: "opacity 0.28s ease, transform 0.28s ease",
          paddingTop: "76px",
        }}
      >
        <div className="container py-8 flex flex-col gap-6">
          {NAV_GROUPS.map(group => (
            <MobileGroup
              key={group.label}
              group={group}
              location={location}
              onClose={() => setMenuOpen(false)}
            />
          ))}

          <div className="mt-2">
            <Link href="/quiz">
              <span
                className="inline-block text-[11px] font-semibold tracking-widest uppercase px-6 py-3 cursor-pointer"
                style={{ background: "#1A1A18", color: "#FAFAF8" }}
                onClick={() => setMenuOpen(false)}
              >
                Find Your Protocol
              </span>
            </Link>
          </div>

          <div className="w-full h-px mt-4" style={{ background: "rgba(26,26,24,0.08)" }} />
          <AtelierWordmark />
          <p className="text-xs" style={{ color: "rgba(26,26,24,0.35)" }}>
            Considered cosmetic skincare.
          </p>
        </div>
      </div>

      {/* ─── Search overlay ─────────────────────────────────────────────── */}
      {searchOpen && (
        <div
          data-customer-overlay="search"
          className="fixed inset-0 z-[100] flex flex-col"
          style={{ background: "rgba(20,19,19,0.82)", backdropFilter: "blur(12px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) closeSearch(true); }}
          role="dialog"
          aria-modal="true"
          aria-label="Search products"
        >
          <div
            className="w-full"
            style={{ background: "rgba(250,250,247,0.98)", borderBottom: "1px solid rgba(45,44,44,0.1)" }}
          >
            <div className="container py-5 flex items-center gap-4">
              <Search size={20} style={{ color: "rgba(45,44,44,0.6)", flexShrink: 0 }} />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    window.location.href = `/shop?q=${encodeURIComponent(searchQuery.trim())}`;
                  }
                }}
                placeholder="Search products, ingredients, concerns..."
                className="flex-1 text-base outline-none bg-transparent"
                style={{ color: "#2D2C2C", fontFamily: "inherit" }}
                autoComplete="off"
                aria-label="Search query"
              />
              <button
                onClick={() => closeSearch(true)}
                className="hover:opacity-60 transition-opacity"
                aria-label="Close search"
              >
                <X size={20} style={{ color: "rgba(45,44,44,0.6)" }} />
              </button>
            </div>
          </div>

          {/* Results */}
          {searchResults.length > 0 && (
            <div className="container pt-6">
              <div
                className="max-w-2xl"
                style={{ background: "rgba(250,250,247,0.98)", border: "1px solid rgba(45,44,44,0.1)" }}
              >
                {searchResults.map(product => (
                  <Link key={product.slug} href={`/products/${product.slug}`} onClick={() => closeSearch()}>
                    <div
                      className="flex items-center gap-4 px-5 py-3.5 cursor-pointer hover:bg-[#F5F4EF] transition-colors"
                      style={{ borderBottom: "1px solid rgba(45,44,44,0.06)" }}
                    >
                      {product.image && (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="object-contain flex-shrink-0"
                          style={{ width: 44, height: 44 }}
                          loading="lazy"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-semibold tracking-widest uppercase" style={{ color: "#2D2C2C" }}>
                          {product.name}
                        </div>
                        {product.tagline && (
                          <div className="text-[11px] mt-0.5 truncate" style={{ color: "rgba(45,44,44,0.5)" }}>
                            {product.tagline}
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] font-medium" style={{ color: "rgba(45,44,44,0.5)" }}>
                        {Number.isFinite(product.priceNum) ? `$${product.priceNum.toFixed(0)} AUD` : product.price}
                      </div>
                    </div>
                  </Link>
                ))}
                <Link href={`/shop?q=${encodeURIComponent(searchQuery.trim())}`} onClick={() => closeSearch()}>
                  <div
                    className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-[#F5F4EF] transition-colors"
                    style={{ borderTop: "1px solid rgba(45,44,44,0.08)" }}
                  >
                    <span className="text-[10px] tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>
                      View all results for "{searchQuery.trim()}"
                    </span>
                    <ArrowRight size={14} style={{ color: "rgba(45,44,44,0.6)" }} />
                  </div>
                </Link>
              </div>
            </div>
          )}

          {searchQuery.trim().length >= 2 && searchResults.length === 0 && (
            <div className="container pt-6">
              <div
                className="max-w-2xl px-5 py-4"
                style={{ background: "rgba(250,250,247,0.98)", border: "1px solid rgba(45,44,44,0.1)" }}
              >
                <p className="text-[11px] tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.45)" }}>
                  No products found for "{searchQuery.trim()}"
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
