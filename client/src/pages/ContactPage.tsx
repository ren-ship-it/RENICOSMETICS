import { useState, useEffect, useRef } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Mail, Clock, MapPin, ArrowRight, Loader2 } from "lucide-react";
import { useReniToast } from "@/hooks/useReniToast";
import { trpc } from "@/lib/trpc";
import { useDeliveryConfiguration } from "@/hooks/useDeliveryConfiguration";

const CONTACT_TOPICS = [
  "Product Question",
  "Order Enquiry",
  "Return or Exchange",
  "Stockist / Wholesale",
  "Press & Media",
  "General Enquiry",
];

function newRequestId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "");
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`.padEnd(16, "0");
  }
}

export default function ContactPage() {
  const toast = useReniToast();
  const { configuration } = useDeliveryConfiguration();
  const support = configuration.support;
  const responsePromise = `within ${support.supportResponseBusinessDays} business day${support.supportResponseBusinessDays === 1 ? "" : "s"}, ${support.supportBusinessDaysLabel}`;
  useSEO({
    title: "Concierge",
    description: `Speak with the Reni team directly. Every enquiry is read and responded to ${responsePromise}.`,
    url: "/contact",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState({ name: "", email: "", topic: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [ackQueued, setAckQueued] = useState(false);
  const { data: siteSettings } = trpc.siteSettings.getAll.useQuery(undefined, { staleTime: 60_000 });
  // Owner-controlled switch (off by default). Copy must stay truthful either way.
  const ackEnabled = siteSettings?.enquiry_ack_email_enabled === "true";
  const successRef = useRef<HTMLDivElement>(null);
  // One idempotency key per enquiry: pressing Send again after a lost response or
  // network error returns the same saved enquiry instead of creating a duplicate.
  const requestIdRef = useRef<string>(newRequestId());
  const saveMessage = trpc.messages.save.useMutation();

  // Move focus to the confirmation so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (submitted) successRef.current?.focus();
  }, [submitted]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }
    setSending(true);
    try {
      // Saved server-side (DB record + owner notification via tRPC).
      const result = await saveMessage.mutateAsync({
        name: form.name,
        email: form.email,
        subject: form.topic || "General Enquiry",
        message: form.message,
        requestId: requestIdRef.current,
      });
      setReference(result.reference);
      setAckQueued(result.acknowledgement === "queued");
      setSubmitted(true);
      toast.success(`Enquiry received. We will respond ${responsePromise}.`);
    } catch (_) {
      toast.error(`We could not confirm that your enquiry was received. It is safe to press Send again (it will not be duplicated), or email ${support.supportEmail} directly.`);
    } finally {
      setSending(false);
    }
  };

  const inputStyle = {
    background: "#EAEADF",
    color: "#2D2C2C",
    border: "1px solid rgba(45,44,44,0.15)",
    width: "100%",
    padding: "12px 14px",
    fontSize: "13px",
    fontFamily: "inherit",
  };

  return (
    <PageErrorBoundary>
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Header */}
        <div className="pt-28 pb-12" style={{ background: "#FFFFFF", borderBottom: "3px solid #2D2C2C" }}>
          <div className="container">
            <div className="flex items-center gap-3 mb-5">
              <Mail size={14} color="rgba(45,44,44,0.6)" />
              <span className="text-[10px] tracking-[0.2em] uppercase font-medium" style={{ color: "rgba(45,44,44,0.45)" }}>Concierge</span>
            </div>
            <h1 className="font-display font-light mb-3" style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", color: "#2D2C2C", letterSpacing: "-0.01em" }}>
              Expert access.
              <br />
              <em>A real person. Every time.</em>
            </h1>
            <p className="text-sm max-w-lg" style={{ color: "rgba(45,44,44,0.5)" }}>
              Every enquiry is read and responded to personally by the Reni team.{ackEnabled ? " An automatic email confirms that your enquiry has been received; every reply comes from a person." : " We do not use automated replies."}
              The team responds {responsePromise}.
            </p>
          </div>
        </div>

        <div className="container py-16">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-12">

            {/* Contact info panel */}
            <div className="lg:col-span-1 flex flex-col gap-8">
              <div>
                <h2 className="font-display text-xl font-light mb-5" style={{ color: "#2D2C2C" }}>
                  Concierge
                </h2>
                <div className="flex flex-col gap-5">
                  <div className="flex gap-4">
                    <Mail size={16} className="shrink-0 mt-0.5" style={{ color: "#6B7A3E" }} />
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: "#2D2C2C" }}>Email</p>
                      <a href={`mailto:${support.supportEmail}`} className="text-xs hover:opacity-70 transition-opacity" style={{ color: "rgba(45,44,44,0.55)" }}>
                        {support.supportEmail}
                      </a>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <Clock size={16} className="shrink-0 mt-0.5" style={{ color: "#6B7A3E" }} />
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: "#2D2C2C" }}>Response Time</p>
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.55)" }}>{responsePromise}</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <MapPin size={16} className="shrink-0 mt-0.5" style={{ color: "#6B7A3E" }} />
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: "#2D2C2C" }}>Warehouse</p>
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.55)" }}>Epping, VIC 3076<br />Australia</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="w-full h-px" style={{ background: "rgba(45,44,44,0.1)" }} />

              <div>
                <p className="text-xs tracking-widest uppercase font-medium mb-4" style={{ color: "rgba(45,44,44,0.6)" }}>
                  Quick Help
                </p>
                <div className="flex flex-col gap-3">
                  {[
                    { label: "Shipping & Returns", href: "/shipping" },
                    { label: "FAQ", href: "/faq" },
                    { label: "Find Your Protocol", href: "/quiz" },
                    { label: "Stockists", href: "/stockists" },
                  ].map(({ label, href }) => (
                    <a key={label} href={href} className="flex items-center gap-2 text-xs hover:opacity-70 transition-opacity" style={{ color: "rgba(45,44,44,0.6)" }}>
                      <ArrowRight size={12} />
                      {label}
                    </a>
                  ))}
                </div>
              </div>

              {/* Response time guarantee */}
              <div className="p-4" style={{ background: "#EAEADF" }}>
                <p className="text-xs font-semibold mb-1" style={{ color: "#2D2C2C" }}>Our commitment</p>
                <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.6)" }}>
                  Every enquiry is read and responded to personally.{ackEnabled ? " The only automated message is an email confirming your enquiry was received." : " We do not use automated responses for customer queries."}
                </p>
              </div>
            </div>

            {/* Contact form */}
            <div className="lg:col-span-2 reni-contact-form">
              {submitted ? (
                <div ref={successRef} tabIndex={-1} role="status" aria-live="polite" data-enquiry-success className="p-10 text-center outline-none" style={{ background: "#EAEADF" }}>
                  <div className="font-display text-4xl font-light mb-3" style={{ color: "#2D2C2C" }}>
                    Thank you.
                  </div>
                  <p className="text-sm mb-6" style={{ color: "rgba(45,44,44,0.55)" }}>
                    Your enquiry has been received. A member of the Reni team will respond to <strong>{form.email}</strong> {responsePromise}.
                  </p>
                  {reference && (
                    <p className="text-xs mb-6" style={{ color: "rgba(45,44,44,0.55)" }}>Reference: <strong>{reference}</strong>{ackQueued ? " · A confirmation email with this reference is on its way." : ""}</p>
                  )}
                  <button
                    onClick={() => { requestIdRef.current = newRequestId(); setReference(null); setAckQueued(false); setSubmitted(false); setForm({ name: "", email: "", topic: "", message: "" }); }}
                    className="text-xs tracking-widest uppercase font-medium hover:opacity-70 transition-opacity atelier-service-text"
                    style={{ color: "#2D2C2C" }}
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-medium mb-2" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Full Name <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        name="name"
                        autoComplete="name"
                        value={form.name}
                        onChange={handleChange}
                        placeholder="Your name"
                        required
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-medium mb-2" style={{ color: "rgba(45,44,44,0.6)" }}>
                        Email Address <span style={{ color: "#6B7A3E" }}>*</span>
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="your@email.com"
                        required
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-medium mb-2" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Topic
                    </label>
                    <select
                      id="contact-topic"
                      name="topic"
                      value={form.topic}
                      onChange={handleChange}
                      style={{ ...inputStyle, appearance: "none" as const }}
                    >
                      <option value="">Select a topic</option>
                      {CONTACT_TOPICS.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-medium mb-2" style={{ color: "rgba(45,44,44,0.6)" }}>
                      Message <span style={{ color: "#6B7A3E" }}>*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      value={form.message}
                      onChange={handleChange}
                      placeholder="Describe your enquiry in detail. If this is an order issue, please include your order number."
                      required
                      rows={6}
                      style={{ ...inputStyle, resize: "vertical" as const }}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <p className="text-xs" style={{ color: "rgba(45,44,44,0.55)" }}>
                      * Required fields. By submitting, you agree to our{" "}
                      <a href="/privacy" className="underline hover:opacity-70 transition-opacity">Privacy Policy</a>.
                    </p>
                    <button
                      type="submit"
                      disabled={sending}
                      className="flex items-center gap-3 px-8 py-3 text-xs tracking-widest uppercase font-medium transition-opacity hover:opacity-80 disabled:opacity-50 atelier-service-primary"
                      style={{ background: "#2D2C2C", color: "#EAEADF" }}
                    >
                      {sending ? (
                        <><Loader2 size={14} className="animate-spin" /> Sending…</>
                      ) : (
                        <>Send Message <ArrowRight size={14} /></>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

          </div>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
