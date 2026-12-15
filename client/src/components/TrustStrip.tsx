// TrustStrip — Old money editorial stats strip
// White background, large Cormorant numerals, thin rules

const stats = [
  {
    value: "4",
    unit: "Routine Steps",
    statement: "Each Phase 1 formula has a clear cosmetic role within the AM and PM routine.",
  },
  {
    value: "4",
    unit: "Phase 1 Products",
    statement: "A complete AM and PM cosmetic routine, designed to be easy to follow.",
  },
  {
    value: "0",
    unit: "Filler Actives",
    statement: "Every ingredient earns its place. No sub-threshold additions.",
  },
  {
    value: "1",
    unit: "Day Dispatch",
    statement: "Orders placed before 12 pm AEST dispatched same business day from Melbourne.",
  },
];

export default function TrustStrip() {
  return (
    <div style={{ background: "#FFFFFF" }}>
      <div className="container">
        <hr className="reni-thin-rule" />
        <div className="grid grid-cols-2 md:grid-cols-4">
          {stats.map(({ value, unit, statement }, i) => (
            <div
              key={unit}
              className="py-10 px-6 flex flex-col"
              style={{
                borderRight: i < 3 ? "1px solid rgba(26,26,24,0.08)" : "none",
              }}
            >
              <span
                className="font-display font-light leading-none block"
                style={{
                  fontSize: "clamp(2.6rem, 4.5vw, 4rem)",
                  color: "#1A1A18",
                  letterSpacing: "-0.02em",
                }}
              >
                {value}
              </span>
              <span
                className="text-[9px] tracking-[0.2em] uppercase font-medium mt-2 mb-5 block"
                style={{ color: "rgba(26,26,24,0.45)" }}
              >
                {unit}
              </span>

              <div className="w-8 mb-5" style={{ height: "1px", background: "rgba(26,26,24,0.12)" }} />

              <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.7" }}>
                {statement}
              </p>
            </div>
          ))}
        </div>

        {/* Dispatch assurance bar */}
        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-10 py-5 px-6"
          style={{ borderTop: "1px solid rgba(26,26,24,0.07)" }}
        >
          {[
            "Free Australian shipping from $250 AUD",
            "30-day unopened returns",
            "Dispatched from Melbourne",
          ].map((item) => (
            <div key={item} className="flex items-center gap-2.5">
              <div className="w-1 h-1 rounded-full flex-shrink-0" style={{ background: "#1A1A18" }} />
              <span
                className="text-[10px] tracking-[0.16em] uppercase font-medium"
                style={{ color: "rgba(26,26,24,0.40)" }}
              >
                {item}
              </span>
            </div>
          ))}
        </div>
        <hr className="reni-thin-rule" />
      </div>
    </div>
  );
}
