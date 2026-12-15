import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useSEO } from "@/hooks/useSEO";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import IngredientsSection from "@/components/IngredientsSection";

const PATHWAYS = [
  {
    number: "01",
    name: "Expression-Line Appearance",
    product: "NEUROVÉCTRIX™ Core",
    slug: "neurovectrix-core",
    result: "AM and PM cosmetic routine for expression-line areas",
    mechanism: "A precision topical routine designed for the cosmetic appearance of expression lines.",
  },
  {
    number: "02",
    name: "Firmness Appearance",
    product: "RECEPTORLIFT™",
    slug: "receptorlift",
    result: "Daily topical routine for a firmer-looking appearance",
    mechanism: "A cosmetic serum designed to layer easily within the Reni AM and PM ritual.",
  },
  {
    number: "03",
    name: "Overnight Skin Care",
    product: "STRESSDEFENSE™",
    slug: "stressdefense",
    result: "PM routine for a rested-looking complexion",
    mechanism: "An evening cosmetic serum designed for a considered topical ritual.",
  },
  {
    number: "04",
    name: "Barrier-Care Appearance",
    product: "DERMASHIELD™",
    slug: "dermashield",
    result: "Moisturising final step for dry-feeling skin",
    mechanism: "A topical moisturiser intended to support the appearance of comfortable, well-conditioned skin.",
  },
];

export default function IngredientGlossaryPage() {
  useSEO({
    title: "The Protocol | Formula and Ingredient Context",
    description: "Explore intended cosmetic use and supporting ingredient-study context behind the Reni protocol.",
    url: "/ingredients",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="Protocol Reference">
      <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* ── Hero — white, editorial ──────────────────────────────── */}
        <div className="container pt-28 pb-14">
          <span className="reni-section-label mb-5 block">The Protocol</span>
          <h1
            className="font-display font-light leading-tight mb-5"
            style={{ fontSize: "clamp(2.25rem, 5vw, 4rem)", color: "#1A1A18", letterSpacing: "-0.03em" }}
          >
            Formula context.
            <br />
            <em>Clear use guidance.</em>
          </h1>
          <p
            className="max-w-xl leading-relaxed"
            style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.50)", lineHeight: "1.8" }}
          >
            The formulations behind the Reni protocol are proprietary. What we publish is intended cosmetic use and
            supporting ingredient-study context. Supplier research is not presented as finished-product clinical evidence.
          </p>
        </div>

        <div className="container">
          <hr className="reni-thin-rule" />
        </div>

        {/* ── Pathway reference ────────────────────────────────────── */}
        <div className="container py-16 max-w-5xl">
          {PATHWAYS.map((pw, i) => (
            <div
              key={pw.number}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 py-10"
              style={{ borderBottom: "1px solid rgba(26,26,24,0.07)" }}
            >
              {/* Number + name */}
              <div className="md:col-span-3">
                <span
                  className="font-display font-light block leading-none mb-2"
                  style={{ fontSize: "clamp(2rem, 5vw, 3rem)", color: "rgba(26,26,24,0.07)" }}
                >
                  {pw.number}
                </span>
                <p className="text-[10px] tracking-[0.18em] uppercase font-medium mb-1.5"
                  style={{ color: "rgba(26,26,24,0.40)" }}>
                  {pw.name}
                </p>
                <Link href={`/products/${pw.slug}`}>
                  <span className="text-xs font-medium underline underline-offset-2 hover:opacity-60 transition-opacity cursor-pointer"
                    style={{ color: "#1A1A18" }}>
                    {pw.product}
                  </span>
                </Link>
              </div>

              {/* Mechanism */}
              <div className="md:col-span-5">
                <p className="text-[10px] tracking-widest uppercase font-medium mb-3"
                  style={{ color: "rgba(26,26,24,0.40)" }}>
                  What it does
                </p>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.60)", lineHeight: "1.75" }}>
                  {pw.mechanism}
                </p>
              </div>

              {/* Result */}
              <div className="md:col-span-4">
                <p className="text-[10px] tracking-widest uppercase font-medium mb-3"
                  style={{ color: "rgba(26,26,24,0.40)" }}>
                  Intended cosmetic use
                </p>
                <p className="text-sm leading-relaxed font-medium" style={{ color: "#1A1A18", lineHeight: "1.7" }}>
                  {pw.result}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Ingredient Glossary ──────────────────────────────────── */}
        <div className="container pb-20 max-w-5xl" id="ingredient-glossary">
          <hr className="reni-thin-rule mb-12" />
          <span className="reni-section-label mb-4 block">Formula Reference</span>
          <h2
            className="font-display font-light mb-3"
            style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
          >
            Reni Routine Reference
          </h2>
          <p className="mb-10" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.48)", lineHeight: "1.7" }}>
            A plain-language guide to the role and application order of the current Reni cosmetic routine.
          </p>
          <IngredientsSection />

          {/* Formulation transparency note */}
          <div className="mt-12 p-6" style={{ background: "#F2F2EE" }}>
            <p className="text-xs font-medium mb-2" style={{ color: "#1A1A18" }}>
              On formulation transparency
            </p>
            <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.55)", lineHeight: "1.75" }}>
              Product-specific ingredient information and use guidance are published on each live product page.
              Contact us directly via the{" "}
              <Link href="/contact">
                <span className="underline underline-offset-2 cursor-pointer hover:opacity-60 transition-opacity">
                  contact page
                </span>
              </Link>{" "}
              if you need help locating information before purchase.
            </p>
          </div>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
