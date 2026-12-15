import { useRef, useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";

export default function BrandStory() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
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
    <section id="story" ref={sectionRef} style={{ background: "#FFFFFF" }}>
      <div className="container py-20 md:py-28">
        <div className="max-w-2xl mx-auto text-center">

          {/* Tag */}
          <span className="reni-section-label mb-6 block">Our Philosophy</span>

          {/* Headline */}
          <h2
            className="font-display font-light leading-tight mb-8 reveal"
            style={{ fontSize: "clamp(2.2rem, 5.5vw, 4rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
          >
            Clarity over
            <br />
            <em>complexity. Always.</em>
          </h2>

          {/* Body */}
          <p className="leading-relaxed mb-5 reveal" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.52)", lineHeight: "1.8" }}>
            Reni Cosmetics is built around a considered AM and PM cosmetic routine. Each current Phase 1 product has a clear role, with current ingredient-information availability and use guidance stated on its product page.
          </p>
          <p className="leading-relaxed mb-10 reveal" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.52)", lineHeight: "1.8" }}>
            We distinguish ingredient-study context from finished-product evidence. Customers can review the product information, patch test a new formula and introduce steps gradually.
          </p>

          {/* CTA */}
          <Link href="/science">
            <button className="btn-reni-outline reveal">
              Explore Our Science <ArrowRight size={13} className="ml-1" />
            </button>
          </Link>
        </div>

        {/* Stats row */}
        <div
          className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-px"
          style={{ background: "rgba(26,26,24,0.08)" }}
        >
          {[
            { val: "4", label: "Phase 1 Products" },
            { val: "4", label: "Phase 1 SKUs" },
            { val: "0", label: "Proprietary Blends" },
            { val: "INCI", label: "Ingredient Details" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="py-9 px-6 text-center reveal"
              style={{ background: "#FFFFFF" }}
            >
              <div
                className="font-display font-light mb-1.5"
                style={{ fontSize: "clamp(2rem, 3.5vw, 2.8rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                {stat.val}
              </div>
              <div
                className="text-[10px] tracking-[0.16em] uppercase"
                style={{ color: "rgba(26,26,24,0.38)" }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
