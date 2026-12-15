import { useState } from "react";
import { Link } from "wouter";
import { Search } from "lucide-react";

const PRODUCT_SLUG_MAP: Record<string, string> = {
  "NEUROVÉCTRIX™ Core": "neurovectrix-core",
  "RECEPTORLIFT™": "receptorlift",
  "STRESSDEFENSE™": "stressdefense",
  "DERMASHIELD™": "dermashield",
};

/**
 * This is deliberately a formula-context reference, not an ingredient or efficacy
 * database. A formula-specific INCI list, mechanism or clinical outcome must not
 * be inferred unless Reni Cosmetics has supplied and published that information.
 */
const formulaContext = [
  {
    role: "Expression-line appearance",
    context: "A precision topical step in the Reni AM and PM routine for customers concerned with the cosmetic appearance of expression lines.",
    guidance: "Review the product page for use guidance, care information and any published ingredient-study context.",
    usedIn: "NEUROVÉCTRIX™ Core",
    category: "AM and PM routine",
  },
  {
    role: "Firmness appearance",
    context: "A daily serum step for customers seeking a firmer-looking, more supported cosmetic appearance within the Reni routine.",
    guidance: "Apply according to the product-specific directions and allow the layer to settle before the next step.",
    usedIn: "RECEPTORLIFT™",
    category: "AM and PM routine",
  },
  {
    role: "Evening skincare",
    context: "A PM cosmetic serum step for a considered evening routine and a rested-looking complexion.",
    guidance: "Use in the PM routine only and review the product page before introducing a new cosmetic product.",
    usedIn: "STRESSDEFENSE™",
    category: "PM routine",
  },
  {
    role: "Moisturising support",
    context: "The moisturising final step in the Reni AM and PM routine for dry-feeling or depleted-looking skin.",
    guidance: "Apply as the final moisturising step and use SPF in the morning.",
    usedIn: "DERMASHIELD™",
    category: "AM and PM routine",
  },
];

const categories = ["All", "AM and PM routine", "PM routine"];

export default function IngredientsSection() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered = formulaContext.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      item.role.toLowerCase().includes(query) ||
      item.context.toLowerCase().includes(query) ||
      item.guidance.toLowerCase().includes(query) ||
      item.usedIn.toLowerCase().includes(query);
    return matchesSearch && (activeCategory === "All" || item.category === activeCategory);
  });

  return (
    <section id="ingredients" className="bg-alabaster py-20 md:py-28">
      <div className="container">
        <div className="mb-14">
          <div className="flex items-center gap-4 mb-6">
            <div className="gold-rule" />
            <span className="section-label text-obsidian">Formula Context</span>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <h2
              className="font-display text-obsidian font-semibold leading-tight"
              style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", maxWidth: "600px" }}
            >
              Clear routine roles.
              <br />
              <span className="text-cerulean italic">No overstatement.</span>
            </h2>
            <p className="text-obsidian/50 font-light leading-relaxed max-w-sm text-base">
              Each entry describes the cosmetic role Reni assigns to a currently available product. Supporting ingredient research, where published, is context only and is not a finished-product clinical claim.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-10">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-obsidian/30" />
            <label className="sr-only" htmlFor="ingredient-role-search">Search routine roles</label>
            <input
              id="ingredient-role-search"
              type="search"
              placeholder="Search routine roles..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white border border-obsidian/10 text-obsidian text-sm font-light placeholder:text-obsidian/30 focus:outline-none focus:border-gold transition-colors"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`px-4 py-2 text-[10px] font-medium tracking-[0.15em] uppercase transition-colors duration-200 ${
                  activeCategory === category
                    ? "bg-obsidian text-gold"
                    : "bg-white border border-obsidian/10 text-obsidian/50 hover:border-obsidian/30"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-obsidian/10">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-obsidian/30 font-display italic text-xl">
              No routine roles match that search.
            </div>
          ) : (
            filtered.map((item) => {
              const slug = PRODUCT_SLUG_MAP[item.usedIn];
              return (
                <article
                  key={item.role}
                  id={item.role.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}
                  className="border-b border-obsidian/10 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 hover:bg-white transition-colors duration-300 -mx-4 px-4"
                >
                  <div className="lg:col-span-3">
                    <h3 className="font-display text-obsidian text-lg font-semibold mb-1">{item.role}</h3>
                    <p className="font-mono-reni text-obsidian/40 text-[10px] tracking-wider leading-relaxed">{item.category}</p>
                  </div>

                  <div className="lg:col-span-4">
                    <p className="section-label text-[9px] text-obsidian/30 mb-2">Formula context</p>
                    <p className="text-obsidian/70 text-sm font-light leading-relaxed">{item.context}</p>
                  </div>

                  <div className="lg:col-span-3">
                    <p className="section-label text-[9px] text-obsidian/30 mb-2">Use guidance</p>
                    <p className="font-display italic text-obsidian/60 text-sm leading-relaxed">{item.guidance}</p>
                  </div>

                  <div className="lg:col-span-2 flex flex-col items-start lg:items-end gap-2">
                    <p className="section-label text-[9px] text-obsidian/30">Available in</p>
                    <Link
                      href={`/products/${slug}`}
                      className="text-obsidian/60 text-xs text-right leading-relaxed underline underline-offset-2 hover:text-obsidian transition-colors"
                    >
                      {item.usedIn}
                    </Link>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="mt-12 pt-8 border-t border-obsidian/10">
          <p className="text-obsidian/40 text-xs font-light leading-relaxed max-w-2xl">
            This reference is for topical cosmetic use only. It does not diagnose, treat, cure or prevent a medical condition, and it does not present supplier or ingredient research as a finished-product clinical trial. Review product-specific information before purchase and patch test a new cosmetic product before full use.
          </p>
        </div>
      </div>
    </section>
  );
}
