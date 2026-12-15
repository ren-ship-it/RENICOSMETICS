import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { ShoppingBag, ArrowRight, Check } from "lucide-react";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { useCart } from "@/contexts/CartContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { getBundlePricing } from "@shared/bundle";

export default function BundlePage() {
  const { products, isLoading } = useStorefrontProducts();
  const phaseOneProducts = products.filter(product => product.phase === 1);
  const { addItem, clearCart, items, updateQty } = useCart();
  const [, navigate] = useLocation();

  const { individualTotal, bundlePrice, saving } = useMemo(() => {
    const pricing = getBundlePricing(phaseOneProducts.map(product => ({ slug: product.slug, priceAud: product.priceNum, quantity: 1 })));
    return { individualTotal: pricing.merchandiseSubtotal, bundlePrice: pricing.discountedMerchandiseTotal, saving: pricing.bundleDiscount };
  }, [phaseOneProducts]);

  const formatAUD = (value: number) => `$${value.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AUD`;

  useSEO({
    title: "The Complete System Bundle",
    description: `All four current Phase 1 Reni Cosmetics products in one considered AM and PM cosmetic routine. Save ${formatAUD(saving)}.`,
    url: "/bundle",
  });

  const [added, setAdded] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const addBundleItems = () => {
    phaseOneProducts.forEach(product => {
      const existing = items.find(item => item.slug === product.slug);
      if (existing) updateQty(existing.id, 1);
      else addItem({ id: product.id, name: product.name, price: product.price, priceNum: product.priceNum, image: product.image, size: product.size, slug: product.slug });
    });
  };
  const handleAddBundle = () => { addBundleItems(); setAdded(true); setTimeout(() => setAdded(false), 2500); };
  const handleBuyNow = () => {
    clearCart();
    phaseOneProducts.forEach(product => addItem({ id: product.id, name: product.name, price: product.price, priceNum: product.priceNum, image: product.image, size: product.size, slug: product.slug }));
    navigate("/checkout");
  };

  return (
    <PageErrorBoundary pageName="Complete System Bundle">
      <div className="min-h-screen atelier-bundle-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <header className="atelier-bundle-hero">
          <div className="container">
            <p className="atelier-label">The complete system</p>
            <h1>A concise four-formula protocol.</h1>
            <p>All four current Phase 1 products in one AM and PM cosmetic routine. Product pages state current ingredient-information availability and practical use guidance.</p>
          </div>
        </header>

        <div className="container atelier-bundle-layout">
          <section aria-label="Products included in the bundle">
            <div className="atelier-bundle-section-heading"><p className="atelier-label">Included in the bundle</p><p>{isLoading ? "Loading current collection" : `${phaseOneProducts.length} current formulas`}</p></div>
            <div className="atelier-bundle-product-list">
              {isLoading ? Array.from({ length: 4 }).map((_, index) => <div className="atelier-bundle-skeleton" key={index} />) : phaseOneProducts.map((product, index) => (
                <article key={product.id} className="atelier-bundle-product-row">
                  <span className="atelier-bundle-step">{String(index + 1).padStart(2, "0")}</span>
                  <div className="atelier-bundle-product-image"><img className="reni-packshot" src={product.image} alt={product.name} loading="lazy" /></div>
                  <div className="atelier-bundle-product-copy"><p>{product.pathway}</p><h2>{product.name}</h2><span>{product.tagline} · {product.size}</span></div>
                  <div className="atelier-bundle-product-price"><strong>{product.price}</strong><Link href={`/products/${product.slug}`}>View formula <ArrowRight size={11} /></Link></div>
                </article>
              ))}
            </div>

            <section className="atelier-bundle-routine">
              <p className="atelier-label">AM / PM routine</p>
              <div><article><h2>Morning</h2><ol><li>NEUROVÉCTRIX™ Core</li><li>RECEPTORLIFT™</li><li>DERMASHIELD™</li></ol></article><article><h2>Evening</h2><ol><li>NEUROVÉCTRIX™ Core</li><li>STRESSDEFENSE™</li><li>DERMASHIELD™</li></ol></article></div>
            </section>
          </section>

          <aside className="atelier-bundle-purchase" aria-label="Bundle purchase panel">
            <p className="atelier-label">The Reni Protocol Bundle</p>
            <h2>Complete system</h2>
            {isLoading ? <div className="atelier-bundle-price-loading" /> : <div className="atelier-bundle-price"><strong>{formatAUD(bundlePrice)}</strong><p><s>{formatAUD(individualTotal)}</s> individually</p><span>Save {formatAUD(saving)}</span></div>}
            <ul>
              {[
                "4 full-size Phase 1 products",
                "Clear AM and PM routine guidance",
                "Australian and supported international delivery",
                "Returns information before checkout",
              ].map(item => <li key={item}><Check size={14} />{item}</li>)}
            </ul>
            <button onClick={handleAddBundle} disabled={isLoading || phaseOneProducts.length === 0} className="atelier-button atelier-bundle-primary"><ShoppingBag size={15} />{added ? "Added to cart" : "Add bundle to cart"}</button>
            <button type="button" onClick={handleBuyNow} disabled={isLoading || phaseOneProducts.length === 0} className="atelier-bundle-buy-now">Buy it now</button>
            <p className="atelier-bundle-support">Australian orders below A$250: A$9.95. Free shipping from A$250. Rates for supported international destinations are shown at checkout.</p>
          </aside>
        </div>

        <section className="atelier-bundle-cta"><div className="container"><p className="atelier-label">Start one step at a time</p><h2>Not ready for the full protocol?</h2><Link href="/shop" className="atelier-button">Shop individual formulas <ArrowRight size={14} /></Link></div></section>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
