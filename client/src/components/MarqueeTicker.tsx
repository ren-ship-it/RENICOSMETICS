// MarqueeTicker - horizontal scrolling brand information strip.
// Repeated messages create a seamless loop while retaining clear, substantiable copy.

const messageSet = [
  "Ingredient Evidence Context",
  "Clear AM and PM Routine Guidance",
  "Ingredient Context Clearly Labelled",
  "Topical Cosmetic Use Only",
  "Current Ingredient Information",
  "Australian Owned & Formulated",
  "Delivery Information Available at Checkout",
  "Australian Shipping Terms Apply",
];

const items = [...messageSet, ...messageSet];

export default function MarqueeTicker() {
  return (
    <div
      className="overflow-hidden py-4 border-y"
      style={{ background: "#2D2C2C", borderColor: "rgba(234,234,223,0.08)" }}
    >
      <div
        className="flex gap-0 whitespace-nowrap"
        style={{ animation: "marqueeScroll 38s linear infinite" }}
      >
        {items.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="flex items-center gap-0 text-[10px] font-medium tracking-[0.22em] uppercase flex-shrink-0"
            style={{ color: "rgba(234,234,223,0.65)" }}
          >
            <span className="px-8">{item}</span>
            <span style={{ color: "rgba(234,234,223,0.2)", fontSize: "6px" }}>◆</span>
          </span>
        ))}
      </div>
      <style>{`
        @keyframes marqueeScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
