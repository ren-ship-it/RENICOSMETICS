import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Sun, Moon, ArrowRight } from "lucide-react";

const AM_STEPS = [
  {
    order: "01",
    product: "NEUROVÉCTRIX™ Core",
    slug: "neurovectrix-core",
    type: "Expression-Line Appearance Serum",
    why: "Apply first on clean, dry skin as directed on the product page. Allow the formula to settle before applying the next layer.",
    texture: "Airless serum",
    wait: "Until settled",
    tip: "Apply to the stated expression-line areas. Press gently and do not rub.",
  },
  {
    order: "02",
    product: "RECEPTORLIFT™",
    slug: "receptorlift",
    type: "Firmness Appearance Serum",
    why: "Apply second in the AM routine. Use the product-specific directions and allow each layer to settle before the next step.",
    texture: "Airless serum",
    wait: "Until settled",
    tip: "Apply to the face and neck, then press gently using upward motions.",
  },
  {
    order: "03",
    product: "DERMASHIELD™",
    slug: "dermashield",
    type: "Moisturising Cream",
    why: "Apply DERMASHIELD™ after the serum layers as the moisturising final Reni step in the AM routine.",
    texture: "Airless cream",
    wait: "Until settled",
    tip: "Apply the stated amount to the face and neck before sunscreen.",
  },
  {
    order: "04",
    product: "SPF Moisturiser",
    slug: null,
    type: "Sun Protection (not Reni)",
    why: "Finish the daytime routine with a broad-spectrum SPF 30+ product that suits you. Follow the sunscreen label directions, including reapplication guidance.",
    texture: "Your choice",
    wait: null,
    tip: "Apply generously and evenly. Reapply every 2 hours if outdoors.",
  },
];

const PM_STEPS = [
  {
    order: "01",
    product: "NEUROVÉCTRIX™ Core",
    slug: "neurovectrix-core",
    type: "Expression-Line Appearance Serum",
    why: "Repeat the AM application as part of your PM cosmetic ritual. Apply to the stated expression-line areas and allow the formula to settle before the next layer.",
    texture: "Airless serum",
    wait: "Until settled",
    tip: "Repeat the AM application, then press gently.",
  },
  {
    order: "02",
    product: "STRESSDEFENSE™",
    slug: "stressdefense",
    type: "Evening Cosmetic Serum",
    why: "Apply STRESSDEFENSE™ in the PM as the stated evening step for a considered, rested-looking skincare ritual.",
    texture: "Airless serum",
    wait: "Until settled",
    tip: "Apply to clean, dry skin and follow the product-specific use guidance.",
  },
  {
    order: "03",
    product: "DERMASHIELD™",
    slug: "dermashield",
    type: "Moisturising Cream",
    why: "The moisturising final step. DERMASHIELD™ follows the serum layers and is intended to support the appearance of comfortable, well-conditioned skin overnight.",
    texture: "Airless cream",
    wait: null,
    tip: "Apply the stated amount to the face and neck as the final PM step.",
  },
];

const RULES = [
  {
    rule: "Thinnest to thickest",
    detail: "Apply in order of texture, from the lightest formula to the richest, unless product-specific guidance says otherwise.",
  },
  {
    rule: "Press, don't rub",
    detail: "Press gently with fingertips to keep application comfortable, especially around the eye area.",
  },
  {
    rule: "Wait between steps",
    detail: "Allow each layer to settle before applying the next one. Follow the product-specific wait guidance where provided.",
  },
  {
    rule: "Clean skin only",
    detail: "Apply Reni products to freshly cleansed, dry skin unless product-specific guidance says otherwise.",
  },
  {
    rule: "Consistency over intensity",
    detail: "Follow the stated AM and PM routine consistently, then reassess the cosmetic appearance and feel of your skin. Individual results vary.",
  },
];

export default function LayeringGuidePage() {
  useSEO({
    title: "The Layering Guide: Application Order and Routine",
    description: "The Reni Cosmetics layering guide with step-by-step AM and PM application order and product-specific use guidance.",
    url: "/layering-guide",
    structuredData: {
      type: "faq" as const,
      questions: [
        { question: "What order should I apply Reni Cosmetics products?", answer: "Apply in order of texture - thinnest to thickest. AM: NEUROVÉCTRIX™ Core → RECEPTORLIFT™ → DERMASHIELD™ → SPF. PM: NEUROVÉCTRIX™ Core → STRESSDEFENSE™ → DERMASHIELD™." },
        { question: "How long should I wait between applying each product?", answer: "Allow each layer to settle before applying the next one, and follow the product-specific guidance where provided." },
        { question: "Can I use all Reni products together?", answer: "The Reni system provides an AM and PM application order. Review each product's current ingredient-information status and use guidance, and patch test new products before full use." },
      ],
    },
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="Layering Guide">
      <div className="min-h-screen reni-customer-legacy-page reni-layering-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Header */}
        <div className="pt-28 pb-16" style={{ background: "#2D2C2C" }}>
          <div className="container">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-8 h-px" style={{ background: "rgba(234,234,223,0.25)" }} />
              <span className="text-[10px] tracking-[0.22em] uppercase font-medium" style={{ color: "rgba(234,234,223,0.4)" }}>
                Protocol
              </span>
            </div>
            <h1
              className="font-display font-light mb-4"
              style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", color: "#EAEADF", letterSpacing: "-0.01em" }}
            >
              The Layering Guide
            </h1>
            <p className="text-sm max-w-xl" style={{ color: "rgba(234,234,223,0.5)" }}>
              The sequence below is a practical way to organise the stated AM and PM use. Follow the current product-specific directions and introduce new products gradually.
            </p>
          </div>
        </div>

        <div className="container py-16 max-w-4xl">

          {/* Rules */}
          <div className="mb-16">
            <div className="flex items-center gap-3 mb-8">
              <div className="reni-divider" />
              <span className="reni-tag">The Five Rules</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {RULES.map((r, i) => (
                <div key={i} className="flex items-start gap-4 p-5" style={{ background: "#EAEADF" }}>
                  <span
                    className="font-display font-light flex-shrink-0"
                    style={{ fontSize: "1.5rem", color: "rgba(45,44,44,0.15)", lineHeight: 1 }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-xs font-semibold mb-1" style={{ color: "#2D2C2C" }}>{r.rule}</p>
                    <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.6)" }}>{r.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AM Protocol */}
          <div className="mb-16">
            <div className="flex items-center gap-3 mb-8">
              <Sun size={16} color="#6B7A3E" />
              <h2 className="font-display text-2xl font-light" style={{ color: "#2D2C2C" }}>
                Morning Protocol (AM)
              </h2>
            </div>
            <div className="space-y-6">
              {AM_STEPS.map((step) => (
                <div key={step.order} className="grid grid-cols-1 md:grid-cols-12 gap-0">
                  <div className="md:col-span-1 flex items-start pt-5 pb-5 md:pb-0 md:pr-4">
                    <span
                      className="font-display font-light"
                      style={{ fontSize: "2rem", color: "rgba(45,44,44,0.12)", lineHeight: 1 }}
                    >
                      {step.order}
                    </span>
                  </div>
                  <div
                    className="md:col-span-11 p-5"
                    style={{ background: "#FFFFFF", borderLeft: "3px solid #6B7A3E" }}
                  >
                    <div className="flex flex-col items-start justify-between gap-3 mb-3 sm:flex-row sm:gap-4">
                      <div>
                        <p className="font-display text-base font-medium" style={{ color: "#2D2C2C" }}>
                          {step.product}
                        </p>
                        <p className="text-[10px] tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.6)" }}>
                          {step.type}
                        </p>
                      </div>
                      <div className="flex gap-3 self-stretch sm:self-auto">
                        <div className="text-center">
                          <p className="text-[9px] tracking-widest uppercase mb-0.5" style={{ color: "rgba(45,44,44,0.55)" }}>Texture</p>
                          <p className="text-xs font-medium" style={{ color: "#2D2C2C" }}>{step.texture}</p>
                        </div>
                        {step.wait && (
                          <div className="text-center">
                            <p className="text-[9px] tracking-widest uppercase mb-0.5" style={{ color: "rgba(45,44,44,0.55)" }}>Wait</p>
                            <p className="text-xs font-medium" style={{ color: "#2D2C2C" }}>{step.wait}</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                      <strong style={{ color: "#2D2C2C" }}>Why this order:</strong> {step.why}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.55)", borderTop: "1px solid rgba(45,44,44,0.08)", paddingTop: "10px" }}>
                      <strong style={{ color: "#6B7A3E" }}>Application tip:</strong> {step.tip}
                    </p>
                    {step.slug && (
                      <Link
                        href={`/products/${step.slug}`}
                        className="inline-flex items-center gap-1.5 mt-3 text-[10px] tracking-widest uppercase font-medium hover:opacity-70 transition-opacity"
                        style={{ color: "rgba(45,44,44,0.5)" }}
                      >
                        View Product <ArrowRight size={10} />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PM Protocol */}
          <div className="mb-16">
            <div className="flex items-center gap-3 mb-8">
              <Moon size={16} color="#6B7A3E" />
              <h2 className="font-display text-2xl font-light" style={{ color: "#2D2C2C" }}>
                Evening Protocol (PM)
              </h2>
            </div>
            <div className="space-y-6">
              {PM_STEPS.map((step) => (
                <div key={step.order} className="grid grid-cols-1 md:grid-cols-12 gap-0">
                  <div className="md:col-span-1 flex items-start pt-5 pb-5 md:pb-0 md:pr-4">
                    <span
                      className="font-display font-light"
                      style={{ fontSize: "2rem", color: "rgba(45,44,44,0.12)", lineHeight: 1 }}
                    >
                      {step.order}
                    </span>
                  </div>
                  <div
                    className="md:col-span-11 p-5"
                    style={{ background: "#FFFFFF", borderLeft: "3px solid #2D2C2C" }}
                  >
                    <div className="flex flex-col items-start justify-between gap-3 mb-3 sm:flex-row sm:gap-4">
                      <div>
                        <p className="font-display text-base font-medium" style={{ color: "#2D2C2C" }}>
                          {step.product}
                        </p>
                        <p className="text-[10px] tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.6)" }}>
                          {step.type}
                        </p>
                      </div>
                      <div className="flex gap-3 self-stretch sm:self-auto">
                        <div className="text-center">
                          <p className="text-[9px] tracking-widest uppercase mb-0.5" style={{ color: "rgba(45,44,44,0.55)" }}>Texture</p>
                          <p className="text-xs font-medium" style={{ color: "#2D2C2C" }}>{step.texture}</p>
                        </div>
                        {step.wait && (
                          <div className="text-center">
                            <p className="text-[9px] tracking-widest uppercase mb-0.5" style={{ color: "rgba(45,44,44,0.55)" }}>Wait</p>
                            <p className="text-xs font-medium" style={{ color: "#2D2C2C" }}>{step.wait}</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                      <strong style={{ color: "#2D2C2C" }}>Why this order:</strong> {step.why}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.55)", borderTop: "1px solid rgba(45,44,44,0.08)", paddingTop: "10px" }}>
                      <strong style={{ color: "#6B7A3E" }}>Application tip:</strong> {step.tip}
                    </p>
                    {step.slug && (
                      <Link
                        href={`/products/${step.slug}`}
                        className="inline-flex items-center gap-1.5 mt-3 text-[10px] tracking-widest uppercase font-medium hover:opacity-70 transition-opacity"
                        style={{ color: "rgba(45,44,44,0.5)" }}
                      >
                        View Product <ArrowRight size={10} />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="p-8 text-center" style={{ background: "#2D2C2C" }}>
            <p className="font-display text-xl font-light mb-2" style={{ color: "#EAEADF" }}>
              Ready to start your protocol?
            </p>
            <p className="text-xs mb-6" style={{ color: "rgba(234,234,223,0.5)" }}>
              Not sure which products are right for your skin? Take the 60-second assessment.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/quiz">
                <button className="px-8 py-3 text-xs tracking-widest uppercase font-medium" style={{ background: "#EAEADF", color: "#2D2C2C" }}>
                  Find My Protocol
                </button>
              </Link>
              <Link href="/shop">
                <button className="px-8 py-3 text-xs tracking-widest uppercase font-medium" style={{ background: "transparent", color: "#EAEADF", border: "1px solid rgba(234,234,223,0.3)" }}>
                  Shop the Collection
                </button>
              </Link>
            </div>
          </div>

        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
