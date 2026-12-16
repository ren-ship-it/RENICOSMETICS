import { useState, useEffect, useCallback, useRef } from "react";
import { X, Check } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

// localStorage key — persists across sessions
const STORAGE_KEY = "reni_exit_intent_ts";
// 30 days in milliseconds — popup will not fire again within this window
const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

// Mobile trigger thresholds
const INACTIVITY_MS = 30_000;          // 30 seconds of no interaction
const MIN_SCROLL_DEPTH_PX = 300;       // must have scrolled this far down first
const SCROLL_BACK_PX = 200;            // simple scroll-back threshold (existing signal)
const RAPID_SCROLL_VELOCITY = 8;       // px/ms — rapid upward scroll velocity threshold
const NEAR_TOP_PX = 80;
const SCROLL_SIGNAL_SETTLE_MS = 1000; // no touch for this long after a scroll signal before opening               // within 80px of top = "returning to top"

/**
 * Exit-intent email capture modal.
 *
 * Desktop: fires when the cursor leaves the viewport from the top.
 *
 * Mobile (touch devices) — fires on ANY of the following signals:
 *   1. 30 seconds of complete inactivity (no touch, scroll, or tap).
 *   2. Rapid upward scroll velocity (>= 8 px/ms) — user flicking back up.
 *   3. Scroll position returns within 80px of the top after scrolling 300px+ down.
 *   4. Simple scroll-back: scrolled down 300px+ then back up 200px+ (existing).
 *   5. popstate event — user pressed the browser back button.
 *
 * Gated by localStorage with a 30-day cooldown so it never fires more than
 * once per month. Does NOT fire on admin, checkout, order-confirmation, or quiz pages.
 */
export default function ExitIntentModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const subscribe = trpc.subscribers.add.useMutation();

  const handleClose = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Skip on critical conversion pages
    const path = window.location.pathname;
    const skipPaths = ["/checkout", "/order-confirmation", "/quiz", "/admin"];
    if (skipPaths.some(p => path.startsWith(p))) return;

    // 30-day cooldown via localStorage
    const lastShown = localStorage.getItem(STORAGE_KEY);
    if (lastShown) {
      const elapsed = Date.now() - parseInt(lastShown, 10);
      if (elapsed < COOLDOWN_MS) return;
    }

    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;

    let triggered = false;
    const cleanupFns: Array<() => void> = [];

    const markShown = () => {
      if (triggered) return;
      triggered = true;
      // Run all cleanup functions before showing
      cleanupFns.forEach(fn => fn());
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
      setIsOpen(true);
    };

    if (!isTouchDevice) {
      // ── Desktop: cursor leaves viewport from the top ──────────────────────
      const handleMouseLeave = (e: MouseEvent) => {
        if (e.clientY <= 0) markShown();
      };
      document.addEventListener("mouseleave", handleMouseLeave);
      cleanupFns.push(() => document.removeEventListener("mouseleave", handleMouseLeave));
    } else {
      // ── Mobile: multiple behavioural signals ──────────────────────────────

      let lastScrollY = window.scrollY;
      let maxScrollY = window.scrollY;
      let lastScrollTime = Date.now();
      let lastScrollYForVelocity = window.scrollY;

      // Signal 1: 30-second inactivity timer
      let inactivityTimer: ReturnType<typeof setTimeout> | null = null;

      const resetInactivity = () => {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
          // Only fire if user has scrolled at least a bit (engaged with the page)
          if (maxScrollY > 100) markShown();
        }, INACTIVITY_MS);
      };

      resetInactivity();

      // Scroll signals open the modal only after the visitor has stopped touching
      // the screen for a moment. Flicking back up and then tapping (for example
      // Add to Cart) is not exit intent: the tap cancels the pending open, so the
      // modal can no longer appear under a tap aimed at the page (R4-3, S19).
      let pendingShow: ReturnType<typeof setTimeout> | null = null;
      const scheduleShow = () => {
        if (triggered || pendingShow) return;
        pendingShow = setTimeout(() => { pendingShow = null; markShown(); }, SCROLL_SIGNAL_SETTLE_MS);
      };
      const cancelPendingShow = () => { if (pendingShow) { clearTimeout(pendingShow); pendingShow = null; } };
      cleanupFns.push(cancelPendingShow);

      const interactionEvents = ["touchstart", "touchmove", "click"] as const;
      const handleInteraction = () => { cancelPendingShow(); resetInactivity(); };
      interactionEvents.forEach(ev => window.addEventListener(ev, handleInteraction, { passive: true }));
      cleanupFns.push(() => {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        interactionEvents.forEach(ev => window.removeEventListener(ev, handleInteraction));
      });

      // Signals 2, 3, 4: scroll-based signals
      const handleScroll = () => {
        if (triggered) return;

        const currentY = window.scrollY;
        const now = Date.now();
        const dt = now - lastScrollTime;

        // Update max scroll depth
        if (currentY > maxScrollY) maxScrollY = currentY;

        const scrolledDownEnough = maxScrollY > MIN_SCROLL_DEPTH_PX;

        if (scrolledDownEnough) {
          // Signal 2: rapid upward scroll velocity
          if (dt > 0) {
            const dy = lastScrollYForVelocity - currentY; // positive = scrolling up
            const velocity = dy / dt; // px/ms
            if (velocity >= RAPID_SCROLL_VELOCITY) {
              scheduleShow();
            }
          }

          // Signal 3: returned near top of page
          if (currentY <= NEAR_TOP_PX) {
            scheduleShow();
          }

          // Signal 4: simple scroll-back (200px+ upward after 300px+ down)
          if (lastScrollY - currentY > SCROLL_BACK_PX) {
            scheduleShow();
          }
        }

        lastScrollY = currentY;
        lastScrollTime = now;
        lastScrollYForVelocity = currentY;
      };

      window.addEventListener("scroll", handleScroll, { passive: true });
      cleanupFns.push(() => window.removeEventListener("scroll", handleScroll));

      // Signal 5: back-button (popstate)
      const handlePopState = () => {
        if (maxScrollY > 100) scheduleShow();
      };
      window.addEventListener("popstate", handlePopState);
      cleanupFns.push(() => window.removeEventListener("popstate", handlePopState));
    }

    return () => cleanupFns.forEach(fn => fn());
  }, []);

  // Focus trap + Escape close + body scroll lock
  useEffect(() => {
    if (!isOpen) return;
    triggerRef.current = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";

    const focusableSelectors = [
      'a[href]', 'button:not([disabled])', 'input:not([disabled])',
      'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])'
    ].join(',');

    const trapFocus = (e: KeyboardEvent) => {
      if (e.key === "Escape") { handleClose(); return; }
      if (e.key !== "Tab") return;
      const el = dialogRef.current;
      if (!el) return;
      const focusable = Array.from(el.querySelectorAll<HTMLElement>(focusableSelectors));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };

    window.addEventListener("keydown", trapFocus);
    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(focusableSelectors);
    firstFocusable?.focus();

    return () => {
      window.removeEventListener("keydown", trapFocus);
      document.body.style.overflow = "";
    };
  }, [isOpen, handleClose]);

  const validate = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await subscribe.mutateAsync({ email, source: "exit_intent" });
      setSubmitted(true);
      toast.success("You're on the list", {
        description: "Welcome to the Reni inner circle.",
      });
    } catch {
      setError("Something went wrong. Please try again.");
      toast.error("Subscription failed", { description: "Please try again in a moment." });
    }
    setLoading(false);
  };

  // Auto-close 3s after successful submission
  useEffect(() => {
    if (!submitted) return;
    const t = setTimeout(() => setIsOpen(false), 3000);
    return () => clearTimeout(t);
  }, [submitted]);

  if (!isOpen) return null;

  return (
    // Backdrop — very light blur, not heavy dark overlay
    <div
      data-customer-overlay="exit-intent"
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center"
      style={{ background: "rgba(26,26,24,0.45)", backdropFilter: "blur(4px)" }}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-intent-title"
    >
      {/* Modal panel — white, editorial, no decorative bars */}
      <div
        ref={dialogRef}
        className="relative w-full sm:max-w-sm"
        style={{
          background: "#FFFFFF",
          borderTop: "1px solid rgba(26,26,24,0.08)",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Close button — minimal, top right */}
        <button
          onClick={handleClose}
          className="absolute top-5 right-5 hover:opacity-40 transition-opacity"
          aria-label="Close"
        >
          <X size={14} color="#1A1A18" strokeWidth={1.5} />
        </button>

        <div className="px-10 py-12">
          {!submitted ? (
            <>
              {/* Section label */}
              <p
                className="text-[9px] tracking-[0.2em] uppercase mb-6"
                style={{ color: "rgba(26,26,24,0.4)", fontFamily: "'DM Sans', sans-serif" }}
              >
                The Inner Circle
              </p>

              {/* Headline — large Cormorant serif */}
              <h3
                id="exit-intent-title"
                style={{
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: "28px",
                  fontWeight: 300,
                  lineHeight: 1.2,
                  color: "#1A1A18",
                  marginBottom: "12px",
                }}
              >
                Protocol updates.<br />
                <em>Before anyone else.</em>
              </h3>

              {/* Thin rule */}
              <div style={{ width: "32px", height: "1px", background: "rgba(26,26,24,0.2)", margin: "20px 0" }} />

              {/* Body copy */}
              <p
                className="text-sm leading-relaxed mb-8"
                style={{ color: "rgba(26,26,24,0.55)", fontFamily: "'DM Sans', sans-serif" }}
              >
                Ingredient deep-dives, formulation notes, and member-only access.
                No noise.
              </p>

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(""); }}
                    placeholder="your@email.com"
                    className="w-full px-0 py-3 text-sm outline-none transition-all"
                    style={{
                      background: "transparent",
                      color: "#1A1A18",
                      border: "none",
                      borderBottom: error
                        ? "1px solid #C0392B"
                        : "1px solid rgba(26,26,24,0.25)",
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                    autoFocus
                  />
                  {error && (
                    <p className="text-xs mt-1.5" style={{ color: "#C0392B", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 text-[11px] font-medium tracking-widest uppercase transition-opacity mt-4"
                  style={{
                    background: "#1A1A18",
                    color: "#FAFAF8",
                    fontFamily: "'DM Sans', sans-serif",
                    opacity: loading ? 0.5 : 1,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Subscribing…" : "Join the Circle"}
                </button>
              </form>

              <p
                className="text-[10px] text-center mt-5"
                style={{ color: "rgba(26,26,24,0.3)", fontFamily: "'DM Sans', sans-serif" }}
              >
                No spam. Unsubscribe anytime.{" "}
                <a href="/privacy" style={{ color: "rgba(26,26,24,0.45)" }}>Privacy Policy</a>.
              </p>
            </>
          ) : (
            /* Success state */
            <div className="text-center py-4">
              <div
                className="w-10 h-10 flex items-center justify-center mx-auto mb-6"
                style={{ border: "1px solid rgba(26,26,24,0.15)" }}
              >
                <Check size={16} color="#1A1A18" strokeWidth={1.5} />
              </div>
              <h3
                style={{
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: "24px",
                  fontWeight: 300,
                  color: "#1A1A18",
                  marginBottom: "10px",
                }}
              >
                You're in.
              </h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "rgba(26,26,24,0.5)", fontFamily: "'DM Sans', sans-serif" }}
              >
                Watch for your first protocol note at{" "}
                <strong style={{ color: "#1A1A18" }}>{email}</strong>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
