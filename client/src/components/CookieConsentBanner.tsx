/**
 * CookieConsentBanner
 *
 * Displayed on first visit (or when policy version changes) at the bottom of
 * every page. Provides Accept All, Reject Non-Essential, and Manage Preferences
 * options. Uses the existing consent.ts store and broadcasts `reni:consent` so
 * analytics/marketing scripts react immediately.
 *
 * Australian Privacy Act 1988 + GDPR-aligned: explicit opt-in for non-essential
 * categories, persistent choice stored in localStorage with policy version.
 *
 * Accessibility: focus trap, Escape key to reject-all, aria-modal, aria-labelledby.
 */
import { useState, useEffect, useRef } from "react";
import { hasDecided, setConsent } from "@/lib/consent";
import { Link } from "wouter";

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(() => !hasDecided());
  const [showManage, setShowManage] = useState(false);
  const [prefs, setPrefs] = useState({ analytics: false, marketing: false, personalisation: false, journeys: false });
  const bannerRef = useRef<HTMLDivElement>(null);
  const firstFocusRef = useRef<HTMLButtonElement>(null);

  // Focus the first focusable element when banner appears
  useEffect(() => {
    if (visible && firstFocusRef.current) {
      firstFocusRef.current.focus();
    }
  }, [visible]);

  // Escape key → reject all (dismiss)
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        rejectAll();
        return;
      }
      // Focus trap
      if (e.key !== "Tab" || !bannerRef.current) return;
      const focusable = Array.from(
        bannerRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter(el => !el.hasAttribute("disabled"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [visible, showManage]);

  if (!visible) return null;

  const acceptAll = () => {
    setConsent({ analytics: true, marketing: true, personalisation: true, journeys: true }, "banner_accept_all");
    setVisible(false);
  };

  const rejectAll = () => {
    setConsent({ analytics: false, marketing: false, personalisation: false }, "banner_reject_all");
    setVisible(false);
  };

  const savePrefs = () => {
    setConsent(prefs, "banner_manage");
    setVisible(false);
  };

  return (
    <div
      ref={bannerRef}
      data-customer-overlay="consent"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-consent-title"
      className="fixed bottom-[72px] md:bottom-0 left-0 right-0 z-[60]"
      style={{ background: "#2D2C2C", borderTop: "1px solid rgba(234,234,223,0.12)" }}
    >
      <div className="container py-3 sm:py-5">
        {!showManage ? (
          <div className="max-w-3xl mx-auto sm:max-w-none flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-8">
            <div className="flex-1">
              <p id="cookie-consent-title" className="text-[11px] sm:text-xs leading-relaxed" style={{ color: "rgba(234,234,223,0.7)" }}>
                Essential cookies keep the site working. Optional analytics, session research and AI analysis, marketing and personalisation stay off unless you choose them.{" "}
                <Link href="/privacy" className="underline" style={{ color: "rgba(234,234,223,0.55)" }}>
                  Privacy Policy
                </Link>
              </p>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3 flex-shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setShowManage(true)}
                className="col-span-2 sm:col-auto text-left sm:text-center text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-70 py-1"
                style={{ color: "rgba(234,234,223,0.45)" }}
              >
                Manage preferences
              </button>
              <button
                type="button"
                onClick={rejectAll}
                className="px-3 sm:px-4 py-2 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{ border: "1px solid rgba(234,234,223,0.25)", color: "rgba(234,234,223,0.65)" }}
              >
                Reject optional
              </button>
              <button
                ref={firstFocusRef}
                type="button"
                onClick={acceptAll}
                className="px-3 sm:px-5 py-2 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{ background: "#5F6D35", color: "#F8F9F8" }}
              >
                Accept All
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto sm:max-w-none max-h-[72dvh] overflow-y-auto">
            <p id="cookie-consent-title" className="text-xs font-semibold mb-3" style={{ color: "#EAEADF" }}>Manage cookie preferences</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              {/* Essential — always on */}
              <div className="flex items-start gap-3">
                <div
                  className="w-9 h-5 rounded-full flex-shrink-0 mt-0.5 flex items-center justify-end pr-0.5"
                  style={{ background: "#6B7A3E" }}
                >
                  <div className="w-4 h-4 rounded-full" style={{ background: "#EAEADF" }} />
                </div>
                <div>
                  <p className="text-xs font-semibold" style={{ color: "#EAEADF" }}>Essential</p>
                  <p className="text-[10px] mt-0.5 leading-snug" style={{ color: "rgba(234,234,223,0.45)" }}>
                    Required for the site to function. Cannot be disabled.
                  </p>
                </div>
              </div>

              {[
                { key: "journeys" as const, label: "Session research and AI analysis", desc: "Optional pseudonymous timelines of pages, visible time, scrolling and selected clicks. Staff can review individual sessions and ask our business AI provider to interpret a minimised timeline. Same-browser returns may be linked for 30 days. No form values, raw searches, health answers, account pages or recordings." },
                { key: "analytics" as const, label: "Analytics", desc: "Help us improve the store using first-party, pseudonymous browsing, conversion and optional feedback. Grouped figures may be interpreted by our private business AI provider. No raw searches or quiz answers are recorded." },
                { key: "marketing" as const, label: "Marketing", desc: "Used to deliver relevant ads and track campaign performance." },
                { key: "personalisation" as const, label: "Personalisation", desc: "Remember your preferences and personalise your experience." },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-start gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs[key]}
                    onClick={() => setPrefs(p => ({ ...p, [key]: !p[key] }))}
                    className="w-9 h-5 rounded-full flex-shrink-0 mt-0.5 flex items-center transition-colors duration-200"
                    style={{
                      background: prefs[key] ? "#6B7A3E" : "rgba(234,234,223,0.15)",
                      justifyContent: prefs[key] ? "flex-end" : "flex-start",
                      paddingLeft: prefs[key] ? 0 : "2px",
                      paddingRight: prefs[key] ? "2px" : 0,
                    }}
                    aria-label={`Toggle ${label} cookies`}
                  >
                    <div className="w-4 h-4 rounded-full" style={{ background: "#EAEADF" }} />
                  </button>
                  <div>
                    <p className="text-xs font-semibold" style={{ color: "#EAEADF" }}>{label}</p>
                    <p className="text-[10px] mt-0.5 leading-snug" style={{ color: "rgba(234,234,223,0.45)" }}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setShowManage(false)}
                className="col-span-2 sm:col-auto text-left sm:text-center text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-70 py-1"
                style={{ color: "rgba(234,234,223,0.45)" }}
              >
                Back to choices
              </button>
              <button
                type="button"
                onClick={rejectAll}
                className="px-3 sm:px-4 py-2 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{ border: "1px solid rgba(234,234,223,0.25)", color: "rgba(234,234,223,0.65)" }}
              >
                Reject optional
              </button>
              <button
                ref={firstFocusRef}
                type="button"
                onClick={savePrefs}
                className="px-3 sm:px-5 py-2 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{ background: "#5F6D35", color: "#F8F9F8" }}
              >
                Save preferences
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
