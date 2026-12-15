import { useState, useEffect } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";
import { useReniToast } from "@/hooks/useReniToast";

const BENEFITS = [
  {
    title: "Evidence in Context",
    body: "Reni presents current product information, practical cosmetic-use guidance and ingredient-study context clearly. Ingredient research is not presented as finished-product clinical evidence.",
  },
  {
    title: "Exclusive Trade Pricing",
    body: "Approved trade terms, pricing and order requirements are discussed after an enquiry is reviewed.",
  },
  {
    title: "Training and Support",
    body: "Available product information and use guidance can be discussed during the trade-enquiry process.",
  },
  {
    title: "Clear Trade Terms",
    body: "Trade terms, pricing and order requirements are discussed with eligible partners after an enquiry is reviewed.",
  },
];

const SUITABLE_FOR = [
  "Dermatology clinics",
  "Cosmetic medicine practices",
  "Medical spas and aesthetic clinics",
  "High-end day spas and wellness centres",
  "Luxury hotel spas",
  "Independent skincare retailers",
  "Online beauty retailers",
];

interface FormState {
  name: string;
  email: string;
  businessName: string;
  businessType: string;
  location: string;
  message: string;
}

const EMPTY: FormState = {
  name: "",
  email: "",
  businessName: "",
  businessType: "",
  location: "",
  message: "",
};

export default function WholesalePage() {
  useSEO({
    title: "Wholesale and Trade Enquiries",
    description: "Partner with Reni Cosmetics as a wholesale or trade stockist for considered cosmetic skincare and clear product information.",
    url: "/wholesale",
    type: "website",
    breadcrumbs: [
      { name: "Home", url: "/" },
      { name: "Wholesale", url: "/wholesale" },
    ],
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const toast = useReniToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [submitted, setSubmitted] = useState(false);

  const sendMessage = trpc.messages.save.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      setForm(EMPTY);
      toast.success("Enquiry received. We'll be in touch within 2 business days.");
    },
    onError: () => {
      toast.error("Could not send your enquiry. Please try again or email us directly.");
    },
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.businessName || !form.message) {
      toast.error("Please fill in all required fields.");
      return;
    }
    const subject = `Wholesale Enquiry — ${form.businessName}`;
    const message = `Business: ${form.businessName}\nType: ${form.businessType || "Not specified"}\nLocation: ${form.location || "Not specified"}\n\n${form.message}`;
    sendMessage.mutate({ name: form.name, email: form.email, subject, message });
  };

  const inputClass = "w-full text-sm p-3 outline-none transition-colors";
  const inputStyle = {
    background: "#FAFAF7",
    border: "1px solid rgba(45,44,44,0.18)",
    color: "#2D2C2C",
    fontFamily: "inherit",
  };

  return (
    <PageErrorBoundary pageName="Wholesale">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Hero */}
        <section className="pt-36 pb-20" style={{ background: "#1A1A18" }}>
          <div className="container max-w-3xl">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-6" style={{ color: "#D5DFDE" }}>
              Trade and Wholesale
            </p>
            <h1 className="font-display text-5xl md:text-6xl font-light leading-tight mb-6" style={{ color: "#FAFAF8" }}>
              Partner with Reni Cosmetics
            </h1>
            <p className="text-base leading-relaxed" style={{ color: "#DCE5E3" }}>
              We work with clinics, spas and premium retailers interested in considered cosmetic skincare and clear product information.
            </p>
          </div>
        </section>

        {/* Benefits */}
        <section className="py-20">
          <div className="container max-w-4xl">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-3" style={{ color: "rgba(201,169,110,0.8)" }}>
              Why Partner with Us
            </p>
            <h2 className="font-display text-3xl font-light mb-12" style={{ color: "#2D2C2C" }}>
              What Trade Partners Receive
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {BENEFITS.map((b, i) => (
                <div key={i} className="p-6" style={{ background: "#EAEADF" }}>
                  <p className="text-[9px] tracking-[0.25em] uppercase font-medium mb-3" style={{ color: "rgba(45,44,44,0.35)" }}>
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h3 className="font-display text-lg font-medium mb-3" style={{ color: "#2D2C2C" }}>{b.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.65)" }}>{b.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Suitable for */}
        <section className="py-16 border-y" style={{ borderColor: "rgba(45,44,44,0.1)" }}>
          <div className="container max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div>
                <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-3" style={{ color: "rgba(201,169,110,0.8)" }}>
                  Ideal Partners
                </p>
                <h2 className="font-display text-3xl font-light mb-4" style={{ color: "#2D2C2C" }}>
                  Who We Work With
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.6)" }}>
                  We work with partners who value considered cosmetic skincare, practical use guidance and transparent product information.
                </p>
              </div>
              <div>
                <ul className="space-y-2">
                  {SUITABLE_FOR.map((item, i) => (
                    <li key={i} className="flex items-center gap-3 text-sm" style={{ color: "#2D2C2C" }}>
                      <span className="w-1 h-1 rounded-full flex-shrink-0" style={{ background: "#C9A96E" }} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Enquiry form */}
        <section className="py-20">
          <div className="container max-w-2xl atelier-service-form">
            <p className="text-[10px] tracking-[0.3em] uppercase font-medium mb-3" style={{ color: "rgba(201,169,110,0.8)" }}>
              Get in Touch
            </p>
            <h2 className="font-display text-3xl font-light mb-3" style={{ color: "#2D2C2C" }}>
              Trade Enquiry
            </h2>
            <p className="text-sm leading-relaxed mb-10" style={{ color: "rgba(45,44,44,0.6)" }}>
              Complete the form below and a member of our wholesale team will respond within 2 business days. Alternatively, email us directly at{" "}
              <a href="mailto:wholesale@renicosmetics.com" className="underline" style={{ color: "#2D2C2C" }}>
                wholesale@renicosmetics.com
              </a>.
            </p>

            {submitted ? (
              <div className="p-8 text-center" style={{ background: "#EAEADF" }}>
                <p className="font-display text-2xl font-light mb-3" style={{ color: "#2D2C2C" }}>Enquiry Received</p>
                <p className="text-sm mb-6" style={{ color: "rgba(45,44,44,0.6)" }}>
                  Thank you for your interest in partnering with Reni Cosmetics. We'll review your enquiry and respond within 2 business days.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="text-xs font-medium tracking-widest uppercase underline"
                  style={{ color: "rgba(45,44,44,0.5)" }}
                >
                  Submit another enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Your Name <span style={{ color: "#C0392B" }}>*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      required
                      className={inputClass}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Email Address <span style={{ color: "#C0392B" }}>*</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      required
                      className={inputClass}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                    Business Name <span style={{ color: "#C0392B" }}>*</span>
                  </label>
                  <input
                    type="text"
                    name="businessName"
                    value={form.businessName}
                    onChange={handleChange}
                    required
                    className={inputClass}
                    style={inputStyle}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Business Type
                    </label>
                    <select
                      name="businessType"
                      value={form.businessType}
                      onChange={handleChange}
                      className={inputClass}
                      style={inputStyle}
                    >
                      <option value="">Select type</option>
                      <option value="Dermatology clinic">Dermatology clinic</option>
                      <option value="Cosmetic medicine practice">Cosmetic medicine practice</option>
                      <option value="Medical spa">Medical spa</option>
                      <option value="Day spa or wellness centre">Day spa or wellness centre</option>
                      <option value="Hotel spa">Hotel spa</option>
                      <option value="Skincare retailer">Skincare retailer</option>
                      <option value="Online retailer">Online retailer</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Location (City, State)
                    </label>
                    <input
                      type="text"
                      name="location"
                      value={form.location}
                      onChange={handleChange}
                      placeholder="e.g. Melbourne, VIC"
                      className={inputClass}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                    Tell us about your business and what you're looking for <span style={{ color: "#C0392B" }}>*</span>
                  </label>
                  <textarea
                    name="message"
                    value={form.message}
                    onChange={handleChange}
                    required
                    rows={5}
                    placeholder="Describe your business, client base, and what products you're interested in stocking..."
                    className={`${inputClass} resize-none`}
                    style={inputStyle}
                  />
                </div>
                <div
                  className="p-4 text-xs leading-relaxed"
                  style={{ background: "#EAEADF", color: "rgba(45,44,44,0.6)" }}
                >
                  By submitting this form, you agree to our{" "}
                  <Link href="/privacy" className="underline" style={{ color: "#2D2C2C" }}>Privacy Policy</Link>.
                  We do not sell, rent or trade your personal information for third-party marketing. See the Privacy Policy for how service providers may handle information to support our services.
                </div>
                <button
                  type="submit"
                  disabled={sendMessage.isPending}
                  className="w-full flex items-center justify-center gap-2 py-4 text-xs font-medium tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-50 atelier-service-primary"
                  style={{ background: "#2D2C2C", color: "#EAEADF" }}
                >
                  {sendMessage.isPending ? "Sending..." : "Submit Enquiry"}
                </button>
              </form>
            )}
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
