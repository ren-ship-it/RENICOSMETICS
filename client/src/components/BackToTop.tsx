import { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";

/**
 * Floating back-to-top button.
 * Appears after the user has scrolled 400px down the page.
 * Smoothly scrolls to the top on click.
 * Positioned bottom-right, above the footer, with a subtle fade-in.
 */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      data-customer-back-to-top
      className="reni-back-to-top fixed bottom-8 right-6 z-40 flex items-center justify-center transition-all duration-300 hover:opacity-70"
      style={{
        width: 44,
        height: 44,
        background: "#2D2C2C",
        color: "#EAEADF",
        border: "none",
        outline: "none",
        boxShadow: "0 4px 20px rgba(0,0,0,0.18)",
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
      }}
    >
      <ArrowUp size={16} />
    </button>
  );
}
