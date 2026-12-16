import {COUNTRY_OPTIONS} from "@shared/shippingPolicy";
import {expressDeliveryCustomerCopy, qualifiesForComplimentaryGift} from "@shared/deliveryConfiguration";
import { journeySignal } from "@/lib/journey";
import { CONSENT_EVENT } from "@/lib/consent";
import { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Lock, Loader2, UserCheck, Tag, Gift, CreditCard } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import ImageSkeleton from "@/components/ImageSkeleton";
import { useCart } from "@/contexts/CartContext";
import { useSEO } from "@/hooks/useSEO";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import { useReniToast } from "@/hooks/useReniToast";
import { trpc } from "@/lib/trpc";
import { isRateLimited } from "@/lib/requestPolicy";
import { useDeliveryConfiguration } from "@/hooks/useDeliveryConfiguration";
import { isComplimentaryGift } from "@shared/bundle";
import AddressAutocomplete from "@/components/AddressAutocomplete";
import { resolveProductImage } from "@/data/productMedia";

const STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"];

interface FormData {
  country: string;
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  suburb: string;
  state: string;
  postcode: string;
  phone: string;
  giftNote: string;
  newsletter: boolean;
}

const EMPTY_FORM: FormData = {
  country: "AU",
  email: "",
  firstName: "",
  lastName: "",
  address: "",
  suburb: "",
  state: "VIC",
  postcode: "",
  phone: "",
  giftNote: "",
  newsletter: false,
};

export default function CheckoutPage() {
  const toast = useReniToast();
  useSEO({
    title: "Checkout",
    description: "Secure checkout for Reni Cosmetics orders.",
    url: "/checkout",
    noindex: true,
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Capture ?ref= referral code from URL — passed to Stripe so the promo code
  // is auto-applied on the Stripe Checkout page.
  const [referralCode] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get("ref") ?? null;
    } catch {
      return null;
    }
  });

  const { items, addItem, pricing } = useCart();
  const { configuration: deliveryConfiguration } = useDeliveryConfiguration();
  const catalogue=trpc.products.listPublic.useQuery(undefined,{staleTime:30_000});

  // Gift card / store credit state
  const [giftCardCode, setGiftCardCode] = useState("");
  const [giftCardApplied, setGiftCardApplied] = useState(false);
  const [giftCardDiscount, setGiftCardDiscount] = useState(0);
  const [giftCardBalance,setGiftCardBalance]=useState(0);
  const [useStoreCredit, setUseStoreCredit] = useState(false);
  const [storeCreditBalance, setStoreCreditBalance] = useState(0);
  const [storeCreditDiscount, setStoreCreditDiscount] = useState(0);

  const { trackBeginCheckout, trackEvent } = useAnalytics();
  const { customer } = useCustomerAuth();
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [processing, setProcessing] = useState(false);
  const [step, setStep] = useState<"details" | "payment">("details");
  const [saveAddressChecked, setSaveAddressChecked] = useState(false);
  const [tosAccepted, setTosAccepted] = useState(false);
  const prefillApplied = useRef(false);

  // Pre-fill form from signed-in customer profile (runs once when customer loads).
  useEffect(() => {
    if (!customer || prefillApplied.current) return;
    prefillApplied.current = true;
    setForm(prev => ({
      ...prev,
      email: customer.email ?? prev.email,
      firstName: customer.firstName ?? prev.firstName,
      lastName: customer.lastName ?? prev.lastName,
      phone: customer.phone ?? prev.phone,
      address: customer.address ?? prev.address,
      suburb: customer.suburb ?? prev.suburb,
      state: customer.state ?? prev.state,
      postcode: customer.postcode ?? prev.postcode,
    }));
  }, [customer]);

  const individualProductTotal = pricing.merchandiseSubtotal;
  const bundleDiscount = pricing.bundleDiscount;
  const totalNum = pricing.discountedMerchandiseTotal;
  const shippingQuery = trpc.shipping.quote.useQuery({subtotalCents:Math.round(totalNum*100),country:form.country},{retry:false,staleTime:0});
  const shippingReady = shippingQuery.data?.available === true && !shippingQuery.isFetching;
  const shippingUnavailable = shippingQuery.data?.available === false;
  // Mirrors the server packing rule (items incl. a complimentary sample vs the parcel limit) so the
  // customer is told before entering details; the server remains authoritative at payment.
  // The server adds the sample whenever the spend qualifies, even if the cart page (which shows it) was skipped.
  const paidParcelUnits = items.filter(item => !isComplimentaryGift(item, deliveryConfiguration.gift.productSlug)).reduce((total, item) => total + Math.max(0, item.quantity || 0), 0);
  const sampleInParcel = qualifiesForComplimentaryGift(deliveryConfiguration.gift, Math.round(pricing.discountedMerchandiseTotal * 100));
  const parcelItemCount = paidParcelUnits + (sampleInParcel ? 1 : 0);
  const needsPackingAssessment = deliveryConfiguration.parcelLimit.overCapacity === "unavailable_quote" && parcelItemCount > deliveryConfiguration.parcelLimit.maxItems;
  const shipping = shippingQuery.data?.cents != null ? shippingQuery.data.cents/100 : 0;
  const orderTotal = totalNum + shipping;
  useEffect(()=>{setGiftCardDiscount(giftCardApplied ? Math.min(giftCardBalance,orderTotal) : 0);},[giftCardApplied,giftCardBalance,orderTotal]);
  useEffect(()=>{const record=()=>journeySignal("checkout_step",step==="details"?"checkout_details":"checkout_review");record();window.addEventListener(CONSENT_EVENT,record);return()=>window.removeEventListener(CONSENT_EVENT,record)},[step]);

  // Saved addresses for signed-in customers
  const { data: savedAddresses } = trpc.customerAuth.listAddresses.useQuery(
    undefined,
    { enabled: !!customer }
  );
  const saveAddressMutation = trpc.customerAuth.saveAddress.useMutation();

  // Fetch store credit balance for signed-in customers
  const { data: scData } = trpc.storeCredit.getBalance.useQuery(
    undefined,
    { enabled: !!customer && step === "payment" }
  );
  useEffect(() => {
    if (scData) {
      const bal = parseFloat(String(scData.balance ?? "0"));
      setStoreCreditBalance(bal);
      if (useStoreCredit && bal > 0) {
        setStoreCreditDiscount(Math.min(bal, Math.max(0,orderTotal-giftCardDiscount)));
      }
    }
  }, [scData, useStoreCredit, orderTotal, giftCardDiscount]);

  const applyGiftCard = trpc.giftCards.validate.useQuery(
    { code: giftCardCode },
    { enabled: false }
  );

  const captureCart = trpc.cart.capture.useMutation();
  const createSession = trpc.checkout.createSession.useMutation({
    onSuccess: (data) => {
      if (data.url) {
        toast.success("Redirecting to secure payment...");
        // P0-05: Use same-tab redirect instead of window.open (popup blockers block async popups)
        window.location.href = data.url;
      }
      setProcessing(false);
    },
    onError: (err) => {
      // Either expiry message ends this attempt: a new key lets the customer start a fresh checkout.
      if(err.message.startsWith("This checkout has expired.")||err.message.startsWith("Checkout expired.")){checkoutAttempt.current=null;try{sessionStorage.removeItem("reni_checkout_attempt");}catch{}}
      console.error("Stripe session error:", err);
      toast.error(err.message.startsWith("Your order total changed")
        ? "Your order total changed. Refresh checkout to review the latest prices before paying."
        : (err.data?.code === "PRECONDITION_FAILED" || err.data?.code === "CONFLICT") && err.message
          // Customer-safe server explanations (packing limit, stock, destination, expiry): retrying will not help, so say why.
          ? err.message
        : isRateLimited(err)
          // The attempt key is kept, so pressing Pay again resumes this same checkout rather than creating a second one.
          ? "The shop is very busy right now. Your details and cart are kept. Please wait a minute and press Pay again; you will not be charged twice."
          : "Payment could not be initiated. Please try again.");
      // Track payment failure for checkout error analysis (C-13).
      trackEvent("checkout_error", { metadata: { stage: "stripe_session", message: err.message?.slice(0, 200) } });
      setProcessing(false);
    },
  });

  // P1-01: Per-field blur validation errors
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
    // Clear error when user starts typing
    if (fieldErrors[name as keyof FormData]) {
      setFieldErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    const errors: Partial<Record<keyof FormData, string>> = {};
    if (name === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors.email = "Please enter a valid email address.";
    }
    if (form.country === "AU" && name === "postcode" && value && !/^[0-9]{4}$/.test(value.trim())) {
      errors.postcode = "Enter a valid 4-digit Australian postcode.";
    }
    // P1-02: Australian phone validation (optional field)
    if (name === "phone" && value && !/^(\+?61|0)[2-9]\d{8}$/.test(value.replace(/\s/g, ""))) {
      errors.phone = "Enter a valid Australian phone number (e.g. 04xx xxx xxx).";
    }
    if (Object.keys(errors).length > 0) {
      journeySignal("validation_error", "checkout_details");
      setFieldErrors(prev => ({ ...prev, ...errors }));
    }
  };

  const fieldInputStyle = (fieldName: keyof FormData) => ({
    ...inputStyle,
    border: fieldErrors[fieldName] ? "1px solid #C0392B" : inputStyle.border,
  });

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingReady) {
      toast.error(shippingQuery.data?.message ?? "Wait for shipping availability before continuing.");
      return;
    }
    // Run all field validations on submit
    const errors: Partial<Record<keyof FormData, string>> = {};
    if (!form.email) errors.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = "Please enter a valid email address.";
    if (!form.firstName) errors.firstName = "First name is required.";
    if (!form.lastName) errors.lastName = "Last name is required.";
    if (!form.address) errors.address = "Street address is required.";
    if (!form.suburb) errors.suburb = "Suburb is required.";
    if (form.country === "AU" && !form.postcode) errors.postcode = "Postcode is required.";
    else if (form.country === "AU" && !/^[0-9]{4}$/.test(form.postcode.trim())) errors.postcode = "Enter a valid 4-digit Australian postcode.";
    if (form.phone && !/^(\+?61|0)[2-9]\d{8}$/.test(form.phone.replace(/\s/g, ""))) errors.phone = "Enter a valid Australian phone number.";
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error("Please fix the errors below.");
      return;
    }
    // Capture for abandoned-cart recovery (consent-gated; sent only if opted in).
    captureCart.mutate({
      email: form.email,
      customerName: `${form.firstName} ${form.lastName}`.trim(),
      items: items.map(i => ({ name: i.name, qty: i.quantity })),
      subtotal: totalNum,
      acceptsMarketing: form.newsletter,
    });
    // Save address for future orders if customer opted in
    if (customer && saveAddressChecked && form.country === "AU") {
      saveAddressMutation.mutate({
        address: form.address,
        suburb: form.suburb,
        state: form.state as typeof STATES[number] as "VIC",
        postcode: form.postcode,
        firstName: form.firstName || undefined,
        lastName: form.lastName || undefined,
        phone: form.phone || undefined,
        isDefault: !savedAddresses || savedAddresses.length === 0,
      });
    }
    journeySignal("form_submit","checkout_details");
    setStep("payment");
    window.scrollTo(0, 0);
    // Fire begin_checkout when the shopper advances to the payment step.
    trackBeginCheckout({ value: orderTotal, itemCount: items.reduce((s, i) => s + i.quantity, 0) });
  };

  const checkoutAttempt = useRef<{fingerprint:string;key:string}|null>(null);
  const handlePayment = async (e: React.FormEvent) => {
    journeySignal("form_submit","checkout_review");
    e.preventDefault();
    if(!shippingReady){toast.error(shippingQuery.data?.message ?? "Wait for your shipping quote before paying.");return;}
    setProcessing(true);
    const fingerprint = JSON.stringify({items,form,giftCardCode,giftCardApplied,useStoreCredit,referralCode});
    try { checkoutAttempt.current=JSON.parse(sessionStorage.getItem("reni_checkout_attempt") || "null"); } catch {}
    if(checkoutAttempt.current?.fingerprint !== fingerprint) checkoutAttempt.current = {fingerprint,key:crypto.randomUUID()};
    try { sessionStorage.setItem("reni_checkout_attempt",JSON.stringify(checkoutAttempt.current)); } catch {}
    createSession.mutate({
      checkoutKey: checkoutAttempt.current.key,
      items: items.map(item => ({
        name: item.name,
        priceAud: item.priceNum,
        quantity: item.quantity,
        productSlug: item.slug || item.id,
      })),
      customerEmail: form.email,
      customerName: `${form.firstName} ${form.lastName}`,
      expectedShippingCents: Math.round(shipping*100),
      expectedTotalCents: Math.round(Math.max(0,orderTotal-giftCardDiscount-storeCreditDiscount)*100),
      shippingAddress: {
        country: form.country,
        address: form.address,
        suburb: form.suburb,
        state: form.state as "ACT"|"NSW"|"NT"|"QLD"|"SA"|"TAS"|"VIC"|"WA",
        postcode: form.postcode,
        phone: form.phone || undefined,
      },
      giftNote: form.giftNote || undefined,
      acceptsMarketing: form.newsletter,
      origin: window.location.origin,
      referralCode: referralCode || undefined,
      giftCardCode: giftCardApplied && giftCardCode ? giftCardCode.toUpperCase() : undefined,
      useStoreCredit: useStoreCredit && storeCreditBalance > 0,
    });
  };

  const inputClass = "w-full text-sm p-3 outline-none transition-colors";
  const inputStyle = {
    background: "#FAFAF7",
    border: "1px solid rgba(45,44,44,0.18)",
    color: "#2D2C2C",
    fontFamily: "inherit",
  };

  if (items.length === 0) {
    return (
      <PageErrorBoundary pageName="Checkout">
        <div className="min-h-screen" style={{ background: "#F8F9F8" }}>
          <Navbar />
          <main id="main-content" tabIndex={-1} className="container min-h-[60vh] flex items-center justify-center py-28 text-center">
            <section className="max-w-lg">
              <p className="reni-tag mb-5">Checkout</p>
              <h1 className="font-display font-light leading-tight mb-4" style={{ fontSize: "clamp(2rem, 5vw, 3.2rem)", color: "#202426" }}>
                Your cart is empty.
              </h1>
              <p className="mx-auto mb-8 max-w-md text-sm leading-relaxed" style={{ color: "rgba(32,36,38,0.65)" }}>
                Browse the current collection or use the Routine Finder to explore products by your cosmetic concerns and preferences.
              </p>
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/shop" className="atelier-primary-action inline-flex">Browse the collection <ArrowRight size={15} aria-hidden="true" /></Link>
                <Link href="/quiz" className="atelier-secondary-action inline-flex">Use the Routine Finder</Link>
              </div>
            </section>
          </main>
          <Footer />
        </div>
      </PageErrorBoundary>
    );
  }

  return (
    <PageErrorBoundary pageName="Checkout">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />

        <main id="main-content" tabIndex={-1} className="container pt-28 pb-24">
          <h1 className="sr-only">Checkout</h1>
          <div className="pt-6 pb-4 flex items-center gap-4 mb-8">
            <Link href="/cart" className="flex items-center gap-2 text-xs hover:opacity-60 transition-opacity" style={{ color: "rgba(45,44,44,0.45)" }}>
              <ArrowLeft size={12} />
              Back to Cart
            </Link>
            <div className="flex items-center gap-2 ml-auto">
              <Lock size={12} color="#6B7A3E" />
              <span className="text-xs" style={{ color: "rgba(45,44,44,0.45)" }}>Secure Checkout</span>
            </div>
          </div>

          {/* Step indicator — P2-07: aria-current on active step */}
          <nav aria-label="Checkout steps" className="flex items-center gap-3 mb-10">
            <div className="flex items-center gap-2" aria-current={step === "details" ? "step" : undefined}>
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold"
                style={{ background: "#2D2C2C", color: "#EAEADF" }}
              >
                {step === "payment" ? "✓" : "1"}
              </div>
              <span className="text-xs font-medium" style={{ color: step === "details" ? "#2D2C2C" : "rgba(45,44,44,0.6)" }}>
                Delivery Details
              </span>
            </div>
            <div className="w-8 h-px" style={{ background: "rgba(45,44,44,0.2)" }} />
            <div className="flex items-center gap-2" aria-current={step === "payment" ? "step" : undefined}>
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold"
                style={{ background: step === "payment" ? "#2D2C2C" : "rgba(45,44,44,0.15)", color: step === "payment" ? "#EAEADF" : "rgba(45,44,44,0.6)" }}
              >
                2
              </div>
              <span className="text-xs font-medium" style={{ color: step === "payment" ? "#2D2C2C" : "rgba(45,44,44,0.6)" }}>
                Payment
              </span>
            </div>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-16">

            {/* Left - Form */}
            <div className="lg:col-span-2">

              {step === "details" && (
                <form data-journey="checkout_details" onSubmit={handleDetailsSubmit} className="space-y-5" noValidate>
                  <h2 className="font-display text-xl font-light mb-6" style={{ color: "#2D2C2C" }}>
                    Delivery Details
                  </h2>

                  {needsPackingAssessment && <aside role="alert" data-checkout-packing-limit className="mb-4 border border-[#202426]/20 bg-[#EEF1F1] px-4 py-3 text-xs leading-relaxed text-[#202426]">
                    <strong className="block font-medium">This order needs a packing assessment before it can be quoted.</strong>
                    <span>It has {parcelItemCount} items{sampleInParcel ? " including the complimentary sample" : ""}, and one parcel holds up to {deliveryConfiguration.parcelLimit.maxItems}. </span><Link href="/contact" className="underline underline-offset-2">Contact Reni</Link><span> to arrange delivery, or reduce the number of items.</span>
                  </aside>}

                  {/* Pre-fill notice for signed-in customers */}
                  {customer && (
                    <div className="flex items-center gap-2.5 px-4 py-3 rounded-md" style={{ background: "rgba(107,122,62,0.08)", border: "1px solid rgba(107,122,62,0.2)" }}>
                      <UserCheck size={14} color="#6B7A3E" />
                      <span className="text-xs" style={{ color: "rgba(45,44,44,0.7)" }}>
                        Signed in as <strong style={{ color: "#2D2C2C" }}>{customer.email}</strong>. Your saved details have been pre-filled.
                      </span>
                    </div>
                  )}

                  {/* Saved address selector */}
                  {customer && form.country === "AU" && savedAddresses && savedAddresses.length > 0 && (
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Use a saved address
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map(addr => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setForm(prev => ({
                              ...prev,
                              firstName: addr.firstName ?? prev.firstName,
                              lastName: addr.lastName ?? prev.lastName,
                              address: addr.address,
                              suburb: addr.suburb,
                              state: addr.state,
                              postcode: addr.postcode,
                              phone: addr.phone ?? prev.phone,
                            }))}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs transition-all duration-150"
                            style={{
                              background: form.address === addr.address && form.suburb === addr.suburb ? "#2D2C2C" : "#EAEADF",
                              color: form.address === addr.address && form.suburb === addr.suburb ? "#EAEADF" : "rgba(45,44,44,0.7)",
                              border: "1px solid rgba(45,44,44,0.15)",
                            }}
                          >
                            <span>{addr.label ?? "Saved"}</span>
                            <span style={{ opacity: 0.5 }}>· {addr.suburb}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Email Address <span style={{ color: "#6B7A3E" }}>*</span>
                    </label>
                    <input type="email" aria-label="Email address" name="email" value={form.email} onChange={handleChange} onBlur={handleBlur} required
                      placeholder="your@email.com" className={inputClass} style={fieldInputStyle("email")}
                      autoComplete="email" aria-describedby={fieldErrors.email ? "email-error" : undefined} />
                    {fieldErrors.email && <p id="email-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.email}</p>}
                    <div className="flex items-center gap-2 mt-2">
                      <input type="checkbox" id="newsletter" name="newsletter" checked={form.newsletter} onChange={handleChange}
                        className="w-3.5 h-3.5" />
                      <label htmlFor="newsletter" className="text-xs" style={{ color: "rgba(45,44,44,0.5)" }}>
                        Subscribe to Reni updates and exclusive member offers
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        First Name <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      <input type="text" aria-label="First name" name="firstName" value={form.firstName} onChange={handleChange} onBlur={handleBlur} required
                        placeholder="First name" className={inputClass} style={fieldInputStyle("firstName")}
                        autoComplete="given-name" aria-describedby={fieldErrors.firstName ? "firstName-error" : undefined} />
                      {fieldErrors.firstName && <p id="firstName-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.firstName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Last Name <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      <input type="text" aria-label="Last name" name="lastName" value={form.lastName} onChange={handleChange} onBlur={handleBlur} required
                        placeholder="Last name" className={inputClass} style={fieldInputStyle("lastName")}
                        autoComplete="family-name" aria-describedby={fieldErrors.lastName ? "lastName-error" : undefined} />
                      {fieldErrors.lastName && <p id="lastName-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.lastName}</p>}
                    </div>
                  </div>

                  <label className="block text-sm mb-4">Destination country<select aria-label="Destination country" name="country" value={form.country} onChange={e=>{setForm(p=>({...p,country:e.target.value,state:e.target.value==='AU'?'VIC':'',postcode:''}));setFieldErrors({});setStep('details');}} className={inputClass} style={inputStyle}>{COUNTRY_OPTIONS.map(country=><option key={country.code} value={country.code}>{country.label}</option>)}</select></label>
                  {shippingUnavailable && <aside role="alert" className="mb-4 border border-[#202426]/20 bg-[#EEF1F1] px-4 py-3 text-xs leading-relaxed text-[#202426]">
                    <strong className="block font-medium">Shipping is unavailable for this destination.</strong>
                    <span>We cannot offer Standard Parcel delivery here at the moment. </span><Link href="/contact" className="underline underline-offset-2">Contact Reni</Link><span> before ordering.</span>
                  </aside>}
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Street Address <span style={{ color: "#6B7A3E" }}>*</span>
                    </label>
                    {form.country !== "AU" ? <input aria-label="Street address" name="address" value={form.address} onChange={handleChange} required autoComplete="street-address" className={inputClass} style={inputStyle}/> : <AddressAutocomplete
                      value={form.address}
                      onChange={val => { setForm(prev => ({ ...prev, address: val })); if (fieldErrors.address) setFieldErrors(prev => ({ ...prev, address: undefined })); }}
                      onSelect={parts => setForm(prev => ({
                        ...prev,
                        address: parts.address,
                        suburb: parts.suburb || prev.suburb,
                        state: parts.state || prev.state,
                        postcode: parts.postcode || prev.postcode,
                      }))}
                      onBlur={(e) => { if (!e.target.value) setFieldErrors(prev => ({ ...prev, address: "Street address is required." })); }}
                      className={inputClass}
                      style={fieldInputStyle("address")}
                      required
                      aria-describedby={fieldErrors.address ? "address-error" : undefined}
                      aria-invalid={!!fieldErrors.address}
                    />}
                    {fieldErrors.address && <p id="address-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.address}</p>}
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Suburb <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      <input type="text" aria-label="City or suburb" name="suburb" value={form.suburb} onChange={handleChange} onBlur={handleBlur} required
                        placeholder="Suburb" className={inputClass} style={fieldInputStyle("suburb")}
                        autoComplete="address-level2" aria-describedby={fieldErrors.suburb ? "suburb-error" : undefined} />
                      {fieldErrors.suburb && <p id="suburb-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.suburb}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Postcode <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      <input type="text" aria-label="Postal code" name="postcode" value={form.postcode} onChange={handleChange} onBlur={handleBlur} required={form.country === "AU"}
                        placeholder={form.country === "AU" ? "3000" : "Postal code (if applicable)"} maxLength={20} className={inputClass} style={fieldInputStyle("postcode")}
                        autoComplete="postal-code" inputMode={form.country === "AU" ? "numeric" : "text"} aria-describedby={fieldErrors.postcode ? "postcode-error" : undefined} />
                      {fieldErrors.postcode && <p id="postcode-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.postcode}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        State <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      {form.country === "AU" ? <select aria-label="State" name="state" value={form.state} onChange={handleChange}
                        className={inputClass} style={{ ...inputStyle, appearance: "none" as const }}>
                        {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select> : <input aria-label="State or region" name="state" value={form.state} onChange={handleChange} className={inputClass} style={inputStyle} autoComplete="address-level1"/>}
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Phone (optional)
                      </label>
                      <input type="tel" aria-label="Phone" name="phone" value={form.phone} onChange={handleChange} onBlur={handleBlur}
                        placeholder="04xx xxx xxx" className={inputClass} style={fieldInputStyle("phone")}
                        autoComplete="tel" aria-describedby={fieldErrors.phone ? "phone-error" : undefined} />
                      {fieldErrors.phone && <p id="phone-error" className="text-xs mt-1" style={{ color: "#C0392B" }}>{fieldErrors.phone}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Gift Note (optional)
                    </label>
                    <textarea aria-label="Gift note" name="giftNote" value={form.giftNote} onChange={handleChange}
                      placeholder="Add a personal message for the recipient..." rows={3}
                      maxLength={200}
                      className={`${inputClass} resize-none`} style={inputStyle} />
                    {/* P2-11: character counter */}
                    <p className="text-right text-[10px] mt-1" style={{ color: "rgba(45,44,44,0.55)" }}>
                      {form.giftNote.length}/200
                    </p>
                  </div>

                  {/* Save address for next time */}
                  {customer && form.country === "AU" && (
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="saveAddress"
                        checked={saveAddressChecked}
                        onChange={e => setSaveAddressChecked(e.target.checked)}
                        className="w-3.5 h-3.5"
                      />
                      <label htmlFor="saveAddress" className="text-xs" style={{ color: "rgba(45,44,44,0.55)" }}>
                        Save this address for future orders
                      </label>
                    </div>
                  )}

                  {/* Terms of Service acceptance */}
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="tosAccepted"
                      checked={tosAccepted}
                      onChange={e => setTosAccepted(e.target.checked)}
                      className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                    />
                    <label htmlFor="tosAccepted" className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.65)" }}>
                      I have read and agree to the{" "}
                      <Link href="/terms" className="underline" style={{ color: "#2D2C2C" }}>Terms &amp; Conditions</Link>{" "}and{" "}
                      <Link href="/privacy" className="underline" style={{ color: "#2D2C2C" }}>Privacy Policy</Link>.
                    </label>
                  </div>

                  <div
                    className="p-4 text-xs leading-relaxed"
                    style={{ background: "#EAEADF", color: "rgba(45,44,44,0.6)" }}
                  >
                    Select your destination for shipping availability and charges. International delivery is available only to supported Standard Parcel destinations.
                  </div>

                  <button
                    type="submit"
                    disabled={!tosAccepted || !shippingReady || needsPackingAssessment}
                    className="w-full flex items-center justify-center gap-2 py-4 text-xs font-medium tracking-widest uppercase transition-opacity"
                    style={{ background: tosAccepted && shippingReady && !needsPackingAssessment ? "#2D2C2C" : "#9A9A8E", color: "#EAEADF", cursor: tosAccepted && shippingReady && !needsPackingAssessment ? "pointer" : "not-allowed" }}
                  >
                    Continue to Payment <ArrowRight size={13} />
                  </button>
                </form>
              )}

              {step === "payment" && (
                <form data-journey="checkout_review" onSubmit={handlePayment} className="space-y-5">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="font-display text-xl font-light" style={{ color: "#2D2C2C" }}>
                      Payment
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep("details")}
                      className="text-xs hover:opacity-60 transition-opacity"
                      style={{ color: "rgba(45,44,44,0.45)" }}
                    >
                      ← Edit details
                    </button>
                  </div>

                  {/* Referral discount banner */}
                  {referralCode && (
                    <div
                      className="flex items-center gap-2 px-4 py-3 text-xs"
                      style={{ background: "rgba(107,122,62,0.08)", border: "1px solid rgba(107,122,62,0.25)" }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6B7A3E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      <span style={{ color: "#6B7A3E" }}>
                        Referral code <strong>{referralCode.toUpperCase()}</strong> is recorded with this order. It does not change the price shown.
                      </span>
                    </div>
                  )}

                  {/* Delivery summary */}
                  <div className="p-4 text-xs" style={{ background: "#EAEADF" }}>
                    <p className="font-medium mb-1" style={{ color: "#2D2C2C" }}>Delivering to:</p>
                    <p style={{ color: "rgba(45,44,44,0.6)" }}>
                      {form.firstName} {form.lastName} · {form.address}, {form.suburb} {form.state} {form.postcode}, {form.country}
                    </p>
                    <p style={{ color: "rgba(45,44,44,0.6)" }}>{form.email}</p>
                  </div>

                  {/* Security badges row */}
                  <div className="flex flex-wrap items-center gap-3 py-3" style={{ borderTop: "1px solid rgba(45,44,44,0.08)", borderBottom: "1px solid rgba(45,44,44,0.08)" }}>
                    <div className="flex items-center gap-1.5">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6B7A3E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      <span className="text-[10px] font-medium" style={{ color: "rgba(45,44,44,0.55)" }}>SSL Encrypted</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6B7A3E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                      <span className="text-[10px] font-medium" style={{ color: "rgba(45,44,44,0.55)" }}>Secured by Stripe</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6B7A3E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      <span className="text-[10px] font-medium" style={{ color: "rgba(45,44,44,0.55)" }}>30-day unopened return window</span>
                    </div>
                  </div>

                  {/* Gift Card Redemption */}
                  <div className="space-y-3 p-4" style={{ background: "#EAEADF" }}>
                    <div className="flex items-center gap-2 mb-2">
                      <Gift size={13} style={{ color: "#2D2C2C" }} />
                      <span className="text-xs font-medium" style={{ color: "#2D2C2C" }}>Gift Card</span>
                    </div>
                    {!giftCardApplied ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={giftCardCode}
                          onChange={e => setGiftCardCode(e.target.value.toUpperCase())}
                          placeholder="Enter gift card code"
                          maxLength={32}
                          className="flex-1 text-xs p-2.5 outline-none"
                          style={{ background: "#FAFAF7", border: "1px solid rgba(45,44,44,0.18)", color: "#2D2C2C", fontFamily: "inherit" }}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!giftCardCode.trim()) return;
                            try {
                              const result = await applyGiftCard.refetch();
                              if (result.data?.valid && result.data.balance && parseFloat(String(result.data.balance)) > 0) {
                                const bal = parseFloat(String(result.data.balance));
                                const disc = Math.min(bal, orderTotal);
                                setGiftCardBalance(bal);
                                setGiftCardDiscount(disc);
                                setGiftCardApplied(true);
                                toast.success(`Gift card applied — $${disc.toFixed(2)} off`);
                              } else {
                                toast.error("Invalid or expired gift card code.");
                              }
                            } catch {
                              toast.error("Could not validate gift card. Please try again.");
                            }
                          }}
                          className="px-3 py-2 text-xs font-medium tracking-widest uppercase"
                          style={{ background: "#2D2C2C", color: "#EAEADF" }}
                        >
                          Apply
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2" style={{ color: "#6B7A3E" }}>
                          <Tag size={12} />
                          <span>{giftCardCode} — <strong>-${giftCardDiscount.toFixed(2)}</strong> applied</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setGiftCardApplied(false); setGiftCardDiscount(0); }}
                          className="text-[10px] underline"
                          style={{ color: "rgba(45,44,44,0.45)" }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Store Credit */}
                  {storeCreditBalance > 0 && (
                    <div className="p-4" style={{ background: "#EAEADF" }}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CreditCard size={13} style={{ color: "#2D2C2C" }} />
                          <div>
                            <span className="text-xs font-medium" style={{ color: "#2D2C2C" }}>Store Credit</span>
                            <span className="text-[10px] ml-2" style={{ color: "rgba(45,44,44,0.55)" }}>
                              ${storeCreditBalance.toFixed(2)} available
                            </span>
                          </div>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={useStoreCredit}
                            onChange={e => {
                              setUseStoreCredit(e.target.checked);
                              if (e.target.checked) {
                                setStoreCreditDiscount(Math.min(storeCreditBalance, orderTotal - giftCardDiscount));
                              } else {
                                setStoreCreditDiscount(0);
                              }
                            }}
                            className="w-3.5 h-3.5"
                          />
                          <span className="text-xs" style={{ color: "#2D2C2C" }}>
                            Apply {useStoreCredit ? `(-$${storeCreditDiscount.toFixed(2)})` : ""}
                          </span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Stripe Checkout info block */}
                  <div
                    className="p-6 text-center"
                    style={{ background: "rgba(107,122,62,0.05)", border: "1px solid rgba(107,122,62,0.2)" }}
                  >
                    <Lock size={20} color="#6B7A3E" className="mx-auto mb-3" />
                    <p className="text-sm font-medium mb-1" style={{ color: "#2D2C2C" }}>You'll be redirected to Stripe</p>
                    <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.55)" }}>
                      Clicking "Place Order" opens Stripe's secure hosted payment page. Your card details are processed directly by Stripe and never touch our servers.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 mt-4">
                      {["Visa", "Mastercard", "Amex", "Apple Pay", "Google Pay"].map(m => (
                        <span key={m} className="text-[9px] font-semibold px-2 py-1"
                          style={{ background: "rgba(45,44,44,0.06)", color: "rgba(45,44,44,0.5)", border: "1px solid rgba(45,44,44,0.1)" }}>
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!shippingReady || processing || needsPackingAssessment}
                    className="w-full flex items-center justify-center gap-2 py-4 text-xs font-medium tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-50"
                    style={{ background: "#2D2C2C", color: "#EAEADF" }}
                  >
                    {processing ? (
                      <><Loader2 size={14} className="animate-spin" /> Preparing Checkout…</>
                    ) : (
                      <><Lock size={13} /> Place Order - ${Math.max(0, orderTotal - giftCardDiscount - storeCreditDiscount).toFixed(2)} AUD</>
                    )}
                  </button>

                  <p className="text-[10px] text-center" style={{ color: "rgba(45,44,44,0.55)" }}>
                    Your payment is processed securely by Stripe. We never store your card details. Prices are in AUD.
                  </p>
                </form>
              )}
            </div>

            {/* Right - Order summary */}
            <div className="lg:col-span-1">
              <div className="p-5" style={{ background: "#EAEADF", position: "sticky", top: "100px" }}>
                <h3 className="font-display text-base font-medium mb-4" style={{ color: "#2D2C2C" }}>
                  Order Summary
                </h3>
                <div className="space-y-3 mb-4">
                  {items.map(item => (
                    <div key={item.id} className="flex items-center gap-3">
                      <div className="relative flex-shrink-0">
                        {isComplimentaryGift(item, deliveryConfiguration.gift.productSlug) ? (
                          <div className="flex items-center justify-center" style={{ width: 52, height: 52, background: "#F2F2EC" }} aria-hidden="true">
                            <Gift size={16} style={{ color: "#6B7A3E" }} />
                          </div>
                        ) : (
                          <ImageSkeleton
                            src={item.image}
                            alt={item.name}
                            containerStyle={{ width: 52, height: 52, background: "#F2F2EC" }}
                            objectFit="contain"
                            padding="0.25rem"
                          />
                        )}
                        <span
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold"
                          style={{ background: "#2D2C2C", color: "#EAEADF" }}
                        >
                          {item.quantity}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate" style={{ color: "#2D2C2C" }}>{item.name}</p>
                        <p className="text-[10px]" style={{ color: "rgba(45,44,44,0.45)" }}>{item.size}</p>
                      </div>
                      <span className="text-xs font-medium flex-shrink-0" style={{ color: "#2D2C2C" }}>
                        ${(item.priceNum * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                {/* Complete Your Protocol — cross-sell row: show products not yet in cart */}
                {(() => {
                  const PROTOCOL_PRODUCTS = (catalogue.data??[]).filter(p=>p.available&&p.status==='live'&&p.stockQty>0&&Number(p.price)>0).map(p=>({id:p.slug,slug:p.slug,name:p.name,price:`$${Number(p.price).toFixed(2)} AUD`,priceNum:Number(p.price),image:resolveProductImage(p.slug,p.image??''),size:p.size??''}));
                  const missing = PROTOCOL_PRODUCTS.filter(p => !items.some(i => i.slug === p.slug));
                  if (missing.length === 0 || missing.length === PROTOCOL_PRODUCTS.length) return null;
                  return (
                    <div className="mb-4 p-3" style={{ background: "rgba(201,169,110,0.08)", border: "1px solid rgba(201,169,110,0.25)" }}>
                      <p className="text-[9px] tracking-widest uppercase font-medium mb-2" style={{ color: "rgba(201,169,110,0.8)" }}>Complete Your Protocol</p>
                      <div className="space-y-2">
                        {missing.slice(0, 2).map(p => (
                          <div key={p.id} className="flex items-center gap-2">
                            <img src={p.image} alt={p.name} className="w-8 h-8 object-contain flex-shrink-0" style={{ background: '#F2F2EC' }} />
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-medium truncate" style={{ color: '#2D2C2C' }}>{p.name}</p>
                              <p className="text-[9px]" style={{ color: 'rgba(45,44,44,0.45)' }}>{p.price.replace(' AUD', '')}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => addItem(p)}
                              aria-label={`Add ${p.name} to bag`}
                              className="text-[9px] font-medium tracking-widest uppercase px-2 py-1 flex-shrink-0"
                              style={{ background: '#2D2C2C', color: '#EAEADF' }}
                            >
                              Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                <div className="border-t pt-3 space-y-2" style={{ borderColor: "rgba(45,44,44,0.12)" }}>
                  {/* Dispatch timing. A carrier ETA is not shown until one can be calculated reliably. */}
                  <div className="flex items-start justify-between text-[10px] pb-2 mb-1" style={{ borderBottom: "1px solid rgba(45,44,44,0.08)", color: "rgba(45,44,44,0.6)" }}>
                    <span className="flex items-center gap-1">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#6B7A3E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                      Dispatch
                    </span>
                    <span className="text-right font-medium" style={{ color: "#6B7A3E" }}>Within {deliveryConfiguration.support.dispatchBusinessDays} business day{deliveryConfiguration.support.dispatchBusinessDays === 1 ? "" : "s"} from {deliveryConfiguration.support.dispatchPostcode}</span>
                  </div>
                  <p className="text-[10px] leading-relaxed pb-2" style={{ color: "rgba(45,44,44,0.55)" }}>{form.country === "AU" ? deliveryConfiguration.support.domesticTransitEstimate : deliveryConfiguration.support.internationalTransitEstimate} Estimates are not guarantees.</p>
                  {deliveryConfiguration.support.expressStatus !== "available" && <p className="text-[10px] leading-relaxed pb-2" style={{ color: "rgba(45,44,44,0.55)" }}>{expressDeliveryCustomerCopy(deliveryConfiguration.support.expressStatus)}</p>}
                  <div className="flex justify-between text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>
                    <span>{bundleDiscount > 0 ? "Individual product total" : "Subtotal"}</span>
                    <span>${individualProductTotal.toFixed(2)}</span>
                  </div>
                  {bundleDiscount > 0 && (
                    <>
                      <div className="flex justify-between text-xs" style={{ color: "#6B7A3E" }}>
                        <span>Complete Protocol bundle saving</span>
                        <span>−${bundleDiscount.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>
                        <span>Bundle subtotal</span>
                        <span>${totalNum.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>
                    <span>Shipping{!shippingReady && <span role="status" className="block text-xs max-w-48">{shippingQuery.error ? "Shipping quote unavailable. Please retry." : shippingQuery.data?.message ?? "Calculating destination rate…"}</span>}</span>
                    <span data-journey="shipping" data-journey-section="shipping" data-journey-shipping={shippingReady ? Math.round(shipping*100) : undefined} style={{ color: shipping === 0 ? "#6B7A3E" : "#2D2C2C" }}>
                      {!shippingReady ? "Awaiting quote" : shipping === 0 ? "Free" : `A$${shipping.toFixed(2)}`}
                    </span>
                  </div>
                  {(giftCardDiscount > 0 || storeCreditDiscount > 0) && (
                    <div className="flex justify-between text-xs" style={{ color: "#6B7A3E" }}>
                      <span>Discounts</span>
                      <span>-${(giftCardDiscount + storeCreditDiscount).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-semibold pt-1 border-t" style={{ borderColor: "rgba(45,44,44,0.12)", color: "#2D2C2C" }}>
                    <span>Total</span>
                    <div className="text-right">
                      <div>${Math.max(0, orderTotal - giftCardDiscount - storeCreditDiscount).toFixed(2)} AUD</div>
                      <div className="text-[10px] font-normal" style={{ color: "rgba(45,44,44,0.45)" }}>{form.country === "AU" ? "Prices in AUD, including GST" : "Prices in AUD"}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </main>
      </div>
    </PageErrorBoundary>
  );
}
