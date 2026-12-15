import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";

const STEPS = [
  {
    number: "01",
    time: "AM + PM",
    layer: "Layer 1",
    product: "NEUROVECTRIX Core",
    slug: "neurovectrix-core",
    pathway: "Expression-Line Appearance",
    headline: "Begin with Expression-Line Care",
    body: "NEUROVECTRIX Core is a precision topical step for expression-line areas. Use it as directed within your AM and PM cosmetic ritual and review the appearance of skin over time.",
    stat: "AM + PM",
    statLabel: "intended topical routine",
    timing: "Apply to clean, dry skin. Allow 60 seconds to absorb before the next layer.",
  },
  {
    number: "02",
    time: "AM + PM",
    layer: "Layer 2",
    product: "RECEPTORLIFT",
    slug: "receptorlift",
    pathway: "Firmness Appearance",
    headline: "Layer for a Supported-Looking Finish",
    body: "RECEPTORLIFT is a daily topical serum designed to layer easily within the Reni ritual for customers seeking a firmer-looking, more supported appearance.",
    stat: "AM + PM",
    statLabel: "intended topical routine",
    timing: "Apply to face and neck. Massage gently upward and outward.",
  },
  {
    number: "03",
    time: "PM",
    layer: "Layer 3",
    product: "STRESSDEFENSE",
    slug: "stressdefense",
    pathway: "Overnight Skin Care",
    headline: "Build a Considered PM Ritual",
    body: "STRESSDEFENSE is an evening cosmetic serum for tired-looking skin. Apply it as directed within the PM ritual for a rested-looking complexion.",
    stat: "PM",
    statLabel: "intended topical routine",
    timing: "Apply as directed within your PM routine, before your stated moisturising final step where applicable.",
  },
  {
    number: "04",
    time: "AM + PM",
    layer: "Layer 4",
    product: "DERMASHIELD",
    slug: "dermashield",
    pathway: "Barrier-Care Appearance",
    headline: "Finish with Comfort-Focused Moisture",
    body: "DERMASHIELD is the moisturising final step in the Reni ritual, intended to support the appearance of comfortable, well-conditioned skin.",
    stat: "AM + PM",
    statLabel: "intended topical routine",
    timing: "Apply after the serum layers: after RECEPTORLIFT in the AM and after STRESSDEFENSE in the PM. In the morning, follow with sunscreen.",
  },
];

const PRINCIPLES = [
  {
    title: "Layering Sequence Matters",
    body: "The protocol offers a practical order for the current collection. Follow product-specific directions and adjust a routine gradually rather than adding several new products at once.",
  },
  {
    title: "Consistency Over Intensity",
    body: "A consistent routine makes it easier to assess the cosmetic appearance and feel of your skin over time. Individual results vary.",
  },
  {
    title: "No Redundancy",
    body: "Each product has a defined place in the Reni AM and PM routine. Choose the products that suit your cosmetic preferences and use guidance.",
  },
  {
    title: "Science-Backed, Not Trend-Driven",
    body: "We distinguish supporting ingredient research from finished-product evidence and explain intended cosmetic use clearly.",
  },
];

export default function TheProtocolPage() {
  useSEO({
    title: "The Protocol — A Considered AM and PM Cosmetic Ritual",
    description: "Explore Reni Cosmetics use guidance for a considered AM and PM skincare ritual, including product layering and ingredient-study context.",
    url: "/the-protocol",
    type: "website",
    breadcrumbs: [
      { name: "Home", url: "/" },
      { name: "The Protocol", url: "/the-protocol" },
    ],
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="The Protocol">
      <div className="min-h-screen reni-customer-legacy-page reni-protocol-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Hero */}
        <section className="pt-36 pb-20" style={{ background: "#202426" }}>
          <div className="container max-w-3xl">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-6" style={{ color: "#D7E0DF" }}>
              Reni Cosmetics
            </p>
            <h1 className="font-display text-5xl md:text-6xl font-light leading-tight mb-6" style={{ color: "#F8F9F8" }}>
              The Protocol
            </h1>
            <p className="text-base leading-relaxed mb-8" style={{ color: "#D7E0DF" }}>
              A considered four-product AM and PM cosmetic ritual with clear layering guidance and transparent ingredient-study context.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/shop" className="inline-flex items-center gap-2 px-6 py-3 text-xs font-medium tracking-widest uppercase" style={{ background: "#F3F5F2", color: "#202426", border: "1px solid #F3F5F2" }}>
                Shop the Protocol
              </Link>
              <Link href="/science" className="inline-flex items-center gap-2 px-6 py-3 text-xs font-medium tracking-widest uppercase" style={{ border: "1px solid rgba(215,224,223,0.7)", color: "#D7E0DF" }}>
                The Science
              </Link>
            </div>
          </div>
        </section>

        {/* Protocol overview strip */}
        <section className="py-8 border-b" style={{ background: "#EDF0F3", borderColor: "rgba(32,36,38,0.12)" }}>
          <div className="container">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {STEPS.map(s => (
                <div key={s.number} className="text-center">
                  <p className="text-[9px] tracking-[0.25em] uppercase font-medium mb-1" style={{ color: "#4F5B5E" }}>Step {s.number}</p>
                  <p className="text-xs font-semibold mb-0.5" style={{ color: "#202426" }}>{s.product}</p>
                  <p className="text-[10px]" style={{ color: "#4F5B5E" }}>{s.time}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Steps */}
        <section className="py-20">
          <div className="container max-w-4xl">
            <div className="space-y-20">
              {STEPS.map((step, idx) => (
                <div key={step.number} className={`grid grid-cols-1 md:grid-cols-2 gap-10 items-start ${idx % 2 === 1 ? "md:flex-row-reverse" : ""}`}>
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="text-[9px] tracking-[0.25em] uppercase font-medium px-2 py-1" style={{ background: "#202426", color: "#FFFFFF" }}>
                        {step.time}
                      </span>
                      <span className="text-[9px] tracking-[0.2em] uppercase font-medium" style={{ color: "#4F5B5E" }}>
                        {step.layer}
                      </span>
                    </div>
                    <p className="text-[10px] tracking-[0.2em] uppercase font-medium mb-2" style={{ color: "#405D98" }}>
                      Routine step {step.number} · {step.pathway}
                    </p>
                    <h2 className="font-display text-3xl font-light mb-4" style={{ color: "#2D2C2C" }}>
                      {step.headline}
                    </h2>
                    <p className="text-sm leading-relaxed mb-6" style={{ color: "rgba(45,44,44,0.7)" }}>
                      {step.body}
                    </p>
                    <div className="flex items-center gap-4 mb-6 p-4" style={{ background: "#EAEADF" }}>
                      <div>
                        <p className="font-display text-3xl font-light" style={{ color: "#202426" }}>{step.stat}</p>
                        <p className="text-[10px] leading-snug mt-0.5" style={{ color: "#4F5B5E" }}>{step.statLabel}</p>
                      </div>
                    </div>
                    <p className="text-[10px] leading-relaxed italic mb-5" style={{ color: "rgba(45,44,44,0.5)" }}>
                      Application: {step.timing}
                    </p>
                    <Link
                      href={`/products/${step.slug}`}
                      className="inline-flex items-center gap-2 text-xs font-medium tracking-widest uppercase"
                      style={{ color: "#2D2C2C", borderBottom: "1px solid rgba(45,44,44,0.3)", paddingBottom: "2px" }}
                    >
                      View {step.product}
                    </Link>
                  </div>
                  <div
                    className="aspect-square flex items-center justify-center"
                    style={{ background: "#202426", border: "1px solid rgba(215,224,223,0.34)" }}
                  >
                    <div className="text-center p-8">
                      <p className="font-display text-7xl font-light mb-3" style={{ color: "rgba(234,234,223,0.72)" }}>
                        {step.number}
                      </p>
                      <div className="w-8 h-px mx-auto mb-4" style={{ background: "#91AAEA" }} />
                      <p className="text-[10px] tracking-[0.2em] uppercase" style={{ color: "rgba(234,234,223,0.68)" }}>
                        {step.pathway}
                      </p>
                      <p className="text-[9px] tracking-[0.15em] uppercase mt-3" style={{ color: "#D7E0DF" }}>
                        {step.time} ritual
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Protocol principles */}
        <section className="py-20" style={{ background: "#202426" }}>
          <div className="container max-w-4xl">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-3" style={{ color: "#D7E0DF" }}>
              Formulation Philosophy
            </p>
            <h2 className="font-display text-3xl font-light mb-12" style={{ color: "#F8F9F8" }}>
              How to Use the Protocol
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {PRINCIPLES.map(p => (
                <div key={p.title}>
                  <h3 className="text-sm font-semibold mb-3" style={{ color: "#FFFFFF" }}>{p.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#D7E0DF" }}>{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-20 text-center" style={{ background: "#EAEADF" }}>
          <div className="container max-w-2xl">
            <h2 className="font-display text-4xl font-light mb-4" style={{ color: "#2D2C2C" }}>
              Begin Your Protocol
            </h2>
            <p className="text-sm leading-relaxed mb-8" style={{ color: "rgba(45,44,44,0.6)" }}>
              The complete four-product system is available individually or as a bundle. Follow product-specific use guidance and assess the cosmetic appearance and feel of your skin over time.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link href="/shop" className="inline-flex items-center gap-2 px-8 py-4 text-xs font-medium tracking-widest uppercase" style={{ background: "#1A1A18", color: "#FAFAF8" }}>
                Shop All Products
              </Link>
              <Link href="/quiz" className="inline-flex items-center gap-2 px-8 py-4 text-xs font-medium tracking-widest uppercase" style={{ border: "1px solid rgba(45,44,44,0.3)", color: "#2D2C2C" }}>
                Find Your Protocol
              </Link>
            </div>
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
