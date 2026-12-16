import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import {
  BUNDLE_PRODUCT_SLUGS,
  calculateBundleDiscount,
  getBundlePricing,
  isComplimentaryGift,
  matchesStorefrontSearch,
} from "../shared/bundle";

const fullProtocol = [
  { slug: "neurovectrix-core", priceAud: 295, quantity: 1 },
  { slug: "receptorlift", priceAud: 320, quantity: 1 },
  { slug: "stressdefense", priceAud: 310, quantity: 1 },
  { slug: "dermashield", priceAud: 265, quantity: 1 },
];

describe("AUD-2026-02: one authoritative protocol-bundle discount", () => {
  it("identifies the four current live Phase 1 products", () => {
    expect(BUNDLE_PRODUCT_SLUGS).toEqual([
      "neurovectrix-core",
      "receptorlift",
      "stressdefense",
      "dermashield",
    ]);
  });

  it("reduces one exact four-product protocol from $1,190 to $1,100", () => {
    expect(getBundlePricing(fullProtocol)).toEqual({
      eligible: true,
      merchandiseSubtotal: 1190,
      bundleDiscount: 90,
      discountedMerchandiseTotal: 1100,
    });
    expect(calculateBundleDiscount(fullProtocol)).toBe(90);
  });

  it("does not stack the discount when a bundle product quantity is duplicated", () => {
    expect(calculateBundleDiscount([
      ...fullProtocol.slice(0, 1),
      { ...fullProtocol[1], quantity: 2 },
      ...fullProtocol.slice(2),
    ])).toBe(0);
  });

  it("does not apply the bundle discount to a partial protocol", () => {
    expect(calculateBundleDiscount(fullProtocol.slice(0, 3))).toBe(0);
  });
});

describe("AUD-2026-03: customer-visible Shop search", () => {
  const product = {
    name: "RECEPTORLIFT™",
    tagline: "Receptor-Level Firming Serum",
    description: "A peptide-led formula for facial definition.",
    pathway: "Receptor-level firming",
    fullInci: "Water, Palmitoyl Tripeptide-38",
  };

  it("matches normalised customer queries across name, description, pathway and verified INCI", () => {
    expect(matchesStorefrontSearch(product, "receptorlift")).toBe(true);
    expect(matchesStorefrontSearch(product, "facial definition")).toBe(true);
    expect(matchesStorefrontSearch(product, "firming")).toBe(true);
    expect(matchesStorefrontSearch(product, "tripeptide 38")).toBe(true);
  });

  it("does not treat an unrelated query as a product result", () => {
    expect(matchesStorefrontSearch(product, "qzxk")).toBe(false);
  });

  it("maps dry-skin, moisturising and barrier discovery language to existing cosmetic product wording", () => {
    const dermashield = {
      name: "DERMASHIELD™",
      tagline: "Moisturising Cream",
      description: "A moisturising final step for dry-feeling skin and the appearance of comfortable, well-conditioned skin.",
      pathway: "Moisturising support",
    };
    expect(matchesStorefrontSearch(dermashield, "dry skin")).toBe(true);
    expect(matchesStorefrontSearch(dermashield, "moisturising")).toBe(true);
    expect(matchesStorefrontSearch(dermashield, "barrier")).toBe(true);
  });

  it("reads the browser query string rather than relying on a pathname-only router location", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "../client/src/pages/ShopPage.tsx"), "utf8");
    expect(source).toContain("new URLSearchParams(window.location.search)");
  });
});

describe("AUD-2026-04: complimentary-gift safety", () => {
  it("recognises only the defined zero-price Hydration Booster sample as a complimentary gift", () => {
    expect(isComplimentaryGift({ productSlug: "gwp-hydration-booster-5ml", priceAud: 0, quantity: 1 })).toBe(true);
    expect(isComplimentaryGift({ productSlug: "gwp-hydration-booster-5ml", priceAud: 1, quantity: 1 })).toBe(false);
    expect(isComplimentaryGift({ productSlug: "neurovectrix-core", priceAud: 0, quantity: 1 })).toBe(false);
  });
});

describe("AUD-2026 storefront integration guards", () => {
  const project = path.resolve(__dirname, "..");
  const read = (relative: string) => fs.readFileSync(path.join(project, relative), "utf8");

  it("uses a descriptive source for empty-cart add buttons", () => {
    expect(read("client/src/pages/CartPage.tsx")).toContain("aria-label={`Add ${p.name} to bag`}");
  });

  it("keeps the empty-cart Routine Finder cosmetic-safe and connected to the existing quiz route", () => {
    const cart = read("client/src/pages/CartPage.tsx");
    expect(cart).toContain("60-second Routine Finder");
    expect(cart).toContain("cosmetic concerns and preferences");
    expect(cart).toContain('<Link href="/quiz">');
    expect(cart).not.toContain("skin assessment");
    expect(cart).not.toContain("products for your biology");
  });

  it("keeps Dermashield fallback guidance cautious where no verified INCI or procedure evidence is published", () => {
    const products = read("client/src/data/products.ts");
    const productPage = read("client/src/pages/ProductPage.tsx");
    const workspace = read("server/content/workspaceRouter.ts");
    expect(products).toContain('skinTypes: ["Dry-feeling skin"]');
    expect(products).not.toContain('"Compromised barrier", "Post-procedure"');
    expect(productPage).not.toContain("warming microcirculation response is normal and expected");
    expect(workspace).toContain("normaliseProductDirectionsForPublic");
    expect(workspace).toContain("assertProductContentSafeForPublication");
  });

  it("links product context only to published ingredient-reference anchors and avoids duplicate sticky currency labels", () => {
    const productPage = read("client/src/pages/ProductPage.tsx");
    const ingredients = read("client/src/components/IngredientsSection.tsx");
    const stickyCart = read("client/src/components/StickyCartBar.tsx");
    expect(productPage).toContain('stressdefense: "evening-skincare"');
    expect(productPage).toContain('dermashield: "moisturising-support"');
    expect(productPage).not.toContain('href={`/ingredients#${encodeURIComponent(a.name');
    expect(ingredients).toContain('id={item.role.toLowerCase()');
    expect(stickyCart).toContain('const priceWithoutCurrency = product.price.replace(/\\s+AUD$/i, "")');
    expect(stickyCart).toContain('<strong>{priceWithoutCurrency}</strong><span>AUD</span>');
  });

  it("keeps customer skip landmarks inside page content rather than global navigation", () => {
    const transition = read("client/src/components/PageTransition.tsx");
    const about = read("client/src/pages/AboutPage.tsx");
    const product = read("client/src/pages/ProductPage.tsx");
    const home = read("client/src/pages/Home.tsx");
    const checkout = read("client/src/pages/CheckoutPage.tsx");
    const shipping = read("client/src/pages/ShippingPage.tsx");
    const unsubscribe = read("client/src/pages/UnsubscribePage.tsx");
    const nav = read("client/src/components/Navbar.tsx");
    const footer = read("client/src/components/Footer.tsx");
    expect(transition).toContain("return (\n    <div");
    expect(transition).not.toContain('id="main-content"');
    for (const page of [about, product, home, checkout, shipping, unsubscribe]) {
      expect(page).toContain('<main id="main-content" tabIndex={-1}');
    }
    expect(nav).toContain("data-site-navigation");
    expect(footer).toContain("data-site-footer");
  });

  it("keeps the signed-out account heading aligned with sign-in, account creation, and recovery modes", () => {
    const account = read("client/src/pages/AccountPage.tsx");
    expect(account).toContain('authMode === "signup" ? "Create Account"');
    expect(account).toContain('authMode === "forgot" ? "Password Recovery"');
    expect(account).toContain('onModeChange={setAuthMode}');
  });

  it("labels return, status lookup, glossary, and quiz email fields without changing their endpoints", () => {
    const returns = read("client/src/pages/ReturnsPortalPage.tsx");
    const ingredients = read("client/src/components/IngredientsSection.tsx");
    const quiz = read("client/src/pages/QuizPage.tsx");
    expect(returns).toContain('htmlFor="return-order-number"');
    expect(returns).toContain('htmlFor="return-lookup-email"');
    expect(returns).toContain('aria-describedby={submitErrors.reason ? "return-reason-error" : undefined}');
    expect(ingredients).toContain('htmlFor="ingredient-role-search"');
    expect(quiz).toContain('htmlFor="quiz-email-gate"');
    expect(quiz).toContain('htmlFor="quiz-protocol-email"');
  });

  it("keeps rewards and store credit bound to the verified customer session", () => {
    const loyalty = read("server/loyalty.ts");
    const rewards = read("client/src/pages/LoyaltyPage.tsx");
    const checkout = read("client/src/pages/CheckoutPage.tsx");
    expect(loyalty).toContain("customer-owned financial entitlements must be session-bound");
    expect(loyalty).not.toContain("getBalance: customerProcedure\n    .input");
    expect(rewards).toContain("Balances are never looked up by email alone.");
    expect(rewards).toContain("trpc.loyalty.getBalance.useQuery(\n    undefined");
    expect(checkout).toContain("trpc.storeCredit.getBalance.useQuery(\n    undefined");
  });

  it("keeps Routine Finder answers out of analytics and email capture separate from marketing", () => {
    const quiz = read("client/src/pages/QuizPage.tsx");
    const privacy = read("client/src/pages/PrivacyPage.tsx");
    const auth = read("server/auth/router.ts");
    const subscribers = read("server/routers.ts");
    expect(quiz).toContain('track("quiz_complete")');
    expect(quiz).not.toContain('track("quiz_complete", {');
    expect(quiz).toContain("This does not subscribe you to marketing.");
    expect(privacy).toContain("We do not send individual answers to our analytics or AI systems.");
    expect(auth).toContain("Save only Routine Finder recommendation slugs, never the question answers.");
    expect(subscribers).toContain("A requested routine email is not permission to subscribe to marketing.");
  });

  it("keeps Dermashield as the morning moisturising step before final SPF in the layering guide", () => {
    const layering = read("client/src/pages/LayeringGuidePage.tsx");
    expect(layering).toContain('product: "DERMASHIELD™"');
    expect(layering).toContain('tip: "Apply the stated amount to the face and neck before sunscreen."');
    expect(layering).toContain('AM: NEUROVÉCTRIX™ Core → RECEPTORLIFT™ → DERMASHIELD™ → SPF.');
  });

  it("does not link the complimentary sample to the incomplete /products/ route", () => {
    const cart = read("client/src/pages/CartPage.tsx");
    expect(cart).toContain("isConfiguredComplimentaryGift");
    expect(cart).toContain("const complimentary = isConfiguredComplimentaryGift(item, GWP_ITEM_ID)");
    expect(cart).toContain("const giftDisplayLine = complimentary || (item.slug === GWP_ITEM_ID && Number(item.priceNum) === 0)");
    expect(cart).toContain("const itemHref = giftDisplayLine ? undefined");
  });

  it("keeps current public audit fixes aligned with cosmetic, privacy, and layout boundaries", () => {
    const layering = read("client/src/pages/LayeringGuidePage.tsx");
    const privacy = read("client/src/pages/PrivacyPage.tsx");
    const journal = read("client/src/data/journal.ts");
    const protocol = read("client/src/pages/TheProtocolPage.tsx");
    const notFound = read("client/src/pages/NotFound.tsx");
    const routers = read("server/routers.ts");
    expect(layering).toContain("flex-col items-start justify-between gap-3 mb-3 sm:flex-row");
    expect(privacy).toContain("does not offer a public AI chat assistant");
    expect(journal).toContain('"inflammaging-hidden-driver-structural-aging": ["dermashield"]');
    expect(protocol).not.toContain('background: "#405D98"');
    expect(notFound).not.toContain("5-question");
    expect(routers).toContain("send: adminProcedure");
  });

  it("blocks unverified Standard Parcel destinations before checkout can advance", () => {
    const shipping = read("shared/shippingPolicy.ts");
    const checkout = read("client/src/pages/CheckoutPage.tsx");
    expect(shipping).toContain("STANDARD_PARCEL_DESTINATION_CODES");
    expect(shipping).toContain("standardParcelAvailable");
    expect(checkout).toContain("Shipping is unavailable for this destination.");
    expect(checkout).toContain('href="/contact"');
    expect(checkout).toContain("disabled={!tosAccepted || !shippingReady || needsPackingAssessment}");
  });

  it("uses a branded accessible missing-product page and a human-readable privacy update date", () => {
    const product = read("client/src/pages/ProductPage.tsx");
    const privacy = read("client/src/pages/PrivacyPage.tsx");
    // A confirmed-missing product keeps the branded page; loading/unavailable use distinct states.
    expect(product).toContain('state === "missing" ? "Product not found" : "Product loading"');
    expect(product).toContain('data-catalogue-state={state}');
    expect(product).toContain('className="container pt-40 pb-24 text-center"');
    expect(product).toContain("Browse the collection");
    expect(privacy).toContain('const PRIVACY_POLICY_UPDATED_DATE = "22 September 2026"');
    expect(privacy).not.toContain("Last updated {POLICY_VERSION}");
  });

  it("projects legacy public product directions through the Dermashield safety guard", () => {
    const db = read("server/db.ts");
    const storefront = read("client/src/hooks/useStorefrontProducts.ts");
    expect(db).toContain('import { normaliseProductHowToUseForPublic } from "../shared/productContentSafety"');
    expect(db).toContain("howToUse: normaliseProductHowToUseForPublic(row.slug, row.howToUse)");
    expect(storefront).toContain('import { normaliseProductHowToUseForPublic } from "@shared/productContentSafety"');
    expect(storefront).toContain("howToUse: publicHowToUse(p.slug, p.howToUse)");
  });

  it("renders a branded route-loading status rather than a spinner-only shell", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain("Loading Reni Cosmetics");
    expect(app).toContain("Preparing your page");
  });

  it("initializes React lazy imports only after importing lazy", () => {
    const app = read("client/src/App.tsx");
    expect(app.indexOf('import { lazy, Suspense, useEffect, useState } from "react";'))
      .toBeLessThan(app.indexOf('const UnsubscribePage = lazy(() => import("./pages/UnsubscribePage"));'));
  });

  it("returns an explicit missing-asset response in development and production", () => {
    const vite = read("server/_core/vite.ts");
    expect(vite).toContain('app.use("/assets", (req, res, next) => {');
    expect(vite).toContain('res.status(404).type("text/plain").send("Asset unavailable. Reload the page.")');
  });

  it("passes a customer-safe tracking-page link into shipment emails", () => {
    // Shipment emails are now delivered by the durable outbox worker.
    const worker = read("server/commerce/worker.ts");
    expect(worker).toContain("trackingUrl: `${appOrigin()}/track-order`");
  });

  it("does not present an unsubstantiated dermatologist-testing claim in cart trust copy", () => {
    const cart = read("client/src/pages/CartPage.tsx");
    expect(cart).not.toContain('label: "Dermatologist Tested"');
    expect(cart).toContain('label: "Topical Cosmetic Use"');
  });

  it("uses the shared verified protocol saving rather than a stale homepage bundle value", () => {
    const grid = read("client/src/components/ShopGrid.tsx");
    expect(grid).toContain('import { PROTOCOL_BUNDLE_DISCOUNT_AUD } from "@shared/bundle"');
    expect(grid).toContain("Complete protocol bundle, save A$");
    expect(grid).not.toContain("save $91 AUD");
  });
  // Superseded by destination-shipping and browser route-delivery tests.


  it("does not render an invalid browser-parsed delivery date at checkout", () => {
    const checkout = read("client/src/pages/CheckoutPage.tsx");
    expect(checkout).toContain("deliveryConfiguration.support.dispatchBusinessDays");
    expect(checkout).toContain("deliveryConfiguration.support.domesticTransitEstimate");
    expect(checkout).not.toContain("toLocaleString('en-AU'");
    expect(checkout).not.toContain("estimatedDelivery");
  });
  // Superseded by destination-shipping and browser route-delivery tests.


  it("keeps support and purchase terms aligned with complimentary shipping and no minimum order", () => {
    const help = read("client/src/pages/HelpPage.tsx");
    const faq = read("client/src/pages/FAQPage.tsx");
    const terms = read("client/src/pages/TermsPage.tsx");
    expect(help).toContain("There is no minimum order value.");
    expect(help).not.toContain("$150 AUD.");
    expect(help).not.toContain("All Reni formulas are 100% vegan and cruelty-free.");
    expect(faq).not.toContain("Express shipping is also available at checkout");
    expect(faq).not.toContain("Q3 2026");
    expect(terms).toContain("Free standard shipping applies to Australian orders of $250 AUD or more.");
    expect(terms).not.toContain("Orders below this threshold cannot be processed.");
  });

  // Replaced by behavioral coverage in audit-integrity.integration.test.ts.

  it("uses the current catalogue media field on homepage, system and product-detail packshots", () => {
    const stylesheet = read("client/src/index.css");
    const homeGrid = read("client/src/components/ShopGrid.tsx");
    const system = read("client/src/pages/SystemPage.tsx");
    const product = read("client/src/pages/ProductPage.tsx");
    expect(stylesheet).toContain(".reni-packshot-frame");
    expect(stylesheet).toContain(".reni-packshot");
    expect(homeGrid).toContain("atelier-product-image-link");
    expect(homeGrid).toContain("product.image");
    expect(system).toContain("reni-packshot-frame");
    expect(product).toContain("reni-packshot-frame");
  });

  it("renders evidence only from reviewed records and keeps source categories distinct", () => {
    const product = read("client/src/pages/ProductPage.tsx");
    expect(product).toContain("managedEvidenceLabel");
    expect(product).toContain("Customer beta imagery");
    expect(product).toContain("Ingredient study imagery");
    expect(product).toContain("not a finished-product clinical trial");
    expect(product).toContain("Source category has not been verified for public use.");
    expect(product).not.toContain("BETA_IMAGES");
  });

  it("does not present the public science page as a therapeutic or finished-product clinical claim", () => {
    const science = read("client/src/pages/SciencePage.tsx");
    expect(science).toContain("Supplier research is not presented as a finished-product clinical trial.");
    expect(science).toContain("Evidence Context");
    expect(science).not.toContain("Topical Botox-Mimetic");
    expect(science).not.toContain("reversing the measurable biological age of skin cells");
  });

  it("keeps live-product fallbacks cosmetic-safe if catalogue records are unavailable", () => {
    const products = read("client/src/data/products.ts");
    expect(products).toContain("A precision serum for expression-line areas.");
    expect(products).toContain('getProductMedia("neurovectrix-core")!.format');
    expect(products).toContain('getProductMedia("neurovectrix-core")!.image');
    expect(products).not.toContain("hover-neurovectrix-core");
    expect(products).not.toContain("White matte roll-on");
    expect(products).toContain("A PM cosmetic complex for a rested-looking complexion.");
    expect(products).not.toContain("Epigenetic Age Reversal Complex");
    expect(products).not.toContain("Neurogenic Inflammation Blocker");
  });

  it("uses the Modern Atelier selector hero with intrinsic product media on mobile", () => {
    const hero = read("client/src/components/HeroSection.tsx");
    expect(hero).toContain("FEATURED_SLUGS");
    expect(hero).toContain("useStorefrontProducts");
    expect(hero).toContain("atelier-hero-image");
    expect(hero).toContain("A more");
  });

  it("keeps the image audit focused on actual image failures rather than benign cancelled requests", () => {
    const imageAudit = read("scripts/storefront-image-audit.mjs");
    expect(imageAudit).toContain("brokenRenderedImages");
    expect(imageAudit).toContain("imageHttpErrors");
    expect(imageAudit).toContain("abortedImageRequests");
    expect(imageAudit).toContain("ERR_ABORTED");
  });

  it("limits public catalogue data to the verified Phase 1 launch range", () => {
    const database = read("server/db.ts");
    expect(database).toContain("where(eq(products.phase, 1))");
  });

  it("keeps the protocol page focused on cosmetic routine guidance rather than physiological mechanism claims", () => {
    const protocol = read("client/src/pages/TheProtocolPage.tsx");
    expect(protocol).toContain("intended topical routine");
    expect(protocol).toContain("support the appearance of comfortable, well-conditioned skin");
    expect(protocol).not.toContain("Epigenetic Age Reversal");
    expect(protocol).not.toContain("Neuromodulation");
    expect(protocol).toContain('background: "#202426", border: "1px solid rgba(215,224,223,0.34)"');
    expect(protocol).not.toContain("Results are measurable from day 5");
  });

  it("keeps the public ingredient glossary in evidence-context language", () => {
    const glossary = read("client/src/pages/IngredientGlossaryPage.tsx");
    expect(glossary).toContain("Supplier research is not presented as finished-product clinical evidence.");
    expect(glossary).not.toContain("Adipose Modulation");
    expect(glossary).not.toContain("neuromuscular junction");
  });

  it("keeps public layering guidance practical and cosmetic-safe", () => {
    const layering = read("client/src/pages/LayeringGuidePage.tsx");
    expect(layering).toContain("Expression-Line Appearance Serum");
    expect(layering).toContain("Individual results vary.");
    expect(layering).not.toContain("genetic repair activator");
    expect(layering).not.toContain("Anti-Inflammaging Serum");
  });

  it("does not frame the public routine quiz as a clinical diagnostic", () => {
    const quiz = read("client/src/pages/QuizPage.tsx");
    expect(quiz).toContain("Cosmetic Routine Finder");
    expect(quiz).not.toContain("Skin Diagnostic");
    expect(quiz).not.toContain("most clinically validated approach");
    expect(quiz).not.toContain(">Diagnostic<");
  });

  it("keeps homepage collection labels cosmetic-safe and aligned to the four live Phase 1 products", () => {
    const grid = read("client/src/components/ShopGrid.tsx");
    expect(grid).toContain("Four formulas.");
    expect(grid).toContain("PROTOCOL_STEP");
    expect(grid).toContain("dermashield");
    expect(grid).not.toContain("Neuromodulation · expression lines");
    expect(grid).not.toContain("Six products. Six pathways");
  });

  it("provides an accessible homepage comparison for all four live formulas using catalogue media and facts", () => {
    const home = read("client/src/pages/Home.tsx");
    const comparison = read("client/src/components/FourFormulaComparison.tsx");
    const grid = read("client/src/components/ShopGrid.tsx");
    expect(home).toContain("FourFormulaComparison");
    expect(grid).toContain('href="#formula-comparison"');
    expect(comparison).toContain('"neurovectrix-core", "receptorlift", "stressdefense", "dermashield"');
    expect(comparison).toContain("product.size");
    expect(comparison).toContain("product.price");
    expect(comparison).toContain("Australian displayed prices include GST");
    expect(comparison).toContain("<table");
  });

  it("keeps footer support, returns and Terms of Use routes discoverable", () => {
    const footer = read("client/src/components/Footer.tsx");
    expect(footer).toContain('{ label: "Shipping and returns", href: "/shipping" }');
    expect(footer).toContain('{ label: "Returns and refunds", href: "/returns-policy" }');
    expect(footer).toContain('href="/terms"');
    expect(footer).toContain("Terms of Use");
  });

  it("does not expose static Phase 2 records as purchasable fallbacks while the live catalogue is loading", () => {
    const hook = read("client/src/hooks/useStorefrontProducts.ts");
    expect(hook).toContain(".filter(p => p.phase === 1)");
    expect(hook).toContain("Phase 2 presentation records stay excluded");
    expect(hook).toContain("availabilityConfirmed: false");
  });

  it("uses substantiable transparency language on high-visibility trust surfaces", () => {
    const product = read("client/src/pages/ProductPage.tsx");
    const ingredients = read("client/src/components/IngredientsShowcase.tsx");
    const reviews = read("client/src/components/ReviewsSection.tsx");
    expect(product).not.toContain('label: "Vegan"');
    expect(product).not.toContain('label: "Cruelty-Free"');
    expect(ingredients).toContain("Four products.");
    expect(reviews).toContain("Reviewed by customers.");
  });

  it("keeps the database-independent FAQ fallback aligned with transparent cosmetic-use guidance", () => {
    const faq = read("client/src/pages/FAQPage.tsx");
    expect(faq).toContain("We do not currently publish third-party vegan or cruelty-free certification");
    expect(faq).toContain("Ingredient research is supplied as context");
    expect(faq).not.toContain("All Reni Cosmetics products are 100% vegan and cruelty-free");
    expect(faq).not.toContain("pharmaceutical-grade raw materials");
    expect(faq).not.toContain("pharmaceutical-grade actives");
    expect(faq).not.toContain("biological pathway modulators");
    expect(faq).toContain("Australian Consumer Law rights are not excluded");
  });

  it("keeps About-page promises aligned with current Phase 1 availability and ingredient-information status", () => {
    const about = read("client/src/pages/AboutPage.tsx");
    expect(about).toContain("Phase 1 is a four-product collection");
    expect(about).toContain("current ingredient-information status");
    expect(about).not.toContain("publishes its INCI list");
    expect(about).not.toContain("full ingredient information");
    expect(about).not.toContain("six verified biological pathways");
    expect(about).not.toContain("same clinical-grade results achieved in dermatology research");
    expect(about).not.toContain("Vegan · No Animal Testing");
    expect(about).not.toContain("1-3 business days");
    expect(about).not.toContain("Clinically Validated");
    expect(about).not.toContain("within 1 business day");
  });

  it("uses normalised owner-approved product imagery for the homepage hero", () => {
    const hero = read("client/src/components/HeroSection.tsx");
    expect(hero).toContain('const FEATURED_SLUGS = ["neurovectrix-core", "receptorlift", "stressdefense"]');
    expect(hero).toContain("useStorefrontProducts");
    expect(hero).toContain('className="atelier-hero-image"');
    expect(hero).toContain("selectedProduct.image");
  });

  it("keeps the bundle page framed as a current cosmetic routine rather than a physiological treatment system", () => {
    const bundle = read("client/src/pages/BundlePage.tsx");
    expect(bundle).toContain("considered AM and PM cosmetic routine");
    expect(bundle).not.toContain("structural anti-ageing system");
    expect(bundle).not.toContain("distinct biological pathway");
  });

  it("keeps the layering guide focused on practical cosmetic-use directions", () => {
    const layering = read("client/src/pages/LayeringGuidePage.tsx");
    expect(layering).toContain("Expression-Line Appearance Serum");
    expect(layering).toContain("Firmness Appearance Serum");
    expect(layering).not.toContain("dermal-epidermal junction");
    expect(layering).not.toContain("primary driver of extrinsic ageing");
  });

  it("keeps the System page focused on current product information and use order", () => {
    const system = read("client/src/pages/SystemPage.tsx");
    expect(system).toContain("The Reni AM and PM");
    expect(system).toContain("Cosmetic Routine");
    expect(system).not.toContain("engineered for structural results");
    expect(system).not.toContain("clinically validated minimum effective concentration");
  });

  it("frames the quiz as a cosmetic-routine guide rather than a diagnosis or results forecast", () => {
    const quiz = read("client/src/pages/QuizPage.tsx");
    expect(quiz).toContain("Your cosmetic routine.");
    expect(quiz).not.toContain("Your structural anti-ageing protocol.");
    expect(quiz).not.toContain("clinical results timeline");
    expect(quiz).not.toContain("mapped the following products to your skin biology");
  });

  it("uses non-therapeutic preference language throughout routine-finder questions", () => {
    const quiz = read("client/src/pages/QuizPage.tsx");
    const mapping = read("shared/routineFinder.ts");
    expect(quiz).toContain("getRoutineFinderPlan");
    expect(quiz).toContain("Optional additions");
    expect(mapping).toContain("primary cosmetic concern");
    expect(mapping).toContain("It deliberately does not infer");
    expect(quiz).not.toContain("right active profile for your skin biology");
    expect(quiz).not.toContain("Active correction");
    expect(quiz).not.toContain("Intensive repair");
  });

  it("uses the current utility-page heading hierarchy and policy-aligned wholesale privacy wording", () => {
    const loyalty = read("client/src/pages/LoyaltyPage.tsx");
    const giftCards = read("client/src/pages/GiftCardsPage.tsx");
    const wholesale = read("client/src/pages/WholesalePage.tsx");
    expect(loyalty).toContain('font-sans font-medium tracking-[-0.03em]');
    expect(giftCards).toContain('font-sans font-medium tracking-[-0.03em]');
    expect(giftCards).not.toContain("never expire");
    expect(wholesale).toContain("Clear Trade Terms");
    expect(wholesale).not.toContain("No Lock-In");
    expect(wholesale).toContain("We do not sell, rent or trade your personal information for third-party marketing.");
    expect(wholesale).not.toContain("We do not share your information with third parties.");
  });

  it("keeps audited dark-hero and gift-card states outside legacy low-contrast inline overrides", () => {
    const wholesale = read("client/src/pages/WholesalePage.tsx");
    const nure = read("client/src/pages/NurePage.tsx");
    const giftCards = read("client/src/pages/GiftCardsPage.tsx");
    expect(wholesale).toContain('color: "#D5DFDE"');
    expect(wholesale).toContain('color: "#DCE5E3"');
    expect(nure).toContain('color: "#F3F5F2"');
    expect(nure).toContain('border: "1px solid #AEBDBA"');
    expect(giftCards).toContain("aria-pressed={selectedAmount === amount}");
    expect(giftCards).toContain('background: selectedAmount === amount ? "#202426"');
  });

  it("keeps homepage brand storytelling clear about cosmetic use and current Phase 1 availability", () => {
    const story = read("client/src/components/BrandStory.tsx");
    expect(story).toContain("Clarity over");
    expect(story).not.toContain("verified biological mechanism");
    expect(story).not.toContain("clinically validated minimum effective concentration");
  });

  it("shows the current four-product cosmetic routine rather than unsupported biological-pathway panels on the homepage", () => {
    const ingredients = read("client/src/components/IngredientsShowcase.tsx");
    expect(ingredients).toContain("Expression-line appearance");
    expect(ingredients).toContain("Moisturising support");
    expect(ingredients).not.toContain("Epigenetic Repair");
    expect(ingredients).not.toContain("DNA methylation");
    expect(ingredients).not.toContain("Neurogenic Inflammation");
  });

  it("keeps the announcement bar and homepage metadata aligned with published shipping and cosmetic-use information", () => {
    const announcement = read("client/src/components/AnnouncementBar.tsx");
    const home = read("client/src/pages/Home.tsx");
    expect(announcement).toContain("Australian owned");
    expect(announcement).toContain("deliveryConfiguration.publicConfig");
    expect(announcement).toContain("freeDomesticThresholdCents");
    expect(announcement).not.toContain("Vegan & Cruelty-Free");
    expect(announcement).not.toContain("30-Day Satisfaction Guarantee");
    expect(home).not.toContain("Clinical Anti-Ageing Serums");
    expect(home).toContain("considered four-product Phase 1 routine");
  });

  it("does not reintroduce stale pathway counts, satisfaction guarantees or finished-product clinical framing on homepage trust surfaces", () => {
    const trust = read("client/src/components/TrustStrip.tsx");
    const ingredients = read("client/src/components/IngredientsShowcase.tsx");
    expect(trust).toContain('unit: "Routine Steps"');
    expect(trust).toContain("30-day unopened returns");
    expect(trust).not.toContain("Biological Pathways");
    expect(trust).not.toContain("satisfaction guarantee");
    expect(ingredients).toContain("Supplier research is not presented as a finished-product clinical trial.");
    expect(ingredients).not.toContain("Clinically validated mechanisms. Results that are measurable.");
  });

  it("uses the numeric storefront price in predictive search so currency can never render as NaN", () => {
    const navbar = read("client/src/components/Navbar.tsx");
    expect(navbar).toContain("product.priceNum.toFixed(0)");
    expect(navbar).not.toContain("Number(product.price).toFixed(0)");
  });

  it("keeps the customer-chat context aligned with the four-product cosmetic launch", () => {
    const router = read("server/routers.ts");
    expect(router).toContain("current customer-facing range is limited to these four Phase 1 products");
    expect(router).toContain("Supplier research is not presented as finished-product clinical evidence.");
    expect(router).not.toContain("Targets expression lines at the neuromuscular junction");
    expect(router).not.toContain("all 6 biological pathways");
  });

  it("does not expose historical collection or efficacy assertions to AI search crawlers", () => {
    const indexingContext = read("client/public/llms.txt");
    expect(indexingContext).toContain("four-product Phase 1 AM and PM cosmetic routine");
    expect(indexingContext).toContain("$1,100 AUD");
    expect(indexingContext).toContain("$90 AUD");
    expect(indexingContext).not.toContain("six verified biological pathways");
    expect(indexingContext).not.toContain("All products are fragrance-free, vegan, and cruelty-free");
    expect(indexingContext).not.toContain("Up to 11% reduction in wrinkle area");
  });

  it("does not attach unverified performance outcomes to product texture descriptions", () => {
    const product = read("client/src/pages/ProductPage.tsx");
    expect(product).toContain("Airless serum pump designed for layered application.");
    expect(product).not.toContain("leaves a lifted, firm finish");
    expect(product).not.toContain("Absorbs in under 45 seconds");
  });

  it("keeps Shop and Shipping promises aligned with the Phase 1 cosmetic range and unopened-return policy", () => {
    const shop = read("client/src/pages/ShopPage.tsx");
    const shipping = read("client/src/pages/ShippingPage.tsx");
    expect(shop).toContain("Four Phase 1 cosmetic products are currently available");
    expect(shop).not.toContain("Four clinical skincare products");
    expect(shipping).not.toContain("Hassle-free returns.");
  });

  it("does not expose an empty Phase 2 customer filter before a Phase 2 item is published or marked coming soon", () => {
    const shop = read("client/src/pages/ShopPage.tsx");
    expect(shop).toContain("hasPublishedOrUpcomingPhaseTwo");
    expect(shop).toContain('product.status === "coming_soon"');
    expect(shop).toContain('return hasPublishedOrUpcomingPhaseTwo ? ["All", "Phase 1", "Phase 2"] : ["All"]');
    expect(shop).toContain("filters.length > 1");
    expect(shop).toContain("filters.map");
    expect(shop).not.toContain("const FILTERS =");
  });

  it("uses stable shop cards with quick view, clear cart feedback and no unnecessary GST labels", () => {
    const shop = read("client/src/pages/ShopPage.tsx");
    const product = read("client/src/pages/ProductPage.tsx");
    const homepageGrid = read("client/src/components/ShopGrid.tsx");
    const quickView = read("client/src/components/ProductQuickView.tsx");
    expect(shop).toContain("ProductQuickView");
    expect(shop).toContain("Quick view");
    expect(shop).toContain("Added to Cart");
    expect(shop).toContain("Add to Cart");
    expect(shop).toContain("gridTemplateColumns: \"repeat(auto-fit, minmax(min(100%, 230px), 1fr))\"");
    expect(quickView).toContain('role="dialog"');
    expect(quickView).toContain("View full details");
    expect(product).toContain('added ? "Added to Cart"');
    expect(product).toContain('isInCart(product.id) ? "Add Another" : "Add to Cart"');
    expect(shop).not.toContain("inc. GST");
    expect(product).not.toContain("inc. GST");
    expect(homepageGrid).not.toContain("inc. GST");
  });

  it("avoids canvas redraws and defers lower-page evidence decoding during product-page scroll", () => {
    const protectedImage = read("client/src/components/ProtectedImage.tsx");
    const comparison = read("client/src/components/BeforeAfterSlider.tsx");
    expect(protectedImage).toContain("Canvas rendering was removed");
    expect(protectedImage).not.toContain("ResizeObserver");
    expect(protectedImage).not.toContain("drawImage");
    expect(comparison).toContain('loading="lazy"');
    expect(comparison).toContain('decoding="async"');
  });

  it("only promotes the four verified Phase 1 products in customer navigation", () => {
    const navbar = read("client/src/components/Navbar.tsx");
    expect(navbar).not.toContain("/products/neurovectrix-eye");
    expect(navbar).not.toContain("/products/lipovectrix");
    expect(navbar).toContain("Expression-line appearance");
    expect(navbar).toContain("Firmness appearance");
  });

  it("does not send customers from the science or glossary pages to unpublished product routes", () => {
    const science = read("client/src/pages/SciencePage.tsx");
    const glossary = read("client/src/pages/IngredientGlossaryPage.tsx");
    expect(science).not.toContain("neurovectrix-eye");
    expect(science).not.toContain("lipovectrix");
    expect(glossary).not.toContain("neurovectrix-eye");
    expect(glossary).not.toContain("lipovectrix");
    expect(science).toContain('number: "04"');
    expect(science).not.toContain('number: "05"');
  });

  it("keeps the ingredient reference to verified formula context rather than unsupported mechanisms or efficacy figures", () => {
    const ingredients = read("client/src/components/IngredientsSection.tsx");
    expect(ingredients).toContain("Formula Context");
    expect(ingredients).toContain("not a finished-product clinical claim");
    expect(ingredients).not.toContain("SNARE complex");
    expect(ingredients).not.toContain("32.7% lower free energy");
    expect(ingredients).not.toContain("Skin assessed as equivalent to 5 years younger");
  });

  it("gives unauthenticated routine-tracker visitors a storefront sign-in state without redirecting to Manus authentication", () => {
    const tracker = read("client/src/pages/ProtocolTrackerPage.tsx");
    expect(tracker).toContain('import { useCustomerAuth } from "@/hooks/useCustomerAuth"');
    expect(tracker).toContain('href="/account"');
    expect(tracker).toContain("Sign In to Your Account");
    expect(tracker).not.toContain("getLoginUrl");
    expect(tracker).not.toContain('from "@/_core/hooks/useAuth"');
  });

  it("does not restore legacy physiological or clinical-equivalence claims through the Phase 1 static fallback catalogue", () => {
    const products = read("client/src/data/products.ts");
    const phaseOneFallback = products.split('id: "neurovectrix-eye"')[0];
    expect(phaseOneFallback).toContain('pathway: "Expression-line appearance"');
    expect(phaseOneFallback).toContain('pathway: "Firmness appearance"');
    expect(phaseOneFallback).toContain('pathway: "Evening skincare"');
    expect(phaseOneFallback).toContain('pathway: "Moisturising support"');
    expect(phaseOneFallback).not.toContain("Cellular longevity / inflammaging");
    expect(phaseOneFallback).not.toContain("Full structural remodelling");
  });

  it("preserves before-and-after images while preventing their captions from being presented as finished-product treatment evidence", () => {
    const evidence = read("client/src/data/beforeAfterData.ts");
    expect(evidence).toContain("visual context only");
    expect(evidence).toContain("does not demonstrate an outcome for this finished cosmetic product");
    expect(evidence).not.toContain("equivalent to 5 years younger-looking skin");
    expect(evidence).not.toContain("before treatment");
  });

  it("uses cosmetic-routine product metadata rather than clinical or treatment-style SEO claims", () => {
    const productPage = read("client/src/pages/ProductPage.tsx");
    expect(productPage).toContain("Expression-Line Appearance Serum");
    expect(productPage).toContain("Evening Cosmetic Serum");
    expect(productPage).not.toContain("Clinical Anti-Ageing Serums");
    expect(productPage).not.toContain("Barrier Repair Moisturiser for Sensitive Skin");
  });

  it("keeps public product instructions and structured data aligned to the conservative cosmetic routine", () => {
    const productPage = read("client/src/pages/ProductPage.tsx");
    const editorialBaselines = read("shared/productEditorialBaselines.ts");
    const productSafety = read("shared/productContentSafety.ts");

    for (const source of [productPage, editorialBaselines]) {
      expect(source).not.toContain("prevent saturation");
      expect(source).not.toContain("before any occlusive moisturiser");
    }
    expect(productPage).not.toContain("Full structural results accumulate over 8 to 12 weeks");
    expect(productPage).toContain("review the appearance and feel of skin over time. Individual cosmetic results vary");
    expect(productPage).toContain("follow with DERMASHIELD as the moisturising final step");
    expect(productSafety).toContain("unsupportedProductRoutineClaimPattern");
  });

  it("publishes zoom-permissive pages with absolute social and Product image URLs", () => {
    const documentShell = read("client/index.html");
    const seo = read("client/src/hooks/useSEO.ts");

    expect(documentShell).not.toContain("maximum-scale");
    expect(seo).toContain("function absoluteMetadataUrl");
    expect(seo).toContain("const metadataImage = absoluteMetadataUrl(image ?? DEFAULT_IMAGE)");
    expect(seo).toContain("image: absoluteMetadataUrl(sd.image ?? DEFAULT_IMAGE)");
  });

  it("renders an editorial empty-checkout state inside the current global customer shell", () => {
    const checkout = read("client/src/pages/CheckoutPage.tsx");

    expect(checkout).toContain('import Footer from "@/components/Footer"');
    expect(checkout).toContain('<h1 className="font-display font-light leading-tight mb-4"');
    expect(checkout).toContain("Your cart is empty.");
    expect(checkout).toContain("Browse the collection");
    expect(checkout).toContain("<Footer />");
  });

  it("keeps bundle benefits in clear cosmetic-routine and approved-shipping language", () => {
    const bundle = read("client/src/pages/BundlePage.tsx");
    expect(bundle).toContain('"4 full-size Phase 1 products"');
    expect(bundle).toContain('"Clear AM and PM routine guidance"');
    expect(bundle).toContain('"Australian and supported international delivery"');
    expect(bundle).toContain("current ingredient-information availability");
    expect(bundle).not.toContain("Targets 4 distinct ageing pathways");
    expect(bundle).not.toContain("1-Business-Day Dispatch");
  });

  it("keeps visible Journal metadata focused on ingredient context and cosmetic-routine education", () => {
    const journal = read("client/src/pages/JournalPage.tsx");
    expect(journal).toContain("transparent cosmetic product information");
    expect(journal).not.toContain("science of structural anti-ageing");
  });

  it("does not ship undefined optional tracking placeholders or legacy clinical metadata in the document shell", () => {
    const documentShell = read("client/index.html");
    const privacy = read("client/src/pages/PrivacyPage.tsx");
    expect(documentShell).toContain("Australian Skincare Routine");
    expect(documentShell).toContain("reni-three-serum-hero_c72cf8f3.webp");
    expect(documentShell).not.toContain("%VITE_GTM_ID%");
    expect(documentShell).not.toContain("%VITE_CLARITY_ID%");
    expect(documentShell).not.toContain("%VITE_ANALYTICS_ENDPOINT%");
    expect(documentShell).not.toContain("Clinical Anti-Ageing Skincare");
    expect(privacy).not.toContain("Google Analytics, Umami");
  });

  it("publishes a non-sensitive release fingerprint for public deployment verification", () => {
    const documentShell = read("client/index.html");
    const serverEntry = read("server/_core/index.ts");
    const manifest = read("client/public/release.json");
    expect(documentShell).toContain('name="reni-release" content="rc-20261015-carrier-destination-safety"');
    expect(serverEntry).toContain('const RELEASE_FINGERPRINT = "rc-20261015-carrier-destination-safety"');
    expect(serverEntry).toContain('app.get("/api/health"');
    expect(serverEntry).toContain('Cache-Control", "no-store"');
    expect(manifest).toContain('"release": "rc-20261015-carrier-destination-safety"');
    expect(manifest).toContain('"status": "active"');
  });

  it("ships an explicit Railway healthcheck configuration and a lightweight matching endpoint", () => {
    const railway = read("railway.json");
    const serverEntry = read("server/_core/index.ts");
    expect(railway).toContain('"healthcheckPath": "/health"');
    expect(railway).toContain('"buildCommand": "pnpm build"');
    expect(railway).toContain('"startCommand": "pnpm start"');
    expect(serverEntry).toContain('app.get("/health"');
    expect(serverEntry).toContain('res.status(200).send("ok")');
    expect(serverEntry).toContain('server.listen(port, "0.0.0.0"');
  });

  it("resolves production storefront files from the project build directory before using a bundled fallback", () => {
    const viteServer = read("server/_core/vite.ts");
    expect(viteServer).toContain('path.resolve(process.cwd(), "dist", "public")');
    expect(viteServer).toContain("fs.existsSync(projectDistPath) ? projectDistPath : bundledDistPath");
  });

  it("uses a strict crawl that identifies SPA soft 404 states rather than treating every HTTP 200 shell as a passing page", () => {
    const crawler = read("scripts/public-storefront-crawl.mjs");
    expect(crawler).toContain("soft404Pattern");
    expect(crawler).toContain("soft404Count");
    expect(crawler).toContain('waitUntil: "domcontentloaded"');
    expect(crawler).not.toContain('waitUntil: "networkidle"');
  });

  it("maintains a safe click-through harness for core public interactions without submitting payment or customer data", () => {
    const interactions = read("scripts/public-storefront-interactions.mjs");
    expect(interactions).toContain("Predictive search opens the selected live product");
    expect(interactions).toContain("Add to Bag persists into cart and opens checkout details");
    expect(interactions).toContain("Routine finder completes through the no-email path");
    expect(interactions).toContain("paymentSubmitted: false");
    expect(interactions).toContain("emailSubmitted: false");
    expect(interactions).toContain("Sign In to Your Account");
  });

  it("opens a controlled global mini-cart after a customer add and keeps checkout totals server-rule aligned", () => {
    const cartContext = read("client/src/contexts/CartContext.tsx");
    const drawer = read("client/src/components/CartDrawer.tsx");
    const app = read("client/src/App.tsx");
    const navbar = read("client/src/components/Navbar.tsx");
    const cart = read("client/src/pages/CartPage.tsx");

    expect(cartContext).toContain("isDrawerOpen");
    expect(cartContext).toContain("lastAddedItem");
    expect(cartContext).toContain("if (options.openDrawer !== false) setDrawerOpenState(true)");
    expect(cartContext).toContain("if (options.announceItem !== false) setLastAddedItem(item)");
    expect(cart).toContain("{ openDrawer: false, announceItem: false }");
    expect(drawer).toContain('id="cart-drawer"');
    expect(drawer).toContain("Secure checkout");
    expect(drawer).toContain("pricing.discountedMerchandiseTotal");
    expect(drawer).toContain("pricing.bundleDiscount");
    expect(drawer).toContain("Australian free-shipping eligibility");
    expect(drawer).toContain("Add ${formatAud(shippingRemaining)} for free Australian shipping. International rates appear at checkout.");
    expect(drawer).toContain('aria-label="Australian free-shipping threshold"');
    expect(drawer).toContain("shippingUnlocked");
    expect(drawer).toContain("reni-shipping-unlock");
    expect(drawer).toContain("Eligible for free Australian shipping. International rates apply.");
    expect(drawer).toContain("Increase quantity of ${item.name}");
    expect(drawer).toContain("Decrease quantity of ${item.name}");
    expect(drawer).toContain("Remove ${item.name} from cart");
    expect(drawer).toContain('aria-label={`Remove ${item.name} from cart`}');
    expect(app).toContain('import CartDrawer from "./components/CartDrawer"');
    expect(app).toContain("<CartDrawer />");
    expect(navbar).toContain("onClick={openCartDrawer}");
    expect(navbar).toContain("Open cart (${count} items)");
  });

  it("uses accessible product-detail accordions without inventing an unpublished INCI list", () => {
    const product = read("client/src/pages/ProductPage.tsx");
    expect(product).toContain('from "@/components/ui/accordion"');
    expect(product).toContain('value="ingredients"');
    expect(product).toContain("Ingredient information");
    expect(product).toContain('value="directions"');
    expect(product).toContain("Directions for use");
    expect(product).toContain('value="routine-care"');
    expect(product).toContain("Routine and care");
    expect(product).toContain("A complete verified INCI list is not in the current catalogue record");
    expect(product).toContain("Reni does not publish an unverified ingredient list");
    expect(product).toContain("product.howToUse.split");
  });

  it("places related-product recommendations directly after the product detail accordions", () => {
    const product = read("client/src/pages/ProductPage.tsx");
    const accordionEnd = product.indexOf('id="full-inci"');
    const related = product.indexOf("You May Also Like");
    const timeline = product.indexOf("SECTION 4c: Results Timeline");

    expect(related).toBeGreaterThan(accordionEnd);
    expect(related).toBeLessThan(timeline);
    expect(product).toContain('aria-labelledby="related-products-heading"');
    expect(product).toContain("Explore complementary steps from the current Reni Cosmetics routine.");
  });

  it("uses the approved product-media registry and prevents legacy image scripts from writing the catalogue", () => {
    const media = read("client/src/data/productMedia.ts");
    const restore = read("scripts/restore-core-product-image.mjs");
    const hero = read("client/src/components/HeroSection.tsx");

    expect(media).toContain("reni-neurovectrix-core-airless-pump_ac5536bb.webp");
    expect(media).toContain("reni-three-serum-hero_c72cf8f3.webp");
    expect(restore).toContain("is retired");
    expect(restore).not.toContain("UPDATE products SET");
    expect(hero).toContain("useStorefrontProducts");
    expect(hero).toContain("FEATURED_SLUGS");
  });
});

describe("RENI-022 admin lists never present an outage as empty", () => {
  const project = path.resolve(__dirname, "..");
  const read = (relative: string) => fs.readFileSync(path.join(project, relative), "utf8");

  it("shows an unavailable state with retry before the empty state for products and customers", () => {
    for (const [file, key, empty] of [
      ["client/src/pages/admin/AdminProducts.tsx", "products", "No products yet"],
      ["client/src/pages/admin/AdminCustomers.tsx", "customers", "No customers yet"],
    ] as const) {
      const source = read(file);
      const unavailable = source.indexOf(`data-admin-list-unavailable="${key}"`);
      expect(unavailable, file).toBeGreaterThan(0);
      expect(unavailable, file).toBeLessThan(source.indexOf(empty));
      expect(source).toMatch(/Retry loading (products|customers)/);
    }
  });
});

describe("Checkout expiry recovery", () => {
  it("starts a new checkout attempt after either server expiry message", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "../client/src/pages/CheckoutPage.tsx"), "utf8");
    expect(source).toContain('err.message.startsWith("This checkout has expired.")||err.message.startsWith("Checkout expired.")');
    const server = fs.readFileSync(path.resolve(__dirname, "commerce/checkout.ts"), "utf8");
    expect(server).toContain('"Checkout expired. Contact support');
    expect(server).toContain('"This checkout has expired. Please retry');
  });
});
