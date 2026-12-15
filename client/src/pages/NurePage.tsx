import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";

const PILLARS = [
  {
    title: "Botanical Provenance",
    body: "NURE draws inspiration from Kurdish botanical traditions. Product-specific sourcing and formulation details will be confirmed before release.",
  },
  {
    title: "Evidence in Context",
    body: "Any future ingredient research will be identified as ingredient-level context, not evidence for an unreleased finished product.",
  },
  {
    title: "Ritual Over Routine",
    body: "NURE is designed to be experienced, not merely applied. Texture, scent, and sensory profile are integral to the formulation brief, not afterthoughts.",
  },
  {
    title: "Transparent Sourcing",
    body: "The brand intends to share verified sourcing information as it becomes available for each released formulation.",
  },
];

const COMING_SOON = [
  {
    name: "Damascene Renewal Serum",
    description: "A concept-stage botanical serum. Final formula details and cosmetic-use information will be confirmed before release.",
    status: "In formulation",
  },
  {
    name: "Saffron Radiance Elixir",
    description: "A concept-stage lightweight botanical oil-serum. Final formula details will be confirmed before release.",
    status: "In formulation",
  },
  {
    name: "Pomegranate Renewal Masque",
    description: "A concept-stage weekly botanical masque. Final formula details and use guidance will be confirmed before release.",
    status: "Concept phase",
  },
];

export default function NurePage() {
  useSEO({
    title: "NURE — Kurdish-Inspired Luxury Botanicals",
    description: "NURE is a Kurdish-inspired luxury botanical skincare collection in development from Reni Brands.",
    url: "/nure",
    type: "website",
    breadcrumbs: [
      { name: "Home", url: "/" },
      { name: "NURE", url: "/nure" },
    ],
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="NURE">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Hero */}
        <section className="pt-36 pb-24 relative overflow-hidden" style={{ background: "#1A1A18" }}>
          <div className="container max-w-3xl relative z-10">
            <p className="text-[10px] tracking-[0.35em] uppercase font-medium mb-6" style={{ color: "#D5DFDE" }}>
              A Reni Brands Collection
            </p>
            <h1 className="font-display text-6xl md:text-7xl font-light leading-tight mb-4" style={{ color: "#FAFAF8" }}>
              NURE
            </h1>
            <p className="font-display text-xl font-light italic mb-8" style={{ color: "#D5DFDE" }}>
              Kurdish-Inspired Luxury Botanicals
            </p>
            <p className="text-base leading-relaxed mb-10 max-w-xl" style={{ color: "#DCE5E3" }}>
              Rooted in Kurdish herbal tradition, NURE is a luxury botanical skincare collection in development. Product-specific formula information and evidence will be confirmed before release.
            </p>
            <div className="inline-flex items-center gap-3 px-6 py-3 text-xs font-medium tracking-widest uppercase" style={{ border: "1px solid #AEBDBA", color: "#F3F5F2" }}>
              In development — Register Interest
            </div>
          </div>
          {/* Decorative background element */}
          <div className="absolute top-0 right-0 w-96 h-96 opacity-5 pointer-events-none" style={{ background: "radial-gradient(circle, #C9A96E 0%, transparent 70%)" }} />
        </section>

        {/* Brand statement */}
        <section className="py-20 border-b" style={{ borderColor: "rgba(45,44,44,0.1)" }}>
          <div className="container max-w-2xl text-center">
            <p className="font-display text-2xl font-light leading-relaxed" style={{ color: "#2D2C2C" }}>
              "The mountains of Kurdistan have sustained botanical traditions for thousands of years. NURE exists to honour that knowledge and make it available to skin that deserves better than trend-driven formulation."
            </p>
            <p className="text-xs tracking-[0.2em] uppercase mt-6" style={{ color: "rgba(45,44,44,0.4)" }}>
              Ren, Founder
            </p>
          </div>
        </section>

        {/* Four pillars */}
        <section className="py-20">
          <div className="container max-w-4xl">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-3" style={{ color: "rgba(201,169,110,0.8)" }}>
              The NURE Philosophy
            </p>
            <h2 className="font-display text-3xl font-light mb-12" style={{ color: "#2D2C2C" }}>
              Four Founding Principles
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {PILLARS.map((p, i) => (
                <div key={i} className="p-6" style={{ background: "#EAEADF" }}>
                  <p className="text-[9px] tracking-[0.25em] uppercase font-medium mb-3" style={{ color: "rgba(45,44,44,0.35)" }}>
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h3 className="font-display text-lg font-medium mb-3" style={{ color: "#2D2C2C" }}>{p.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.65)" }}>{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Coming soon products */}
        <section className="py-20" style={{ background: "#1A1A18" }}>
          <div className="container max-w-4xl">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-3" style={{ color: "rgba(201,169,110,0.6)" }}>
              The Collection
            </p>
            <h2 className="font-display text-3xl font-light mb-3" style={{ color: "#FAFAF8" }}>
              Coming Soon
            </h2>
            <p className="text-sm mb-12" style={{ color: "rgba(250,250,248,0.5)" }}>
              The first NURE formulations are currently in development. Register below to be notified at launch.
            </p>
            <div className="space-y-6">
              {COMING_SOON.map((product, i) => (
                <div key={i} className="p-6 flex items-start gap-6" style={{ border: "1px solid rgba(250,250,248,0.08)" }}>
                  <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center" style={{ background: "rgba(201,169,110,0.1)", border: "1px solid rgba(201,169,110,0.2)" }}>
                    <span className="font-display text-lg font-light" style={{ color: "rgba(201,169,110,0.6)" }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="font-display text-lg font-light" style={{ color: "#FAFAF8" }}>{product.name}</h3>
                      <span className="text-[9px] tracking-[0.2em] uppercase px-2 py-1 flex-shrink-0" style={{ background: "rgba(201,169,110,0.1)", color: "rgba(201,169,110,0.7)", border: "1px solid rgba(201,169,110,0.2)" }}>
                        {product.status}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(250,250,248,0.5)" }}>{product.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interest registration */}
        <section className="py-20 text-center atelier-service-form" style={{ background: "#EAEADF" }}>
          <div className="container max-w-xl">
            <h2 className="font-display text-3xl font-light mb-4" style={{ color: "#2D2C2C" }}>
              Be First to Know
            </h2>
            <p className="text-sm leading-relaxed mb-8" style={{ color: "rgba(45,44,44,0.6)" }}>
              Register your interest for future launch and formulation updates. A launch date and product details will be shared when confirmed.
            </p>
            <div className="flex gap-2 max-w-sm mx-auto">
              <label className="sr-only" htmlFor="nure-interest-email">Email address for NURE updates</label>
              <input
                id="nure-interest-email"
                type="email"
                placeholder="your@email.com"
                className="flex-1 text-sm p-3 outline-none"
                style={{ background: "#FAFAF7", border: "1px solid rgba(45,44,44,0.18)", color: "#2D2C2C", fontFamily: "inherit" }}
              />
              <button
                className="px-5 py-3 text-xs font-medium tracking-widest uppercase flex-shrink-0 atelier-service-primary"
                style={{ background: "#1A1A18", color: "#FAFAF8" }}
              >
                Register
              </button>
            </div>
            <p className="text-[10px] mt-4" style={{ color: "rgba(45,44,44,0.4)" }}>
              No spam. Unsubscribe at any time. By registering you agree to our{" "}
              <Link href="/privacy" className="underline">Privacy Policy</Link>.
            </p>
          </div>
        </section>

        {/* Brand family */}
        <section className="py-12 border-t text-center" style={{ borderColor: "rgba(45,44,44,0.1)" }}>
          <div className="container">
            <p className="text-[9px] tracking-[0.3em] uppercase font-medium mb-4" style={{ color: "rgba(45,44,44,0.35)" }}>
              A Reni Brands Company
            </p>
            <p className="text-xs" style={{ color: "rgba(45,44,44,0.5)" }}>
              NURE is part of the Reni Brands family alongside{" "}
              <Link href="/" className="underline" style={{ color: "#2D2C2C" }}>Reni Cosmetics</Link>.
            </p>
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
