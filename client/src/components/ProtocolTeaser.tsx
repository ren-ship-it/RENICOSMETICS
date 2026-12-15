import { Link } from "wouter";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { ArrowRight, Sun, Moon } from "lucide-react";

const PROTOCOL_STEPS = [
  {
    label: "Morning Routine",
    icon: Sun,
    time: "AM",
    protocol: "NEUROVÉCTRIX™ Core  →  RECEPTORLIFT™  →  DERMASHIELD™ + SPF",
    note: "Neuromodulate · Lift · Protect",
  },
  {
    label: "Evening Routine",
    icon: Moon,
    time: "PM",
    protocol: "NEUROVÉCTRIX™ Core  →  STRESSDEFENSE™  →  DERMASHIELD™",
    note: "Repair · Restore · Regenerate",
  },
];

export default function ProtocolTeaser() {
  const PHASE1 = useStorefrontProducts().products.filter(p => p.phase === 1);

  return (
    <section style={{ background: "#FAFAF8" }}>
      <div className="container py-20 md:py-28">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <span className="reni-section-label mb-4 block">The System</span>
            <h2
              className="font-display font-light leading-tight"
              style={{ fontSize: "clamp(2rem, 4.5vw, 3.2rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
            >
              Four products.
              <br />
              <em>One complete protocol.</em>
            </h2>
          </div>
          <Link href="/system">
            <button className="btn-reni-outline" style={{ padding: "0.75rem 1.5rem" }}>
              View the Full System <ArrowRight size={12} className="ml-1" />
            </button>
          </Link>
        </div>

        <hr className="reni-thin-rule mb-0" />

        {/* Product row — gallery style with gap-px */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px" style={{ background: "rgba(26,26,24,0.08)" }}>
          {PHASE1.map((product, i) => (
            <Link key={product.id} href={`/products/${product.slug}`} className="block group" style={{ background: "#FFFFFF" }}>
              {/* Image */}
              <div className="reni-packshot-frame" style={{ aspectRatio: "3/4" }}>
                <img
                  src={product.image}
                  alt={product.name}
                  className="reni-packshot w-full h-full object-contain p-6 transition-transform duration-700 group-hover:scale-[1.02]"
                  loading="lazy"
                />
              </div>

              {/* Info */}
              <div className="p-5">
                <hr className="reni-thin-rule mb-4" />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className="text-[9px] tracking-[0.18em] uppercase font-medium block mb-1"
                      style={{ color: "rgba(26,26,24,0.35)" }}
                    >
                      Step {String(i + 1).padStart(2, "0")}
                    </span>
                    <div
                      className="font-display text-sm font-medium leading-tight"
                      style={{ color: "#1A1A18", letterSpacing: "-0.01em" }}
                    >
                      {product.name}
                    </div>
                    <div className="text-[11px] mt-1" style={{ color: "rgba(26,26,24,0.42)" }}>
                      {product.tagline}
                    </div>
                  </div>
                  <ArrowRight size={13} className="flex-shrink-0 mt-1 opacity-0 group-hover:opacity-40 transition-opacity"
                    style={{ color: "#1A1A18" }} />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* AM/PM protocol strip */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-px" style={{ background: "rgba(26,26,24,0.08)" }}>
          {PROTOCOL_STEPS.map(({ label, icon: Icon, time, protocol, note }) => (
            <div
              key={time}
              className="p-6"
              style={{ background: "#FFFFFF" }}
            >
              <div className="flex items-center gap-3 mb-4">
                <Icon size={14} style={{ color: "rgba(26,26,24,0.35)", flexShrink: 0 }} />
                <div>
                  <div className="text-[10px] font-medium tracking-[0.18em] uppercase" style={{ color: "#1A1A18" }}>
                    {label}
                  </div>
                  <div className="text-[9px] tracking-wider uppercase mt-0.5" style={{ color: "rgba(26,26,24,0.40)" }}>
                    {note}
                  </div>
                </div>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", letterSpacing: "0.01em", lineHeight: "1.7" }}>
                {protocol}
              </p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-6 pt-8"
          style={{ borderTop: "1px solid rgba(26,26,24,0.08)" }}>
          <div>
            <p
              className="font-display font-light mb-1"
              style={{ fontSize: "clamp(1.1rem, 2.5vw, 1.5rem)", color: "#1A1A18", letterSpacing: "-0.01em" }}
            >
              Ready to begin your protocol?
            </p>
            <p className="text-xs" style={{ color: "rgba(26,26,24,0.42)" }}>
              Answer three questions and we will recommend your ideal starting point.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <Link href="/quiz">
              <button className="btn-reni-dark" style={{ padding: "0.75rem 1.75rem" }}>
                Start Your Protocol <ArrowRight size={12} className="ml-1" />
              </button>
            </Link>
            <Link href="/shop">
              <button className="btn-reni-outline" style={{ padding: "0.75rem 1.5rem" }}>
                Shop All
              </button>
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
}
