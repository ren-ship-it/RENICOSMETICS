import { useRef, useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";

const CLINICAL_IMG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/serum-texture_4f73333f.jpg";

const pathways = [
  {
    category: "Expression-line appearance",
    desc: "NEUROVÉCTRIX™ Core is positioned as the first step for customers focused on the appearance of expression lines.",
  },
  {
    category: "Firmness appearance",
    desc: "RECEPTORLIFT™ is the AM and PM serum step for customers seeking a firmer-looking, more supported appearance.",
  },
  {
    category: "Evening skincare",
    desc: "STRESSDEFENSE™ is an evening cosmetic serum designed to sit comfortably within the PM routine.",
  },
  {
    category: "Moisturising support",
    desc: "DERMASHIELD™ completes the AM and PM routine as a moisturising final step for comfortable, conditioned-looking skin.",
  },
];

export default function IngredientsShowcase() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add("visible");
            observer.unobserve(e.target);
          }
        });
      },
      { threshold: 0, rootMargin: "0px 0px -40px 0px" }
    );
    if (sectionRef.current) {
      sectionRef.current.querySelectorAll(".reveal").forEach(el => observer.observe(el));
    }
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} id="ingredients" style={{ background: "#FFFFFF" }}>
      <div className="container py-20 md:py-28">

        {/* Header */}
        <div className="reveal flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <span className="reni-section-label mb-4 block">The Science</span>
            <h2
              className="font-display font-light leading-tight"
              style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
            >
              Four products.
              <br />
              <em>Clear roles.</em>
            </h2>
          </div>
          <div className="max-w-xs">
            <p className="text-sm leading-relaxed mb-4" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.75" }}>
              Each Phase 1 product has a clear place in the AM or PM routine. Product pages set out key ingredients, use guidance and relevant evidence context.
            </p>
            <Link href="/science">
              <button
                className="flex items-center gap-2 text-[11px] tracking-[0.16em] uppercase font-medium transition-opacity hover:opacity-60"
                style={{ color: "rgba(26,26,24,0.55)", background: "transparent", border: "none" }}
              >
                View the science <ArrowRight size={12} />
              </button>
            </Link>
          </div>
        </div>

        <hr className="reni-thin-rule mb-0" />

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-start pt-12">

          {/* Image */}
          <div className="reveal">
            <div className="overflow-hidden" style={{ aspectRatio: "1", background: "#F7F7F5" }}>
              <img
                src={CLINICAL_IMG}
                alt="Clinical serum formulation — precision actives"
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <p className="mt-3 text-[10px] tracking-widest uppercase" style={{ color: "rgba(26,26,24,0.38)" }}>
              Ingredient-study context and formula detail
            </p>
          </div>

          {/* Pathway list */}
          <div>
            {pathways.map((p, i) => (
              <div
                key={p.category}
                className="reveal py-5"
                style={{
                  borderTop: "1px solid rgba(26,26,24,0.07)",
                  transitionDelay: `${i * 0.05}s`,
                }}
              >
                <h3
                  className="font-display text-base font-medium mb-1.5"
                  style={{ color: "#1A1A18" }}
                >
                  {p.category}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.75" }}>
                  {p.desc}
                </p>
              </div>
            ))}
            <div style={{ borderTop: "1px solid rgba(26,26,24,0.07)" }} />

            {/* Protocol note */}
            <div className="reveal mt-6 p-5" style={{ background: "#F2F2EE" }}>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.52)", lineHeight: "1.75" }}>
                Product pages explain each formula's intended cosmetic role, use guidance and ingredient-study context. Supplier research is not presented as a finished-product clinical trial.
              </p>
            </div>
          </div>

        </div>

        {/* Disclaimer */}
        <p className="mt-10 text-[10px]" style={{ color: "rgba(26,26,24,0.28)" }}>
          All products are for topical and cosmetic use only. No therapeutic or TGA-registered claims are made. Melbourne, Victoria, Australia.
        </p>
      </div>
    </section>
  );
}
