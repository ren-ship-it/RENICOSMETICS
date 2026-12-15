/**
 * BatchTransparencyPage — Public QR code landing page.
 *
 * URL: /batch/:batchNumber
 * Accessed by scanning the QR code printed on product packaging.
 * Shows: product name, batch number, manufacture/expiry dates, COA summary,
 * and a clear recall notice if the batch has been recalled.
 *
 * No authentication required — fully public.
 */
import { useEffect } from "react";
import { useParams, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { AlertTriangle, CheckCircle, Clock, FlaskConical, Package } from "lucide-react";

function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
}

export default function BatchTransparencyPage() {
  const { batchNumber } = useParams<{ batchNumber: string }>();

  const { data: batch, isLoading, error } = trpc.batch.getByNumber.useQuery(
    { batchNumber: batchNumber ?? "" },
    { enabled: !!batchNumber },
  );

  useSEO({
    title: batch ? `Batch ${batch.batchNumber} — ${batch.productName}` : "Batch Transparency",
    description: batch
      ? `Verify the authenticity and quality of your ${batch.productName}. Batch ${batch.batchNumber} manufactured ${formatDate(batch.manufacturedAt)}.`
      : "Scan the QR code on your Reni Cosmetics product to verify batch authenticity and view quality data.",
    url: `/batch/${batchNumber}`,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const LABEL: React.CSSProperties = {
    fontSize: "9px",
    letterSpacing: "0.2em",
    textTransform: "uppercase" as const,
    color: "rgba(26,26,24,0.4)",
    fontFamily: "'DM Sans', sans-serif",
    display: "block",
    marginBottom: "8px",
  };

  const VALUE: React.CSSProperties = {
    fontSize: "0.9375rem",
    color: "#1A1A18",
    fontFamily: "'DM Sans', sans-serif",
    fontWeight: 500,
  };

  return (
    <PageErrorBoundary pageName="Batch Transparency">
      <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Page header */}
        <section style={{ background: "#FFFFFF", borderBottom: "1px solid rgba(26,26,24,0.07)" }}>
          <div className="container py-12 md:py-16">
            <span style={LABEL}>Batch Transparency</span>
            <h1
              className="font-display font-light leading-tight"
              style={{ fontSize: "clamp(1.75rem, 4vw, 3rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
            >
              Product Verification
            </h1>
            <p
              className="mt-3 max-w-xl"
              style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.55)", lineHeight: "1.75", fontFamily: "'DM Sans', sans-serif" }}
            >
              Every Reni Cosmetics product carries a unique batch number. Scan the QR code on your packaging
              to verify authenticity, view quality data, and check for any safety notices.
            </p>
          </div>
        </section>

        {/* Content */}
        <section style={{ background: "#FFFFFF" }}>
          <div className="container py-10 md:py-14" style={{ maxWidth: "680px" }}>

            {isLoading && (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <div
                  className="animate-spin"
                  style={{
                    width: 32,
                    height: 32,
                    border: "2px solid rgba(26,26,24,0.1)",
                    borderTopColor: "#1A1A18",
                    borderRadius: "50%",
                  }}
                />
                <p style={{ fontSize: "0.875rem", color: "rgba(26,26,24,0.4)", fontFamily: "'DM Sans', sans-serif" }}>
                  Looking up batch {batchNumber}…
                </p>
              </div>
            )}

            {!isLoading && (error || !batch) && (
              <div className="py-16 text-center">
                <div className="flex justify-center mb-5">
                  <AlertTriangle size={32} color="rgba(26,26,24,0.3)" />
                </div>
                <h2
                  className="font-display font-light mb-3"
                  style={{ fontSize: "1.5rem", color: "#1A1A18", letterSpacing: "-0.01em" }}
                >
                  Batch not found
                </h2>
                <p
                  className="max-w-sm mx-auto mb-8"
                  style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.55)", lineHeight: "1.75", fontFamily: "'DM Sans', sans-serif" }}
                >
                  We could not find a record for batch <strong>{batchNumber}</strong>. Please check the
                  number on your packaging and try again, or contact us if you believe this is an error.
                </p>
                <a
                  href="mailto:support@renicosmetics.com"
                  style={{ fontSize: "0.875rem", color: "#1A1A18", fontFamily: "'DM Sans', sans-serif", textDecoration: "underline" }}
                >
                  support@renicosmetics.com
                </a>
              </div>
            )}

            {!isLoading && batch && (
              <div>
                {/* Recall banner */}
                {batch.status === "recalled" && (
                  <div
                    className="flex items-start gap-3 p-4 mb-8"
                    style={{ background: "#FEF2F2", border: "1px solid #FECACA" }}
                  >
                    <AlertTriangle size={18} color="#DC2626" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "#DC2626", fontFamily: "'DM Sans', sans-serif", marginBottom: 4 }}>
                        This batch has been recalled
                      </p>
                      {batch.recallReason && (
                        <p style={{ fontSize: "0.875rem", color: "#991B1B", fontFamily: "'DM Sans', sans-serif", lineHeight: "1.6" }}>
                          {batch.recallReason}
                        </p>
                      )}
                      <p style={{ fontSize: "0.8125rem", color: "#991B1B", fontFamily: "'DM Sans', sans-serif", marginTop: 8 }}>
                        Please stop using this product and contact us at{" "}
                        <a href="mailto:support@renicosmetics.com" style={{ textDecoration: "underline" }}>
                          support@renicosmetics.com
                        </a>{" "}
                        for a full replacement.
                      </p>
                    </div>
                  </div>
                )}

                {/* Verified banner */}
                {batch.status === "active" && (
                  <div
                    className="flex items-center gap-3 p-4 mb-8"
                    style={{ background: "#F0FDF4", border: "1px solid #BBF7D0" }}
                  >
                    <CheckCircle size={18} color="#16A34A" style={{ flexShrink: 0 }} />
                    <p style={{ fontSize: "0.875rem", color: "#15803D", fontFamily: "'DM Sans', sans-serif", fontWeight: 500 }}>
                      Authentic Reni Cosmetics product — batch verified
                    </p>
                  </div>
                )}

                {/* Product name */}
                <div className="mb-8">
                  <div className="flex items-center gap-3 mb-2">
                    <Package size={16} color="rgba(26,26,24,0.4)" />
                    <span style={LABEL}>Product</span>
                  </div>
                  <h2
                    className="font-display font-light"
                    style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
                  >
                    {batch.productName}
                  </h2>
                  <p style={{ fontSize: "0.875rem", color: "rgba(26,26,24,0.45)", fontFamily: "'DM Sans', sans-serif", marginTop: 4 }}>
                    Batch {batch.batchNumber}
                  </p>
                </div>

                <hr style={{ border: "none", borderTop: "1px solid rgba(26,26,24,0.08)", margin: "24px 0" }} />

                {/* Dates */}
                <div className="grid grid-cols-2 gap-8 mb-8">
                  <div>
                    <span style={LABEL}>Manufactured</span>
                    <p style={VALUE}>{formatDate(batch.manufacturedAt)}</p>
                  </div>
                  <div>
                    <span style={LABEL}>Best Before</span>
                    <div className="flex items-center gap-2">
                      <p style={VALUE}>{formatDate(batch.expiresAt)}</p>
                      {batch.expiresAt && new Date(batch.expiresAt) < new Date() && (
                        <Clock size={14} color="#D97706" />
                      )}
                    </div>
                  </div>
                </div>

                <hr style={{ border: "none", borderTop: "1px solid rgba(26,26,24,0.08)", margin: "24px 0" }} />

                {/* COA summary */}
                {(batch.ph || batch.viscosity || batch.appearance || batch.microbialStatus) && (
                  <div className="mb-8">
                    <div className="flex items-center gap-3 mb-5">
                      <FlaskConical size={16} color="rgba(26,26,24,0.4)" />
                      <span style={LABEL}>Quality Control Summary</span>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      {batch.ph && (
                        <div>
                          <span style={LABEL}>pH</span>
                          <p style={VALUE}>{batch.ph}</p>
                        </div>
                      )}
                      {batch.viscosity && (
                        <div>
                          <span style={LABEL}>Viscosity</span>
                          <p style={VALUE}>{batch.viscosity}</p>
                        </div>
                      )}
                      {batch.appearance && (
                        <div>
                          <span style={LABEL}>Appearance</span>
                          <p style={VALUE}>{batch.appearance}</p>
                        </div>
                      )}
                      {batch.microbialStatus && (
                        <div>
                          <span style={LABEL}>Microbial Status</span>
                          <p style={VALUE}>{batch.microbialStatus}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* COA download */}
                {batch.coaUrl && (
                  <>
                    <hr style={{ border: "none", borderTop: "1px solid rgba(26,26,24,0.08)", margin: "24px 0" }} />
                    <div className="mb-8">
                      <span style={LABEL}>Certificate of Analysis</span>
                      <a
                        href={batch.coaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block py-3 px-6 text-[11px] font-medium tracking-widest uppercase mt-2"
                        style={{
                          border: "1px solid rgba(26,26,24,0.2)",
                          color: "#1A1A18",
                          fontFamily: "'DM Sans', sans-serif",
                          textDecoration: "none",
                        }}
                      >
                        Download COA (PDF)
                      </a>
                    </div>
                  </>
                )}

                {/* Notes */}
                {batch.notes && (
                  <>
                    <hr style={{ border: "none", borderTop: "1px solid rgba(26,26,24,0.08)", margin: "24px 0" }} />
                    <div className="mb-8">
                      <span style={LABEL}>Notes</span>
                      <p style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.6)", lineHeight: "1.75", fontFamily: "'DM Sans', sans-serif" }}>
                        {batch.notes}
                      </p>
                    </div>
                  </>
                )}

                <hr style={{ border: "none", borderTop: "1px solid rgba(26,26,24,0.08)", margin: "24px 0" }} />

                {/* Footer links */}
                <div className="flex flex-wrap gap-6">
                  <Link
                    href={`/products/${batch.productSlug}`}
                    style={{ fontSize: "0.875rem", color: "#1A1A18", fontFamily: "'DM Sans', sans-serif", textDecoration: "underline" }}
                  >
                    View product page
                  </Link>
                  <a
                    href="mailto:support@renicosmetics.com"
                    style={{ fontSize: "0.875rem", color: "rgba(26,26,24,0.5)", fontFamily: "'DM Sans', sans-serif", textDecoration: "underline" }}
                  >
                    Contact support
                  </a>
                </div>
              </div>
            )}
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
