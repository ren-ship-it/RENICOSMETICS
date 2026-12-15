import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Gift } from "lucide-react";

/*
 * Points are not earned or redeemed automatically: no earning or redemption
 * rule is implemented at checkout and none has been approved. This page must
 * not advertise rewards the store does not deliver. Existing balances are
 * preserved and shown to their verified owner.
 */

export default function LoyaltyPage() {
  useSEO({
    title: "Reni Rewards",
    description: "An update on Reni Rewards points.",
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
                Reni Rewards <em className="font-display font-normal">update.</em>
              </h1>
              <p className="text-sm leading-relaxed mx-auto" style={{ color: "rgba(45,44,44,0.6)", maxWidth: "520px" }}>
                Points are not currently earned or redeemed automatically while we finalise the programme terms. Any points already in your account are kept, and you can contact us about using them.
              </p>
            </div>

            <p className="text-sm mb-12 text-center">
              <Link href="/contact" className="underline underline-offset-4" style={{ color: "#2D2C2C" }}>Contact customer support about an existing balance</Link>
            </p>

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
                      There are no points on this account.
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
