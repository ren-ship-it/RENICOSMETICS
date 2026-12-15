import { useEffect, useRef } from "react";

const products = [
  {
    id: "01",
    name: "NEUROVÉCTRIX™ Core",
    descriptor: "Expression-Line Appearance Serum",
    format: "15 mL Airless Serum Pump",
    pathway: "Cosmetic routine",
    phase: "Phase 1",
    heroActives: [
      { name: "Neuro-Relaxing Peptide Complex" },
      { name: "Collagen Signalling Complex" },
      { name: "Volume Restoration Factor" },
    ],
    claim: "Use as the first step in the stated AM and PM cosmetic routine.",
    claimSource: "Product use guidance",
  },
  {
    id: "02",
    name: "RECEPTORLIFT™",
    descriptor: "Firmness Appearance Serum",
    format: "30 mL Airless Serum Pump",
    pathway: "Cosmetic routine",
    phase: "Phase 1",
    heroActives: [
      { name: "Longevity Firming Peptide" },
      { name: "DEJ Anchoring Complex" },
      { name: "Collagen Signalling Complex" },
    ],
    claim: "Use after NEUROVÉCTRIX Core in the stated routine order.",
    claimSource: "Product use guidance",
  },
  {
    id: "03",
    name: "STRESSDEFENSE™",
    descriptor: "Evening Cosmetic Serum",
    format: "30 mL Airless Serum Pump",
    pathway: "PM cosmetic routine",
    phase: "Phase 1",
    heroActives: [
      { name: "Circadian Repair Complex" },
      { name: "Epigenetic Age Reversal Complex" },
      { name: "Cellular Longevity Activator" },
    ],
    claim: "Use as the stated evening serum step.",
    claimSource: "Product use guidance",
  },
  {
    id: "04",
    name: "DERMASHIELD™",
    descriptor: "Moisturising Cream",
    format: "50 mL Airless Cream Pump",
    pathway: "Cosmetic routine",
    phase: "Phase 1",
    heroActives: [
      { name: "Neurogenic Inflammation Blocker" },
      { name: "Barrier Repair Activator" },
      { name: "Deep-Sea Recovery Extract" },
    ],
    claim: "Use as the final moisturising step in the AM and PM routine.",
    claimSource: "Product use guidance",
  },
];

function ProductCard({ product, index }: { product: typeof products[0]; index: number }) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => {
            cardRef.current?.classList.add("visible");
          }, index * 120);
        }
      },
      { threshold: 0, rootMargin: "0px 0px -40px 0px" }
    );
    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [index]);

  return (
    <div
      ref={cardRef}
      className="reveal group border-t border-gold-dim pt-8 pb-10 hover:border-gold transition-colors duration-500 cursor-pointer"
    >
      {/* Header row */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="font-mono-reni text-gold text-xs opacity-60">{product.id}</span>
            <span className="section-label text-[9px]">{product.phase}</span>
          </div>
          <h3 className="font-display text-alabaster text-2xl font-semibold leading-tight group-hover:text-gold transition-colors duration-300">
            {product.name}
          </h3>
          <p className="text-alabaster/50 text-sm font-light tracking-wide mt-1">
            {product.descriptor}
          </p>
        </div>
        <div className="text-right">
          <div className="section-label text-[9px] text-alabaster/40 mb-1">Pathway</div>
          <div className="font-display italic text-gold/80 text-sm">{product.pathway}</div>
        </div>
      </div>

      {/* Format */}
      <div className="font-mono-reni text-alabaster/30 text-[10px] tracking-widest mb-6 uppercase">
        {product.format} · pH 5.0 ± 0.3
      </div>

      {/* Hero Actives */}
      <div className="flex flex-wrap gap-2 mb-6">
        {product.heroActives.map((active) => (
          <div
            key={active.name}
            className="flex items-center gap-2 bg-obsidian-light px-3 py-1.5 border border-gold-dim"
          >
            <span className="text-alabaster/70 text-xs font-medium">{active.name}</span>
          </div>
        ))}
      </div>

      {/* Claim */}
      <div className="border-l-2 border-gold pl-4">
        <p className="font-display italic text-alabaster/80 text-sm leading-relaxed">
          "{product.claim}"
        </p>
        <p className="text-gold/60 text-[10px] font-mono-reni tracking-wider mt-1">
          {product.claimSource}
        </p>
      </div>
    </div>
  );
}

export default function ProductSystemSection() {
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) headingRef.current?.classList.add("visible");
      },
      { threshold: 0, rootMargin: "0px 0px -40px 0px" }
    );
    if (headingRef.current) observer.observe(headingRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="the-system" className="bg-obsidian py-32">
      <div className="container">
        {/* Section header */}
        <div ref={headingRef} className="reveal mb-20">
          <div className="flex items-center gap-4 mb-6">
            <div className="gold-rule" />
            <span className="section-label">The Reni System</span>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <h2
              className="font-display text-alabaster font-semibold leading-tight"
              style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", maxWidth: "600px" }}
            >
              Four current products.
              <br />
              <span className="text-gold italic">One considered routine.</span>
            </h2>
            <p className="text-alabaster/50 font-light leading-relaxed max-w-sm text-base">
              Each current product has a clear place in the Reni AM and PM cosmetic routine.
              Review the product page for ingredient context and practical use guidance.
            </p>
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-0">
          {products.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </div>

        {/* Phase 2/3 teaser */}
        <div className="mt-16 pt-10 border-t border-gold-dim flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="section-label text-alabaster/30 mb-2">Coming in Phase 2 & 3</div>
            <div className="flex flex-wrap gap-6">
              <span className="font-display italic text-alabaster/40 text-lg">NEUROVÉCTRIX™ Eye-Lift</span>
              <span className="text-gold/20 text-lg">·</span>
              <span className="font-display italic text-alabaster/40 text-lg">LIPOVÉCTRIX™</span>
              <span className="text-gold/20 text-lg">·</span>
              <span className="font-display italic text-alabaster/40 text-lg">MICROFILL™</span>
            </div>
          </div>
          <a href="#protocol" className="btn-reni-primary text-[11px] whitespace-nowrap">
            View the Protocol
          </a>
        </div>
      </div>
    </section>
  );
}
