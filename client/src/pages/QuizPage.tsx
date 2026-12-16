import { track } from "@/lib/track";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight, ArrowLeft, Check, ShoppingBag, Mail } from "lucide-react";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import { toast } from "sonner";
import { getRoutineFinderPlan } from "@shared/routineFinder";

const questions = [
  {
    id: "concern",
    question: "What is your primary skin concern?",
    subtitle: "Choose the one that matters most to you right now.",
    options: [
      { value: "expression", label: "Expression lines and wrinkles" },
      { value: "firmness", label: "Loss of firmness and elasticity" },
      { value: "stress", label: "Dullness, stress, and fatigue" },
      { value: "barrier", label: "Dryness and compromised barrier" },
    ],
  },
  {
    id: "secondary",
    question: "What is your secondary concern?",
    subtitle: "We will suggest a cosmetic routine based on both.",
    options: [
      { value: "expression", label: "Expression lines and wrinkles" },
      { value: "firmness", label: "Loss of firmness and elasticity" },
      { value: "stress", label: "Dullness, stress, and fatigue" },
      { value: "barrier", label: "Dryness and compromised barrier" },
    ],
  },
  {
    id: "routine",
    question: "How would you describe your current routine?",
    subtitle: "We will match the protocol complexity to your lifestyle.",
    options: [
      { value: "minimal", label: "Minimal - 1 to 2 steps" },
      { value: "moderate", label: "Moderate - 3 to 4 steps" },
      { value: "full", label: "Full protocol - 5 or more steps" },
      { value: "building", label: "Building from scratch" },
    ],
  },
];

const PRODUCT_REASON: Record<string, string> = {
  "neurovectrix-core": "A focused AM and PM topical step for the cosmetic appearance of expression lines.",
  "receptorlift": "A daily serum for customers seeking a firmer-looking, more supported appearance.",
  "stressdefense": "An evening cosmetic serum for a considered PM routine and a rested-looking complexion.",
  "dermashield": "The moisturising final step in the AM and PM routine for the appearance of comfortable, well-conditioned skin.",
};

export default function QuizPage() {
  useSEO({
    title: "Find Your Protocol | Cosmetic Routine Finder",
    description: "Answer a few questions to receive a cosmetic-routine starting point and clear product-layering guidance.",
    url: "/quiz",
  });

  // P0-07: Persist quiz progress to sessionStorage so browser refresh doesn't lose answers
  const [step, setStep] = useState<number>(() => {
    try {
      const savedStep = parseInt(sessionStorage.getItem("reni_quiz_step") ?? "0", 10);
      return Number.isInteger(savedStep) && savedStep >= 0 && savedStep < questions.length ? savedStep : 0;
    } catch { return 0; }
  });
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    try { return JSON.parse(sessionStorage.getItem("reni_quiz_answers") ?? "{}"); } catch { return {}; }
  });
  const [showResults, setShowResults] = useState<boolean>(() => {
    try { return sessionStorage.getItem("reni_quiz_results") === "1"; } catch { return false; }
  });
  const [showEmailGate, setShowEmailGate] = useState<boolean>(false);
  const [email, setEmail] = useState("");
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [addedSlug, setAddedSlug] = useState<string | null>(null);

  // Sync state to sessionStorage on every change
  useEffect(() => {
    try { sessionStorage.setItem("reni_quiz_step", String(step)); } catch {}
  }, [step]);
  useEffect(() => {
    try { sessionStorage.setItem("reni_quiz_answers", JSON.stringify(answers)); } catch {}
  }, [answers]);
  useEffect(() => {
    try { sessionStorage.setItem("reni_quiz_results", showResults ? "1" : ""); } catch {}
  }, [showResults]);

  const { products: catalogueProducts } = useStorefrontProducts();
  // R-12: match the product page. Fallback records (catalogue not confirmed by the
  // server) are shown for browsing but cannot be added from the Routine Finder.
  const products = catalogueProducts.map(p => ({ ...p, available: p.available && p.availabilityConfirmed !== false }));
  const { addItem, isInCart } = useCart();
  const sendQuizProtocolMutation = trpc.subscribers.sendQuizProtocol.useMutation();
  const saveQuizResultMutation = trpc.customerAuth.saveQuizResult.useMutation();
  const { customer } = useCustomerAuth();

  const current = questions[step];
  const selected = answers[current?.id];
  const progress = ((step + 1) / questions.length) * 100;

  const handleSelect = (value: string) => {
    setAnswers(prev => ({ ...prev, [current.id]: value }));
  };

  const handleNext = () => {
    if (!selected) return;
    if (step === 0) void track("quiz_start");
    if (step < questions.length - 1) {
      setStep(s => s + 1);
    } else {
      void track("quiz_complete");
      // Show email gate before revealing results (unless already submitted)
      if (!emailSubmitted) {
        setShowEmailGate(true);
      } else {
        setShowResults(true);
      }
      // If the customer is signed in, persist the protocol result to their account.
      if (customer) {
        const slugs = getRoutineFinderPlan({ ...answers, [current.id]: selected }).recommendedSlugs;
        saveQuizResultMutation.mutate({ slugs });
      }
    }
  };

  const handleBack = () => {
    if (step > 0) setStep(s => s - 1);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    try {
      const slugs = getRoutineFinderPlan(answers).recommendedSlugs;
      const protocolProducts = slugs.map(slug => ({
        name: products.find(p => p.slug === slug)?.name ?? slug,
        slug,
        reason: PRODUCT_REASON[slug] ?? "",
      }));
      const result = await sendQuizProtocolMutation.mutateAsync({
        email,
        products: protocolProducts,
        origin: window.location.origin,
      });
      setEmailSubmitted(true);
      setEmailError("");
      // Say the email was sent only when the server confirms it was accepted for delivery.
      if (result?.sent) {
        toast.success("Routine sent", {
          description: "A copy of the routine you selected has been emailed to you.",
        });
      } else {
        toast("Your routine is shown below", {
          description: "We could not send the email just now. Your selected routine is still shown on this page.",
        });
      }
      // If coming from the email gate, reveal results after submission
      if (showEmailGate) {
        setShowEmailGate(false);
        setShowResults(true);
      }
    } catch {
      setEmailError("Something went wrong. Please try again.");
      toast.error("Could not send protocol", { description: "Please wait a moment and try again." });
    }
  };

  const handleAddToCart = (slug: string) => {
    const p = products.find(x => x.slug === slug);
    if (!p || !p.available) return;
    addItem({
      id: p.id,
      name: p.name,
      price: p.price,
      priceNum: p.priceNum,
      image: p.image,
      size: p.size,
      slug: p.slug,
    });
    setAddedSlug(slug);
    setTimeout(() => setAddedSlug(null), 2000);
  };

  const routinePlan = showResults ? getRoutineFinderPlan(answers) : null;
  const recommendedSlugs = routinePlan?.recommendedSlugs ?? [];
  const recommendedProducts = recommendedSlugs
    .map(slug => products.find(p => p.slug === slug))
    .filter(Boolean) as typeof products;
  const optionalProducts = (routinePlan?.optionalSlugs ?? [])
    .map(slug => products.find(p => p.slug === slug))
    .filter(Boolean) as typeof products;

  const [allAdded, setAllAdded] = useState(false);
  const allInCart = recommendedProducts.length > 0 && recommendedProducts.every(p => !p.available || isInCart(p.id));
  const handleAddAllToCart = () => {
    const available = recommendedProducts.filter(p => p.available && !isInCart(p.id));
    if (available.length === 0) return;
    available.forEach(p => addItem({
      id: p.id,
      name: p.name,
      price: p.price,
      priceNum: p.priceNum,
      image: p.image,
      size: p.size,
      slug: p.slug,
    }));
    setAllAdded(true);
    setTimeout(() => setAllAdded(false), 3000);
  };

  return (
    <PageErrorBoundary pageName="Quiz">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        {/* Minimal quiz header -- no escape routes during the diagnostic flow */}
        <header
          data-site-navigation
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-10"
          style={{ height: 96, background: "rgba(250,250,247,0.96)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(45,44,44,0.07)" }}
          >
            <a href="/" aria-label="Reni Cosmetics">
              <span className="atelier-wordmark">RENI<small>COSMETICS</small></span>
            </a>
          <a
            href="/shop"
            className="text-[10px] tracking-[0.14em] uppercase font-medium transition-opacity hover:opacity-60"
            style={{ color: "rgba(45,44,44,0.45)" }}
          >
            Exit
          </a>
        </header>

        <main id="main-content" tabIndex={-1}>
        {showEmailGate && !showResults ? (
          /* Email gate — shown after final question, before results are revealed */
          <div className="container pt-28 pb-20 max-w-lg" style={{ animation: "fadeSlideIn 280ms ease both" }}>
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="reni-divider" />
                <span className="reni-tag">Almost There</span>
              </div>
              <h1
                className="font-display font-light mb-3"
                style={{ fontSize: "clamp(1.6rem, 4vw, 2.4rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
              >
                Your protocol is ready.
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.55)" }}>
                Enter your email to receive the routine summary, application order and the product information shown here.
              </p>
            </div>
            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3 mb-4">
              <label className="sr-only" htmlFor="quiz-email-gate">Email address for your protocol summary</label>
              <input
                id="quiz-email-gate"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                autoComplete="email"
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "quiz-email-gate-error" : undefined}
                autoFocus
                className="w-full px-4 py-3.5 text-sm outline-none"
                style={{
                  background: "#FFFFFF",
                  border: "1px solid rgba(45,44,44,0.18)",
                  color: "#2D2C2C",
                }}
              />
              {emailError && (
                <p id="quiz-email-gate-error" role="alert" className="text-xs" style={{ color: "#C0392B" }}>{emailError}</p>
              )}
              <button
                type="submit"
                disabled={sendQuizProtocolMutation.isPending}
                className="flex items-center justify-center gap-2 px-8 py-4 text-[11px] tracking-[0.16em] uppercase font-semibold transition-opacity hover:opacity-80 disabled:opacity-50"
                style={{ background: "#2D2C2C", color: "#EAEADF" }}
              >
                {sendQuizProtocolMutation.isPending ? "Sending..." : "Reveal My Protocol"}
                <ArrowRight size={13} />
              </button>
            </form>
            <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.55)" }}>
              We use your email only to send the summary you request. This does not subscribe you to marketing.
            </p>
            <button
              onClick={() => { setShowEmailGate(false); setShowResults(true); }}
              className="text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60 w-full text-center"
              style={{ color: "rgba(45,44,44,0.35)" }}
            >
              Skip
            </button>
          </div>
        ) : !showResults ? (
          <div className="container pt-28 pb-20 max-w-2xl">
            {/* Progress */}
            <div className="mb-10">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] tracking-widest uppercase font-medium" style={{ color: "rgba(45,44,44,0.6)" }}>
                  Question {step + 1} of {questions.length}
                </span>
                <span className="text-[10px] tracking-widest uppercase font-medium" style={{ color: "rgba(45,44,44,0.6)" }}>
                  {Math.round(progress)}% complete
                </span>
              </div>
              <div className="h-px w-full" style={{ background: "#D4DCDD" }}>
                <div
                  className="h-px transition-all duration-500"
                  style={{ width: `${progress}%`, background: "#596B70" }}
                />
              </div>
            </div>

            {/* Question */}
            <div className="mb-10" key={step} style={{ animation: "fadeSlideIn 220ms ease both" }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="reni-divider" />
                <span className="reni-tag">Routine Finder</span>
              </div>
              <h1
                className="font-display font-light mb-3"
                style={{ fontSize: "clamp(1.6rem, 4vw, 2.4rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
              >
                {current.question}
              </h1>
              <p className="text-sm" style={{ color: "rgba(45,44,44,0.5)" }}>
                {current.subtitle}
              </p>
            </div>

            {/* Options */}
            <div className="space-y-3 mb-10">
              {current.options.map((opt, optionIndex) => (
                <button
                  key={opt.value}
                  onClick={() => handleSelect(opt.value)}
                  className="atelier-quiz-option w-full flex items-center gap-5 p-5 text-left transition-all duration-200"
                  style={{
                    background: selected === opt.value ? "#1C2225" : "#FFFFFF",
                    border: `1px solid ${selected === opt.value ? "#1C2225" : "#D4DCDD"}`,
                    color: selected === opt.value ? "#FFFFFF" : "#202426",
                  }}
                >
                  <span
                    className="atelier-quiz-option-index flex-shrink-0 w-8 text-center"
                    style={{ opacity: selected === opt.value ? 1 : 0.7 }}
                  >
                    {String(optionIndex + 1).padStart(2, "0")}
                  </span>
                  <span className="text-sm font-medium">{opt.label}</span>
                  {selected === opt.value && (
                    <Check size={14} className="ml-auto flex-shrink-0" style={{ color: "#EAEADF" }} />
                  )}
                </button>
              ))}
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <button
                onClick={handleBack}
                disabled={step === 0}
                className="flex items-center gap-2 text-xs tracking-widest uppercase font-medium transition-opacity hover:opacity-60 disabled:opacity-20"
                style={{ color: "#2D2C2C" }}
              >
                <ArrowLeft size={13} />
                Back
              </button>
              <button
                onClick={handleNext}
                disabled={!selected}
                className="flex items-center gap-3 px-8 py-3.5 text-[11px] tracking-[0.16em] uppercase font-semibold transition-opacity hover:opacity-80 disabled:opacity-30"
                style={{ background: "#2D2C2C", color: "#EAEADF" }}
              >
                {step === questions.length - 1 ? "See My Protocol" : "Continue"}
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        ) : (
          /* Results */
          <div className="container pt-28 pb-20 max-w-3xl" style={{ animation: "fadeSlideIn 280ms ease both" }}>
            <div className="mb-12">
              <div className="flex items-center gap-3 mb-4">
                <div className="reni-divider" />
                <span className="reni-tag">Your Protocol</span>
              </div>
              <h1
                className="font-display font-light mb-3"
                style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
              >
                Your cosmetic routine.
              </h1>
              <p className="text-sm max-w-xl leading-relaxed" style={{ color: "rgba(45,44,44,0.55)" }}>
                Based on your answers, these products may be relevant to the routine preferences you selected.
                Review the current ingredient-information status and use guidance for each product before deciding.
              </p>
              {routinePlan && (
                <p data-routine-finder-rationale className="text-xs max-w-xl leading-relaxed mt-4" style={{ color: "rgba(45,44,44,0.6)" }}>
                  {routinePlan.rationale}
                </p>
              )}
            </div>

            {/* Recommended products */}
            {recommendedProducts.length > 0 && (() => {
              const [primary, ...rest] = recommendedProducts;
              return (
                <div className="mb-12">

                  {/* Primary product - Start here hero card */}
                  <div className="mb-3">
                    <div
                      className="text-[9px] font-semibold tracking-[0.18em] uppercase mb-2"
                      style={{ color: "#6B7A3E" }}
                    >
                      Start here
                    </div>
                    <div
                      className="flex flex-col sm:flex-row gap-6 p-6"
                      style={{
                        background: "#2D2C2C",
                        border: "1px solid #2D2C2C",
                      }}
                    >
                      <div className="flex-shrink-0">
                        <img
                          src={primary.image}
                          alt={primary.name}
                          className="w-28 h-28 object-contain"
                          style={{ background: "rgba(234,234,223,0.08)", padding: "0.75rem" }}
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <div
                              className="text-[9px] font-medium tracking-wider uppercase mb-1"
                              style={{ color: "rgba(234,234,223,0.45)" }}
                            >
                              Step 01 · {primary.pathway}
                            </div>
                            <h3
                              className="font-display text-xl font-medium"
                              style={{ color: "#EAEADF" }}
                            >
                              {primary.name}
                            </h3>
                            <p className="text-xs mt-0.5" style={{ color: "rgba(234,234,223,0.45)" }}>
                              {primary.tagline}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="font-display text-base font-semibold" style={{ color: "#EAEADF" }}>
                              {primary.price}
                            </div>
                            <div className="text-[10px]" style={{ color: "rgba(234,234,223,0.35)" }}>
                              {primary.size}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed mb-4" style={{ color: "rgba(234,234,223,0.55)" }}>
                          {PRODUCT_REASON[primary.slug] ?? primary.description.slice(0, 140) + "…"}
                        </p>
                        <div className="flex items-center gap-3">
                          {primary.available ? (
                            <button
                              onClick={() => handleAddToCart(primary.slug)}
                              className="flex items-center gap-2 px-5 py-2.5 text-[11px] tracking-widest uppercase font-medium transition-all duration-200"
                              style={{
                                background: addedSlug === primary.slug ? "#6B7A3E" : "#EAEADF",
                                color: "#2D2C2C",
                              }}
                            >
                              <ShoppingBag size={12} />
                              {addedSlug === primary.slug
                                ? "Added to Cart"
                                : isInCart(primary.id)
                                ? "Add Another"
                                : "Add to Cart"}
                            </button>
                          ) : (
                            <span
                              className="text-[11px] tracking-widest uppercase font-medium px-5 py-2.5"
                              style={{ background: "rgba(234,234,223,0.08)", color: "rgba(234,234,223,0.35)" }}
                            >
                              Coming Phase 2
                            </span>
                          )}
                          <Link
                            href={`/products/${primary.slug}`}
                            className="text-[11px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60"
                            style={{ color: "rgba(234,234,223,0.45)" }}
                          >
                            View Product
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Remaining products - Complete your protocol */}
                  {rest.length > 0 && (
                    <div>
                      <div
                        className="text-[9px] font-semibold tracking-[0.18em] uppercase mt-8 mb-3"
                        style={{ color: "rgba(45,44,44,0.6)" }}
                      >
                        Complete your protocol
                      </div>
                      <div className="space-y-4">
                        {rest.map((product, i) => (
                          <div
                            key={product.slug}
                            className="flex flex-col sm:flex-row gap-6 p-6"
                            style={{ background: "#FFFFFF", border: "1px solid rgba(45,44,44,0.1)" }}
                          >
                            <div className="flex-shrink-0">
                              <img
                                src={product.image}
                                alt={product.name}
                                className="w-20 h-20 object-contain"
                                style={{ background: "#F2F2EC", padding: "0.75rem" }}
                              />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-start justify-between gap-4 mb-2">
                                <div>
                                  <div
                                    className="text-[9px] font-medium tracking-wider uppercase mb-1"
                                    style={{ color: "#6B7A3E" }}
                                  >
                                    Step {String(i + 2).padStart(2, "0")} · {product.pathway}
                                  </div>
                                  <h3
                                    className="font-display text-base font-medium"
                                    style={{ color: "#2D2C2C" }}
                                  >
                                    {product.name}
                                  </h3>
                                  <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.5)" }}>
                                    {product.tagline}
                                  </p>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <div className="font-display text-sm font-semibold" style={{ color: "#2D2C2C" }}>
                                    {product.price}
                                  </div>
                                  <div className="text-[10px]" style={{ color: "rgba(45,44,44,0.6)" }}>
                                    {product.size}
                                  </div>
                                </div>
                              </div>
                              <p className="text-xs leading-relaxed mb-4" style={{ color: "rgba(45,44,44,0.6)" }}>
                                {PRODUCT_REASON[product.slug] ?? product.description.slice(0, 140) + "…"}
                              </p>
                              <div className="flex items-center gap-3">
                                {product.available ? (
                                  <button
                                    onClick={() => handleAddToCart(product.slug)}
                                    className="flex items-center gap-2 px-5 py-2.5 text-[11px] tracking-widest uppercase font-medium transition-all duration-200"
                                    style={{
                                      background: addedSlug === product.slug ? "#6B7A3E" : "#2D2C2C",
                                      color: "#EAEADF",
                                    }}
                                  >
                                    <ShoppingBag size={12} />
                                    {addedSlug === product.slug
                                      ? "Added to Cart"
                                      : isInCart(product.id)
                                      ? "Add Another"
                                      : "Add to Cart"}
                                  </button>
                                ) : (
                                  <span
                                    className="text-[11px] tracking-widest uppercase font-medium px-5 py-2.5"
                                    style={{ background: "#EAEADF", color: "rgba(45,44,44,0.5)" }}
                                  >
                                    Coming Phase 2
                                  </span>
                                )}
                                <Link
                                  href={`/products/${product.slug}`}
                                  className="text-[11px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60"
                                  style={{ color: "rgba(45,44,44,0.5)" }}
                                >
                                  View Product
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommended routine CTA */}
                  {recommendedProducts.length > 1 && (
                    <div
                      className="mt-8 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                      style={{ background: "rgba(107,122,62,0.06)", border: "1px solid rgba(107,122,62,0.2)" }}
                    >
                      <div>
                        <div
                          className="text-[9px] font-semibold tracking-[0.18em] uppercase mb-1"
                          style={{ color: "#6B7A3E" }}
                        >
                          Recommended routine
                        </div>
                        <p className="text-sm font-medium" style={{ color: "#2D2C2C" }}>
                          Add these {recommendedProducts.length} recommended steps to cart
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.5)" }}>
                          {recommendedProducts.filter(p => p.available).length} product{recommendedProducts.filter(p => p.available).length !== 1 ? "s" : ""} ·{" "}
                          {recommendedProducts.filter(p => p.available).reduce((s, p) => s + p.priceNum, 0).toLocaleString("en-AU", { style: "currency", currency: "AUD" })} total
                        </p>
                      </div>
                      <button
                        onClick={handleAddAllToCart}
                        disabled={allInCart}
                        className="flex items-center gap-2 px-6 py-3 text-[11px] tracking-widest uppercase font-semibold transition-all duration-200 flex-shrink-0"
                        style={{
                          background: allAdded ? "#6B7A3E" : allInCart ? "rgba(45,44,44,0.1)" : "#2D2C2C",
                          color: allInCart ? "rgba(45,44,44,0.6)" : "#EAEADF",
                        }}
                      >
                        <ShoppingBag size={12} />
                        {allAdded ? "Recommended steps added ✓" : allInCart ? "All in Bag" : "Add Recommended Steps"}
                      </button>
                    </div>
                  )}

                </div>
              );
            })()}

            {optionalProducts.length > 0 && (
              <section className="mb-12 p-6" style={{ background: "#FFFFFF", border: "1px solid rgba(45,44,44,0.1)" }}>
                <p className="text-[9px] tracking-[0.18em] uppercase font-medium mb-2" style={{ color: "rgba(45,44,44,0.55)" }}>
                  Optional additions
                </p>
                <p className="text-xs leading-relaxed mb-4" style={{ color: "rgba(45,44,44,0.6)" }}>
                  These relate to another cosmetic concern you selected. They are not required for the starting routine.
                </p>
                <div className="flex flex-wrap gap-3">
                  {optionalProducts.map(product => (
                    <Link
                      key={product.slug}
                      href={`/products/${product.slug}`}
                      className="inline-flex items-center gap-2 px-3 py-2 text-[10px] tracking-widest uppercase transition-opacity hover:opacity-60"
                      style={{ border: "1px solid rgba(45,44,44,0.18)", color: "#2D2C2C" }}
                    >
                      {product.name} <ArrowRight size={12} />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Email capture */}
            <div className="p-8 mb-10" style={{ background: "#2D2C2C" }}>
              {!emailSubmitted ? (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <Mail size={14} style={{ color: "rgba(234,234,223,0.5)" }} />
                    <span
                      className="text-[10px] tracking-widest uppercase font-medium"
                      style={{ color: "rgba(234,234,223,0.45)" }}
                    >
                      Save Your Protocol
                    </span>
                  </div>
                  <h3
                    className="font-display font-light mb-2"
                    style={{ fontSize: "1.3rem", color: "#EAEADF" }}
                  >
                    Receive your protocol by email.
                  </h3>
                  <p
                    className="text-xs leading-relaxed mb-5"
                    style={{ color: "rgba(234,234,223,0.45)" }}
                  >
                    We will use your email only to send the routine summary, application order and product information you request.
                    This does not subscribe you to marketing.
                  </p>
                  <form onSubmit={handleEmailSubmit} className="flex flex-col sm:flex-row gap-3">
                    <label className="sr-only" htmlFor="quiz-protocol-email">Email address for your protocol summary</label>
                    <input
                      id="quiz-protocol-email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      autoComplete="email"
                      aria-invalid={!!emailError}
                      aria-describedby={emailError ? "quiz-protocol-email-error" : undefined}
                      className="flex-1 px-4 py-3 text-sm outline-none"
                      style={{
                        background: "rgba(234,234,223,0.08)",
                        border: "1px solid rgba(234,234,223,0.18)",
                        color: "#EAEADF",
                      }}
                    />
                    <button
                      type="submit"
                      disabled={sendQuizProtocolMutation.isPending}
                      className="flex items-center justify-center gap-2 px-6 py-3 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80 disabled:opacity-50 flex-shrink-0"
                      style={{ background: "#EAEADF", color: "#2D2C2C" }}
                    >
                      {sendQuizProtocolMutation.isPending ? "Sending..." : "Send Protocol"}
                      <ArrowRight size={12} />
                    </button>
                  </form>
                  {emailError && (
                    <p id="quiz-protocol-email-error" role="alert" className="mt-2 text-xs" style={{ color: "rgba(234,234,223,0.5)" }}>
                      {emailError}
                    </p>
                  )}
                </>
              ) : (
                <div className="text-center py-4">
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <Check size={16} style={{ color: "#6B7A3E" }} />
                    <span className="text-sm font-medium" style={{ color: "#EAEADF" }}>Protocol sent.</span>
                  </div>
                  <p className="text-xs" style={{ color: "rgba(234,234,223,0.45)" }}>
                    Check your inbox. Your protocol summary is on its way.
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-4">
              {/* Primary CTA: Add the selected recommended routine in one click */}
              {!allInCart && (
                <button
                  onClick={handleAddAllToCart}
                  className="flex items-center gap-3 px-8 py-4 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80"
                  style={{ background: "#2D2C2C", color: "#EAEADF" }}
                >
                  <ShoppingBag size={13} />
                  {allAdded ? "Recommended steps added ✓" : recommendedProducts.length === 1 ? "Add Recommended Product" : "Add Recommended Steps"}
                </button>
              )}
              <Link href="/cart">
                <button
                  className="flex items-center gap-3 px-8 py-4 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80"
                  style={{ background: allInCart ? "#2D2C2C" : "transparent", color: allInCart ? "#EAEADF" : "rgba(45,44,44,0.6)", border: allInCart ? "none" : "1px solid rgba(45,44,44,0.2)" }}
                >
                  View Cart
                  <ArrowRight size={13} />
                </button>
              </Link>
              <button
                onClick={() => {
                  setStep(0); setAnswers({}); setShowResults(false); setEmail(""); setEmailSubmitted(false);
                  try { sessionStorage.removeItem("reni_quiz_step"); sessionStorage.removeItem("reni_quiz_answers"); sessionStorage.removeItem("reni_quiz_results"); } catch {}
                }}
                className="text-[11px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60"
                style={{ color: "rgba(45,44,44,0.5)" }}
              >
                Retake Routine Finder
              </button>
              <Link href="/system">
                <button
                  className="text-[11px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60"
                  style={{ color: "rgba(45,44,44,0.5)" }}
                >
                  View Full System
                </button>
              </Link>
            </div>
          </div>
        )}

        </main>

        <style>{`
          @keyframes fadeSlideIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>

      </div>
    </PageErrorBoundary>
  );
}
