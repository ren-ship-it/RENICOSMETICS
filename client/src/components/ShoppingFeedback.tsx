import { useEffect, useState } from "react";
import { getConsent, CONSENT_EVENT } from "@/lib/consent";
import { track } from "@/lib/track";
import {
  FEEDBACK_REASONS,
  OFFER_INTERESTS,
} from "@shared/analytics/safeDimensions";
import { getSessionId } from "@/lib/visitor";
const LABELS: Record<string, string> = {
  price_value: "Understanding the price and value",
  delivery_details: "Clearer delivery costs or timing",
  product_choice: "Help choosing a product",
  product_information: "More product information",
  checkout_problem: "Fixing a checkout problem",
  preferred_product_unavailable: "Having my preferred product in stock",
  nothing_today: "Nothing, I am just browsing",
};
export default function ShoppingFeedback() {
  const [allowed, setAllowed] = useState(() => getConsent().analytics);
  const [offer, setOffer] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [state, setState] = useState<"ready" | "sending" | "done" | "failed">(
    "ready"
  );
  useEffect(() => {
    const update = () => setAllowed(getConsent().analytics);
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, []);
  useEffect(() => {
    if (!allowed) return;
    try {
      if (sessionStorage.getItem("reni_feedback_" + getSessionId()))
        setState("done");
    } catch {}
  }, [allowed]);
  if (!allowed) return null;
  if (state === "done")
    return (
      <p
        role="status"
        className="mx-auto max-w-xl px-6 py-8 text-center text-sm"
      >
        Thank you. Your feedback helps us improve your shopping experience.
      </p>
    );
  const submit = async () => {
    if (!reason || !confirmed) return;
    setState("sending");
    const accepted = await track("shopping_feedback", {
      metadata: { feedbackReason: reason, offerInterest: offer },
    });
    setState(accepted ? "done" : "failed");
    if (accepted)
      try {
        sessionStorage.setItem("reni_feedback_" + getSessionId(), "1");
      } catch {}
  };
  return (
    <section
      className="mx-auto max-w-xl px-6 py-10 text-[#2D2C2C]"
      aria-labelledby="feedback-title"
    >
      <h2 id="feedback-title" className="text-2xl mb-3">
        Help us make shopping better.
      </h2>
      <p className="text-sm mb-4">
        Optional: what would make your visit easier today?
      </p>
      <label htmlFor="shopping-feedback" className="sr-only">
        Shopping feedback
      </label>
      <select
        id="shopping-feedback"
        value={reason}
        onChange={e => setReason(e.target.value)}
        className="w-full border border-[#2D2C2C]/30 p-3 bg-transparent"
      >
        <option value="">Choose an answer</option>
        {FEEDBACK_REASONS.map(r => (
          <option key={r} value={r}>
            {LABELS[r]}
          </option>
        ))}
      </select>
      <label className="block text-sm mt-4" htmlFor="offer-interest">
        Anything you would like us to explore? (optional)
      </label>
      <select
        id="offer-interest"
        value={offer}
        onChange={e => setOffer(e.target.value)}
        className="w-full border border-[#2D2C2C]/30 p-3 mt-2 bg-transparent"
      >
        <option value="">Prefer not to answer</option>
        {OFFER_INTERESTS.map(o => (
          <option key={o} value={o}>
            {o.replaceAll("_", " ")}
          </option>
        ))}
      </select>
      <label className="flex gap-3 items-start text-xs leading-relaxed my-4">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={e => setConfirmed(e.target.checked)}
          className="mt-1"
        />
        I agree to submit these answers for shopping and product improvements.
        It is linked to this browsing session, not my contact details. Grouped
        counts may be interpreted by Reni’s private business AI provider. This
        does not subscribe me to marketing.
      </label>
      <button
        onClick={submit}
        disabled={!reason || !confirmed || state === "sending"}
        className="bg-[#2D2C2C] text-white px-5 py-3 text-sm disabled:opacity-40"
      >
        {state === "sending" ? "Sending…" : "Send optional feedback"}
      </button>
      {state === "failed" && (
        <p role="alert" className="text-sm mt-3">
          Your answer could not be saved. You can retry, or continue shopping.
        </p>
      )}
    </section>
  );
}
