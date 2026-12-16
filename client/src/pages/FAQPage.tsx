import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { ChevronDown } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useDeliveryConfiguration } from "@/hooks/useDeliveryConfiguration";

const FAQ_CATEGORIES = [
  {
    category: "Products & Formulation",
    questions: [
      {
        q: "What makes Reni Cosmetics different from other skincare brands?",
        a: "Reni uses an organised product routine, with clear AM and PM use guidance for each Phase 1 product. Ingredient research can help explain a formulation approach, but it does not demonstrate a result for a finished cosmetic product. Review the product page and ingredient details before purchase.",
      },
      {
        q: "Are your products suitable for sensitive skin?",
        a: "Skin response varies. Check the ingredient-information status on the relevant product page, patch test a new product and introduce it gradually. If you have a known allergy, a diagnosed skin condition or a concern about suitability, seek individual professional advice before use.",
      },
      {
        q: "Are Reni products vegan and cruelty-free?",
        a: "We do not currently publish third-party vegan or cruelty-free certification on the site. Contact us before purchase if you need specific documentation.",
      },
      {
        q: "Can I use multiple Reni products together?",
        a: "The Reni system provides AM and PM application guidance for the four current Phase 1 products. Introduce new products gradually, patch test first and follow the product-specific directions. See The System page for the current routine order.",
      },
      {
        q: "Are your formulations transparent?",
        a: "Each product page states whether a complete INCI list is currently confirmed and published, alongside use guidance and an explanation of the formulation approach. Ingredient research is supplied as context and should not be read as finished-product clinical evidence. Contact us before purchase if you need help checking an ingredient.",
      },
      {
        q: "Do your products contain parabens, sulphates, or silicones?",
        a: "Check the ingredient-information status on the relevant product page. Do not rely on broad ingredient-exclusion statements when you have a specific sensitivity or personal preference. Contact us before purchase if you need help checking an ingredient.",
      },
    ],
  },
  {
    category: "Orders & Payments",
    questions: [

      {
        q: "What payment methods do you accept?",
        a: "Payment is processed securely on Stripe's hosted checkout page. Available payment methods are shown there before you pay.",
      },
      {
        q: "Can I modify or cancel my order after placing it?",
        a: "Orders can be modified or cancelled within 2 hours of placement, provided they have not yet been dispatched. Please contact us immediately at hello@renicosmetics.com with your order number.",
      },
      {
        q: "Will I receive a confirmation email?",
        a: "After successful payment, we send an order confirmation to your nominated email address. A separate dispatch email follows once tracking information is available.",
      },
    ],
  },
  {
    category: "Shipping & Delivery",
    questions: [
      {
        q: "How quickly will my order be dispatched?",
        a: "Orders are dispatched within 1 business day from Melbourne, Monday to Friday excluding Victorian public holidays.",
      },
      {
        q: "Do you offer free shipping?",
        a: "Yes. Free standard shipping applies to Australian orders of $250 AUD or more. Other destination rates are shown at checkout.",
      },
      {
        q: "Do you ship internationally?",
        a: "We ship within Australia and to supported international destinations. Select your destination at checkout to see availability and charges.",
      },
      {
        q: "How do I track my order?",
        a: "A tracking number is included in your dispatch confirmation email. You can track your parcel directly on the AusPost or Sendle website using that number.",
      },
    ],
  },
  {
    category: "Skin Concerns & Protocol",
    questions: [
      {
        q: "Which product should I start with?",
        a: "If you're new to Reni, we recommend starting with NEUROVÉCTRIX™ Core (AM) and DERMASHIELD™ (PM) as your foundation protocol. The Routine Finder suggests a starting routine from the concern you select; it is general product guidance, not a skin assessment.",
      },
      {
        q: "How long before I see results?",
        a: "We cannot confirm a universal timeframe for cosmetic results. Follow the product-specific directions, introduce new products gradually and assess how your skin looks and feels over time. Individual cosmetic results vary.",
      },
      {
        q: "Can I use Reni products while pregnant or breastfeeding?",
        a: "We recommend consulting your GP or dermatologist before introducing any new active skincare products during pregnancy or breastfeeding. While all Reni formulas use cosmetic-grade ingredients, individual medical circumstances vary.",
      },
      {
        q: "Are Reni products suitable for all skin types?",
        a: "Skin response varies. Review the current ingredient-information status and product-specific use guidance, then patch test a new product before fuller use. If you have a diagnosed skin condition, known allergy or concern about suitability, seek individual professional advice before use.",
      },
    ],
  },
  {
    category: "Returns & Refunds",
    questions: [
      {
        q: "What is your return policy?",
        a: "For change of mind, contact hello@renicosmetics.com within 30 days of delivery. Products must be unopened, unused and in original packaging with intact seals. Approved refunds go to the original payment method after inspection, excluding original shipping; return postage is at your expense. Faulty, damaged or misdescribed products are assessed separately under Australian Consumer Law, without the 30-day or unopened restriction.",
      },
      {
        q: "What if the product doesn't work for me?",
        a: "Cosmetic response varies between individuals. If you have a concern about a product, stop using it and contact us with your order number. Return eligibility is assessed under the published Returns Policy and your Australian Consumer Law rights are not excluded.",
      },
      {
        q: "My order arrived damaged. What do I do?",
        a: "Please photograph the damaged item and packaging promptly and email the photos to hello@renicosmetics.com with your order number. We will review the report and confirm the appropriate next step. Damaged goods claims are assessed separately under Australian Consumer Law.",
      },
      {
        q: "Are Reni products worth the price?",
        a: "Product pages set out the current price, ingredient-information status, use guidance and ingredient-evidence context so you can assess whether a product suits your preferences. Ingredient research is not presented as a guarantee of individual cosmetic results.",
      },
    ],
  },
];

function AccordionItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const id = `faq-${q.slice(0, 20).replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
  return (
    <div
      className="py-5"
      style={{ borderBottom: "1px solid rgba(45,44,44,0.1)" }}
    >
      <button
        type="button"
        className="w-full flex items-start justify-between gap-4 text-left cursor-pointer"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <h3 className="text-sm font-medium leading-snug pr-4" style={{ color: "#2D2C2C" }}>{q}</h3>
        <ChevronDown
          size={16}
          className="shrink-0 mt-0.5 transition-transform duration-200"
          style={{ color: "rgba(45,44,44,0.6)", transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      {open && (
        <p id={id} className="text-sm leading-relaxed mt-3" style={{ color: "rgba(45,44,44,0.6)" }}>
          {a}
        </p>
      )}
    </div>
  );
}

export default function FAQPage() {
  const { data: dbFaqs } = trpc.faq.list.useQuery();
  const { data: siteSettings } = trpc.siteSettings.getAll.useQuery(undefined, { staleTime: 60_000 });
  // Owner-controlled acknowledgement switch (off by default); copy stays truthful either way.
  const ackEnabled = siteSettings?.enquiry_ack_email_enabled === "true";
  const { configuration } = useDeliveryConfiguration();
  const deliveryFaqs = [
    { q: "How quickly will my order be dispatched?", a: `Orders are dispatched within ${configuration.support.dispatchBusinessDays} business day${configuration.support.dispatchBusinessDays === 1 ? "" : "s"} from postcode ${configuration.support.dispatchPostcode}. ${configuration.support.domesticTransitEstimate} This is an estimate, not a guarantee.` },
    { q: "Do you offer free shipping?", a: `Free standard shipping applies to Australian merchandise orders of A$${(configuration.shipping.freeDomesticThresholdCents / 100).toFixed(2)} or more after bundle discounts. Australian orders below this threshold cost A$${((configuration.shipping.domesticFeeCents ?? 0) / 100).toFixed(2)}. International shipping is A$${((configuration.shipping.internationalFeeCents ?? 0) / 100).toFixed(2)} to supported destinations.` },
    { q: "Is Express delivery available?", a: configuration.support.expressStatus === "available" ? "Express delivery is offered only when a verified carrier quote is available. The full calculated Express rate applies even when Standard is free." : configuration.support.expressUnavailableMessage },
    { q: "How do I get delivery help?", a: `Contact ${configuration.support.supportEmail}. The team replies within ${configuration.support.supportResponseBusinessDays} business day${configuration.support.supportResponseBusinessDays === 1 ? "" : "s"}, ${configuration.support.supportBusinessDaysLabel}.` },
  ];

  // Use DB FAQs if available AND they have non-empty answers, otherwise fall back to hardcoded content
  const displayCategories: Array<{ category: string; questions: Array<{ q: string; a: string }> }> = (() => {
    if (dbFaqs && dbFaqs.length > 0) {
      const validFaqs = dbFaqs.filter(faq => faq.answer && faq.answer.trim().length > 0);
      if (validFaqs.length > 0) {
        const grouped: Record<string, Array<{ q: string; a: string }>> = {};
        validFaqs.forEach(faq => {
          const cat = faq.category || "General";
          if (!grouped[cat]) grouped[cat] = [];
          grouped[cat].push({ q: faq.question, a: faq.answer });
        });
        return Object.entries(grouped).map(([category, questions]) => ({ category, questions: /shipping|delivery/i.test(category) ? deliveryFaqs : questions }));
      }
    }
    return FAQ_CATEGORIES.map(category => category.category === "Shipping & Delivery" ? { ...category, questions: deliveryFaqs } : category);
  })();

  const allQuestions = displayCategories.flatMap(c => c.questions.map(q => ({ question: q.q, answer: q.a })));
  useSEO({
    title: "FAQ",
    description: "Frequently asked questions about Reni Cosmetics products, formulations, shipping, returns, and skincare protocols.",
    url: "/faq",
    structuredData: {
      type: "faq" as const,
      questions: allQuestions,
    },
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary>
      <div className="min-h-screen reni-customer-legacy-page reni-faq-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Header - dark charcoal to differentiate from other support pages */}
        <div className="pt-28 pb-12" style={{ background: "#2D2C2C" }}>
          <div className="container">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-8 h-px" style={{ background: "rgba(234,234,223,0.3)" }} />
              <span className="text-[10px] tracking-[0.2em] uppercase font-medium" style={{ color: "rgba(234,234,223,0.45)" }}>Support</span>
            </div>
            <h1 className="font-display font-light mb-3" style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", color: "#EAEADF", letterSpacing: "-0.01em" }}>
              Frequently Asked Questions
            </h1>
            <p className="text-sm max-w-lg" style={{ color: "rgba(234,234,223,0.5)" }}>
              Answers to the most common questions about our products, protocols, and orders. Can't find an answer? Contact our team directly.
            </p>
          </div>
        </div>

        <div className="container py-16">
          <div className="max-w-3xl mx-auto">

            {displayCategories.map(({ category, questions }) => (
              <section key={category} className="mb-14">
                <div className="flex items-center gap-3 mb-6">
                  <div className="reni-divider" />
                  <h2 className="text-xs tracking-widest uppercase font-medium" style={{ color: "rgba(45,44,44,0.45)" }}>
                    {category}
                  </h2>
                </div>
                <div>
                  {questions.map(({ q, a }) => (
                    <AccordionItem key={q} q={q} a={a} />
                  ))}
                </div>
              </section>
            ))}

            {/* CTA */}
            <div className="mt-10 p-8 text-center" style={{ background: "#2D2C2C" }}>
              <h3 className="font-display text-xl font-light mb-2" style={{ color: "#EAEADF" }}>
                Still have questions?
              </h3>
              <p className="text-xs mb-6" style={{ color: "rgba(234,234,223,0.45)" }}>
                {ackEnabled
                  ? "Every enquiry is read and answered by our team. You will receive an automatic email confirming we received it."
                  : "Every enquiry is read and answered by our team."}
              </p>
              <Link href="/contact">
                <button
                  className="px-8 py-3 text-xs tracking-widest uppercase font-medium transition-opacity hover:opacity-80"
                  style={{ background: "#EAEADF", color: "#2D2C2C" }}
                >
                  Speak to the Team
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
