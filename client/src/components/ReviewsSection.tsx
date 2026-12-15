/**
 * ReviewsSection - homepage featured reviews.
 *
 * Only shows reviews that have been approved by the admin.
 * No fabricated placeholders. If no approved reviews exist yet,
 * the section renders an editorial empty state that is honest and on-brand.
 *
 * Approved reviews are fetched via trpc.reviews.featured - max 3 on homepage.
 */
import { useEffect, useRef } from "react";
import { Star, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";

function StarRow({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(s => (
        <Star key={s} size={11} fill={s <= count ? "#6B7A3E" : "transparent"} color={s <= count ? "#6B7A3E" : "rgba(45,44,44,0.2)"} strokeWidth={1.5} />
      ))}
    </div>
  );
}

export default function ReviewsSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { data: featured, isLoading } = trpc.reviews.featured.useQuery({ limit: 3 });
  // AUD-22: Aggregate social proof stats
  const { data: agg } = trpc.reviews.aggregate.useQuery();

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) ref.current?.classList.add("visible"); },
      { threshold: 0, rootMargin: "0px 0px -40px 0px" }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const hasReviews = !isLoading && featured && featured.length > 0;

  return (
    <section className="py-24 md:py-32" style={{ background: "#FAFAF7" }}>
      <div className="container">

        {/* AUD-22: Aggregate social proof strip */}
        {agg && agg.count > 0 && (
          <div className="flex items-center gap-4 mb-10 flex-wrap">
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map(s => (
                <Star key={s} size={14} fill={s <= Math.round(agg.average) ? "#6B7A3E" : "transparent"} color={s <= Math.round(agg.average) ? "#6B7A3E" : "rgba(45,44,44,0.2)"} strokeWidth={1.5} />
              ))}
            </div>
            <span className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>{agg.average.toFixed(1)} out of 5</span>
            <span className="text-sm" style={{ color: "rgba(45,44,44,0.5)" }}>Based on {agg.count} verified {agg.count === 1 ? "review" : "reviews"}</span>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="reni-divider" />
              <span className="reni-tag">Customer Reviews</span>
            </div>
            <h2
              className="font-display font-light leading-tight"
              style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
            >
              Formulated with care.
              <br />
              <em>Reviewed by customers.</em>
            </h2>
          </div>

          {hasReviews && (
            <Link href="/shop">
              <button
                className="inline-flex items-center gap-2 text-[10px] tracking-[0.18em] uppercase font-semibold transition-opacity hover:opacity-60 self-start md:self-auto"
                style={{ color: "rgba(45,44,44,0.55)", background: "transparent", border: "none" }}
              >
                View all reviews <ArrowRight size={11} />
              </button>
            </Link>
          )}
        </div>

        {/* Loading skeleton */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map(i => (
              <div key={i} className="p-8 animate-pulse" style={{ background: "#EAEADF" }}>
                <div className="h-2 w-16 rounded mb-5" style={{ background: "rgba(45,44,44,0.1)" }} />
                <div className="space-y-2 mb-7">
                  <div className="h-2 w-full rounded" style={{ background: "rgba(45,44,44,0.08)" }} />
                  <div className="h-2 w-5/6 rounded" style={{ background: "rgba(45,44,44,0.08)" }} />
                  <div className="h-2 w-4/6 rounded" style={{ background: "rgba(45,44,44,0.08)" }} />
                </div>
                <div className="h-2 w-24 rounded" style={{ background: "rgba(45,44,44,0.08)" }} />
              </div>
            ))}
          </div>
        )}

        {/* Reviews grid - only real approved reviews */}
        {!isLoading && hasReviews && (
          <div ref={ref} className="reveal grid grid-cols-1 md:grid-cols-3 gap-5">
            {featured!.map((r, i) => (
              <div
                key={r.id}
                className="flex flex-col p-8"
                style={{ background: "#EAEADF", transitionDelay: `${i * 0.1}s` }}
              >
                {/* Stars */}
                <div className="mb-5">
                  <StarRow count={r.rating} />
                </div>

                {/* Review text */}
                <p
                  className="text-sm leading-relaxed flex-1 mb-7"
                  style={{ color: "rgba(45,44,44,0.68)", fontStyle: "italic" }}
                >
                  "{r.body}"
                </p>

                {/* Reviewer */}
                <div
                  className="flex items-center justify-between pt-5"
                  style={{ borderTop: "1px solid rgba(45,44,44,0.1)" }}
                >
                  <div>
                    <div className="text-xs font-semibold" style={{ color: "#2D2C2C" }}>{r.customerName}</div>
                    {r.location && (
                      <div className="text-[10px] mt-0.5" style={{ color: "rgba(45,44,44,0.38)" }}>{r.location}</div>
                    )}
                  </div>
                  {r.verified && (
                    <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider" style={{ color: "#6B7A3E" }}>
                      <ShieldCheck size={10} strokeWidth={2} />
                      Verified
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Editorial empty state - shown until first real reviews are approved */}
        {!isLoading && !hasReviews && (
          <div
            ref={ref}
            className="reveal py-16 text-center"
            style={{ borderTop: "1px solid rgba(45,44,44,0.08)", borderBottom: "1px solid rgba(45,44,44,0.08)" }}
          >
            <p
              className="font-display font-light mb-4"
              style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
            >
              Be the first to share your experience.
            </p>
            <p className="text-sm mb-8" style={{ color: "rgba(45,44,44,0.45)", maxWidth: "36ch", margin: "0 auto 2rem" }}>
              Reviews are verified by our team before publishing. Every published review carries a Verified Purchase badge.
            </p>
            <Link href="/shop">
              <button
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-[11px] tracking-[0.18em] uppercase font-semibold transition-opacity hover:opacity-75"
                style={{ background: "#2D2C2C", color: "#EAEADF" }}
              >
                Shop the Collection <ArrowRight size={12} />
              </button>
            </Link>
          </div>
        )}

        {/* Compliance footnote - only when reviews are showing */}
        {hasReviews && (
          <p className="mt-6 text-[10px]" style={{ color: "rgba(45,44,44,0.28)" }}>
            All products are for topical and cosmetic use only. No therapeutic or TGA-registered claims are made.
          </p>
        )}

      </div>
    </section>
  );
}
