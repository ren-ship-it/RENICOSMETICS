import { useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";
import { Crown, CheckCircle2, ArrowRight, Loader2 } from "lucide-react";

const OBSIDIAN = "#202426";
const ALABASTER = "#F8F9F8";
const SAGE = "#405D98";
const CREAM = "#EDF0F3";
const MUTED = "#4F5B5E";
const VERY_MUTED = "#4F5B5E";

const TIER_COLORS = {
  protocol: { text: "#405D98", bg: "#EDF0F3", border: "#AEBFDB" },
  advanced: { text: "#D7E0DF", bg: "#202426", border: "#202426" },
  clinical: { text: "#405D98", bg: "#EDF0F3", border: "#AEBFDB" },
};
const TIER_LABELS = { protocol: "Protocol", advanced: "Advanced", clinical: "Signature" } as const;

const TIER_THRESHOLDS = { protocol: 0, advanced: 500, clinical: 1000 };

const TIER_BENEFITS: Record<string, string[]> = {
  protocol: [
    "Early access to new product launches",
    "Member-only updates and content",
    "Birthday recognition gift",
  ],
  advanced: [
    "Everything in Protocol",
    "Current delivery terms shown at checkout",
    "Priority support where available",
    "Early information about selected releases",
  ],
  clinical: [
    "Everything in Advanced",
    "Priority updates about selected releases",
    "Access subject to current availability",
    "Membership support through the standard contact channels",
  ],
};

export default function ProtocolMembershipPage() {
  useSEO({
    title: "Protocol Membership",
    description: "Discover the Reni Cosmetics Protocol Membership programme. Three customer tiers recognise ongoing participation in the current cosmetic collection.",
    url: "/membership",
  });

  const [email, setEmail] = useState("");
  const [lookupEmail, setLookupEmail] = useState<string | null>(null);

  const { data: membership, isLoading } = trpc.membership.getByEmail.useQuery(
    { email: lookupEmail ?? "" },
    { enabled: !!lookupEmail }
  );

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) setLookupEmail(email.trim().toLowerCase());
  };

  return (
    <PageErrorBoundary pageName="Membership">
      <div className="min-h-screen reni-customer-legacy-page reni-membership-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <div className="container pt-28 pb-24">
          {/* Hero */}
          <div className="max-w-2xl mx-auto text-center mb-16">
            <p className="text-[11px] tracking-widest uppercase mb-3" style={{ color: MUTED }}>
              Reni Cosmetics
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-light mb-4" style={{ color: OBSIDIAN }}>
              Protocol Membership
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: VERY_MUTED }}>
              Three tiers of recognition for your ongoing relationship with the current cosmetic collection.
              Membership is earned automatically through your cumulative spend — no sign-ups, no points to track.
            </p>
          </div>

          {/* Tier cards */}
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
            {(["protocol", "advanced", "clinical"] as const).map(tier => {
              const colors = TIER_COLORS[tier];
              const threshold = TIER_THRESHOLDS[tier];
              const benefits = TIER_BENEFITS[tier];
              const isHighlighted = tier === "advanced";
              return (
                <div
                  key={tier}
                  className="p-6 relative"
                  style={{
                    background: isHighlighted ? OBSIDIAN : CREAM,
                    border: isHighlighted ? "none" : `1px solid rgba(45,44,44,0.1)`,
                  }}
                >
                  {isHighlighted && (
                    <div
                      className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1 text-[9px] tracking-widest uppercase font-semibold"
                      style={{ background: SAGE, color: "#fff" }}
                    >
                      Most Popular
                    </div>
                  )}
                  <div className="flex items-center gap-2 mb-1">
                    <Crown size={14} style={{ color: colors.text }} />
                    <span
                      className="text-[10px] font-semibold uppercase tracking-widest"
                      style={{ color: colors.text }}
                    >
                      {TIER_LABELS[tier]}
                    </span>
                  </div>
                  <p
                    className="font-display text-2xl font-light mb-1"
                    style={{ color: isHighlighted ? "#F8F9F8" : OBSIDIAN }}
                  >
                    {threshold === 0 ? "Free" : `$${threshold}+`}
                  </p>
                  <p className="text-[11px] mb-5" style={{ color: isHighlighted ? "#D7E0DF" : MUTED }}>
                    {threshold === 0 ? "Entry tier — all members" : `Cumulative spend of $${threshold} AUD`}
                  </p>
                  <div className="space-y-2.5">
                    {benefits.map(b => (
                      <div key={b} className="flex items-start gap-2">
                        <CheckCircle2
                          size={13}
                          className="mt-0.5 flex-shrink-0"
                          style={{ color: isHighlighted ? SAGE : SAGE }}
                        />
                        <span
                          className="text-xs leading-snug"
                          style={{ color: isHighlighted ? "#D7E0DF" : VERY_MUTED }}
                        >
                          {b}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Member lookup */}
          <div className="max-w-md mx-auto">
            <div className="p-6 atelier-service-form" style={{ background: CREAM }}>
              <h2 className="font-display text-lg font-light mb-1" style={{ color: OBSIDIAN }}>
                Check Your Tier
              </h2>
              <p className="text-xs mb-4" style={{ color: MUTED }}>
                Enter your email address to see your current membership tier and progress.
              </p>
              <form onSubmit={handleLookup} className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="flex-1 text-sm p-3 outline-none"
                  style={{ background: ALABASTER, border: "1px solid rgba(45,44,44,0.18)", color: OBSIDIAN, fontFamily: "inherit" }}
                />
                <button
                  type="submit"
                  className="px-4 py-3 text-xs font-medium tracking-widest uppercase flex items-center gap-1.5 transition-opacity hover:opacity-80 atelier-service-primary"
                  style={{ background: OBSIDIAN, color: "#EAEADF" }}
                >
                  Check <ArrowRight size={12} />
                </button>
              </form>

              {isLoading && (
                <div className="flex items-center gap-2 mt-4 text-xs" style={{ color: MUTED }}>
                  <Loader2 size={13} className="animate-spin" /> Looking up…
                </div>
              )}

              {membership && !isLoading && (
                <div className="mt-5 pt-4" style={{ borderTop: "1px solid rgba(45,44,44,0.1)" }}>
                  {membership.isMember ? (
                    <>
                      <div className="flex items-center gap-2 mb-3">
                        <Crown size={14} style={{ color: TIER_COLORS[membership.tier as keyof typeof TIER_COLORS]?.text ?? SAGE }} />
                        <span
                          className="text-sm font-semibold uppercase tracking-widest"
                          style={{ color: TIER_COLORS[membership.tier as keyof typeof TIER_COLORS]?.text ?? SAGE }}
                        >
                          {TIER_LABELS[membership.tier as keyof typeof TIER_LABELS] ?? membership.tier} Member
                        </span>
                      </div>
                      <p className="text-xs mb-2" style={{ color: VERY_MUTED }}>
                        Cumulative spend: <strong style={{ color: OBSIDIAN }}>${Number(membership.cumulativeSpend).toFixed(2)} AUD</strong>
                      </p>
                      {membership.nextTier && Number(membership.spendToNext) > 0 && (
                        <div>
                          <div className="flex justify-between text-[11px] mb-1" style={{ color: MUTED }}>
                            <span>Progress to {membership.nextTier}</span>
                            <span>${Number(membership.spendToNext).toFixed(0)} to go</span>
                          </div>
                          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(45,44,44,0.1)" }}>
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                background: SAGE,
                                width: `${Math.min(100, ((Number(membership.cumulativeSpend) - TIER_THRESHOLDS[membership.tier as keyof typeof TIER_THRESHOLDS]) / (Number(membership.nextTierThreshold!) - TIER_THRESHOLDS[membership.tier as keyof typeof TIER_THRESHOLDS])) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                      {!membership.nextTier && (
                        <p className="text-xs" style={{ color: SAGE }}>
                          You've reached the highest tier. Thank you for your loyalty.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm" style={{ color: MUTED }}>
                      No membership found for this email. Place your first order to join the Protocol tier automatically.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* How it works */}
          <div className="max-w-2xl mx-auto mt-16 text-center">
            <h2 className="font-display text-2xl font-light mb-6" style={{ color: OBSIDIAN }}>
              How It Works
            </h2>
            <div className="grid sm:grid-cols-3 gap-6 text-left">
              {[
                { step: "01", title: "Place an order", desc: "Every purchase contributes to your cumulative spend total." },
                { step: "02", title: "Tier upgrades automatically", desc: "When your spend crosses a threshold, your tier upgrades instantly — no action needed." },
                { step: "03", title: "Benefits apply immediately", desc: "Free shipping, exclusive access, and complimentary services are applied to your account right away." },
              ].map(item => (
                <div key={item.step} className="p-4" style={{ background: CREAM }}>
                  <p className="font-display text-3xl font-light mb-2" style={{ color: "rgba(45,44,44,0.15)" }}>{item.step}</p>
                  <p className="text-sm font-medium mb-1" style={{ color: OBSIDIAN }}>{item.title}</p>
                  <p className="text-xs leading-relaxed" style={{ color: VERY_MUTED }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
