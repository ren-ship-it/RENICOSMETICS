/**
 * PhilosophyStrip — Old money editorial manifesto.
 * White background, confident serif statement, thin rules.
 */
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";

export default function PressStrip() {
  return (
    <section style={{ background: "#F2F2EE" }}>
      <div className="container py-20 md:py-24">
        <div className="max-w-2xl mx-auto text-center">

          <span className="reni-section-label mb-6 block">Our Standard</span>

          <p
            className="font-display font-light leading-relaxed mb-8"
            style={{
              fontSize: "clamp(1.35rem, 2.8vw, 1.9rem)",
              color: "#1A1A18",
              letterSpacing: "-0.01em",
              lineHeight: 1.55,
            }}
          >
            Product information separates finished-product details from ingredient-study context.
            Cosmetic use guidance is presented without overstating individual outcomes.
          </p>

          <p
            className="text-sm leading-relaxed mb-10"
            style={{ color: "rgba(26,26,24,0.48)", maxWidth: "38ch", margin: "0 auto 2.5rem", lineHeight: "1.8" }}
          >
            Current ingredient-information availability is stated on each product page.
            Ingredient research is distinguished from finished-product evidence.
          </p>

          <Link href="/science">
            <button
              className="inline-flex items-center gap-2.5 text-[10px] tracking-[0.2em] uppercase font-medium transition-opacity hover:opacity-60"
              style={{ color: "rgba(26,26,24,0.55)", background: "transparent", border: "none" }}
            >
              Read the Science
              <ArrowRight size={11} />
            </button>
          </Link>

        </div>
      </div>
    </section>
  );
}
