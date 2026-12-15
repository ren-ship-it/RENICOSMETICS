import { confirmJourneyPurchase } from "@/lib/journey";
import { CONSENT_EVENT } from "@/lib/consent";
import { useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { CheckCircle, ArrowRight } from "lucide-react";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/contexts/CartContext";

// Upsell: show one product from the catalogue that is not in the current order
function PostPurchaseUpsell() {
  const { data: products } = trpc.products.listPublic.useQuery();
  const { addItem, isInCart } = useCart();
  // Pick a product that isn't already in the cart — first available one
  const upsell = products?.find(p => p.available && !isInCart(p.slug));
  if (!upsell) return null;
  const price = typeof upsell.price === 'string' ? parseFloat(upsell.price) : Number(upsell.price);
  return (
    <div className="text-left p-6 mb-10" style={{ border: "1px solid rgba(45,44,44,0.1)" }}>
      <p className="text-xs font-medium tracking-widest uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>Complete Your Protocol</p>
      <div className="flex items-start gap-4">
        {upsell.image && (
          <img src={upsell.image} alt={upsell.name} className="w-16 h-16 object-cover flex-shrink-0" style={{ background: "#EAEADF" }} />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold mb-1" style={{ color: "#2D2C2C" }}>{upsell.name}</p>
          <p className="text-xs mb-3" style={{ color: "rgba(45,44,44,0.55)", lineHeight: "1.6" }}>{upsell.tagline ?? upsell.description?.slice(0, 90)}</p>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium" style={{ color: "#2D2C2C" }}>${price.toFixed(2)}</span>
            <button
              onClick={() => addItem({ id: upsell.slug, name: upsell.name, price: price.toFixed(2), priceNum: price, image: upsell.image ?? '', size: upsell.size ?? '', slug: upsell.slug })}
              className="text-xs font-medium tracking-widest uppercase flex items-center gap-1.5 hover:opacity-70 transition-opacity"
              style={{ color: "#2D2C2C" }}
            >
              Add to Cart <ArrowRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage() {
  useSEO({
    title: "Order Confirmed",
    description: "Your Reni Cosmetics order has been placed successfully.",
    url: "/order-confirmation",
    noindex: true,
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const search = useSearch();
  const params = new URLSearchParams(search);
  const sessionId=params.get("session_id");
  const {settlePurchased}=useCart();
  const status=trpc.checkout.status.useQuery({sessionId:sessionId||""},{enabled:!!sessionId,retry:1,refetchInterval:query=>query.state.data?.status==="paid"||query.state.data?.status==="expired"?false:3000});
  const receipt=status.data?.status==="paid"?status.data:null;
  const orderNumber=receipt?.orderNumber;
  const {trackPurchase}=useAnalytics();
  useEffect(()=>{const record=()=>{if(receipt&&sessionId)void confirmJourneyPurchase(sessionId)};record();window.addEventListener(CONSENT_EVENT,record);return()=>window.removeEventListener(CONSENT_EVENT,record)},[receipt,sessionId]);
  useEffect(()=>{
    if(!receipt||!sessionId)return;
    settlePurchased(sessionId,receipt.items);
    try { sessionStorage.removeItem("reni_checkout_attempt"); } catch {}
    const marker="reni_purchase_tracked:"+sessionId;
    if(!sessionStorage.getItem(marker)){trackPurchase({transactionId:sessionId,value:receipt.total});sessionStorage.setItem(marker,"1");}
  },[receipt,sessionId,settlePurchased,trackPurchase]);
  if(!receipt)return <PageErrorBoundary pageName="Order confirmation"><Navbar/><main id="main-content" tabIndex={-1} className="container pt-36 pb-24 text-center" aria-live="polite"><h1 className="text-2xl mb-4">{!sessionId||status.isError?"We could not verify this order":status.data?.status==="expired"?"Checkout expired":"Confirming your payment"}</h1><p>{!sessionId||status.isError?"Check your confirmation email or contact our team with your payment reference.":status.data?.status==="expired"?"Your reserved items and credit have been released.":"Your payment may still be processing. We will confirm the order after payment is verified. Please do not pay again."}</p><Link href="/account" className="underline">View your account</Link></main><Footer/></PageErrorBoundary>;

  return (
    <PageErrorBoundary pageName="Order Confirmation">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        <div className="container pt-28 pb-24">
          <div className="max-w-2xl mx-auto text-center py-16">

            <CheckCircle size={48} color="#6B7A3E" className="mx-auto mb-6" />

            <h1
              className="font-display font-light mb-3"
              style={{ fontSize: "clamp(2rem, 5vw, 3rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}
            >
              Order Confirmed.
            </h1>
            <p className="text-sm mb-2" style={{ color: "rgba(45,44,44,0.55)" }}>
              Thank you for your order. Your payment is confirmed. Your confirmation email will follow.
            </p>
            <p className="text-xs font-medium mb-10" style={{ color: "rgba(45,44,44,0.55)" }}>
              Order reference: <span style={{ color: "#2D2C2C" }}>{orderNumber}</span>
            </p>

            {/* What happens next */}
            <div className="text-left p-6 mb-10" style={{ background: "#EAEADF" }}>
              <h2 className="font-display text-base font-medium mb-4" style={{ color: "#2D2C2C" }}>
                What happens next
              </h2>
              <div className="space-y-4">
                {[
                  { step: "01", title: "Order Processing", desc: "Your order is being prepared. We'll dispatch within 1 business day." },
                  { step: "02", title: "Dispatch Confirmation", desc: "You'll receive a dispatch email with your tracking number." },
                  { step: "03", title: "Delivery", desc: "Standard delivery takes 2-5 business days to most Australian addresses." },
                ].map(({ step, title, desc }) => (
                  <div key={step} className="flex items-start gap-4">
                    <span
                      className="font-display font-light flex-shrink-0"
                      style={{ fontSize: "1.2rem", color: "rgba(45,44,44,0.2)", lineHeight: 1 }}
                    >
                      {step}
                    </span>
                    <div>
                      <p className="text-xs font-semibold mb-0.5" style={{ color: "#2D2C2C" }}>{title}</p>
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.55)" }}>{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Protocol start guide */}
            <div className="text-left p-6 mb-10" style={{ border: "1px solid rgba(45,44,44,0.1)" }}>
              <h2 className="font-display text-base font-medium mb-3" style={{ color: "#2D2C2C" }}>
                Start your protocol
              </h2>
              <p className="text-xs mb-4" style={{ color: "rgba(45,44,44,0.55)" }}>
                While you wait, read our layering guide to get the most from your Reni products from day one.
              </p>
              <Link
                href="/system"
                className="flex items-center gap-2 text-xs font-medium tracking-widest uppercase hover:opacity-70 transition-opacity"
                style={{ color: "#2D2C2C" }}
              >
                View The System <ArrowRight size={12} />
              </Link>
            </div>

            {/* Post-purchase upsell — one complementary product */}
            <PostPurchaseUpsell />

            {/* Referral CTA — highest-intent moment for referral conversion */}
            <div
              className="text-left p-6 mb-10"
              style={{ background: "#2D2C2C" }}
            >
              <p className="text-xs font-medium tracking-widest uppercase mb-2" style={{ color: "rgba(255,255,255,0.45)" }}>Give $20, Get $20</p>
              <h2 className="font-display text-base font-medium mb-3" style={{ color: "#FAFAF7" }}>
                Share Reni with someone who takes their skin seriously.
              </h2>
              <p className="text-xs mb-5" style={{ color: "rgba(255,255,255,0.6)", lineHeight: "1.7" }}>
                When they place their first order using your referral link, you both receive <strong style={{ color: "#FAFAF7" }}>$20 off</strong> your next purchase. No limits on referrals.
              </p>
              <Link href="/referral">
                <button className="btn-reni-outline flex items-center gap-2" style={{ borderColor: "rgba(255,255,255,0.3)", color: "#FAFAF7" }}>
                  Get Your Referral Link <ArrowRight size={13} />
                </button>
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/shop">
                <button className="btn-reni-dark flex items-center gap-2">
                  Continue Shopping <ArrowRight size={13} />
                </button>
              </Link>
              <Link href="/journal">
                <button className="btn-reni-outline">Read the Journal</button>
              </Link>
            </div>

          </div>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
