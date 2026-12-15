import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";

const STANDARDS = [
  {
    number: "01",
    title: "Claim boundaries",
    body:
      "Reni products are topical cosmetics. We do not present cosmetic products as TGA-registered therapeutic goods, and we do not treat an ingredient study as a guarantee of an individual outcome.",
  },
  {
    number: "02",
    title: "Evidence in context",
    body:
      "Where we describe a measurable ingredient finding, we state the study conditions available to us, including the endpoint, timeframe and participant count. Supplier or ingredient evidence is not presented as a finished-product clinical trial.",
  },
  {
    number: "03",
    title: "Visible formula information",
    body:
      "Each product page identifies its intended cosmetic purpose, application order and ingredient context. We separate product photography and voluntary beta participant images from clinical-study evidence.",
  },
];

const QUESTIONS = [
  ["What does an ingredient study show?", "It can indicate how a specific active performed under defined study conditions. It does not guarantee that every person, formula or routine will produce the same outcome."],
  ["How are beta participant images described?", "They are labelled as voluntary pre-launch participant images and include their own context. They are not presented as clinical-trial photographs."],
  ["Where can I read the protocol?", "The science and ingredient glossary explain the pathways and terminology used across the range. Product pages explain where each formula sits in the AM or PM routine."],
];

export default function AdvisoryBoardPage() {
  useSEO({
    title: "Scientific Standards",
    description:
      "How Reni Cosmetics distinguishes cosmetic claims, ingredient evidence and beta participant photography. Read our standards for formula transparency and evidence context.",
    url: "/advisory-board",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <PageErrorBoundary pageName="Scientific Standards">
      <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <section style={{ background: "#FFFFFF", borderBottom: "1px solid rgba(26,26,24,0.07)" }}>
          <div className="container py-16 md:py-20">
            <span className="reni-section-label mb-5 block">Science &middot; Transparency</span>
            <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-10 md:gap-20 items-end">
              <div>
                <h1
                  className="font-display font-light leading-tight"
                  style={{ fontSize: "clamp(2.25rem, 5vw, 4rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
                >
                  The Reni <em>evidence standard.</em>
                </h1>
              </div>
              <p className="leading-relaxed" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>
                Evidence should be easy to place in context. This page explains how we distinguish cosmetic claims, ingredient-level findings and voluntary beta participant photography across the Reni system.
              </p>
            </div>
          </div>
        </section>

        <section style={{ background: "#FFFFFF" }}>
          <div className="container py-14 md:py-20">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-px" style={{ background: "rgba(26,26,24,0.10)" }}>
              {STANDARDS.map((standard) => (
                <article key={standard.number} className="p-8 md:p-10" style={{ background: "#FFFFFF" }}>
                  <span className="reni-section-label mb-10 block">Standard {standard.number}</span>
                  <h2 className="font-display font-light mb-5" style={{ color: "#1A1A18", fontSize: "1.75rem", letterSpacing: "-0.02em" }}>
                    {standard.title}
                  </h2>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>
                    {standard.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section style={{ background: "#F2F2EE" }}>
          <div className="container py-14 md:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-12 lg:gap-20">
              <div>
                <span className="reni-section-label mb-5 block">Reading the detail</span>
                <h2 className="font-display font-light leading-tight mb-6" style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}>
                  Proof deserves <em>plain language.</em>
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>
                  We invite customers to read the methodology and product context, rather than rely on an isolated result or a marketing headline.
                </p>
                <div className="flex flex-wrap gap-3 mt-8">
                  <Link href="/science" className="btn-reni-dark">Explore the science</Link>
                  <Link href="/ingredients" className="btn-reni-outline">Ingredient glossary</Link>
                </div>
              </div>
              <div style={{ borderTop: "1px solid rgba(26,26,24,0.12)" }}>
                {QUESTIONS.map(([question, answer]) => (
                  <article key={question} className="py-6" style={{ borderBottom: "1px solid rgba(26,26,24,0.12)" }}>
                    <h3 className="text-sm font-medium mb-3" style={{ color: "#1A1A18" }}>{question}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.75" }}>{answer}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section style={{ background: "#1A1A18" }}>
          <div className="container py-14 md:py-16 text-center">
            <span className="reni-section-label mb-5 block" style={{ color: "rgba(250,250,248,0.48)" }}>The protocol</span>
            <h2 className="font-display font-light mx-auto mb-6" style={{ color: "#FAFAF8", fontSize: "clamp(1.8rem, 4vw, 3rem)", letterSpacing: "-0.02em", maxWidth: "24ch" }}>
              Learn what each formula is designed to do, then decide whether it belongs in your routine.
            </h2>
            <Link href="/the-protocol" className="btn-reni-outline" style={{ color: "#FAFAF8", borderColor: "rgba(250,250,248,0.45)" }}>
              View the protocol
            </Link>
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
