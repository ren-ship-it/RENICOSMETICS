import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { PROTOCOL_BUNDLE_DISCOUNT_AUD } from "@shared/bundle";

const PROTOCOL_STEP: Record<string, string> = {
  "neurovectrix-core": "01",
  receptorlift: "02",
  stressdefense: "03",
  dermashield: "04",
};

/** A compact, data-backed collection gallery for the home page. */
export default function ShopGrid() {
  const { products, isLoading } = useStorefrontProducts();
  const collection = products.filter(product => product.phase === 1).slice(0, 4);

  return (
    <section id="collection" className="atelier-section atelier-collection" aria-labelledby="collection-heading">
      <div className="container">
        <div className="atelier-section-heading">
          <div>
            <p className="atelier-label">The collection / 01—04</p>
            <h2 id="collection-heading">Four formulas.<br />Your starting point.</h2>
          </div>
          <div className="atelier-section-aside">
            <p>Explore each available formula by purpose, format and place in the routine.</p>
            <Link href="/shop" className="atelier-text-link">View the collection <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        </div>

        <div className="atelier-product-grid" aria-busy={isLoading}>
          {isLoading && Array.from({ length: 4 }, (_, index) => (
            <div className="atelier-product-card" key={`loading-${index}`} aria-hidden="true"><div className="atelier-product-skeleton" /></div>
          ))}
          {!isLoading && collection.map((product, index) => {
            const unavailable = product.status !== "live" && !product.available;
            return (
              <article className="atelier-product-card" key={product.id}>
                <Link href={`/products/${product.slug}`} className="atelier-product-image-link" aria-label={`View ${product.name}`}>
                  <span className="atelier-product-index">{PROTOCOL_STEP[product.slug] ?? String(index + 1).padStart(2, "0")}</span>
                  <img src={product.image} alt={product.name} loading="lazy" decoding="async" />
                  {unavailable && <span className="atelier-availability">{product.status === "coming_soon" ? "Coming soon" : "Unavailable"}</span>}
                </Link>
                <div className="atelier-product-meta">
                  <h3>{product.name}</h3>
                  <p>{product.tagline || product.format}</p>
                  <div className="atelier-product-price-row">
                    <span>{product.price}</span>
                    <Link href={`/products/${product.slug}`} className="atelier-text-link">View formula <ArrowUpRight size={13} aria-hidden="true" /></Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="atelier-collection-actions">
          <a href="#formula-comparison" className="atelier-outline-action">Compare all four formulas</a>
          <Link href="/bundle" className="atelier-text-link">Complete protocol bundle, save A${PROTOCOL_BUNDLE_DISCOUNT_AUD} <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}
