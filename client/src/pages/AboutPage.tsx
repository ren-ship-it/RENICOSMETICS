import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { HERO_MEDIA, PRODUCT_MEDIA } from "@/data/productMedia";

const VALUES = [
  {
    label: "Transparency over hype",
    desc: "Each product page states the current ingredient-information status, cosmetic-use guidance and evidence context. Ingredient research is identified as supporting context, not as finished-product proof.",
  },
  {
    label: "A clear role for each product",
    desc: "Each Phase 1 formula has a defined place in the AM or PM routine, so customers can see how the range fits together without decoding broad claims.",
  },
  {
    label: "Cosmetic information with care",
    desc: "We distinguish topical cosmetic information from medical advice. The range is not presented as treatment or prevention of a medical condition.",
  },
  {
    label: "Designed in Melbourne",
    desc: "Reni Cosmetics is based in Melbourne, Victoria. Shipping rates, delivery estimates and return eligibility are set out clearly before checkout.",
  },
];

const AIMS = [
  ["01", "Make skincare information easier to assess", "Find the current ingredient-information status, intended use and practical guidance without having to interpret a long list of promises."],
  ["02", "Make a considered routine approachable", "Use the AM and PM guidance as a starting point, then introduce new cosmetic products gradually and at your own pace."],
  ["03", "Build a routine, not a crowded shelf", "Phase 1 is a four-product collection with clear roles. Start with one suitable step or explore the complete protocol."],
  ["04", "Earn trust through clarity", "Where we share research, it is labelled as ingredient context rather than a guarantee of an individual cosmetic result."],
] as const;

export default function AboutPage() {
  useSEO({
    title: "About Reni Cosmetics",
    description: "Reni Cosmetics is a Melbourne brand offering a considered four-product AM and PM cosmetic routine, with current product information and practical use guidance.",
    url: "/about",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="About">
      <div className="min-h-screen atelier-about-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <header className="atelier-about-hero">
          <div className="atelier-about-hero-copy">
            <p className="atelier-label">About Reni Cosmetics</p>
            <h1>Considered cosmetic care, with a clearer point of view.</h1>
            <p>Designed around a concise four-product routine, current product information and practical guidance for everyday topical cosmetic use.</p>
            <div className="atelier-about-hero-actions">
              <Link href="/shop" className="atelier-button atelier-button-light">Explore the collection <ArrowRight size={14} /></Link>
              <Link href="/science" className="atelier-text-link-light">How we explain the science</Link>
            </div>
          </div>
          <figure className="atelier-about-hero-media">
            <img src={HERO_MEDIA.desktop} alt={HERO_MEDIA.desktopAlt} />
            <figcaption>Current Phase 1 airless packaging collection</figcaption>
          </figure>
        </header>

        <div>
          <section className="atelier-about-introduction">
            <div>
              <p className="atelier-label">The approach</p>
              <h2>Information before embellishment.</h2>
            </div>
            <div className="atelier-about-prose">
              <p>Reni Cosmetics was built around a simple observation: skincare information can be difficult to assess when it is crowded with technical language and broad promises.</p>
              <p>The current Phase 1 range is organised into a clear AM and PM routine. The formulation architecture is proprietary, while product pages state the current ingredient-information availability, practical use guidance and an explicit distinction between ingredient-study context and finished-product evidence.</p>
              <p>Our aim is not to make a cosmetic routine sound more complicated than it is. It is to make each step easier to review before you decide.</p>
            </div>
          </section>

          <section className="atelier-about-packaging" aria-label="Current packaging">
            <div className="atelier-about-packaging-copy">
              <p className="atelier-label">The current collection</p>
              <h2>Four formulas. One considered routine.</h2>
              <p>Each live formula is presented in the same clear-inner, airless packaging family. The product page is the source for its current format, size, price and availability.</p>
              <Link href="/bundle" className="atelier-text-link">View the complete protocol <ArrowRight size={13} /></Link>
            </div>
            <div className="atelier-about-packaging-grid">
              {(["neurovectrix-core", "receptorlift", "stressdefense", "dermashield"] as const).map((slug) => (
                <div key={slug} className="atelier-about-packshot">
                  <img src={PRODUCT_MEDIA[slug].image} alt={PRODUCT_MEDIA[slug].alt} loading="lazy" />
                  <span>{PRODUCT_MEDIA[slug].size}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="atelier-about-values">
            <div className="atelier-about-section-heading"><p className="atelier-label">What guides the range</p><h2>Make a considered choice.</h2></div>
            <div className="atelier-about-values-grid">
              {VALUES.map((value, index) => <article key={value.label}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{value.label}</h3>
                <p>{value.desc}</p>
              </article>)}
            </div>
          </section>

          <section className="atelier-about-aims">
            <div className="atelier-about-aims-intro"><p className="atelier-label">The standard</p><h2>Clear information supports better decisions.</h2><p>Every product is for topical cosmetic use only. Reni Cosmetics does not make therapeutic or TGA-registered claims.</p></div>
            <div className="atelier-about-aim-list">
              {AIMS.map(([number, title, body]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{body}</p></div></article>)}
            </div>
          </section>

          <section className="atelier-about-cta">
            <p className="atelier-label">Start with the essentials</p>
            <h2>Find a place to begin.</h2>
            <p>Explore the current collection, then review the ingredient-information status and use guidance on the product page before purchase.</p>
            <div><Link href="/shop" className="atelier-button">Shop the collection <ArrowRight size={14} /></Link><Link href="/quiz" className="atelier-button atelier-button-outline">Find your routine</Link></div>
          </section>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
