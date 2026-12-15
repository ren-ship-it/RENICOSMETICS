import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Truck, HelpCircle, Mail, MapPin, ArrowRight, MessageCircle } from "lucide-react";
import { Link } from "wouter";

const HELP_INK = "#283235";
const HELP_MUTED = "#4B5658";
const HELP_ACCENT = "#596B70";

const HELP_SECTIONS = [
  {
    icon: <Truck size={22} />,
    title: "Shipping & Returns",
    description: "Delivery timeframes, complimentary shipping, return eligibility, and how to initiate a refund.",
    href: "/shipping",
    cta: "View Shipping Policy",
  },
  {
    icon: <HelpCircle size={22} />,
    title: "FAQ",
    description: "Answers to the most common questions about our products, formulations, protocols, and orders.",
    href: "/faq",
    cta: "Browse FAQs",
  },
  {
    icon: <Mail size={22} />,
    title: "Contact Us",
    description: "Send a direct message to our team. We respond to all enquiries within 1 business day.",
    href: "/contact",
    cta: "Get in Touch",
  },
  {
    icon: <MapPin size={22} />,
    title: "Stockists",
    description: "Find authorised Reni Cosmetics retailers and wholesale partners near you, or apply to become one.",
    href: "/stockists",
    cta: "Find a Stockist",
  },
];

const QUICK_ANSWERS = [
  { q: "What is the minimum order value?", a: "There is no minimum order value." },
  { q: "How quickly do you dispatch?", a: "Orders are dispatched within 1 business day from our Melbourne warehouse." },
  { q: "Do you offer free shipping?", a: "Yes. Free standard shipping applies to Australian orders of $250 AUD or more. Other destination rates are shown at checkout." },
  { q: "Can I return an opened product?", a: "For change of mind, request a return within 30 days of delivery. Products must be unopened, unused and have intact seals; refunds follow inspection. Opened products are excluded from change-of-mind returns, but Australian Consumer Law rights still apply." },
  { q: "Are your products vegan?", a: "We do not currently publish third-party vegan or cruelty-free certification on the site. Contact us before purchase if you need specific documentation." },
  { q: "Do you ship internationally?", a: "Yes, to supported destinations. Select your country at checkout to see availability and shipping charges." },
];

export default function HelpPage() {
  useSEO({
    title: "Help Centre",
    description: "Get support from the Reni Cosmetics team. Find answers about shipping, returns, products, and more.",
    url: "/help",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary>
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Header stays aligned with the restrained graphite customer shell. */}
        <div>
          <div style={{ background: HELP_ACCENT, height: "4px" }} />
          <div className="pt-24 pb-12" style={{ background: "#FAFAF7", borderBottom: "1px solid rgba(45,44,44,0.1)" }}>
            <div className="container">
              <div className="flex items-center gap-3 mb-5">
                <MessageCircle size={14} color={HELP_ACCENT} />
                <span className="text-[10px] tracking-[0.2em] uppercase font-medium" style={{ color: HELP_ACCENT }}>Help Centre</span>
              </div>
              <h1 className="font-medium mb-3" style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", color: HELP_INK, letterSpacing: "-0.035em" }}>
                How can we help?
              </h1>
              <p className="text-sm max-w-lg" style={{ color: HELP_MUTED }}>
                Browse the topics below, or contact our team directly. We respond to all enquiries within 1 business day.
              </p>
            </div>
          </div>
        </div>

        <div className="container py-16">
          <div className="max-w-4xl mx-auto">

            {/* Help sections grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
              {HELP_SECTIONS.map(({ icon, title, description, href, cta }) => (
                <Link key={title} href={href}>
                  <div
                    className="p-7 flex flex-col gap-4 cursor-pointer group transition-all duration-200"
                    style={{ background: "#EEF1F1", border: "1px solid #D4DCDD" }}
                  >
                    <div style={{ color: HELP_ACCENT }}>{icon}</div>
                    <div>
                      <h2 className="text-xl font-medium mb-2" style={{ color: HELP_INK }}>{title}</h2>
                      <p className="text-xs leading-relaxed" style={{ color: HELP_MUTED }}>{description}</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium mt-auto group-hover:gap-3 transition-all duration-200" style={{ color: HELP_INK }}>
                      {cta} <ArrowRight size={13} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Quick answers */}
            <section className="mb-16">
              <h2 className="text-2xl font-medium mb-6" style={{ color: HELP_INK }}>
                Quick Answers
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {QUICK_ANSWERS.map(({ q, a }) => (
                  <div key={q} className="p-5" style={{ background: "#F1F3F3", borderLeft: `2px solid ${HELP_ACCENT}` }}>
                    <p className="text-xs font-semibold mb-1.5" style={{ color: HELP_INK }}>{q}</p>
                    <p className="text-xs" style={{ color: HELP_MUTED }}>{a}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 text-center">
                <Link href="/faq">
                  <span className="text-xs font-medium hover:opacity-70 transition-opacity cursor-pointer" style={{ color: HELP_MUTED }}>
                    View all FAQs →
                  </span>
                </Link>
              </div>
            </section>

            {/* Contact CTA */}
            <div className="p-8 flex flex-col md:flex-row items-center justify-between gap-6" style={{ background: "#2D2C2C" }}>
              <div className="flex items-center gap-4">
                <MessageCircle size={20} style={{ color: "#C8D2D2" }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: "#EAEADF" }}>Still need help?</p>
                  <p className="text-xs" style={{ color: "#C8D2D2" }}>Our team responds within 1 business day, Monday-Friday.</p>
                </div>
              </div>
              <Link href="/contact">
                <button
                  className="shrink-0 flex items-center gap-3 px-8 py-3 text-xs tracking-widest uppercase font-medium transition-opacity hover:opacity-80"
                  style={{ background: "#F3F5F2", color: "#202426" }}
                >
                  Contact Us <ArrowRight size={13} />
                </button>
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
