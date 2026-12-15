import { useState, useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";

interface Pathway {
  number: string;
  name: string;
  headline: string;
  subheadline: string;
  body: string[];
  clinicalFinding: string;
  clinicalDetail: string;
  product: string;
  slug: string;
  timing: string;
  accentStat: string;
  accentLabel: string;
}

const PATHWAYS: Pathway[] = [
  {
    number: "01",
    name: "Expression-Line Appearance",
    headline: "Precision Expression-Line Care",
    subheadline: "Targeted topical routine",
    body: [
      "Expression lines are a common cosmetic concern associated with repeated facial movement and changes in the appearance of skin over time.",
      "NEUROVÉCTRIX™ Core is a precision topical routine for expression-line areas. Its intended cosmetic purpose is to help soften the appearance of these lines as part of consistent AM and PM use.",
      "Read the product page for intended application, ingredient-study context and the distinction between supporting research and finished-product evidence.",
    ],
    clinicalFinding: "Supporting ingredient-study context",
    clinicalDetail: "Published supplier studies may inform ingredient context. They are not presented as a finished-product clinical trial for NEUROVÉCTRIX™ Core.",
    product: "NEUROVECTRIX Core",
    slug: "neurovectrix-core",
    timing: "AM + PM · Layer 1",
    accentStat: "AM / PM",
    accentLabel: "intended routine use",
  },
  {
    number: "02",
    name: "Firmness Appearance",
    headline: "Appearance-Focused Firming Care",
    subheadline: "Topical routine support",
    body: [
      "Changes in the appearance of firmness and contour are common cosmetic concerns as skin changes over time.",
      "RECEPTORLIFT™ is designed as a topical step for customers seeking a more supported-looking, refreshed appearance within the Reni routine.",
      "The product page explains how to layer the formula and provides transparent context for the supporting ingredient research.",
    ],
    clinicalFinding: "Supporting ingredient-study context",
    clinicalDetail: "Supplier research is provided as ingredient context. Individual cosmetic results vary and finished-product outcomes are not inferred from supplier studies alone.",
    product: "RECEPTORLIFT",
    slug: "receptorlift",
    timing: "AM + PM · Layer 2",
    accentStat: "AM / PM",
    accentLabel: "intended routine use",
  },
  {
    number: "03",
    name: "Overnight Skin Care",
    headline: "Night Routine for Tired-Looking Skin",
    subheadline: "PM topical ritual",
    body: [
      "Tired-looking skin and uneven-looking tone can be cosmetic concerns following daily environmental exposure and a busy routine.",
      "STRESSDEFENSE™ is a PM topical serum intended to support a rested-looking complexion and fit into the evening Reni ritual.",
      "Supporting ingredient studies are discussed as context only. They do not establish a change to biological age or any therapeutic outcome for the finished product.",
    ],
    clinicalFinding: "Supporting ingredient-study context",
    clinicalDetail: "Published research relates to active ingredients. It is not a finished-product clinical trial and individual cosmetic results vary.",
    product: "STRESSDEFENSE",
    slug: "stressdefense",
    timing: "PM only · Layer 2",
    accentStat: "PM",
    accentLabel: "intended routine use",
  },
  {
    number: "04",
    name: "Barrier-Care Appearance",
    headline: "Comfort-Focused Barrier Care",
    subheadline: "Final topical step",
    body: [
      "Dryness and a feeling of discomfort can affect the look and feel of skin, particularly after a complex routine or environmental exposure.",
      "DERMASHIELD™ is the final topical step in the Reni ritual, intended to moisturise and support the appearance of a comfortable, well-conditioned skin barrier.",
      "This is cosmetic skin care. Customers with a medical skin condition should seek advice from an appropriate health professional before introducing a new product.",
    ],
    clinicalFinding: "Cosmetic use and ingredient context",
    clinicalDetail: "Product information is provided for topical cosmetic use only. Supplier research does not establish treatment or prevention of a medical condition.",
    product: "DERMASHIELD",
    slug: "dermashield",
    timing: "AM + PM · Final Layer",
    accentStat: "AM / PM",
    accentLabel: "final routine step",
  },
];

function PathwaySection({ pw, index }: { pw: Pathway; index: number }) {
  const isEven = index % 2 === 0;

  return (
    <section
      className="py-20 border-b"
      style={{ borderColor: "rgba(45,44,44,0.08)" }}
      id={`pathway-${pw.number}`}
    >
      <div className="container">
        <div className="flex items-start gap-6 mb-12">
          <span
            className="font-display font-light flex-shrink-0 leading-none"
            style={{ fontSize: "clamp(3rem,8vw,5rem)", color: "rgba(45,44,44,0.07)", lineHeight: 1 }}
          >
            {pw.number}
          </span>
          <div className="pt-2">
            <div className="text-[10px] tracking-[0.22em] uppercase font-medium mb-1" style={{ color: "#6B7A3E" }}>
              Pathway {pw.number}
            </div>
            <h2
              className="font-display font-light mb-1"
              style={{ fontSize: "clamp(1.6rem,3.5vw,2.5rem)", color: "#2D2C2C", letterSpacing: "-0.02em" }}
            >
              {pw.headline}
            </h2>
            <p className="text-sm" style={{ color: "rgba(45,44,44,0.45)", letterSpacing: "0.04em" }}>
              {pw.name} · {pw.subheadline}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className={`lg:col-span-7 ${isEven ? "" : "lg:order-2"}`}>
            <div className="space-y-4 mb-8">
              {pw.body.map((para, i) => (
                <p key={i} className="text-sm leading-[1.85]" style={{ color: "rgba(45,44,44,0.7)" }}>
                  {para}
                </p>
              ))}
            </div>

            <div
              className="p-5 mb-6"
              style={{ background: "#EAEADF", borderLeft: "3px solid #6B7A3E" }}
            >
              <div className="text-[10px] tracking-widest uppercase font-medium mb-1.5" style={{ color: "#6B7A3E" }}>
                Evidence Context
              </div>
              <p className="text-sm font-medium mb-1" style={{ color: "#2D2C2C" }}>
                &ldquo;{pw.clinicalFinding}&rdquo;
              </p>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.55)" }}>
                {pw.clinicalDetail}
              </p>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <Link href={`/products/${pw.slug}`} className="btn-reni-dark text-xs">
                Explore {pw.product}
              </Link>
              <span className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>
                {pw.timing}
              </span>
            </div>
          </div>

          <div className={`lg:col-span-5 ${isEven ? "" : "lg:order-1"}`}>
            <div
              className="flex flex-col items-center justify-center text-center p-12"
              style={{ background: "#2D2C2C", minHeight: 320 }}
            >
              <div
                className="font-display font-light mb-2"
                style={{ fontSize: "clamp(3.5rem,8vw,6rem)", color: "#EAEADF", letterSpacing: "-0.04em", lineHeight: 1 }}
              >
                {pw.accentStat}
              </div>
              <div
                className="text-xs leading-relaxed"
                style={{ color: "rgba(234,234,223,0.62)", letterSpacing: "0.04em", maxWidth: 160 }}
              >
                {pw.accentLabel}
              </div>
              <div className="w-8 h-px mt-6 mb-4" style={{ background: "rgba(234,234,223,0.2)" }} />
              <div className="text-[10px] tracking-[0.18em] uppercase" style={{ color: "rgba(234,234,223,0.62)" }}>
                {pw.name}
              </div>
              <div className="font-display font-light mt-1" style={{ fontSize: "0.9rem", color: "rgba(234,234,223,0.6)" }}>
                {pw.product}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function SciencePage() {
  useSEO({
    title: "The Science | Formula and Ingredient Context",
    description:
      "Explore the formula, intended cosmetic use and supporting ingredient-study context behind the Reni protocol.",
    url: "/science",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <PageErrorBoundary pageName="Science">
      <div className="min-h-screen reni-customer-legacy-page reni-science-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <div className="pt-28 pb-16" style={{ background: "#2D2C2C" }}>
          <div className="container max-w-4xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-px" style={{ background: "rgba(234,234,223,0.3)" }} />
              <span
                className="text-[10px] tracking-[0.22em] uppercase font-medium"
                style={{ color: "rgba(234,234,223,0.62)" }}
              >
                Our Science
              </span>
            </div>
            <h1
              className="font-display font-light mb-6"
              style={{ fontSize: "clamp(2.2rem,5.5vw,4rem)", color: "#EAEADF", letterSpacing: "-0.03em", lineHeight: 1.1 }}
            >
              Mechanism over marketing.
            </h1>
            <p
              className="text-sm leading-relaxed max-w-2xl mb-8"
              style={{ color: "rgba(234,234,223,0.62)" }}
            >
              Reni products are organised as a simple AM and PM cosmetic routine. The sections below explain intended use
              and supporting ingredient-study context. Supplier research is not presented as a finished-product clinical trial.
            </p>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {PATHWAYS.map((pw) => (
                <a
                  key={pw.number}
                  href={`#pathway-${pw.number}`}
                  className="flex items-center gap-3 p-3 transition-all duration-200"
                  style={{ background: "rgba(234,234,223,0.05)", border: "1px solid rgba(234,234,223,0.08)" }}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`pathway-${pw.number}`)?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <span
                    className="font-display font-light text-lg flex-shrink-0"
                    style={{ color: "rgba(234,234,223,0.62)" }}
                  >
                    {pw.number}
                  </span>
                  <div>
                    <div className="text-[10px] tracking-wider uppercase" style={{ color: "rgba(234,234,223,0.35)" }}>
                      {pw.name}
                    </div>
                    <div className="text-xs font-medium" style={{ color: "#EAEADF" }}>
                      {pw.product}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div>
          {PATHWAYS.map((pw, i) => (
            <PathwaySection key={pw.number} pw={pw} index={i} />
          ))}
        </div>

        <div className="py-24" style={{ background: "#2D2C2C" }}>
          <div className="container max-w-3xl text-center">
            <div className="flex items-center justify-center gap-3 mb-8">
              <div className="w-12 h-px" style={{ background: "rgba(234,234,223,0.2)" }} />
              <span className="text-[10px] tracking-[0.22em] uppercase font-medium" style={{ color: "rgba(234,234,223,0.35)" }}>
                The Reni Principle
              </span>
              <div className="w-12 h-px" style={{ background: "rgba(234,234,223,0.2)" }} />
            </div>
            <h2
              className="font-display font-light mb-6"
              style={{ fontSize: "clamp(1.8rem,4vw,3rem)", color: "#EAEADF", letterSpacing: "-0.02em", lineHeight: 1.2 }}
            >
              The formulation is proprietary.
              <br />
              <em>The evidence context is transparent.</em>
            </h2>
            <p className="text-sm leading-relaxed mb-8" style={{ color: "rgba(234,234,223,0.62)" }}>
              We distinguish supporting ingredient research from finished-product evidence and explain the intended
              cosmetic use of each product. Individual results vary with skin, routine and duration of use.
            </p>
            <Link href="/shop">
              <button
                className="px-8 py-3.5 text-[11px] tracking-[0.18em] uppercase font-medium transition-opacity hover:opacity-80"
                style={{ background: "#EAEADF", color: "#2D2C2C" }}
              >
                Shop the Protocol
              </button>
            </Link>
          </div>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
