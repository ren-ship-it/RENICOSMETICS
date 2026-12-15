/**
 * ProtocolTrackerPage — Protocol Results Tracker for logged-in customers.
 *
 * Allows customers to:
 * - Log weekly check-ins for each product in their protocol
 * - Rate key skin concerns (hydration, firmness, texture, brightness, overall)
 * - Add notes and optionally upload a progress photo
 * - View their full history as a timeline
 * - Optionally consent to sharing results with Reni Cosmetics
 *
 * Requires authentication. Redirects to login if not authenticated.
 */
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { useReniToast } from "@/hooks/useReniToast";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";

const CONCERNS = [
  { key: "hydrationRating", label: "Hydration" },
  { key: "firmnessRating", label: "Firmness" },
  { key: "textureRating", label: "Texture" },
  { key: "brightnessRating", label: "Brightness" },
  { key: "overallRating", label: "Overall" },
] as const;

type ConcernKey = typeof CONCERNS[number]["key"];

const LABEL: React.CSSProperties = {
  fontSize: "9px",
  letterSpacing: "0.2em",
  textTransform: "uppercase" as const,
  color: "rgba(26,26,24,0.4)",
  fontFamily: "'DM Sans', sans-serif",
  display: "block",
  marginBottom: "6px",
};

const INPUT: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  border: "1px solid rgba(26,26,24,0.15)",
  background: "#FFFFFF",
  fontSize: "0.875rem",
  fontFamily: "'DM Sans', sans-serif",
  color: "#1A1A18",
  outline: "none",
};

function RatingInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label style={LABEL}>{label}</label>
      <div className="flex gap-1.5 flex-wrap">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            style={{
              width: 32,
              height: 32,
              fontSize: "11px",
              fontFamily: "'DM Sans', sans-serif",
              fontWeight: value === n ? 600 : 400,
              background: value === n ? "#1A1A18" : "transparent",
              color: value === n ? "#FAFAF8" : "rgba(26,26,24,0.5)",
              border: "1px solid",
              borderColor: value === n ? "#1A1A18" : "rgba(26,26,24,0.15)",
              cursor: "pointer",
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
}

export default function ProtocolTrackerPage() {
  const { isAuthenticated, isLoading: loading } = useCustomerAuth();
  const toast = useReniToast();
  const utils = trpc.useUtils();
  const { products } = useStorefrontProducts();

  useSEO({
    title: "My Routine Check-Ins | Reni Cosmetics",
    description: "Sign in to record personal cosmetic-routine check-ins and view your own history.",
    url: "/my-protocol",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const { data: results = [], isLoading: resultsLoading } = trpc.protocolTracker.myResults.useQuery(
    undefined,
    { enabled: isAuthenticated },
  );

  const addEntry = trpc.protocolTracker.addEntry.useMutation({
    onSuccess: () => {
      toast.success("Check-in saved.");
      utils.protocolTracker.myResults.invalidate();
      setShowForm(false);
      resetForm();
    },
    onError: (err) => toast.error(err.message ?? "Failed to save check-in."),
  });

  const deleteEntry = trpc.protocolTracker.deleteEntry.useMutation({
    onSuccess: () => {
      toast.success("Entry deleted.");
      utils.protocolTracker.myResults.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to delete entry."),
  });

  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [form, setForm] = useState<{
    productSlug: string;
    productName: string;
    weekNumber: number;
    hydrationRating?: number;
    firmnessRating?: number;
    textureRating?: number;
    brightnessRating?: number;
    overallRating?: number;
    notes: string;
    consentToShare: boolean;
    photoUrl?: string;
  }>({
    productSlug: "",
    productName: "",
    weekNumber: 1,
    notes: "",
    consentToShare: false,
  });
  const resetForm = () =>
    setForm({ productSlug: "", productName: "", weekNumber: 1, notes: "", consentToShare: false, photoUrl: undefined });

  const handleProductChange = (slug: string) => {
    const p = products.find((p) => p.slug === slug);
    setForm((f) => ({ ...f, productSlug: slug, productName: p?.name ?? slug }));
  };

  const handleRating = (key: ConcernKey, v: number) => {
    setForm((f) => ({ ...f, [key]: v }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productSlug) { toast.error("Please select a product."); return; }
    addEntry.mutate({
      productSlug: form.productSlug,
      productName: form.productName,
      weekNumber: form.weekNumber,
      hydrationRating: form.hydrationRating,
      firmnessRating: form.firmnessRating,
      textureRating: form.textureRating,
      brightnessRating: form.brightnessRating,
      overallRating: form.overallRating,
      notes: form.notes || undefined,
      consentToShare: form.consentToShare,

    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#FAFAF8" }}>
        <div className="animate-spin" style={{ width: 28, height: 28, border: "2px solid rgba(26,26,24,0.1)", borderTopColor: "#1A1A18", borderRadius: "50%" }} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <PageErrorBoundary pageName="Routine Check-Ins">
        <div className="min-h-screen flex flex-col" style={{ background: "#FAFAF8" }}>
          <Navbar />
        <main id="main-content" tabIndex={-1}>
          <div className="flex-1 flex items-center">
            <section className="container max-w-2xl py-20 md:py-28 text-center">
              <span style={LABEL}>Your Account</span>
              <h1
                className="font-display font-light mt-4"
                style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                Keep your routine notes together.
              </h1>
              <p
                className="mx-auto mt-5 max-w-lg"
                style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.58)", lineHeight: "1.8", fontFamily: "'DM Sans', sans-serif" }}
              >
                Sign in to record personal cosmetic-routine check-ins and view your private history. This area is available only to account holders.
              </p>
              <Link
                href="/account"
                className="inline-flex mt-8 px-6 py-3 text-[11px] font-medium tracking-widest uppercase"
                style={{ background: "#1A1A18", color: "#FAFAF8", fontFamily: "'DM Sans', sans-serif" }}
              >
                Sign In to Your Account
              </Link>
            </section>
          </div>
          </main>
        <Footer />
        </div>
      </PageErrorBoundary>
    );
  }

  return (
    <PageErrorBoundary pageName="Protocol Tracker">
      <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Page header */}
        <section style={{ background: "#FFFFFF", borderBottom: "1px solid rgba(26,26,24,0.07)" }}>
          <div className="container py-12 md:py-16">
            <span style={LABEL}>My Account</span>
            <h1
              className="font-display font-light leading-tight"
              style={{ fontSize: "clamp(1.75rem, 4vw, 3rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
            >
              Protocol Results
            </h1>
            <p
              className="mt-3 max-w-xl"
              style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.55)", lineHeight: "1.75", fontFamily: "'DM Sans', sans-serif" }}
            >
              Track your skin progress week by week. Log a check-in after each week of consistent use to
              build a personal record of how your skin responds to the protocol.
            </p>
          </div>
        </section>

        <section style={{ background: "#FFFFFF" }}>
          <div className="container py-10 md:py-14" style={{ maxWidth: "720px" }}>

            {/* Log check-in button */}
            <div className="flex justify-end mb-8">
              <button
                onClick={() => setShowForm(!showForm)}
                className="flex items-center gap-2 py-2.5 px-5 text-[11px] font-medium tracking-widest uppercase"
                style={{ background: "#1A1A18", color: "#FAFAF8", fontFamily: "'DM Sans', sans-serif", cursor: "pointer" }}
              >
                <Plus size={13} />
                Log Check-In
              </button>
            </div>

            {/* Check-in form */}
            {showForm && (
              <form
                onSubmit={handleSubmit}
                className="mb-10 p-6"
                style={{ background: "#F2F2EE", border: "1px solid rgba(26,26,24,0.08)" }}
              >
                <h2 style={{ fontSize: "1rem", fontWeight: 500, color: "#1A1A18", fontFamily: "'DM Sans', sans-serif", marginBottom: "20px" }}>
                  New Check-In
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                  <div>
                    <label style={LABEL}>Product *</label>
                    <select
                      style={{ ...INPUT, appearance: "none" }}
                      value={form.productSlug}
                      onChange={(e) => handleProductChange(e.target.value)}
                      required
                    >
                      <option value="">Select a product</option>
                      {products.filter(p => p.status === "live").map((p) => (
                        <option key={p.slug} value={p.slug}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={LABEL}>Week Number *</label>
                    <select
                      style={{ ...INPUT, appearance: "none" }}
                      value={form.weekNumber}
                      onChange={(e) => setForm((f) => ({ ...f, weekNumber: Number(e.target.value) }))}
                    >
                      {[1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24].map((w) => (
                        <option key={w} value={w}>Week {w}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Ratings */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                  {CONCERNS.map((c) => (
                    <RatingInput
                      key={c.key}
                      label={c.label}
                      value={form[c.key]}
                      onChange={(v) => handleRating(c.key, v)}
                    />
                  ))}
                </div>

                {/* Notes */}
                <div className="mb-5">
                  <label style={LABEL}>Notes (optional)</label>
                  <textarea
                    style={{ ...INPUT, height: 80, resize: "vertical" }}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="How is your skin feeling this week? Any changes you have noticed?"
                  />
                </div>

                <p className="text-sm mb-5">Progress photo uploads are currently unavailable.</p>

                {/* Consent */}
                <div className="flex items-start gap-3 mb-6">
                  <input
                    type="checkbox"
                    id="consent"
                    checked={form.consentToShare}
                    onChange={(e) => setForm((f) => ({ ...f, consentToShare: e.target.checked }))}
                    style={{ marginTop: 3, flexShrink: 0 }}
                  />
                  <label
                    htmlFor="consent"
                    style={{ fontSize: "0.8125rem", color: "rgba(26,26,24,0.55)", fontFamily: "'DM Sans', sans-serif", lineHeight: "1.6", cursor: "pointer" }}
                  >
                    I consent to Reni Cosmetics using my anonymised results to improve product development
                    and inform future formulations. My name and personal details will never be shared.
                  </label>
                </div>

                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={addEntry.isPending}
                    style={{
                      padding: "10px 24px",
                      fontSize: "11px",
                      fontWeight: 500,
                      letterSpacing: "0.15em",
                      textTransform: "uppercase",
                      background: "#1A1A18",
                      color: "#FAFAF8",
                      fontFamily: "'DM Sans', sans-serif",
                      cursor: "pointer",
                      border: "none",
                      opacity: addEntry.isPending ? 0.6 : 1,
                    }}
                  >
                    {addEntry.isPending ? "Saving..." : "Save Check-In"}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowForm(false); resetForm(); }}
                    style={{
                      padding: "10px 24px",
                      fontSize: "11px",
                      fontWeight: 500,
                      letterSpacing: "0.15em",
                      textTransform: "uppercase",
                      background: "transparent",
                      color: "#1A1A18",
                      fontFamily: "'DM Sans', sans-serif",
                      cursor: "pointer",
                      border: "1px solid rgba(26,26,24,0.2)",
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Results timeline */}
            {resultsLoading ? (
              <div className="flex justify-center py-16">
                <div className="animate-spin" style={{ width: 28, height: 28, border: "2px solid rgba(26,26,24,0.1)", borderTopColor: "#1A1A18", borderRadius: "50%" }} />
              </div>
            ) : results.length === 0 ? (
              <div className="py-16 text-center">
                <p style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.4)", fontFamily: "'DM Sans', sans-serif", marginBottom: 16 }}>
                  No check-ins yet.
                </p>
                <p style={{ fontSize: "0.875rem", color: "rgba(26,26,24,0.35)", fontFamily: "'DM Sans', sans-serif", maxWidth: "36ch", margin: "0 auto", lineHeight: "1.7" }}>
                  Log your first check-in after completing one week of consistent protocol use.
                </p>
              </div>
            ) : (
              <div>
                <span style={{ ...LABEL, marginBottom: "20px" }}>Your Check-In History ({results.length})</span>
                <div className="space-y-3">
                  {results.map((r) => {
                    const isExpanded = expandedId === r.id;
                    const ratings = CONCERNS.filter((c) => r[c.key] != null);
                    const avg = ratings.length
                      ? Math.round(ratings.reduce((s, c) => s + (r[c.key] ?? 0), 0) / ratings.length * 10) / 10
                      : null;

                    return (
                      <div
                        key={r.id}
                        style={{ border: "1px solid rgba(26,26,24,0.08)", background: "#FFFFFF" }}
                      >
                        {/* Row header */}
                        <button
                          className="w-full flex items-center justify-between px-5 py-4"
                          onClick={() => setExpandedId(isExpanded ? null : r.id)}
                          style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                        >
                          <div className="flex items-center gap-6">
                            <div>
                              <p style={{ fontSize: "0.875rem", fontWeight: 500, color: "#1A1A18", fontFamily: "'DM Sans', sans-serif" }}>
                                {r.productName}
                              </p>
                              <p style={{ fontSize: "11px", color: "rgba(26,26,24,0.4)", fontFamily: "'DM Sans', sans-serif" }}>
                                Week {r.weekNumber} &middot; {formatDate(r.createdAt)}
                              </p>
                            </div>
                            {avg !== null && (
                              <div
                                style={{
                                  width: 40,
                                  height: 40,
                                  background: "#1A1A18",
                                  color: "#FAFAF8",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontSize: "13px",
                                  fontWeight: 600,
                                  fontFamily: "'DM Sans', sans-serif",
                                  flexShrink: 0,
                                }}
                              >
                                {avg}
                              </div>
                            )}
                          </div>
                          {isExpanded ? <ChevronUp size={14} color="rgba(26,26,24,0.4)" /> : <ChevronDown size={14} color="rgba(26,26,24,0.4)" />}
                        </button>

                        {/* Expanded detail */}
                        {isExpanded && (
                          <div className="px-5 pb-5" style={{ borderTop: "1px solid rgba(26,26,24,0.06)" }}>
                            {/* Ratings grid */}
                            {ratings.length > 0 && (
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4 mb-4">
                                {ratings.map((c) => (
                                  <div key={c.key}>
                                    <span style={{ ...LABEL, marginBottom: "4px" }}>{c.label}</span>
                                    <p style={{ fontSize: "1.25rem", fontWeight: 600, color: "#1A1A18", fontFamily: "'DM Sans', sans-serif" }}>
                                      {r[c.key]}<span style={{ fontSize: "11px", color: "rgba(26,26,24,0.35)" }}>/10</span>
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Notes */}
                            {r.notes && (
                              <p style={{ fontSize: "0.875rem", color: "rgba(26,26,24,0.6)", fontFamily: "'DM Sans', sans-serif", lineHeight: "1.7", marginBottom: 12 }}>
                                {r.notes}
                              </p>
                            )}

                            {/* Photo */}
                            {r.photoUrl && (
                              <div className="mb-4">
                                <img
                                  src={r.photoUrl}
                                  alt="Progress photo"
                                  style={{ maxWidth: 200, maxHeight: 200, objectFit: "cover" }}
                                />
                              </div>
                            )}

                            {/* Consent badge */}
                            {r.consentToShare && (
                              <p style={{ fontSize: "10px", color: "rgba(26,26,24,0.3)", fontFamily: "'DM Sans', sans-serif", marginBottom: 12 }}>
                                Anonymised results shared with Reni Cosmetics
                              </p>
                            )}

                            {/* Delete */}
                            <button
                              onClick={() => {
                                if (window.confirm("Delete this check-in?")) {
                                  deleteEntry.mutate({ id: r.id });
                                }
                              }}
                              className="flex items-center gap-1.5"
                              style={{ fontSize: "11px", color: "rgba(26,26,24,0.4)", fontFamily: "'DM Sans', sans-serif", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                            >
                              <Trash2 size={11} />
                              Delete entry
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Back to account */}
            <div className="mt-10">
              <Link
                href="/account"
                style={{ fontSize: "0.875rem", color: "rgba(26,26,24,0.4)", fontFamily: "'DM Sans', sans-serif", textDecoration: "underline" }}
              >
                Back to my account
              </Link>
            </div>
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
