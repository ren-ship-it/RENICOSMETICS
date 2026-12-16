/**
 * ProductPage — Old money editorial aesthetic.
 *
 * Section order (top to bottom):
 * 1. Hero: split layout — image left, name/price/CTA right
 * 2. Formula + Clinical Results (side by side on desktop)
 * 3. Active Complex + Protocol Steps (side by side on desktop)
 * 4. Protocol Position (light grey band)
 * 5. Complete Your Protocol (3-column gallery)
 * 6. Reviews
 * 7. Q&A
 *
 * Removed: Product Specifications section
 * Added: INCI accordion at bottom of Active Complex column
 * Fixed: Supporting Complex as plain text list, no chips
 */
import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, Link, useLocation } from "wouter";
import { ShoppingBag, ChevronDown, ArrowLeft, ArrowRight, Star, CheckCircle2, Leaf, FlaskConical, Rabbit } from "lucide-react";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { purchasable, resolveProduct } from "@/lib/catalogueState";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import StickyCartBar from "@/components/StickyCartBar";
import ImageLightbox, { ZoomTrigger } from "@/components/ImageLightbox";
import NotifyMeModal from "@/components/NotifyMeModal";
import ProductReviews from "@/components/ProductReviews";
import ProductQASection from "@/components/ProductQASection";
import { useCart } from "@/contexts/CartContext";
import { useSEO } from "@/hooks/useSEO";
import { CONSENT_EVENT } from "@/lib/consent";
import { useAnalytics } from "@/hooks/useAnalytics";
import { trpc } from "@/lib/trpc";
import RecommendationBlock from "@/components/RecommendationBlock";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { useWishlist } from "@/hooks/useWishlist";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { resolveProductAlt } from "@/data/productMedia";
import { evidenceAlterationDisclosure } from "@shared/evidencePolicy";
import { normaliseProductDirectionsForPublic, normaliseProductFaqsForPublic } from "@shared/productContentSafety";

function managedEvidenceLabel(scope: string) {
  return ({
    "customer-product-result": "Customer product-result imagery",
    "customer-beta": "Customer beta imagery",
    "supplier-evidence": "Supplier evidence imagery",
    "ingredient-study": "Ingredient study imagery",
    "ai-illustration": "AI illustration",
  } as Record<string, string>)[scope] ?? "Unverified evidence";
}

function managedEvidenceDisclosure(scope: string) {
  return ({
    "customer-product-result": "Voluntary customer imagery. Individual cosmetic results vary and this is not clinical trial data.",
    "customer-beta": "Voluntary pre-launch participant imagery, not clinical trial data.",
    "supplier-evidence": "Supplier evidence. It is not evidence for the finished Reni product.",
    "ingredient-study": "Supporting active-ingredient evidence, not a finished-product clinical trial.",
    "ai-illustration": "AI illustration only. It does not show a customer or product result.",
  } as Record<string, string>)[scope] ?? "Source category has not been verified for public use.";
}

// ─── SEO-optimised meta per slug (targeting real search intent) ──────────────
const SEO_META: Record<string, { title: string; description: string }> = {
  "neurovectrix-core": {
    title: "Expression-Line Appearance Serum | NEUROVÉCTRIX™ Core",
    description: "A precision cosmetic serum for the appearance of expression lines, designed as the first step in the Reni AM and PM routine.",
  },
  "receptorlift": {
    title: "Firmness Appearance Serum | RECEPTORLIFT™",
    description: "A cosmetic serum for customers seeking a firmer-looking, more supported appearance within the Reni AM and PM routine.",
  },
  "stressdefense": {
    title: "Evening Cosmetic Serum | STRESSDEFENSE™",
    description: "An evening cosmetic serum for a considered PM skincare routine, with current ingredient-information status and practical use guidance.",
  },
  "dermashield": {
    title: "Moisturising Cream | DERMASHIELD™",
    description: "A moisturising final step for a considered AM and PM cosmetic routine, with current ingredient-information status and practical use guidance.",
  },
  "neurovectrix-eye": {
    title: "NEUROVÉCTRIX™ Eye-Lift | Reni Cosmetics",
    description: "NEUROVÉCTRIX Eye-Lift is currently unavailable while its final product details are prepared.",
  },
  "lipovectrix": {
    title: "LIPOVÉCTRIX™ | Reni Cosmetics",
    description: "LIPOVÉCTRIX is currently unavailable while its final product details are prepared.",
  },
};

// ─── Results timeline per slug ────────────────────────────────────────────────
const RESULTS_TIMELINE: Record<string, { week: string; label: string }[]> = {
  "neurovectrix-core": [
    { week: "Day 1", label: "Begin with a patch test and follow the stated AM and PM use guidance" },
    { week: "Week 4", label: "Review the appearance and feel of skin within your consistent routine" },
    { week: "Week 12", label: "Reassess your routine. Individual cosmetic results vary" },
  ],
  "receptorlift": [
    { week: "Week 4", label: "Review comfort and the appearance of skin within your routine" },
    { week: "Week 8", label: "Continue the stated AM and PM application routine" },
    { week: "Week 12", label: "Reassess your routine. Individual cosmetic results vary" },
  ],
  "stressdefense": [
    { week: "Week 2", label: "Continue the stated PM routine and monitor skin comfort" },
    { week: "Week 4", label: "Review the appearance of skin within your evening routine" },
    { week: "Week 12", label: "Reassess your routine. Individual cosmetic results vary" },
  ],
  "dermashield": [
    { week: "Day 1", label: "Begin with a patch test and follow the stated AM and PM use guidance" },
    { week: "Week 2", label: "Review comfort and the appearance of skin within your routine" },
    { week: "Week 6", label: "Reassess your routine. Individual cosmetic results vary" },
  ],
  "neurovectrix-eye": [
    { week: "Week 2", label: "Continue the stated eye-area application routine" },
    { week: "Week 4", label: "Review the cosmetic appearance of the eye area" },
    { week: "Week 8", label: "Reassess your routine. Individual cosmetic results vary" },
  ],
  "lipovectrix": [
    { week: "Week 4", label: "Continue the stated jawline and neck application routine" },
    { week: "Week 8", label: "Review the cosmetic appearance of the jawline and neck" },
    { week: "Week 12", label: "Reassess your routine. Individual cosmetic results vary" },
  ],
};

// ─── Texture copy per slug ────────────────────────────────────────────────────
const TEXTURE: Record<string, string> = {
  "neurovectrix-core": "Airless serum pump for the first routine step.",
  "receptorlift": "Airless serum pump designed for layered application.",
  "stressdefense": "Airless serum pump for the PM routine.",
  "dermashield": "Airless cream pump for the final moisturising step.",
};

// ─── Protocol step numbers ────────────────────────────────────────────────────
const STEP: Record<string, string> = {
  "neurovectrix-core": "01",
  "receptorlift": "02",
  "stressdefense": "03",
  "dermashield": "04",
};

const ROUTINE_CONTEXT_TARGETS: Record<string, string> = {
  "neurovectrix-core": "expression-line-appearance",
  receptorlift: "firmness-appearance",
  stressdefense: "evening-skincare",
  dermashield: "moisturising-support",
};

const SCIENCE_PATHWAY: Record<string, string> = {
  "neurovectrix-core": "01",
  "receptorlift": "02",
  "stressdefense": "03",
  "dermashield": "04",
  "neurovectrix-eye": "05",
  "lipovectrix": "06",
};

// ─── Per-product keywords (long-tail Australian search queries) ──────────────
const KEYWORDS: Record<string, string> = {
  "neurovectrix-core": "expression-line appearance serum Australia, airless serum pump, peptide cosmetic serum Australia",
  "receptorlift": "firming appearance serum Australia, cosmetic face and neck serum, daily skincare ritual",
  "stressdefense": "evening serum Australia, tired-looking skin care, PM cosmetic serum",
  "dermashield": "moisturiser for dry-feeling skin Australia, comfort-focused barrier care, daily cosmetic moisturiser",
  "neurovectrix-eye": "Reni Cosmetics Eye-Lift product information",
  "lipovectrix": "Reni Cosmetics LIPOVÉCTRIX product information",
};

// ─── Per-product Best For statement ──────────────────────────────────────────
const BEST_FOR: Record<string, string> = {
  "neurovectrix-core": "Customers who want a focused cosmetic routine for the appearance of expression lines",
  "receptorlift": "Customers seeking a daily serum for a firmer-looking, more supported appearance",
  "stressdefense": "Customers with dull or tired-looking skin who want a considered PM routine",
  "dermashield": "Customers seeking a moisturising final step for dry-feeling or depleted-looking skin",
  "neurovectrix-eye": "Customers seeking a precise cosmetic ritual for the appearance of the eye area",
  "lipovectrix": "Customers seeking a focused jawline and neck cosmetic routine",
};

// ─── Per-product Who This Is For ─────────────────────────────────────────────
const WHO_THIS_IS_FOR: Record<string, { yes: string[]; no: string[] }> = {
  "neurovectrix-core": {
    yes: [
      "You can see expression lines forming between your brows, at the corners of your eyes, or across your forehead",
      "You want a focused topical cosmetic routine for expression-line areas",
      "You are ready to follow the stated AM and PM use guidance",
    ],
    no: [
      "You are looking for a guaranteed or instant result",
      "You have active skin infections or open wounds in the application area",
    ],
  },
  "receptorlift": {
    yes: [
      "You can see your facial contours softening and your skin no longer bouncing back the way it used to",
      "You want a cosmetic routine that layers easily with your existing moisturiser and SPF",
      "You are willing to follow the stated AM and PM use guidance",
    ],
    no: [
      "You are looking for a guaranteed result",
      "You have a known sensitivity to peptide-based formulations",
    ],
  },
  "stressdefense": {
    yes: [
      "Your skin looks tired, dull, or older than you feel, especially in the morning",
      "You want an evening serum for a rested-looking complexion",
      "You are ready to follow a consistent PM ritual",
    ],
    no: [
      "You are pregnant or breastfeeding and need individual product advice from a health professional",
      "You are looking for a daytime product. This is formulated exclusively for nighttime use.",
    ],
  },
  "dermashield": {
    yes: [
      "You want a moisturising final step for dry-feeling or depleted-looking skin",
      "You prefer a lightweight topical moisturiser in your AM and PM ritual",
      "You will patch test a new cosmetic product before full use",
    ],
    no: [
      "You are looking for treatment of a skin condition",
      "You have a known allergy to any listed ingredient. Always patch test.",
    ],
  },
  "neurovectrix-eye": {
    yes: [
      "You can see crow's feet, hooded lids, or puffiness around your eyes that standard eye creams have not addressed",
      "You want a precision formula designed specifically for the periocular area, not a face serum applied near the eyes",
      "You want a precise topical cosmetic ritual for the eye area",
    ],
    no: [
      "You have a current eye-area condition or have recently had eye surgery. Seek advice from an appropriate health professional first",
      "You are looking for a general face serum — this is formulated exclusively for the orbital area",
    ],
  },
  "lipovectrix": {
    yes: [
      "You can see your jawline softening, jowls forming, or your neck losing its definition",
      "You want a specialist lower-face formula, not a general serum applied to the jaw",
      "You are ready to follow the stated jawline and neck application routine",
    ],
    no: [
      "You are looking for a guaranteed result",
      "You have a current skin condition affecting the neck or jaw area. Seek individual advice before use",
    ],
  },
};

// ─── Per-product FAQ for FAQPage schema ───────────────────────────────────────
const PRODUCT_FAQ: Record<string, Array<{ question: string; answer: string }>> = {
  "neurovectrix-core": [
    { question: "How long does NEUROVÉCTRIX Core take to work?", answer: "Use the product consistently as directed and review the cosmetic appearance of your skin over time. Individual results vary. Supporting ingredient studies are not a finished-product clinical trial." },
    { question: "Is NEUROVÉCTRIX Core a topical alternative to Botox?", answer: "No. NEUROVÉCTRIX Core is a topical cosmetic product for the appearance of expression lines. It is not an injectable, medical procedure or substitute for individual medical advice." },
    { question: "Can I use NEUROVÉCTRIX Core with other serums?", answer: "Yes. Apply NEUROVÉCTRIX Core to clean skin first, allow it to absorb, then follow the stated routine order." },
    { question: "Is NEUROVÉCTRIX Core suitable for sensitive skin?", answer: "Review the ingredient information and patch test before first full application. If you have a known allergy, a diagnosed skin condition or a concern about suitability, seek individual advice before use." },
  ],
  "receptorlift": [
    { question: "How long does RECEPTORLIFT take to show results?", answer: "Use the product consistently as directed and review the cosmetic appearance of your skin over time. Individual results vary." },
    { question: "What makes RECEPTORLIFT different from a standard firming serum?", answer: "RECEPTORLIFT is designed as Step 02 of the Reni AM and PM ritual, with use guidance that supports an easy layered routine." },
    { question: "Can RECEPTORLIFT be used with NEUROVÉCTRIX Core?", answer: "Yes. RECEPTORLIFT is Step 02 in the Reni Cosmetics protocol. Apply NEUROVÉCTRIX Core first, allow 60 seconds to absorb, then apply RECEPTORLIFT." },
    { question: "Is RECEPTORLIFT suitable for all skin types?", answer: "Review the ingredient information and patch test before first full application. If you have a known allergy, a diagnosed skin condition or a concern about suitability, seek individual advice before use." },
  ],
  "stressdefense": [
    { question: "When should I use STRESSDEFENSE?", answer: "STRESSDEFENSE is formulated exclusively for PM use. Apply it after other PM serums, then follow with DERMASHIELD as the moisturising final step if it is part of your PM routine." },
    { question: "What is STRESSDEFENSE designed for?", answer: "STRESSDEFENSE is a PM cosmetic serum designed for a considered evening ritual and a rested-looking complexion. Supporting ingredient research is not presented as finished-product clinical evidence." },
    { question: "Can I use STRESSDEFENSE if I am pregnant or breastfeeding?", answer: "We recommend consulting your GP or dermatologist before using any active skincare formulation during pregnancy or breastfeeding." },
    { question: "How quickly does STRESSDEFENSE work?", answer: "Follow the stated PM use guidance and review the cosmetic appearance of your skin over time. Individual results vary." },
  ],
  "dermashield": [
    { question: "Can I use DERMASHIELD after a laser or chemical peel?", answer: "We cannot confirm suitability after a procedure. Seek advice from the practitioner who performed it or another appropriate health professional before using a new cosmetic product." },
    { question: "How is DERMASHIELD different from a standard moisturiser?", answer: "DERMASHIELD is a moisturising final step within the Reni AM and PM ritual, designed for the appearance of comfortable, well-conditioned skin." },
    { question: "How quickly does DERMASHIELD work?", answer: "Follow the stated AM and PM use guidance and review the appearance and feel of skin over time. Individual results vary." },
    { question: "Is DERMASHIELD suitable for eczema or rosacea-prone skin?", answer: "DERMASHIELD is not presented as treatment for eczema, rosacea or another diagnosed skin condition. Seek individual advice before use if you have one of these conditions." },
  ],
  "neurovectrix-eye": [
    { question: "Is NEUROVÉCTRIX Eye-Lift available now?", answer: "No. It remains unavailable while its final product portrait and release information are prepared." },
  ],
  "lipovectrix": [
    { question: "Is LIPOVÉCTRIX available now?", answer: "No. It remains unavailable while its final product portrait and release information are prepared." },
  ],
};

// ─── Per-product HowTo schema steps ──────────────────────────────────────────
const HOWTO_STEPS: Record<string, { name: string; description: string; steps: Array<{ name: string; text: string }>; totalTime: string }> = {
  "neurovectrix-core": {
    name: "How to use NEUROVÉCTRIX Core Peptide Serum",
    description: "Apply NEUROVÉCTRIX Core to clean, dry skin as the stated AM and PM cosmetic routine step.",
    totalTime: "PT2M",
    steps: [
      { name: "Cleanse", text: "Cleanse your face with a gentle, pH-balanced cleanser and pat dry. Do not apply to wet skin." },
      { name: "Apply", text: "Apply NEUROVÉCTRIX Core to clean, dry skin and press gently into expression-line areas. Do not rub." },
      { name: "Absorb", text: "Allow the formula to absorb before applying additional products." },
      { name: "Follow with protocol", text: "Continue with RECEPTORLIFT (Step 02) and remaining protocol steps. Use morning and evening for best results." },
    ],
  },
  "receptorlift": {
    name: "How to use RECEPTORLIFT Firming Serum",
    description: "Apply RECEPTORLIFT as Step 02 of the stated Reni AM and PM cosmetic routine.",
    totalTime: "PT2M",
    steps: [
      { name: "Cleanse and prep", text: "Cleanse your face and apply any Step 01 serum (NEUROVÉCTRIX Core) first. Allow 60 seconds to absorb." },
      { name: "Apply", text: "Apply RECEPTORLIFT to the cheeks, jawline, and neck using gentle upward motions. Do not drag the skin." },
      { name: "Absorb", text: "Allow 60 seconds to absorb before applying moisturiser or SPF." },
      { name: "Consistency", text: "Use morning and evening as directed, and review the appearance and feel of skin over time. Individual cosmetic results vary." },
    ],
  },
  "stressdefense": {
    name: "How to use STRESSDEFENSE Epigenetic Night Serum",
    description: "Apply STRESSDEFENSE nightly as the stated PM cosmetic routine step.",
    totalTime: "PT2M",
    steps: [
      { name: "Evening cleanse", text: "Cleanse your face thoroughly to remove makeup, SPF, and environmental residue. Pat dry." },
      { name: "Apply daytime serums first", text: "Apply any daytime serums in your protocol. Allow each to absorb before continuing." },
      { name: "Apply STRESSDEFENSE", text: "Apply STRESSDEFENSE to the full face and neck, then press gently. Do not rub." },
      { name: "Complete the PM routine", text: "After STRESSDEFENSE has absorbed, follow with DERMASHIELD as the moisturising final step if it is part of your PM routine." },
    ],
  },
  "dermashield": {
    name: "How to use DERMASHIELD Barrier Repair Moisturiser",
    description: "Apply DERMASHIELD morning and evening as the moisturising final step in the stated cosmetic routine.",
    totalTime: "PT1M",
    steps: [
      { name: "Cleanse", text: "Cleanse, then pat skin dry before applying your cosmetic routine." },
      { name: "Apply serums first", text: "If using active serums, apply them before DERMASHIELD and allow to absorb." },
      { name: "Apply DERMASHIELD", text: "Take a pea-sized amount of DERMASHIELD and press gently into the face and neck." },
      { name: "AM: follow with SPF", text: "In the morning, follow with a broad-spectrum SPF 50+." },
    ],
  },
  "neurovectrix-eye": {
    name: "NEUROVÉCTRIX Eye-Lift use guidance",
    description: "Use guidance will be confirmed before this unavailable product is released.",
    totalTime: "PT0M",
    steps: [],
  },
  "lipovectrix": {
    name: "LIPOVÉCTRIX use guidance",
    description: "Use guidance will be confirmed before this unavailable product is released.",
    totalTime: "PT0M",
    steps: [],
  },
};

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, bySlug, catalogue, retry, isRetrying } = useStorefrontProducts();
  const product = bySlug.get(slug);
  const resolution = resolveProduct(Boolean(product), catalogue);
  const { addItem, isInCart } = useCart();
  const { trackViewItem, trackAddToCart } = useAnalytics();
  const [, navigate] = useLocation();

  const { track: trackRecentlyViewed, slugs: recentSlugs } = useRecentlyViewed();
  const { toggle: toggleWishlist, isWishlisted } = useWishlist();
  const managedProductInput = useMemo(() => ({ surface: "product" as const, resourceKey: slug ?? "neurovectrix-core" }), [slug]);
  const { data: managedProduct } = trpc.contentWorkspace.publicSurface.useQuery(managedProductInput, { enabled: !!slug });

  useEffect(() => {
    const record=()=>{ if (product) {
      trackViewItem({
        itemId: product.slug,
        itemName: product.name,
        price: parseFloat(product.price.replace(/[^0-9.]/g, "")) || 0,
      });
      trackRecentlyViewed(product.slug);
    }};
    record();window.addEventListener(CONSENT_EVENT,record);return()=>window.removeEventListener(CONSENT_EVENT,record);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.slug]);

  const [added, setAdded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeGallery, setActiveGallery] = useState(0);

  const { data: reviewSummary } = trpc.reviews.summary.useQuery(
    { productSlug: product?.slug ?? "" },
    { enabled: !!product?.slug }
  );

  const addToCartRef = useRef<HTMLDivElement>(null);

  const { data: recSlugs } = trpc.products.recommendations.useQuery(
    { slugs: product?.slug ? [product.slug] : [], limit: 4 },
    { enabled: !!product?.slug }
  );

  const isLowStock = useMemo(() => {
    if (!product) return false;
    return product.stockQty !== null &&
      product.stockQty !== undefined &&
      product.lowStockThreshold !== null &&
      product.lowStockThreshold !== undefined &&
      product.stockQty > 0 &&
      product.stockQty <= product.lowStockThreshold;
  }, [product?.stockQty, product?.lowStockThreshold]);

  useEffect(() => {
    window.scrollTo(0, 0);
    setActiveGallery(0);
  }, [slug]);

  const seoMeta = SEO_META[product?.slug ?? ""];
  const productAlt = resolveProductAlt(product?.slug, product?.name ?? "Reni Cosmetics product");
  const productFaq = product
    ? normaliseProductFaqsForPublic(product.slug, managedProduct?.product?.faqs ?? PRODUCT_FAQ[product.slug] ?? [])
    : undefined;
  const howtoData = product ? HOWTO_STEPS[product.slug] : undefined;

  useSEO({
    title: managedProduct?.seoTitle || (seoMeta ? seoMeta.title : (product ? `${product.name} - ${product.tagline}` : resolution.kind === "missing" ? "Product Not Found" : "Reni Cosmetics product")),
    description: managedProduct?.seoDescription || (seoMeta ? seoMeta.description : (product
      ? `${product.description.slice(0, 155)}...`
      : resolution.kind === "missing" ? "This product could not be found." : "Loading Reni Cosmetics product information.")),
    image: product?.image,
    url: `/products/${slug}`,
    type: "product",
    noindex: resolution.kind !== "found",
    keywords: product ? KEYWORDS[product.slug] : undefined,
    structuredData: product ? {
      type: "product" as const,
      name: product.name,
      description: product.description,
      price: product.price.replace(/[^0-9.]/g, ""),
      currency: "AUD",
      // Only live server rows may assert availability to crawlers.
      availability: product.availabilityConfirmed === false ? undefined : (product.available ? "InStock" : "OutOfStock"),
      sku: product.id,
      brand: "Reni Cosmetics",
      image: product.image,
      ratingValue: reviewSummary && reviewSummary.count > 0 ? reviewSummary.average : undefined,
      reviewCount: reviewSummary && reviewSummary.count > 0 ? reviewSummary.count : undefined,
    } : undefined,
    additionalStructuredData: [
      ...(productFaq ? [{ type: "faq" as const, questions: productFaq }] : []),
      ...(howtoData ? [{ type: "howto" as const, name: howtoData.name, description: howtoData.description, steps: howtoData.steps, totalTime: howtoData.totalTime }] : []),
    ],
    breadcrumbs: product ? [
      { name: "Home", url: "/" },
      { name: "Shop", url: "/shop" },
      { name: product.name, url: `/products/${slug}` },
    ] : undefined,
  });

  if (!product) {
    // Never present a loading or unavailable catalogue as a confirmed missing product.
    const state = resolution.kind;
    const heading =
      state === "loading" ? "Loading product" :
      state === "unavailable" ? "We couldn’t load this product" :
      "Product not found";
    return (
      <PageErrorBoundary pageName={state === "missing" ? "Product not found" : "Product loading"}>
        <div className="min-h-screen" style={{ background: "#F8F9F8" }}>
          <Navbar />
        <main id="main-content" tabIndex={-1}>
          <div className="container pt-40 pb-24 text-center" data-catalogue-state={state} aria-busy={state === "loading"}>
            <p className="reni-tag mb-5">Product information</p>
            <h1 className="font-display font-light mb-4" style={{ fontSize: "clamp(2rem, 5vw, 3.2rem)", color: "#202426" }}>{heading}</h1>
            {state === "loading" && (
              <p role="status" className="mx-auto mb-8 max-w-md text-sm leading-relaxed" style={{ color: "rgba(32,36,38,0.65)" }}>Retrieving the latest product information…</p>
            )}
            {state === "unavailable" && (
              <>
                <p role="alert" className="mx-auto mb-8 max-w-md text-sm leading-relaxed" style={{ color: "rgba(32,36,38,0.65)" }}>
                  Product information is temporarily unavailable. This does not mean the product has been removed — please try again.
                </p>
                <button type="button" onClick={retry} disabled={isRetrying} className="atelier-primary-action inline-flex mr-3">
                  {isRetrying ? "Retrying…" : "Try again"}
                </button>
                <Link href="/shop" className="atelier-primary-action inline-flex">Browse the collection <ArrowRight size={15} aria-hidden="true" /></Link>
              </>
            )}
            {state === "missing" && (
              <>
                <p className="mx-auto mb-8 max-w-md text-sm leading-relaxed" style={{ color: "rgba(32,36,38,0.65)" }}>This product is not available as a public Reni Cosmetics product page.</p>
                <Link href="/shop" className="atelier-primary-action inline-flex">Browse the collection <ArrowRight size={15} aria-hidden="true" /></Link>
              </>
            )}
          </div>
          </main>
        <Footer />
        </div>
      </PageErrorBoundary>
    );
  }

  const handleAddToCart = (qty = quantity) => {
    const priceNum = parseFloat(product.price.replace(/[^0-9.]/g, "")) || 0;
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      priceNum,
      image: product.image,
      size: product.size,
      slug: product.slug,
    }, qty);

    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  // Purchasability: only "live" status allows add-to-cart
  const statusPurchasable = product.status === "live" || (!product.status && product.available);
  const purchaseGate = purchasable(catalogue, product.status ?? (statusPurchasable ? "live" : "out_of_stock"));
  const isPurchasable = statusPurchasable && purchaseGate.allowed;
  const availabilityUnconfirmed = product.availabilityConfirmed === false && catalogue.state !== "loading";
  const availabilityNotice = (spacing: string) => (
    <div role="status" data-catalogue-notice="unconfirmed" className={`${spacing} p-3 text-[11px] leading-relaxed`} style={{ background: "#F5F5F5", color: "rgba(26,26,24,0.72)" }}>
      {catalogue.state === "empty"
        ? "Live availability is not currently published."
        : "We couldn\u2019t confirm live availability and price just now. Availability and final price are confirmed at checkout."}{" "}
      <button type="button" onClick={retry} disabled={isRetrying} className="underline">{isRetrying ? "Retrying\u2026" : "Check again"}</button>
    </div>
  );
  const isComingSoon = product.status === "coming_soon";
  const isOutOfStock = product.status === "out_of_stock";
  const showProductDetails = isPurchasable || isOutOfStock || isComingSoon;

  const relatedProducts = products
    .filter(p => p.id !== product.id && p.available)
    .sort((a, b) => Number(b.slug === product.nextProductSlug) - Number(a.slug === product.nextProductSlug))
    .slice(0, 2);
  const heroActives = product.heroActives.filter(a => a.isHero);
  const supportingActives = product.heroActives.filter(a => !a.isHero);

  const recProducts = (recSlugs ?? []) as unknown as typeof products;

  const recentProducts = recentSlugs
    .filter(s => s !== product.slug)
    .map(s => products.find(p => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => !!p && p.available)
    .slice(0, 4);

  const resultsTimeline = RESULTS_TIMELINE[product.slug] ?? [];
  const bestFor = BEST_FOR[product.slug];
  const whoThisIsFor = WHO_THIS_IS_FOR[product.slug];
  const managedTagline = managedProduct?.hero ? (managedProduct.hero.supportingText?.trim() ?? "") : product.tagline;
  const managedEvidenceHeading = managedProduct?.hero ? (managedProduct.hero.headline?.trim() ?? "") : "The context behind the formula";
  const managedProductContent = managedProduct?.product;
  const galleryImages = managedProductContent ? managedProductContent.gallery : [{ url: product.image, alt: productAlt, caption: "" }];
  const activeGalleryImage = galleryImages[Math.min(activeGallery, galleryImages.length - 1)] ?? galleryImages[0];
  const managedDirections = normaliseProductDirectionsForPublic(
    product.slug,
    managedProductContent ? managedProductContent.directions : product.howToUse.split(". ").filter(Boolean),
  );
  const managedInci = managedProductContent ? (managedProductContent.ingredients?.trim() ?? "") : product.fullInci;
  const managedSuitability = managedProductContent?.suitability?.trim() ?? "";
  const managedDurationEstimate = managedProductContent?.durationEstimate?.trim() ?? "";
  const hasConfirmedInci = Boolean(managedInci.trim()) && !/^available on request/i.test(managedInci.trim());
  const managedEvidence = managedProductContent?.evidence ?? [];
  const hasManagedEvidence = managedEvidence.length > 0;

  return (
    <PageErrorBoundary pageName={`Product - ${product.name}`}>
      <div className="min-h-screen atelier-product-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* ── Breadcrumb ──────────────────────────────────────────── */}
        <div className="container pt-28 pb-0">
          <Link href="/shop" className="inline-flex items-center gap-2 text-xs transition-opacity hover:opacity-60"
            style={{ color: "rgba(26,26,24,0.40)" }}>
            <ArrowLeft size={11} />
            Back to Shop
          </Link>
        </div>

        {/* ── SECTION 1: Hero — split layout ──────────────────────── */}
        <section data-journey-section="product_details" className="container py-6 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-20 items-start">

            {/* Left — product image. Kept deliberately simple so the pack remains the primary visual proof. */}
            <div>
              <div
                className="reni-packshot-frame relative cursor-zoom-in"
                style={{
                  aspectRatio: "3/4",
                  border: "1px solid #D8DEDE",
                  background: "#EDF0F3",
                }}
              >
                {activeGalleryImage ? <>
                  <img
                    src={activeGalleryImage.url}
                    alt={activeGalleryImage.alt}
                    data-journey="gallery" onClick={() => setLightboxOpen(true)}
                    className="reni-packshot w-full h-full object-contain p-3 sm:p-6"
                    loading="eager"
                  />
                  <ZoomTrigger onClick={() => setLightboxOpen(true)} />
                </> : <p className="flex h-full items-center justify-center px-8 text-center text-xs text-gray-600">Gallery images have not been published for this product.</p>}
              </div>
              {galleryImages.length > 1 && (
                <div className="flex gap-2 mt-3" aria-label="Product gallery thumbnails">
                  {galleryImages.map((image, index) => <button type="button" key={`${image.url}-${index}`} onClick={() => setActiveGallery(index)} className="overflow-hidden" aria-label={`View product image ${index + 1}`} style={{ width: 58, height: 58, outline: index === activeGallery ? "1.5px solid #1A1A18" : "1px solid rgba(26,26,24,0.14)", outlineOffset: "2px" }}><img src={image.url} alt="" className="w-full h-full object-cover" /></button>)}
                </div>
              )}
              {activeGalleryImage?.caption ? <p className="mt-3 text-[10px] leading-relaxed" style={{ color: "rgba(26,26,24,0.48)" }}>{activeGalleryImage.caption}</p> : null}
            </div>

            {/* Right — Product Info */}
            <div>
              {/* Protocol step */}
              {STEP[product.slug] && (
                <span className="reni-section-label mb-4 block">
                  Step {STEP[product.slug]} &middot; {product.pathway}
                </span>
              )}

              {/* Name */}
              <h1
                className="font-display font-light leading-tight mb-2"
                style={{ fontSize: "clamp(1.75rem, 4vw, 2.75rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                {product.name}
              </h1>
              <p className="text-sm mb-4" style={{ color: "rgba(26,26,24,0.48)", lineHeight: "1.6" }}>
                {managedTagline}
              </p>

              {/* Best For statement */}
              {bestFor && (
                <div className="atelier-product-best-for flex items-start gap-2 mb-4 px-3 py-2" style={{ background: "#EEF1F1", border: "1px solid #D4DCDD" }}>
                  <span className="text-[9px] tracking-[0.18em] uppercase font-medium shrink-0 mt-0.5" style={{ color: "#40565A" }}>Best For</span>
                  <span className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.65)" }}>{bestFor}</span>
                </div>
              )}

              {/* Star rating */}
              {reviewSummary && reviewSummary.count > 0 ? (
                <div className="flex items-center gap-2 mb-5">
                  <div className="flex gap-0.5">
                    {[1,2,3,4,5].map(i => (
                      <Star key={i} size={11}
                        fill={i <= Math.round(reviewSummary.average) ? "#1A1A18" : "rgba(26,26,24,0.15)"}
                        color={i <= Math.round(reviewSummary.average) ? "#1A1A18" : "rgba(26,26,24,0.15)"} />
                    ))}
                  </div>
                  <span className="text-xs" style={{ color: "rgba(26,26,24,0.55)" }}>
                    {reviewSummary.average.toFixed(1)} ({reviewSummary.count} {reviewSummary.count === 1 ? "review" : "reviews"})
                  </span>
                </div>
              ) : (
                <div className="mb-5">
                  <a href="#reviews" className="text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60"
                    style={{ color: "rgba(26,26,24,0.40)" }}>
                    Be the first to review
                  </a>
                </div>
              )}

              <hr className="reni-thin-rule mb-5" />

              {/* Status badge — shown when not live */}
              {(isComingSoon || isOutOfStock) && (
                <div className="mb-3">
                  <span
                    className="inline-flex items-center px-3 py-1 text-[10px] font-medium tracking-[0.15em] uppercase"
                    style={{
                      background: isComingSoon ? "#EEF1F1" : "rgba(180,60,40,0.10)",
                      color: isComingSoon ? "#40565A" : "#B43C28",
                      border: `1px solid ${isComingSoon ? "#D4DCDD" : "rgba(180,60,40,0.25)"}`,
                    }}
                  >
                    {isComingSoon ? "Coming Soon" : "Out of Stock"}
                  </span>
                </div>
              )}

              {/* Price */}
              <div className="flex items-baseline gap-3 mb-2">
                <span className="font-display font-light" style={{ fontSize: "1.75rem", color: "#1A1A18", letterSpacing: "-0.01em" }}>
                  {product.price}
                </span>
                {product.compareAtPrice && (
                  <span className="font-display font-light line-through" style={{ fontSize: "1.25rem", color: "rgba(26,26,24,0.35)", letterSpacing: "-0.01em" }}>
                    {product.compareAtPrice}
                  </span>
                )}
              </div>

              {/* Afterpay */}
              {(() => {
                const priceNum = parseFloat(product.price.replace(/[^0-9.]/g, "")) || 0;
                if (priceNum < 50) return null;
                const instalment = (priceNum / 4).toFixed(2);
                return (
                  <p className="text-xs mb-5" style={{ color: "rgba(26,26,24,0.45)" }}>
                    or 4 x <strong style={{ color: "rgba(26,26,24,0.65)" }}>${instalment}</strong> with{" "}
                    <span style={{ color: "#B2FCE4", fontWeight: 700, background: "#000", padding: "1px 4px", fontSize: 10 }}>afterpay</span>
                    {" "}<a href="https://www.afterpay.com/en-AU/how-it-works" target="_blank" rel="noopener noreferrer"
                      aria-label="Learn more about paying with Afterpay (opens in a new tab)"
                      className="underline" style={{ color: "rgba(26,26,24,0.62)", fontSize: 10 }}>Learn more</a>
                  </p>
                );
              })()}

              {/* Bundle callout */}
              {product.bundlePrice && (
                <div className="mb-5 px-4 py-3" style={{ background: "rgba(26,26,24,0.04)", border: "1px solid rgba(26,26,24,0.08)" }}>
                  <span className="text-[10px] tracking-[0.18em] uppercase font-medium block mb-1" style={{ color: "rgba(26,26,24,0.45)" }}>
                    {product.bundleDescription ?? "Complete Protocol Bundle"}
                  </span>
                  <span className="text-sm font-medium" style={{ color: "#1A1A18" }}>
                    {product.bundlePrice} when purchased as part of the bundle
                  </span>
                  {" "}
                  <a href="/bundle" className="text-[10px] underline underline-offset-2 transition-opacity hover:opacity-60" style={{ color: "rgba(26,26,24,0.45)" }}>
                    View bundle
                  </a>
                </div>
              )}

              {/* Add to Cart section */}
              <div ref={addToCartRef}>
                {/* While purchasable the notice is shown BELOW the Add to Cart button: inserting it above
                    moved the button ~94px down a few seconds after load (R4-3), so a tap aimed at the
                    button could land on the notice instead. */}
                {availabilityUnconfirmed && !isPurchasable && availabilityNotice("mb-4")}
                {isPurchasable ? (
                  <>
                    {/* Quantity */}
                    <div className="flex items-center gap-4 mb-4">
                      <span className="text-[10px] tracking-[0.16em] uppercase font-medium" style={{ color: "rgba(26,26,24,0.40)" }}>Qty</span>
                      <div className="flex items-center" style={{ border: "1px solid rgba(26,26,24,0.15)" }}>
                        <button onClick={() => setQuantity(q => Math.max(1, q - 1))}
                          className="w-9 h-9 flex items-center justify-center text-sm font-light hover:bg-gray-50 transition-colors"
                          style={{ color: "#1A1A18" }} aria-label="Decrease quantity">
                          &minus;
                        </button>
                        <span className="w-8 text-center text-xs font-medium" style={{ color: "#1A1A18" }}>{quantity}</span>
                        <button onClick={() => setQuantity(q => Math.min(10, q + 1))}
                          className="w-9 h-9 flex items-center justify-center text-sm font-light hover:bg-gray-50 transition-colors"
                          style={{ color: "#1A1A18" }} aria-label="Increase quantity">
                          +
                        </button>
                      </div>
                    </div>

                    {/* Low stock */}
                    {isLowStock && (
                      <p className="text-[10px] font-medium tracking-wider uppercase mb-3" style={{ color: "#B43C28" }}>
                        Only {product.stockQty} left in stock
                      </p>
                    )}

                    {/* Add to Cart */}
                    <button
                      data-journey="add_to_cart" onClick={() => handleAddToCart(quantity)}
                      className={`w-full flex items-center justify-center gap-3 py-4 mb-3 text-xs font-medium tracking-widest uppercase transition-all ${added ? "reni-cart-pulse" : ""}`}
                      style={{
                        background: added ? "rgba(26,26,24,0.75)" : "#1A1A18",
                        color: "#FAFAF8",
                      }}
                    >
                      <ShoppingBag size={14} />
                      {added ? "Added to Cart" : isInCart(product.id) ? "Add Another" : "Add to Cart"}
                    </button>
                    {availabilityUnconfirmed && availabilityNotice("mb-3")}

                    {/* Wishlist */}
                    <button
                      onClick={() => toggleWishlist({ productSlug: product.slug, productName: product.name, productPrice: parseFloat(product.price.replace(/[^0-9.]/g, "")) || 0, productImage: product.image })}
                      className="w-full py-3 text-[10px] tracking-widest uppercase font-medium transition-opacity hover:opacity-60"
                      style={{ color: "rgba(26,26,24,0.45)", border: "1px solid rgba(26,26,24,0.12)", background: "transparent" }}
                    >
                      {isWishlisted(product.slug) ? "Saved to Wishlist" : "Save to Wishlist"}
                    </button>

                    {/* Trust signals — icon row */}
                    <div className="grid grid-cols-4 gap-2 mt-5 pt-4" style={{ borderTop: "1px solid rgba(26,26,24,0.07)" }}>
                      {[
                        { icon: <Leaf size={13} />, label: "Topical cosmetic use" },
                        { icon: <Rabbit size={13} />, label: "Ingredient details" },
                        { icon: <FlaskConical size={13} />, label: "Use guidance" },
                        { icon: <CheckCircle2 size={13} />, label: "AICIS Compliant" },
                      ].map(({ icon, label }) => (
                        <div key={label} className="flex flex-col items-center gap-1.5 text-center">
                          <span style={{ color: "rgba(26,26,24,0.45)" }}>{icon}</span>
                          <span className="text-[9px] leading-tight" style={{ color: "rgba(26,26,24,0.45)", letterSpacing: "0.03em" }}>{label}</span>
                        </div>
                      ))}
                    </div>

                    <p className="mt-5 text-[10px] leading-relaxed text-center" style={{ color: "rgba(26,26,24,0.42)", lineHeight: "1.7" }}>
                      Full use guidance, ingredient details and care information are set out below.
                    </p>
                  </>
                ) : purchaseGate.reason === "catalogue_empty" ? (
                  <div className="p-6 text-center" style={{ background: "#F5F5F5" }}>
                    <p className="text-xs font-medium" style={{ color: "#1A1A18" }}>Purchasing is temporarily unavailable</p>
                  </div>
                ) : (
                  <div className="p-6 text-center" style={{ background: "#F5F5F5" }}>
                    <p className="text-xs font-medium mb-3" style={{ color: "#1A1A18" }}>
                      {isComingSoon ? "Coming Soon" : "Currently Out of Stock"}
                    </p>
                    <button onClick={() => setNotifyOpen(true)} className="btn-reni-dark text-xs py-3 w-full">
                      {isComingSoon ? "Notify Me When Available" : "Join the Waitlist"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION 2: Evidence and visual proof ─────────────────── */}
        {showProductDetails && (
          <section style={{ background: "#FFFFFF" }} data-journey-section="evidence" data-journey="evidence" id="evidence">
            <div className="container py-16 md:py-20">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-start">

                {/* Left — evidence scope and source context */}
                <div>
                  <span className="reni-section-label mb-5 block">Evidence details</span>
                  <h2
                    className="font-display font-light leading-tight mb-6"
                    style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
                  >
                    {managedEvidenceHeading}
                  </h2>
                  {managedProduct ? (
                    <div className="managed-product-description leading-relaxed mb-6" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }} dangerouslySetInnerHTML={{ __html: managedProduct.bodyHtml }} />
                  ) : (
                    <p className="leading-relaxed mb-6" style={{ fontSize: "0.9375rem", color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>{product.description}</p>
                  )}

                  {/* Texture and format */}
                  {TEXTURE[product.slug] && (
                    <p className="text-sm italic mb-6" style={{ color: "rgba(26,26,24,0.45)", lineHeight: "1.7" }}>
                      {TEXTURE[product.slug]}
                    </p>
                  )}

                  {/* Evidence context */}
                  {product.clinicalCitation && (
                    <details className="group pt-5" style={{ borderTop: "1px solid rgba(26,26,24,0.10)" }}>
                      <summary className="flex items-center justify-between gap-4 cursor-pointer list-none text-[10px] tracking-[0.17em] uppercase font-medium" style={{ color: "rgba(26,26,24,0.58)" }}>
                        Study context
                        <ChevronDown size={14} className="transition-transform duration-200 group-open:rotate-180" />
                      </summary>
                      <div className="pt-4 pr-2">
                        <p className="text-xs leading-relaxed mb-3" style={{ color: "rgba(26,26,24,0.62)", lineHeight: "1.75" }}>
                          This information relates to supporting ingredient evidence unless the finished product is expressly identified. Individual cosmetic results vary with skin, routine and duration of use.
                        </p>
                        <p className="text-xs leading-relaxed mb-4" style={{ color: "rgba(26,26,24,0.52)", lineHeight: "1.75" }}>
                          <span className="font-medium" style={{ color: "rgba(26,26,24,0.72)" }}>Study context: </span>{product.clinicalCitation}
                        </p>
                        {SCIENCE_PATHWAY[product.slug] && (
                          <Link href={`/science#pathway-${SCIENCE_PATHWAY[product.slug]}`} className="inline-flex items-center gap-2 text-[10px] tracking-[0.15em] uppercase font-medium hover:opacity-60" style={{ color: "rgba(26,26,24,0.65)" }}>
                            Read the pathway explainer <ArrowRight size={11} />
                          </Link>
                        )}
                      </div>
                    </details>
                  )}
                </div>

                {/* Right — real visual proof */}
                {hasManagedEvidence && (
                  <div>
                    <span className="reni-section-label mb-5 block">Visual evidence</span>

                    {managedEvidence.map((evidence) => (
                      <div key={evidence.id} className="mb-8" data-journey="managed-evidence">
                        <div className="flex items-center gap-3 mb-3">
                          <span className="reni-section-label">{managedEvidenceLabel(evidence.scope)}</span>
                          <span className="text-[9px] tracking-wide" style={{ color: "rgba(26,26,24,0.52)" }}>{managedEvidenceDisclosure(evidence.scope)}</span>
                        </div>
                        <BeforeAfterSlider beforeSrc={evidence.beforeImageUrl} afterSrc={evidence.afterImageUrl} beforeAlt={evidence.beforeAlt} afterAlt={evidence.afterAlt} timeframe={evidence.timeframe} aspectRatio="3/4" />
                        <p className="text-[11px] mt-3 leading-relaxed" style={{ color: "rgba(26,26,24,0.58)" }}>{evidence.caption}</p>
                        {evidenceAlterationDisclosure(evidence.imageAlteration) && (
                          <p className="text-[11px] mt-1 leading-relaxed" data-evidence-alteration={evidence.imageAlteration} style={{ color: "rgba(26,26,24,0.58)" }}>{evidenceAlterationDisclosure(evidence.imageAlteration)}</p>
                        )}
                        <p className="text-[10px] mt-2 leading-relaxed" style={{ color: "rgba(26,26,24,0.52)" }}>Source: {evidence.source}</p>
                      </div>
                    ))}
                    <p className="text-[10px] mt-5 leading-relaxed" style={{ color: "rgba(26,26,24,0.52)", lineHeight: "1.6" }}>
                      Evidence displayed here has been published through the owner-reviewed content workspace. Its source category is shown alongside the image.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── SECTION 3: Formula architecture and routine use ─────── */}
        {showProductDetails && (
          <section style={{ background: "#FAFAF8" }}>
            <div className="container py-10 md:py-20">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-20 items-start">

                {/* Left — formula architecture */}
                <div>
                  <span className="reni-section-label mb-5 block">Formula architecture</span>
                  <h2
                    className="font-display font-light leading-tight mb-8"
                    style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
                  >
                    Built around deliberate decisions
                  </h2>

                  <p className="text-sm leading-relaxed mb-8" style={{ color: "rgba(26,26,24,0.55)", lineHeight: "1.8" }}>
                    A premium formula should make it easy to understand what it is designed for, how it is applied, and the key ingredient decisions behind it.
                  </p>

                  {/* Ingredient decisions */}
                  <div>
                    {heroActives.map((a, i) => (
                      <div key={a.name} className="py-5" style={{ borderTop: i === 0 ? "1px solid rgba(26,26,24,0.10)" : "1px solid rgba(26,26,24,0.07)" }}>
                        <div className="flex items-start justify-between gap-4 mb-1">
                          <h3 className="text-sm font-medium" style={{ color: "#1A1A18" }}>{a.name}</h3>
                          {ROUTINE_CONTEXT_TARGETS[product.slug] ? (
                            <Link
                              href={`/ingredients#${ROUTINE_CONTEXT_TARGETS[product.slug]}`}
                              className="text-[9px] tracking-widest uppercase font-medium underline underline-offset-2 hover:opacity-60 transition-opacity flex-shrink-0"
                              style={{ color: "rgba(26,26,24,0.38)" }}
                            >
                              View routine context
                            </Link>
                          ) : null}
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.7" }}>
                          {a.mechanism}
                        </p>
                      </div>
                    ))}
                    <div className="py-5" style={{ borderTop: "1px solid rgba(26,26,24,0.07)", borderBottom: "1px solid rgba(26,26,24,0.10)" }}>
                      <span className="text-[9px] tracking-[0.2em] uppercase font-medium block mb-2" style={{ color: "rgba(26,26,24,0.40)" }}>Precision format</span>
                      <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.7" }}>
                        {product.format} format designed for controlled application. {product.size}.
                      </p>
                    </div>
                  </div>

                  {/* Supporting Complex — plain text, no chips */}
                  {supportingActives.length > 0 && (
                    <div className="mt-6">
                      <span className="text-[9px] tracking-[0.2em] uppercase font-medium block mb-3"
                        style={{ color: "rgba(26,26,24,0.40)" }}>
                        Supporting Complex
                      </span>
                      <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.8" }}>
                        {supportingActives.map(a => a.name).join(" &middot; ")}
                      </p>
                    </div>
                  )}

                </div>

                {/* Right — Protocol Steps */}
                <div>
                  <span className="reni-section-label mb-5 block">How to use</span>
                  <h2
                    className="font-display font-light leading-tight mb-8"
                    style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
                  >
                    Use it well
                  </h2>
                  <div>
                    {managedDirections.map((step, i) => (
                      <div key={i} className="flex gap-5 py-5" style={{ borderTop: i === 0 ? "1px solid rgba(26,26,24,0.10)" : "1px solid rgba(26,26,24,0.07)" }}>
                        <span
                          className="font-display font-light flex-shrink-0"
                          style={{ fontSize: "1.5rem", color: "rgba(26,26,24,0.18)", lineHeight: "1.2", letterSpacing: "-0.02em", minWidth: "2rem" }}
                        >
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <p className="text-xs leading-relaxed pt-1" style={{ color: "rgba(26,26,24,0.55)", lineHeight: "1.75" }}>
                          {step.trim()}{step.trim().endsWith(".") ? "" : "."}
                        </p>
                      </div>
                    ))}
                    <div style={{ borderTop: "1px solid rgba(26,26,24,0.10)" }} />
                  </div>

                  <div className="mt-6 py-5" style={{ borderTop: "1px solid rgba(26,26,24,0.08)" }}>
                    <span className="text-[9px] tracking-[0.2em] uppercase font-medium block mb-2" style={{ color: "rgba(26,26,24,0.40)" }}>
                      Routine position
                    </span>
                    <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.50)", lineHeight: "1.75" }}>
                      {product.routineContext}
                    </p>
                  </div>
                </div>

              </div>
            </div>
          </section>
        )}

        {/* ── SECTION 4: Transparency and customer care ───────────── */}
        {showProductDetails && (
          <section style={{ background: "#F2F2EE" }} data-journey-section="ingredients" id="full-inci">
            <div className="container py-12 md:py-16">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-20 items-start">
                <div>
                  <span className="reni-section-label mb-5 block">Transparency</span>
                  <h2 className="font-display font-light leading-tight mb-5" style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}>
                    The details should be easy to find
                  </h2>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.55)", lineHeight: "1.8" }}>
                    View the current ingredient-information status, product format and care information before you add this formula to your routine.
                  </p>
                </div>
                <div>
                  <Accordion type="multiple" className="border-t border-b" style={{ borderColor: "rgba(26,26,24,0.10)" }}>
                    <AccordionItem data-journey="ingredients" data-journey-section="ingredients" value="ingredients" className="border-b" style={{ borderColor: "rgba(26,26,24,0.10)" }}>
                      <AccordionTrigger className="py-4 text-xs font-medium uppercase tracking-[0.16em] no-underline hover:no-underline" style={{ color: "rgba(26,26,24,0.68)" }}>
                        Ingredient information
                      </AccordionTrigger>
                      <AccordionContent className="pb-5">
                        {hasConfirmedInci ? (
                          <>
                            <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>{managedInci}</p>
                            <Link href="/ingredients" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] underline underline-offset-2 transition-opacity hover:opacity-60" style={{ color: "rgba(26,26,24,0.62)" }}>
                              Ingredient science &amp; glossary <ArrowRight size={11} />
                            </Link>
                          </>
                        ) : (
                          <div className="pr-4">
                            <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>
                              A complete verified INCI list is not in the current catalogue record. It is not displayed here because Reni does not publish an unverified ingredient list.
                            </p>
                            <p className="mt-3 text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.48)", lineHeight: "1.75" }}>
                              Current record: {managedInci}
                            </p>
                            <Link href="/contact" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] underline underline-offset-2 transition-opacity hover:opacity-60" style={{ color: "rgba(26,26,24,0.62)" }}>
                              Ask the Reni team <ArrowRight size={11} />
                            </Link>
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem data-journey="directions" data-journey-section="directions" value="directions" className="border-b" style={{ borderColor: "rgba(26,26,24,0.10)" }}>
                      <AccordionTrigger className="py-4 text-xs font-medium uppercase tracking-[0.16em] no-underline hover:no-underline" style={{ color: "rgba(26,26,24,0.68)" }}>
                        Directions for use
                      </AccordionTrigger>
                      <AccordionContent className="pb-5">
                        <ol className="space-y-3 pr-4">
                          {managedDirections.map((step, index) => (
                            <li key={`${product.slug}-use-${index}`} className="flex gap-3 text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.75" }}>
                              <span className="mt-0.5 shrink-0 text-[10px] font-medium tracking-[0.12em]" style={{ color: "rgba(26,26,24,0.40)" }}>
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span>{step.trim()}{step.trim().endsWith(".") ? "" : "."}</span>
                            </li>
                          ))}
                        </ol>
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem data-journey="routine" data-journey-section="routine" value="routine-care" className="border-0">
                      <AccordionTrigger className="py-4 text-xs font-medium uppercase tracking-[0.16em] no-underline hover:no-underline" style={{ color: "rgba(26,26,24,0.68)" }}>
                        Routine and care
                      </AccordionTrigger>
                      <AccordionContent className="pb-5">
                        <div className="space-y-3 pr-4 text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.75" }}>
                          <p>{product.routineContext}</p>
                          {managedSuitability ? <p><strong>Suitability guidance: </strong>{managedSuitability}</p> : null}
                          <p>Patch test before first use. For topical cosmetic use only. If you have a known sensitivity to a listed ingredient, do not use this product.</p>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                  <div className="grid grid-cols-2 gap-5 py-5 text-xs" style={{ borderBottom: "1px solid rgba(26,26,24,0.10)" }}>
                    <span><strong className="block text-[9px] tracking-[0.16em] uppercase mb-1" style={{ color: "rgba(26,26,24,0.40)" }}>Origin</strong>{product.specs.countryOfOrigin}</span>
                    <span><strong className="block text-[9px] tracking-[0.16em] uppercase mb-1" style={{ color: "rgba(26,26,24,0.40)" }}>Shelf life</strong>{product.specs.shelfLife}</span>
                    {managedDurationEstimate ? <span><strong className="block text-[9px] tracking-[0.16em] uppercase mb-1" style={{ color: "rgba(26,26,24,0.40)" }}>Estimated bottle duration</strong>{managedDurationEstimate}</span> : null}
                  </div>
                  <div className="pt-4 flex flex-wrap gap-x-5 gap-y-2 text-[10px] tracking-[0.12em] uppercase font-medium">
                    <Link href="/shipping" className="underline underline-offset-2 hover:opacity-60" style={{ color: "rgba(26,26,24,0.55)" }}>Shipping &amp; returns</Link>
                    <Link href="/faq" className="underline underline-offset-2 hover:opacity-60" style={{ color: "rgba(26,26,24,0.55)" }}>Product FAQs</Link>
                    <Link href="/contact" className="underline underline-offset-2 hover:opacity-60" style={{ color: "rgba(26,26,24,0.55)" }}>Contact Reni</Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── Related products: immediately after detail accordions ── */}
        {relatedProducts.length > 0 && (
          <section style={{ background: "#FFFFFF" }} aria-labelledby="related-products-heading">
            <div className="container py-10 md:py-16">
              <span className="reni-section-label mb-5 block">Complete your routine</span>
              <h2
                id="related-products-heading"
                className="font-display font-light leading-tight mb-4"
                style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                You May Also Like
              </h2>
              <p className="text-sm leading-relaxed max-w-xl mb-8" style={{ color: "rgba(26,26,24,0.55)", lineHeight: "1.8" }}>
                Explore complementary steps from the current Reni Cosmetics routine.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-px max-w-3xl" style={{ background: "rgba(26,26,24,0.08)" }}>
                {relatedProducts.map(p => (
                  <Link key={p.id} href={`/products/${p.slug}`} className="block group" style={{ background: "#FFFFFF" }}>
                    <div style={{ aspectRatio: "1/1", background: "#F7F7F5" }} className="overflow-hidden">
                      <img
                        src={p.image}
                        alt={p.name}
                        className="w-full h-full object-contain p-8 transition-transform duration-700 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-5">
                      <hr className="reni-thin-rule mb-4" />
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-display font-medium text-sm" style={{ color: "#1A1A18", letterSpacing: "-0.01em" }}>
                            {p.name}
                          </div>
                          <div className="text-xs mt-1" style={{ color: "rgba(26,26,24,0.45)" }}>{p.tagline}</div>
                        </div>
                        <div className="font-display font-light text-sm flex-shrink-0" style={{ color: "#1A1A18" }}>
                          {p.price}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── SECTION 4c: Results Timeline ─────────────────────── */}
        {showProductDetails && resultsTimeline.length > 0 && (
          <section style={{ background: "#F2F2EE" }}>
            <div className="container py-12 md:py-16">
              <span className="reni-section-label mb-5 block">Routine journey</span>
              <h2
                className="font-display font-light leading-tight mb-10"
                style={{ fontSize: "clamp(1.25rem, 2.5vw, 1.75rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                What to expect with consistent use
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
                {resultsTimeline.map((item, i) => (
                  <div
                    key={i}
                    className="py-6 pr-8"
                    style={{
                      borderTop: "2px solid rgba(26,26,24,0.12)",
                      borderLeft: i > 0 ? "none" : "none",
                    }}
                  >
                    <div
                      className="font-display font-light mb-2"
                      style={{ fontSize: "clamp(1.25rem, 2.5vw, 1.75rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
                    >
                      {item.week}
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "rgba(26,26,24,0.55)", lineHeight: "1.75" }}>
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] mt-6" style={{ color: "rgba(26,26,24,0.35)", lineHeight: "1.6" }}>
                Individual cosmetic results vary. This guide is based on consistent use and is not a guarantee of outcome.
              </p>
            </div>
          </section>
        )}

        {/* ── SECTION 4d: Who This Is For ───────────────────────── */}
        {showProductDetails && whoThisIsFor && (
          <section style={{ background: "#FFFFFF" }}>
            <div className="container py-12 md:py-16">
              <span className="reni-section-label mb-5 block">Who This Is For</span>
              <h2
                className="font-display font-light leading-tight mb-10"
                style={{ fontSize: "clamp(1.25rem, 2.5vw, 1.75rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}
              >
                Is this formula right for you?
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                {/* This is for you */}
                <div>
                  <div className="flex items-center gap-2 mb-5">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: "rgba(26,26,24,0.08)" }}>
                      <span style={{ fontSize: "10px", color: "#1A1A18" }}>✓</span>
                    </div>
                    <span className="text-[10px] tracking-[0.18em] uppercase font-medium" style={{ color: "rgba(26,26,24,0.45)" }}>This is for you if</span>
                  </div>
                  <div className="space-y-3">
                    {whoThisIsFor.yes.map((item, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="w-4 h-4 flex items-center justify-center shrink-0 mt-0.5" style={{ background: "#EEF1F1", border: "1px solid #B7C3C4" }}>
                          <span style={{ fontSize: "9px", color: "#405F69" }}>✓</span>
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.65)", lineHeight: "1.7" }}>{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
                {/* This is not for you */}
                <div>
                  <div className="flex items-center gap-2 mb-5">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full" style={{ background: "rgba(26,26,24,0.08)" }}>
                      <span style={{ fontSize: "10px", color: "#1A1A18" }}>✕</span>
                    </div>
                    <span className="text-[10px] tracking-[0.18em] uppercase font-medium" style={{ color: "rgba(26,26,24,0.45)" }}>This is not for you if</span>
                  </div>
                  <div className="space-y-3">
                    {whoThisIsFor.no.map((item, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="w-4 h-4 flex items-center justify-center shrink-0 mt-0.5" style={{ background: "rgba(180,60,40,0.06)", border: "1px solid rgba(180,60,40,0.18)" }}>
                          <span style={{ fontSize: "9px", color: "#B43C28" }}>✕</span>
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.65)", lineHeight: "1.7" }}>{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── SECTION 6: Product FAQs, questions then reviews ─────── */}
        {productFaq && productFaq.length > 0 && (
          <section style={{ background: "#F2F2EE" }}>
            <div className="container py-12 md:py-16" style={{ maxWidth: "60rem" }}>
              <span className="reni-section-label mb-5 block">Product FAQs</span>
              <h2 className="font-display font-light leading-tight mb-8" style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", color: "#1A1A18", letterSpacing: "-0.02em" }}>
                Useful answers before you begin
              </h2>
              <div style={{ borderTop: "1px solid rgba(26,26,24,0.10)" }}>
                {productFaq.map((faq) => (
                  <details data-journey="faq" data-journey-section="faq" key={faq.question} className="group" style={{ borderBottom: "1px solid rgba(26,26,24,0.10)" }}>
                    <summary className="flex items-center justify-between gap-6 cursor-pointer list-none py-5 text-sm font-medium" style={{ color: "#1A1A18" }}>
                      {faq.question}
                      <ChevronDown size={15} className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
                    </summary>
                    <p className="pb-5 pr-8 text-sm leading-relaxed" style={{ color: "rgba(26,26,24,0.58)", lineHeight: "1.8" }}>
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="container pt-10 md:pt-20" style={{ maxWidth: "48rem" }}>
          <ProductQASection productSlug={product.slug} />
        </div>

        <div id="reviews" className="container py-10 md:py-20" style={{ maxWidth: "48rem" }}>
          <ProductReviews productSlug={product.slug} productName={product.name} />
        </div>

        {/* Collaborative filtering recommendations */}
        {recProducts.length > 0 && (
          <div style={{ background: "#FAFAF8" }}>
            <RecommendationBlock
              title="Frequently Bought Together"
              subtitle="Customers who bought this also layer with"
              products={recProducts.slice(0, 3)}
              blockType="frequently_bought"
              sourceProductSlug={product.slug}
            />
          </div>
        )}

        {/* Recently Viewed */}
        {recentProducts.length > 0 && (
          <div style={{ background: "#FAFAF8" }}>
            <RecommendationBlock
              title="Recently Viewed"
              products={recentProducts}
              blockType="recently_viewed"
              sourceProductSlug={product.slug}
            />
          </div>
        )}

        </main>
        <Footer />

        <StickyCartBar
          product={{
            id: product.id,
            name: product.name,
            price: product.price,
            priceNum: parseFloat(product.price.replace(/[^0-9.]/g, "")),
            image: product.image,
            size: product.size,
            slug: product.slug,
          }}
          available={isPurchasable}
          triggerRef={addToCartRef}
          quantity={quantity}
        />

        {activeGalleryImage ? <ImageLightbox
          src={activeGalleryImage.url}
          alt={activeGalleryImage.alt}
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        /> : null}

        <NotifyMeModal
          productName={product.name}
          productSlug={product.slug}
          isOpen={notifyOpen}
          onClose={() => setNotifyOpen(false)}
        />
      </div>
    </PageErrorBoundary>
  );
}
