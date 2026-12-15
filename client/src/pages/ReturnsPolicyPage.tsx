/**
 * ReturnsPolicyPage — returns and refund policy.
 *
 * Covers Australian Consumer Law (ACL) consumer guarantees, change-of-mind
 * policy, faulty/damaged goods, and the self-serve returns portal.
 *
 * This is a static informational page — no backend calls required.
 */
import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import PolicyContentOverride from "@/components/PolicyContentOverride";

const SECTION_LABEL: React.CSSProperties = {
  fontSize: "9px",
  letterSpacing: "0.2em",
  textTransform: "uppercase" as const,
  color: "rgba(26,26,24,0.4)",
  fontFamily: "'DM Sans', sans-serif",
  display: "block",
  marginBottom: "16px",
};

const HEADING: React.CSSProperties = {
  fontFamily: "'DM Sans', Arial, sans-serif",
  fontWeight: 500,
  letterSpacing: "-0.035em",
  color: "#202426",
};

const BODY: React.CSSProperties = {
  fontSize: "0.9375rem",
  lineHeight: "1.8",
  color: "rgba(26,26,24,0.65)",
  fontFamily: "'DM Sans', sans-serif",
};

const RULE: React.CSSProperties = {
  border: "none",
  borderTop: "1px solid rgba(26,26,24,0.08)",
  margin: "40px 0",
};

export default function ReturnsPolicyPage() {
  useSEO({
    title: "Returns & Refund Policy",
    description:
      "Our returns and refund policy, including your rights under the Australian Consumer Law. Learn how to return a product or request a refund.",
    url: "/returns-policy",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <PageErrorBoundary pageName="Returns Policy">
      <div className="min-h-screen atelier-policy-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Page header */}
        <section style={{ background: "#FFFFFF", borderBottom: "1px solid rgba(26,26,24,0.07)" }}>
          <div className="container py-16 md:py-20">
            <span style={SECTION_LABEL}>Legal</span>
            <h1
              className="font-display font-light leading-tight"
              style={{ ...HEADING, fontSize: "clamp(2rem, 5vw, 3.5rem)" }}
            >
              Returns &amp; Refund Policy
            </h1>
            <p className="mt-4 max-w-xl" style={BODY}>
              Last updated: 22 September 2026.
            </p>
          </div>
        </section>

        {/* Policy body */}
        <PolicyContentOverride resourceKey="returns" fallback={<section style={{ background: "#FFFFFF" }}>
          <div className="container py-12 md:py-16" style={{ maxWidth: "720px" }}>

            {/* 1. Australian Consumer Law */}
            <span style={SECTION_LABEL}>Section 1</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Your Rights Under Australian Consumer Law
            </h2>
            <p style={BODY}>
              Our products come with guarantees that cannot be excluded under the Australian Consumer Law (ACL),
              Schedule 2 of the <em>Competition and Consumer Act 2010</em> (Cth). You are entitled to a
              replacement or refund for a major failure and compensation for any other reasonably foreseeable
              loss or damage. You are also entitled to have the goods repaired or replaced if the goods fail
              to be of acceptable quality and the failure does not amount to a major failure.
            </p>
            <p className="mt-4" style={BODY}>
              Nothing in this policy limits, excludes, or modifies any consumer guarantee, warranty, right, or
              remedy that cannot be limited, excluded, or modified by law.
            </p>

            <hr style={RULE} />

            {/* 2. Faulty or Damaged Products */}
            <span style={SECTION_LABEL}>Section 2</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Faulty, Damaged, or Incorrectly Described Products
            </h2>
            <p style={BODY}>
              If you receive a product that is faulty, damaged in transit, or materially different from its
              description on our website, please contact us as soon as you become aware of the issue at{" "}
              <a href="mailto:support@renicosmetics.com" style={{ color: "#1A1A18" }}>
                support@renicosmetics.com
              </a>{" "}
              or submit a return request through our{" "}
              <Link href="/returns" style={{ color: "#1A1A18" }}>
                self-serve returns portal
              </Link>
              .
            </p>
            <p className="mt-4" style={BODY}>
              We will assess the issue under Australian Consumer Law. For a major failure, you may choose a refund or replacement. For other failures, we will provide the remedy required by law. The change-of-mind time limit and seal requirements do not limit these rights.
            </p>
            <ul className="mt-3 ml-5 space-y-2" style={{ ...BODY, listStyleType: "disc" }}>
              <li>A full replacement of the product at no cost to you.</li>
              <li>A full refund to your original payment method.</li>
              <li>Store credit only if you choose it instead of another remedy to which you are entitled.</li>
            </ul>
            <p className="mt-4" style={BODY}>
              We may ask you to provide photographic evidence of the fault or damage to assist our assessment.
              Return postage for faulty goods will be covered by Reni Cosmetics.
            </p>

            <hr style={RULE} />

            {/* 3. Change of Mind */}
            <span style={SECTION_LABEL}>Section 3</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Change of Mind Returns
            </h2>
            <p style={BODY}>
              We do not accept change-of-mind returns of opened or used products, or products with a broken seal.
            </p>
            <p className="mt-4" style={BODY}>
              Request a return within <strong>30 days of delivery</strong>. Products must be unopened, unused and in their original packaging with all seals intact. After receiving and inspecting an eligible return,
              we will refund the product amount paid to the original payment method (excluding original shipping costs).
              Return postage for change-of-mind returns is at the customer's expense.
            </p>
            <p className="mt-4" style={BODY}>
              To initiate a change-of-mind return, please contact us at{" "}
              <a href="mailto:support@renicosmetics.com" style={{ color: "#1A1A18" }}>
                support@renicosmetics.com
              </a>{" "}
              before sending any product back.
            </p>
            <p className="mt-4" style={BODY}>
              Our products are cosmetics, not medicines. Individual cosmetic results vary; disappointment with results alone is not a change-of-mind refund entitlement for an opened product. This does not exclude remedies where a product is faulty, unsafe, not as described or otherwise fails a consumer guarantee.
            </p>

            <hr style={RULE} />

            {/* 4. Allergic Reactions */}
            <span style={SECTION_LABEL}>Section 4</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Allergic Reactions or Skin Sensitivities
            </h2>
            <p style={BODY}>
              Product pages state the current ingredient-information availability. We strongly recommend
              performing a patch test before full application, particularly if you have known sensitivities.
            </p>
            <p className="mt-4" style={BODY}>
              If you experience an adverse reaction, discontinue use immediately and consult a healthcare
              professional. Please contact us with details of the reaction. We assess each case individually
              and may offer a partial or full refund at our discretion, consistent with our obligations under
              the ACL.
            </p>

            <hr style={RULE} />

            {/* 5. Subscription Orders */}
            <span style={SECTION_LABEL}>Section 5</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Subscription Orders
            </h2>
            <p style={BODY}>
              You may cancel a subscription at any time before the next billing date through your{" "}
              <Link href="/account" style={{ color: "#1A1A18" }}>
                account page
              </Link>
              . Orders that have already been processed and dispatched cannot be cancelled. Subscription
              orders are subject to the same returns policy as single-purchase orders.
            </p>

            <hr style={RULE} />

            {/* 6. Refund Processing */}
            <span style={SECTION_LABEL}>Section 6</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Refund Processing Times
            </h2>
            <p style={BODY}>
              Approved refunds are processed within <strong>5 business days</strong> of us receiving and
              inspecting the returned product (where applicable). Refunds are issued to the original payment
              method. Please allow an additional 3 to 10 business days for your bank or card issuer to post
              the credit to your account.
            </p>
            <p className="mt-4" style={BODY}>
              Store credit is applied to your account immediately upon approval and does not expire.
            </p>

            <hr style={RULE} />

            {/* 7. How to Return */}
            <span style={SECTION_LABEL}>Section 7</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              How to Initiate a Return
            </h2>
            <p style={BODY}>
              The easiest way to start a return is through our self-serve portal. You will need your order
              number and the email address used at checkout.
            </p>
            <div className="mt-6">
              <Link href="/returns">
                <button
                  className="py-3.5 px-8 text-[11px] font-medium tracking-widest uppercase atelier-service-primary"
                  style={{
                    background: "#1A1A18",
                    color: "#FAFAF8",
                    fontFamily: "'DM Sans', sans-serif",
                    cursor: "pointer",
                  }}
                >
                  Start a Return
                </button>
              </Link>
            </div>
            <p className="mt-6" style={BODY}>
              Alternatively, email us at{" "}
              <a href="mailto:support@renicosmetics.com" style={{ color: "#1A1A18" }}>
                support@renicosmetics.com
              </a>{" "}
              with your order number and a brief description of the issue.
            </p>

            <hr style={RULE} />

            {/* 8. Contact */}
            <span style={SECTION_LABEL}>Section 8</span>
            <h2 style={{ ...HEADING, fontSize: "1.5rem", marginBottom: "16px" }}>
              Contact Us
            </h2>
            <p style={BODY}>
              Reni Cosmetics is a brand of Reni Brands Pty Ltd (ABN 92 692 713 821), based in Melbourne,
              Victoria, Australia.
            </p>
            <p className="mt-4" style={BODY}>
              Email:{" "}
              <a href="mailto:support@renicosmetics.com" style={{ color: "#1A1A18" }}>
                support@renicosmetics.com
              </a>
              <br />
              For consumer guarantee disputes that cannot be resolved directly, you may contact the{" "}
              <a
                href="https://www.consumer.vic.gov.au"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#1A1A18" }}
              >
                Consumer Affairs Victoria
              </a>{" "}
              or the{" "}
              <a
                href="https://www.accc.gov.au"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#1A1A18" }}
              >
                Australian Competition and Consumer Commission (ACCC)
              </a>
              .
            </p>
          </div>
        </section>} />

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
