import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";

const FORMULA_SLUGS = ["neurovectrix-core", "receptorlift", "stressdefense", "dermashield"] as const;

/**
 * A compact, accessible comparison of the four live Phase 1 formulas. Values
 * are read from normalised public catalogue objects so packaging size, price and
 * availability stay consistent with product pages and checkout.
 */
export default function FourFormulaComparison() {
  const { bySlug, isLoading } = useStorefrontProducts();
  const products = FORMULA_SLUGS.map(slug => bySlug.get(slug)).filter((product): product is NonNullable<typeof product> => Boolean(product));

  return (
    <section id="formula-comparison" className="atelier-section atelier-comparison" aria-labelledby="formula-comparison-heading">
      <div className="container">
        <div className="atelier-section-heading">
          <div>
            <p className="atelier-label">A simple comparison</p>
            <h2 id="formula-comparison-heading">Four formulas.<br /><span className="atelier-serif">One clear view.</span></h2>
          </div>
          <div className="atelier-section-aside">
            <p>Compare the current range by cosmetic focus, packaging format, size and Australian displayed price.</p>
            <Link href="/shop" className="atelier-text-link">Shop the collection <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
        </div>

        <div className="atelier-comparison-scroll" aria-busy={isLoading}>
          <table className="atelier-comparison-table">
            <caption className="sr-only">Comparison of the four current Reni Cosmetics Phase 1 formulas</caption>
            <thead>
              <tr>
                <th scope="col">Formula</th>
                {(isLoading ? FORMULA_SLUGS : products).map((entry) => {
                  const product = typeof entry === "string" ? undefined : entry;
                  const key = product?.slug ?? String(entry);
                  return (
                    <th scope="col" key={key}>
                      {product ? (
                        <Link href={`/products/${product.slug}`}>
                          <img src={product.image} alt="" loading="lazy" decoding="async" />
                          <strong>{product.name}</strong>
                          <span>View formula <ArrowUpRight size={12} aria-hidden="true" /></span>
                        </Link>
                      ) : <div className="atelier-comparison-loading" aria-hidden="true" />}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <ComparisonRow label="Cosmetic focus" values={products.map(product => product.tagline || "See product detail")} loading={isLoading} />
              <ComparisonRow label="Format" values={products.map(product => product.format)} loading={isLoading} />
              <ComparisonRow label="Size" values={products.map(product => product.size)} loading={isLoading} />
              <ComparisonRow label="Price" values={products.map(product => product.price)} loading={isLoading} emphasis />
              <ComparisonRow label="Current availability" values={products.map(product => product.status === "live" || product.available ? "Available" : "Unavailable")} loading={isLoading} />
            </tbody>
          </table>
        </div>
        <p className="atelier-comparison-note">Australian displayed prices include GST. Review product detail and directions before purchase.</p>
      </div>
    </section>
  );
}

function ComparisonRow({ label, values, loading, emphasis = false }: { label: string; values: string[]; loading: boolean; emphasis?: boolean }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {(loading ? FORMULA_SLUGS : values).map((value, index) => (
        <td key={`${label}-${index}`} className={emphasis ? "atelier-comparison-emphasis" : ""}>{loading ? <span className="atelier-cell-loading" aria-hidden="true" /> : value}</td>
      ))}
    </tr>
  );
}
