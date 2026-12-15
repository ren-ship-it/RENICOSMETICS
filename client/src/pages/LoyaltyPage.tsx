import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Star, Gift, ShoppingBag, MessageSquare, Users, Calendar } from "lucide-react";

const EARN_RULES = [
  { icon: <ShoppingBag size={20} />, label: "Every purchase", points: "1 point per $1 spent" },
  { icon: <MessageSquare size={20} />, label: "Write a review", points: "50 points" },
  { icon: <Users size={20} />, label: "Refer a friend", points: "100 points" },
  { icon: <Calendar size={20} />, label: "Birthday bonus", points: "200 points" },
  { icon: <Star size={20} />, label: "Account sign-up", points: "100 points" },
];

const REDEEM_TIERS = [
  { points: 500, reward: "$5 off your next order" },
  { points: 1000, reward: "$10 off your next order" },
  { points: 2500, reward: "$30 off your next order" },
  { points: 5000, reward: "$75 off your next order" },
];

export default function LoyaltyPage() {
  useSEO({
    title: "Reni Rewards",
    description: "Earn points on every purchase and redeem them for exclusive rewards.",
    url: "/loyalty",
  });

  const { customer, isLoading: authLoading } = useCustomerAuth();
  const { data: balanceData, isLoading, isError } = trpc.loyalty.getBalance.useQuery(
    undefined,
    { enabled: !!customer }
  );

  return (
    <PageErrorBoundary pageName="Loyalty">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div className="pt-32 pb-24 px-4">
          <div className="max-w-3xl mx-auto">
            {/* Header */}
            <div className="mb-16 text-center">
              <p className="text-[10px] tracking-[0.25em] uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                Reni Rewards
              </p>
              <h1 className="text-[clamp(2rem,5vw,2.75rem)] font-sans font-medium tracking-[-0.03em] mb-4" style={{ color: "#2D2C2C" }}>
                Every purchase, <em className="font-display font-normal">rewarded.</em>
              </h1>
              <p className="text-sm leading-relaxed mx-auto" style={{ color: "rgba(45,44,44,0.6)", maxWidth: "520px" }}>
                Earn points on every order, review, and referral. Redeem them for money off your next purchase.
              </p>
            </div>

            {/* Earn Rules */}
            <section className="mb-16">
              <p className="text-[10px] tracking-[0.25em] uppercase mb-6" style={{ color: "rgba(45,44,44,0.6)" }}>
                How to Earn
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {EARN_RULES.map((rule, i) => (
                  <div
                    key={i}
                    className="p-6 flex items-start gap-4"
                    style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.08)" }}
                  >
                    <div className="mt-0.5" style={{ color: "rgba(45,44,44,0.5)" }}>{rule.icon}</div>
                    <div>
                      <p className="text-sm font-medium mb-0.5" style={{ color: "#2D2C2C" }}>{rule.label}</p>
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.5)" }}>{rule.points}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Redeem Tiers */}
            <section className="mb-16">
              <p className="text-[10px] tracking-[0.25em] uppercase mb-6" style={{ color: "rgba(45,44,44,0.6)" }}>
                Redeem Your Points
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {REDEEM_TIERS.map((tier, i) => (
                  <div
                    key={i}
                    className="p-6 text-center"
                    style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.08)" }}
                  >
                    <div className="text-2xl font-light mb-1" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>
                      {tier.points.toLocaleString()}
                    </div>
                    <p className="text-[10px] tracking-widest uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>points</p>
                    <p className="text-xs font-medium" style={{ color: "#2D2C2C" }}>{tier.reward}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Balance Checker */}
            <section className="p-8" style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.08)" }}>
              <div className="flex items-center gap-3 mb-3">
                <Gift size={20} style={{ color: "rgba(45,44,44,0.5)" }} />
                <p className="text-sm font-medium" style={{ color: "#2D2C2C" }}>Your Points Balance</p>
              </div>
              {!authLoading && !customer && (
                <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.6)" }}>
                  <Link href="/account" className="underline underline-offset-4" style={{ color: "#2D2C2C" }}>Sign in to your verified account</Link>{" "}
                  to view the points linked to it. Balances are never looked up by email alone.
                </p>
              )}

              {isLoading && customer && (
                <p className="text-sm mt-4" style={{ color: "rgba(45,44,44,0.5)" }}>Looking up your balance...</p>
              )}

              {isError && customer && (
                <p role="alert" className="text-sm mt-4" style={{ color: "#9C2F2F" }}>Your points are temporarily unavailable. Please try again shortly.</p>
              )}

              {balanceData && customer && (
                <div className="mt-6">
                  <div className="flex items-baseline gap-2 mb-4">
                    <span className="text-4xl font-light" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>
                      {balanceData.balance.toLocaleString()}
                    </span>
                    <span className="text-sm" style={{ color: "rgba(45,44,44,0.5)" }}>points</span>
                  </div>

                  {balanceData.balance === 0 && (
                    <p className="text-sm" style={{ color: "rgba(45,44,44,0.5)" }}>
                      No points found for this email. Points are earned on qualifying purchases.
                    </p>
                  )}

                  {balanceData.transactions.length > 0 && (
                    <div>
                      <p className="text-[10px] tracking-widest uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>Recent Activity</p>
                      <div className="space-y-2">
                        {balanceData.transactions.slice(0, 5).map((tx) => (
                          <div key={tx.id} className="flex items-center justify-between py-2" style={{ borderBottom: "1px solid rgba(45,44,44,0.06)" }}>
                            <p className="text-xs" style={{ color: "rgba(45,44,44,0.7)" }}>{tx.description ?? tx.type.replace(/_/g, " ")}</p>
                            <span className="text-xs font-medium" style={{ color: tx.points >= 0 ? "#2E7D32" : "#C62828" }}>
                              {tx.points >= 0 ? "+" : ""}{tx.points} pts
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
