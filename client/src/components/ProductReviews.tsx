/**
 * ProductReviews - luxury review display for Reni Cosmetics product pages.
 *
 * - Pulls only approved reviews from the backend.
 * - "Share Your Experience" button opens the luxury WriteReviewModal.
 * - Approved reviews display with Verified Purchase badge (gold).
 * - Rating breakdown bar shows distribution at a glance.
 * - Skin type + weeks-used context chips shown per review where available.
 */
import { useState } from "react";
import { Star, ShieldCheck, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import WriteReviewModal from "./WriteReviewModal";

const OBSIDIAN = "#202426";
const GOLD = "#596B70";
const SAGE = "#3F6B5B";

function StarRow({ value, size = 13 }: { value: number; size?: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} size={size} fill={i <= value ? GOLD : "transparent"} color={i <= value ? GOLD : "rgba(45,44,44,0.2)"} strokeWidth={1.5} />
      ))}
    </div>
  );
}

function RatingBar({ star, count, total }: { star: number; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-[11px] w-4 text-right" style={{ color: "rgba(45,44,44,0.5)" }}>{star}</span>
      <Star size={10} fill={GOLD} color={GOLD} strokeWidth={1.5} />
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(45,44,44,0.1)" }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: GOLD }} />
      </div>
      <span className="text-[10px] w-6 text-right" style={{ color: "rgba(45,44,44,0.6)" }}>{count}</span>
    </div>
  );
}

type Review = {
  id: number;
  customerName: string;
  location: string | null;
  rating: number;
  title: string | null;
  body: string;
  verified: boolean;
  skinType: string | null;
  weeksUsed: number | null;
  createdAt: Date;
  approvedAt: Date | null;
  brandReply?: string | null;
  brandReplyAt?: Date | null;
};

function ReviewCard({ r }: { r: Review }) {
  const [expanded, setExpanded] = useState(false);
  const PREVIEW = 240;
  const long = r.body.length > PREVIEW;
  const displayBody = expanded || !long ? r.body : r.body.slice(0, PREVIEW) + "…";

  return (
    <article className="py-6" style={{ borderBottom: "1px solid rgba(45,44,44,0.08)" }}>
      {/* Top row: stars + verified badge */}
      <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
        <StarRow value={r.rating} size={14} />
        {r.verified && (
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: SAGE }}>
            <ShieldCheck size={11} strokeWidth={2} />
            Verified Purchase
          </span>
        )}
      </div>

      {/* Title */}
      {r.title && (
        <p className="text-sm font-semibold mb-1.5" style={{ color: OBSIDIAN }}>{r.title}</p>
      )}

      {/* Body */}
      <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.72)" }}>
        {displayBody}
      </p>
      {long && (
        <button
          onClick={() => setExpanded(e => !e)}
          className="text-[11px] mt-1.5 underline underline-offset-2"
          style={{ color: "rgba(45,44,44,0.45)" }}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}

      {/* Meta row */}
      <div className="flex items-center gap-2 flex-wrap mt-3">
        <span className="text-[12px] font-medium" style={{ color: OBSIDIAN }}>{r.customerName}</span>
        {r.location && <span className="text-[11px]" style={{ color: "rgba(45,44,44,0.6)" }}>· {r.location}</span>}
        {r.skinType && (
          <span
            className="text-[10px] px-2 py-0.5 rounded-full"
            style={{ background: "rgba(45,44,44,0.06)", color: "rgba(45,44,44,0.55)" }}
          >
            {r.skinType} skin
          </span>
        )}
        {r.weeksUsed != null && (
          <span
            className="text-[10px] px-2 py-0.5 rounded-full"
            style={{ background: "rgba(45,44,44,0.06)", color: "rgba(45,44,44,0.55)" }}
          >
            {r.weeksUsed < 4 ? `${r.weeksUsed}w use` : r.weeksUsed < 52 ? `${Math.round(r.weeksUsed / 4)}mo use` : "6+ months"}
          </span>
        )}
        <span className="text-[11px] ml-auto" style={{ color: "rgba(45,44,44,0.55)" }}>
          {new Date(r.approvedAt ?? r.createdAt).toLocaleDateString("en-AU", { month: "short", year: "numeric" })}
        </span>
      </div>
      {/* Brand reply */}
      {r.brandReply && (
        <div
          className="mt-3 rounded-lg px-4 py-3"
          style={{ background: "#EEF1F1", borderLeft: "2px solid #596B70" }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: GOLD }}>Reni Cosmetics</p>
          <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.72)" }}>{r.brandReply}</p>
          {r.brandReplyAt && (
            <p className="text-[10px] mt-1" style={{ color: "rgba(45,44,44,0.55)" }}>
              {new Date(r.brandReplyAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

export default function ProductReviews({ productSlug, productName }: { productSlug: string; productName: string }) {
  const summary = trpc.reviews.summary.useQuery({ productSlug });
  const list = trpc.reviews.listForProduct.useQuery({ productSlug });
  const [modalOpen, setModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<"signin" | "verify" | null>(null);
  const { customer, isLoading: authLoading } = useCustomerAuth();

  const count = summary.data?.count ?? 0;
  const avg = summary.data?.average ?? 0;

  // Compute per-star breakdown from the fetched list
  const breakdown = [5, 4, 3, 2, 1].map(star => ({
    star,
    count: list.data?.filter(r => r.rating === star).length ?? 0,
  }));

  return (
    <>
      <section
        id="reviews"
        className="border-t mt-4 pt-12"
        style={{ borderColor: "rgba(45,44,44,0.1)" }}
        aria-label="Customer reviews"
      >
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-4 mb-8">
          <div>
            <h2
              className="font-display font-medium"
              style={{ fontSize: "clamp(1.3rem,3vw,1.75rem)", color: OBSIDIAN }}
            >
              Customer Reviews
            </h2>

            {count > 0 ? (
              <div className="mt-3 flex items-start gap-6 flex-wrap">
                {/* Average score */}
                <div className="flex flex-col items-center">
                  <span className="text-4xl font-display font-medium" style={{ color: OBSIDIAN, lineHeight: 1 }}>
                    {avg.toFixed(1)}
                  </span>
                  <StarRow value={Math.round(avg)} size={13} />
                  <span className="text-[11px] mt-1" style={{ color: "rgba(45,44,44,0.45)" }}>
                    {count} review{count !== 1 ? "s" : ""}
                  </span>
                </div>
                {/* Breakdown bars */}
                <div className="flex-1 min-w-[140px] space-y-1.5 pt-1">
                  {breakdown.map(b => (
                    <RatingBar key={b.star} star={b.star} count={b.count} total={count} />
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm mt-2" style={{ color: "rgba(45,44,44,0.45)" }}>
                No reviews yet. Be the first to share your experience.
              </p>
            )}
          </div>

          {/* CTA */}
          <button
            onClick={() => {
              if (authLoading) return;
              if (!customer) { setAuthPrompt("signin"); return; }
              if (!customer.emailVerified) { setAuthPrompt("verify"); return; }
              setModalOpen(true);
            }}
            className="px-6 py-3 text-[11px] tracking-widest uppercase font-semibold border transition-colors hover:bg-[#2D2C2C] hover:text-[#FAFAF7]"
            style={{ borderColor: OBSIDIAN, color: OBSIDIAN, background: "transparent" }}
          >
            Share Your Experience
          </button>
        </div>

        {/* Review list */}
        {list.isLoading ? (
          <div className="space-y-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="py-6 animate-pulse" style={{ borderBottom: "1px solid rgba(45,44,44,0.08)" }}>
                <div className="h-3 w-24 rounded mb-3" style={{ background: "rgba(45,44,44,0.08)" }} />
                <div className="h-3 w-full rounded mb-2" style={{ background: "rgba(45,44,44,0.06)" }} />
                <div className="h-3 w-3/4 rounded" style={{ background: "rgba(45,44,44,0.06)" }} />
              </div>
            ))}
          </div>
        ) : (list.data?.length ?? 0) > 0 ? (
          <div>
            {list.data!.map(r => (
              <ReviewCard key={r.id} r={r as Review} />
            ))}
          </div>
        ) : count === 0 ? null : (
          <p className="text-sm py-8 text-center" style={{ color: "rgba(45,44,44,0.6)" }}>
            No reviews to display yet.
          </p>
        )}
      </section>

      {/* Luxury review modal */}
      {modalOpen && (
        <WriteReviewModal
          productSlug={productSlug}
          productName={productName}
          onClose={() => setModalOpen(false)}
        />
      )}

      {/* Auth gate prompt - sign in required */}
      {authPrompt === "signin" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(20,18,18,0.72)", backdropFilter: "blur(6px)" }}
          onClick={() => setAuthPrompt(null)}
        >
          <div
            className="relative w-full max-w-sm mx-4 p-8 text-center"
            style={{ background: "#FAFAF7" }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setAuthPrompt(null)}
              className="absolute top-4 right-4 p-1.5 hover:opacity-60 transition-opacity"
              aria-label="Close"
            >
              <X size={16} color={OBSIDIAN} />
            </button>
            <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-3" style={{ color: GOLD }}>Account Required</p>
            <h3 className="font-display text-xl font-medium mb-3" style={{ color: OBSIDIAN }}>Sign in to leave a review</h3>
            <p className="text-sm mb-6" style={{ color: "rgba(45,44,44,0.6)" }}>
              Create a free account or sign in to share your experience with this product.
            </p>
            <a
              href="/account"
              className="block w-full py-3 text-[11px] tracking-widest uppercase font-semibold mb-3"
              style={{ background: OBSIDIAN, color: "#FAFAF7" }}
            >
              Sign In / Create Account
            </a>
            <button
              onClick={() => setAuthPrompt(null)}
              className="text-xs"
              style={{ color: "rgba(45,44,44,0.45)" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Auth gate prompt - email verification required */}
      {authPrompt === "verify" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(20,18,18,0.72)", backdropFilter: "blur(6px)" }}
          onClick={() => setAuthPrompt(null)}
        >
          <div
            className="relative w-full max-w-sm mx-4 p-8 text-center"
            style={{ background: "#FAFAF7" }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setAuthPrompt(null)}
              className="absolute top-4 right-4 p-1.5 hover:opacity-60 transition-opacity"
              aria-label="Close"
            >
              <X size={16} color={OBSIDIAN} />
            </button>
            <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-3" style={{ color: GOLD }}>Verification Required</p>
            <h3 className="font-display text-xl font-medium mb-3" style={{ color: OBSIDIAN }}>Verify your email first</h3>
            <p className="text-sm mb-6" style={{ color: "rgba(45,44,44,0.6)" }}>
              To protect the integrity of our reviews, please verify your email address before submitting a review.
            </p>
            <a
              href="/account"
              className="block w-full py-3 text-[11px] tracking-widest uppercase font-semibold mb-3"
              style={{ background: OBSIDIAN, color: "#FAFAF7" }}
            >
              Go to Account &amp; Verify Email
            </a>
            <button
              onClick={() => setAuthPrompt(null)}
              className="text-xs"
              style={{ color: "rgba(45,44,44,0.45)" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
