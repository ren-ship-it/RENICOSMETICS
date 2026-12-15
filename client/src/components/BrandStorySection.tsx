import { useEffect, useRef } from "react";

import { ASSETS } from "@/data/assets";
const PRODUCT_IMG = ASSETS.brandStoryProduct;

export default function BrandStorySection() {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).classList.add("visible");
          }
        });
      },
      { threshold: 0, rootMargin: "0px 0px -40px 0px" }
    );
    if (leftRef.current) observer.observe(leftRef.current);
    if (rightRef.current) observer.observe(rightRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="brand-story" className="bg-obsidian py-32 overflow-hidden">
      <div className="container">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
          {/* Left - Image */}
          <div ref={leftRef} className="reveal">
            <div className="relative">
              <img
                src={PRODUCT_IMG}
                alt="Reni Cosmetics product packaging"
                className="w-full object-contain"
                style={{ maxHeight: "600px", objectPosition: "center" }}
              />
              {/* Gold accent frame */}
              <div
                className="absolute -bottom-4 -right-4 border border-gold-dim"
                style={{ width: "60%", height: "60%", pointerEvents: "none" }}
              />
            </div>
          </div>

          {/* Right - Story */}
          <div ref={rightRef} className="reveal reveal-delay-2">
            <div className="flex items-center gap-4 mb-8">
              <div className="gold-rule" />
              <span className="section-label">Brand Story</span>
            </div>

            <h2
              className="font-display text-alabaster font-semibold leading-tight mb-8"
              style={{ fontSize: "clamp(2rem, 3.5vw, 3rem)" }}
            >
              The Discipline
              <br />
              <span className="text-gold italic">Is the Brand.</span>
            </h2>

            <div className="space-y-6 text-alabaster/60 font-light leading-relaxed text-base">
              <p>
                Reni Cosmetics was built on a simple conviction: skincare information should
                be easier to understand. A product page should make it clear what the formula
                contains, how to apply it and where it fits in a routine.
              </p>
              <p>
                We chose a more considered structure. Each current Phase 1 product has a
                defined AM or PM role, complete ingredient information and product-specific
                cosmetic-use guidance. Ingredient research is presented as context, not as a
                guarantee of an individual result.
              </p>
              <p>
                The result is a routine designed to be straightforward for customers to
                understand and use. It is cosmetic product information, not a prescription
                or individual medical recommendation.
              </p>
            </div>

            {/* Mission / Vision */}
            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="border-t border-gold pt-6">
                <div className="section-label text-[9px] mb-3">Mission</div>
                <p className="font-display italic text-alabaster/80 text-base leading-relaxed">
                  To make clear cosmetic skincare information accessible through a thoughtful
                  and considered product experience.
                </p>
              </div>
              <div className="border-t border-gold pt-6">
                <div className="section-label text-[9px] mb-3">Vision</div>
                <p className="font-display italic text-alabaster/80 text-base leading-relaxed">
                  To be a trusted Australian luxury skincare brand for transparent ingredient
                  information and practical cosmetic-use guidance.
                </p>
              </div>
            </div>

            {/* Credentials */}
            <div className="mt-12 flex flex-wrap gap-8">
              {[
                { label: "Topical cosmetic use", sub: "Current range" },
                { label: "Airless packaging", sub: "Current range" },
                { label: "Ingredient context", sub: "Product pages" },
                { label: "Routine guidance", sub: "AM and PM" },
              ].map((cred) => (
                <div key={cred.label}>
                  <div className="font-mono-reni text-gold text-xs tracking-wider mb-1">
                    {cred.label}
                  </div>
                  <div className="text-alabaster/30 text-xs">{cred.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
