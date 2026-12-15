import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Gift, CheckCircle } from "lucide-react";

const PRESET_AMOUNTS = [50, 100, 150, 200];

export default function GiftCardsPage() {
  useSEO({
    title: "Gift Cards",
    description: "Give the gift of science-driven skincare. Reni Cosmetics gift cards available in multiple denominations.",
    url: "/gift-cards",
  });

  const [checkCode, setCheckCode] = useState("");
  const [queryCode, setQueryCode] = useState("");
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);

  const { data: cardData, isLoading: cardLoading } = trpc.giftCards.check.useQuery(
    { code: queryCode },
    { enabled: !!queryCode }
  );

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setQueryCode(checkCode.trim().toUpperCase());
  };

  const STATUS_LABELS: Record<string, string> = {
    active: "Active",
    redeemed: "Fully Redeemed",
    expired: "Expired",
    cancelled: "Cancelled",
  };

  return (
    <PageErrorBoundary pageName="GiftCards">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div className="pt-32 pb-24 px-4">
          <div className="max-w-3xl mx-auto">
            {/* Header */}
            <div className="mb-16 text-center">
              <p className="text-[10px] tracking-[0.25em] uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                Gift Cards
              </p>
              <h1 className="text-[clamp(2rem,5vw,2.75rem)] font-sans font-medium tracking-[-0.03em] mb-4" style={{ color: "#2D2C2C" }}>
                The gift of <em className="font-display font-normal">better skin.</em>
              </h1>
              <p className="text-sm leading-relaxed mx-auto" style={{ color: "rgba(45,44,44,0.6)", maxWidth: "480px" }}>
                Give someone the gift of considered cosmetic skincare. Gift-card terms, including any expiry information, are confirmed when a card is issued.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              {/* Purchase a Gift Card */}
              <section className="p-8" style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.08)" }}>
                <div className="flex items-center gap-3 mb-6">
                  <Gift size={20} style={{ color: "rgba(45,44,44,0.5)" }} />
                  <p className="text-sm font-medium" style={{ color: "#2D2C2C" }}>Purchase a Gift Card</p>
                </div>

                <p className="text-[10px] tracking-widest uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>Select Amount</p>
                <div className="grid grid-cols-2 gap-2 mb-6">
                  {PRESET_AMOUNTS.map(amount => (
                    <button
                      key={amount}
                      onClick={() => setSelectedAmount(amount)}
                      aria-pressed={selectedAmount === amount}
                      className="py-3 text-sm font-medium transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#596B70]"
                      style={{
                        border: selectedAmount === amount ? "1.5px solid #202426" : "1px solid rgba(32,36,38,0.22)",
                        background: selectedAmount === amount ? "#202426" : "transparent",
                        color: selectedAmount === amount ? "#F3F5F2" : "#202426",
                      }}
                    >
                      ${amount}
                    </button>
                  ))}
                </div>

                <p className="text-xs mb-6" style={{ color: "rgba(45,44,44,0.5)" }}>
                  Gift cards are issued by our team and delivered by email within 1 business day. To purchase, please contact us at{" "}
                  <a href="mailto:hello@renicosmetics.com" className="underline" style={{ color: "#2D2C2C" }}>hello@renicosmetics.com</a>{" "}
                  with your preferred amount and recipient details.
                </p>

                <Button
                  className="w-full h-11 text-xs tracking-[0.15em] uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#596B70]"
                  style={{ background: "#202426", color: "#F3F5F2" }}
                  onClick={() => window.location.href = `mailto:hello@renicosmetics.com?subject=Gift Card Purchase${selectedAmount ? ` - $${selectedAmount}` : ""}`}
                >
                  Request a Gift Card
                </Button>
              </section>

              {/* Check Balance */}
              <section className="p-8" style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.08)" }}>
                <div className="flex items-center gap-3 mb-6">
                  <CheckCircle size={20} style={{ color: "rgba(45,44,44,0.5)" }} />
                  <p className="text-sm font-medium" style={{ color: "#2D2C2C" }}>Check Gift Card Balance</p>
                </div>

                <form onSubmit={handleCheck} className="space-y-4 mb-6">
                  <div>
                    <Label className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Gift Card Code</Label>
                    <Input
                      required
                      placeholder="XXXX-XXXX-XXXX-XXXX"
                      value={checkCode}
                      onChange={e => { setCheckCode(e.target.value); setQueryCode(""); }}
                      className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C] font-mono tracking-wider"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-11 text-xs tracking-[0.15em] uppercase"
                    style={{ background: "#2D2C2C", color: "#fff" }}
                  >
                    Check Balance
                  </Button>
                </form>

                {cardLoading && (
                  <p className="text-sm" style={{ color: "rgba(45,44,44,0.5)" }}>Checking...</p>
                )}

                {queryCode && !cardLoading && cardData === null && (
                  <div className="p-4 text-center" style={{ background: "rgba(198,40,40,0.04)", border: "1px solid rgba(198,40,40,0.15)" }}>
                    <p className="text-sm" style={{ color: "#C62828" }}>Gift card not found. Please check the code and try again.</p>
                  </div>
                )}

                {cardData && (
                  <div className="p-4" style={{ background: "rgba(45,44,44,0.03)", border: "1px solid rgba(45,44,44,0.08)" }}>
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.6)" }}>Balance</p>
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{
                          background: cardData.status === "active" ? "rgba(46,125,50,0.1)" : "rgba(198,40,40,0.1)",
                          color: cardData.status === "active" ? "#2E7D32" : "#C62828",
                        }}
                      >
                        {STATUS_LABELS[cardData.status ?? "active"] ?? cardData.status}
                      </span>
                    </div>
                    <p className="text-3xl font-light" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>
                      ${parseFloat(cardData.currentBalance ?? "0").toFixed(2)} {cardData.currency}
                    </p>
                    <p className="text-xs mt-2" style={{ color: "rgba(45,44,44,0.5)" }} data-gift-card-expiry>
                      {cardData.expiresAt
                        ? `Expires ${new Date(cardData.expiresAt).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`
                        : "No expiry date"}
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Terms */}
            <div className="mt-12 p-6" style={{ background: "rgba(45,44,44,0.03)", border: "1px solid rgba(45,44,44,0.06)" }}>
              <p className="text-[10px] tracking-widest uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>Gift Card Terms</p>
              <ul className="space-y-1">
                {[
                  "Purchased gift cards are valid for at least 3 years from the date of issue. The expiry date, if any, is shown with your balance.",
                  "Complimentary or promotional cards show their own expiry date with the balance.",
                  "Gift cards cannot be exchanged for cash.",
                  "Gift cards can be used in conjunction with promotional codes.",
                  "Lost or stolen gift cards cannot be replaced.",
                  "Gift cards are issued in AUD and can only be redeemed on renicosmetics.com.",
                ].map((term, i) => (
                  <li key={i} className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>• {term}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
