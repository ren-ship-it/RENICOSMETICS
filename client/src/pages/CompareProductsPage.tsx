/**
 * CompareProductsPage /compare
 * AUD-57: Product comparison — up to 3 products side by side.
 * URL: /compare?slugs=neurovectrix-core,lumiveil-serum,dermaveil-eye
 */
import { useMemo } from "react";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useSEO } from "@/hooks/useSEO";
import { normaliseCompareSelection } from "@/lib/compareSelection";
import { Link } from "wouter";
import { ArrowLeft, X, Plus } from "lucide-react";

const OBSIDIAN = "#2D2C2C";
const CREAM = "#FAFAF7";
const GOLD = "#C9A96E";

const COMPARE_ROWS: { label: string; key: string; format?: (v: any) => string }[] = [
  { label: "Price", key: "price", format: v => v ? String(v) : "—" },
  { label: "Size", key: "size", format: v => v || "—" },
  { label: "Format", key: "format", format: v => v || "—" },
  { label: "Pathway", key: "pathway", format: v => v || "—" },
  { label: "Phase", key: "phase", format: v => v ? `Phase ${v}` : "—" },
  { label: "In Stock", key: "available", format: v => v ? "Yes" : "No" },
  { label: "Stock Qty", key: "stockQty", format: v => v != null ? String(v) : "—" },
];

export default function CompareProductsPage() {
  const params = new URLSearchParams(window.location.search);
  const slugsParam = params.get("slugs") ?? "";

  useSEO({
    title: "Compare Products",
            description: "Compare Reni Cosmetics formulas side by side by format, size and current availability.",
    url: "/compare",
  });

  const { products: allProducts } = useStorefrontProducts();
  const slugs = useMemo(
    () => normaliseCompareSelection(slugsParam, allProducts),
    [allProducts, slugsParam],
  );

  const compareProducts = useMemo(() => {
    return slugs.map(slug => allProducts.find((p: any) => p.slug === slug)).filter(Boolean);
  }, [allProducts, slugs.join(",")]);

  const otherProducts = useMemo(() => {
    return allProducts.filter((p: any) => !slugs.includes(p.slug));
  }, [allProducts, slugs.join(",")]);

  const navigateToComparison = (candidateSlugs: string[]) => {
    const selection = normaliseCompareSelection(candidateSlugs.join(","), allProducts);
    window.location.href = selection.length > 0 ? `/compare?slugs=${selection.join(",")}` : "/shop";
  };

  const removeSlug = (slug: string) => {
    navigateToComparison(slugs.filter(s => s !== slug));
  };

  const addSlug = (slug: string) => {
    navigateToComparison([...slugs, slug]);
  };

  return (
    <div className="min-h-screen atelier-compare-page" style={{ background: "#F8F9F8" }}>
      <Navbar />
        <main id="main-content" tabIndex={-1}>
      <div className="max-w-6xl mx-auto px-4 py-12 atelier-compare-main">
        {/* Header */}
        <div className="mb-8">
          <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm mb-4" style={{ color: "rgba(45,44,44,0.5)" }}>
            <ArrowLeft size={14} /> Back to Shop
          </Link>
          <h1 className="text-3xl font-light tracking-tight" style={{ fontFamily: "'Cormorant Garamond', serif", color: OBSIDIAN }}>
            Compare Products
          </h1>
          <p className="text-sm mt-1" style={{ color: "rgba(45,44,44,0.5)" }}>
            Compare up to 3 products side by side.
          </p>
        </div>

        {slugs.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-lg mb-4" style={{ color: "rgba(45,44,44,0.5)" }}>No products selected for comparison.</p>
            <Link href="/shop" className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white" style={{ background: OBSIDIAN }}>
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" style={{ minWidth: 600 }}>
              <thead>
                <tr>
                  <th className="text-left py-4 pr-6 text-xs uppercase tracking-widest font-semibold w-36" style={{ color: "rgba(45,44,44,0.6)", borderBottom: "1px solid rgba(45,44,44,0.1)" }}>
                    &nbsp;
                  </th>
                  {compareProducts.map((p: any) => (
                    <th key={p.slug} className="py-4 px-4 text-center" style={{ borderBottom: "1px solid rgba(45,44,44,0.1)" }}>
                      <div className="relative inline-block">
                        <button
                          onClick={() => removeSlug(p.slug)}
                          className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-white z-10"
                          style={{ background: OBSIDIAN, fontSize: 10 }}
                          aria-label={`Remove ${p.name} from comparison`}
                        >
                          <X size={10} />
                        </button>
                        {p.image && (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-24 h-24 object-contain mx-auto mb-3"
                            loading="lazy"
                            style={{ background: "#F2F2EC", padding: "0.5rem" }}
                          />
                        )}
                        <p className="text-sm font-semibold" style={{ color: OBSIDIAN, fontFamily: "'Cormorant Garamond', serif" }}>{p.name}</p>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.5)" }}>{p.tagline}</p>
                        <Link
                          href={`/products/${p.slug}`}
                          className="inline-block mt-3 px-4 py-2 text-[11px] tracking-widest uppercase font-semibold text-white"
                          style={{ background: GOLD }}
                        >
                          View Product
                        </Link>
                      </div>
                    </th>
                  ))}
                  {/* Add product slot */}
                  {compareProducts.length < 3 && (
                    <th className="py-4 px-4 text-center" style={{ borderBottom: "1px solid rgba(45,44,44,0.1)" }}>
                      <div className="w-24 h-24 mx-auto flex items-center justify-center border-2 border-dashed mb-3" style={{ borderColor: "rgba(45,44,44,0.2)" }}>
                        <Plus size={20} style={{ color: "rgba(45,44,44,0.3)" }} />
                      </div>
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>Add product</p>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map(row => (
                  <tr key={row.key} className="border-b" style={{ borderColor: "rgba(45,44,44,0.06)" }}>
                    <td className="py-3 pr-6 text-[11px] uppercase tracking-widest font-semibold" style={{ color: "rgba(45,44,44,0.6)" }}>
                      {row.label}
                    </td>
                    {compareProducts.map((p: any) => (
                      <td key={p.slug} className="py-3 px-4 text-center text-sm" style={{ color: OBSIDIAN }}>
                        {row.format ? row.format((p as any)[row.key]) : String((p as any)[row.key] ?? "—")}
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td />}
                  </tr>
                ))}
                {/* Description row */}
                <tr style={{ borderBottom: "1px solid rgba(45,44,44,0.06)" }}>
                  <td className="py-3 pr-6 text-[11px] uppercase tracking-widest font-semibold align-top" style={{ color: "rgba(45,44,44,0.6)" }}>
                    Description
                  </td>
                  {compareProducts.map((p: any) => (
                    <td key={p.slug} className="py-3 px-4 text-xs align-top" style={{ color: "rgba(45,44,44,0.7)", lineHeight: 1.6 }}>
                      {p.shortDescription || p.tagline || "—"}
                    </td>
                  ))}
                  {compareProducts.length < 3 && <td />}
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Add more products */}
        {slugs.length > 0 && compareProducts.length < 3 && otherProducts.length > 0 && (
          <div className="mt-12">
            <h2 className="text-lg font-light mb-4" style={{ fontFamily: "'Cormorant Garamond', serif", color: OBSIDIAN }}>
              Add another product to compare
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {otherProducts.slice(0, 8).map((p: any) => (
                <button
                  key={p.slug}
                  onClick={() => addSlug(p.slug)}
                  className="text-left p-3 border hover:border-current transition-colors"
                  style={{ borderColor: "rgba(45,44,44,0.15)", color: OBSIDIAN }}
                >
                  {p.image && (
                    <img src={p.image} alt={p.name} className="w-full h-24 object-contain mb-2" loading="lazy" style={{ background: "#F2F2EC" }} />
                  )}
                  <p className="text-xs font-semibold">{p.name}</p>
                  <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.55)" }}>{p.price}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      </main>
        <Footer />
    </div>
  );
}
