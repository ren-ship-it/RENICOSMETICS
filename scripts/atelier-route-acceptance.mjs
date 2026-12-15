import { chromium } from "@playwright/test";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const expectedMedia = {
  "neurovectrix-core": "reni-neurovectrix-core-airless-pump_ac5536bb.webp",
  receptorlift: "reni-receptorlift-airless-pump_ec266c0d.webp",
  stressdefense: "reni-stressdefense-airless-pump_8592a280.webp",
  dermashield: "reni-dermashield-airless-cream-pump_13e67772.webp",
};
const results = [];

async function verify(label, action) {
  try { await action(); results.push({ label, ok: true }); }
  catch (error) { results.push({ label, ok: false, error: error instanceof Error ? error.message : String(error) }); }
}

function parseRgb(value) {
  const match = value.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (!match) throw new Error(`Expected a solid rgb() colour, received ${value}`);
  return match.slice(1).map(Number);
}

function relativeLuminance([red, green, blue]) {
  const channel = value => {
    const normalized = value / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

function contrastRatio(foreground, background) {
  const [lighter, darker] = [relativeLuminance(parseRgb(foreground)), relativeLuminance(parseRgb(background))].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

async function assertSolidTextContrast(locator, label, minimum = 4.5) {
  const measured = await locator.evaluate(element => {
    let node = element;
    while (node) {
      const background = getComputedStyle(node).backgroundColor;
      if (/^rgb\(/.test(background)) return { foreground: getComputedStyle(element).color, background };
      node = node.parentElement;
    }
    return { foreground: getComputedStyle(element).color, background: "" };
  });
  const ratio = contrastRatio(measured.foreground, measured.background);
  if (ratio < minimum) throw new Error(`${label} contrast ${ratio.toFixed(2)}:1 is below ${minimum}:1 (${measured.foreground} on ${measured.background})`);
  return { ...measured, ratio };
}

async function assertInputPlaceholderContrast(locator, label, minimum = 4.5) {
  const measured = await locator.evaluate(element => {
    let node = element;
    while (node) {
      const background = getComputedStyle(node).backgroundColor;
      if (/^rgb\(/.test(background)) return { foreground: getComputedStyle(element, "::placeholder").color, background };
      node = node.parentElement;
    }
    return { foreground: getComputedStyle(element, "::placeholder").color, background: "" };
  });
  const ratio = contrastRatio(measured.foreground, measured.background);
  if (ratio < minimum) throw new Error(`${label} placeholder contrast ${ratio.toFixed(2)}:1 is below ${minimum}:1 (${measured.foreground} on ${measured.background})`);
  return { ...measured, ratio };
}

async function assertSkipDestination(page, route) {
  await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
  const target = page.locator("main#main-content");
  await target.waitFor({ state: "attached" });
  if (await target.count() !== 1) throw new Error(`${route} does not render exactly one #main-content target`);
  const landmark = await target.evaluate((element) => ({
    tagName: element.tagName,
    tabIndex: element.getAttribute("tabindex"),
    visible: Boolean(element.getClientRects().length),
  }));
  if (landmark.tagName !== "MAIN" || landmark.tabIndex !== "-1" || !landmark.visible) {
    throw new Error(`${route} does not render a visible focusable main landmark`);
  }
  const chromePlacement = await page.evaluate(() => {
    const target = document.getElementById("main-content");
    const navigation = document.querySelector("[data-site-navigation]");
    const footer = document.querySelector("[data-site-footer]");
    return {
      navigationPresent: Boolean(navigation),
      navigationInside: Boolean(target && navigation && target.contains(navigation)),
      footerInside: Boolean(target && footer && target.contains(footer)),
    };
  });
  if (chromePlacement.navigationInside || chromePlacement.footerInside) {
    throw new Error(`${route} main landmark contains global navigation or footer`);
  }
  await page.keyboard.press("Tab");
  const skipLink = page.locator("a.skip-to-content");
  if (!(await skipLink.evaluate((element) => element === document.activeElement))) {
    throw new Error(`${route} skip link is not first in keyboard focus order`);
  }
  await page.keyboard.press("Enter");
  const result = await page.evaluate(() => {
    const target = document.getElementById("main-content");
    return { tagName: target?.tagName, focused: document.activeElement === target, hash: window.location.hash };
  });
  if (result.tagName !== "MAIN" || !result.focused || result.hash !== "#main-content") {
    throw new Error(`${route} skip link did not move keyboard focus to the main landmark`);
  }
  await page.keyboard.press("Tab");
  const nextFocus = await page.evaluate(() => {
    const target = document.getElementById("main-content");
    return {
      withinMain: Boolean(target && document.activeElement && target.contains(document.activeElement)),
      activeTag: document.activeElement?.tagName ?? "",
    };
  });
  if (!nextFocus.withinMain) {
    throw new Error(`${route} first Tab after Skip did not enter primary page content (${nextFocus.activeTag})`);
  }
}

const desktopCustomerRoutes = [
  "/", "/shop", "/products/neurovectrix-core", "/products/receptorlift", "/products/stressdefense", "/products/dermashield",
  "/system", "/science", "/journal", "/journal/inflammaging-hidden-driver-structural-aging", "/cart", "/bundle", "/quiz", "/about",
  "/help", "/shipping", "/faq", "/contact", "/track-order", "/returns", "/loyalty", "/membership", "/gift-cards", "/stockists",
  "/unsubscribe", "/privacy", "/terms", "/terms-of-use", "/checkout", "/order-confirmation", "/layering-guide", "/ingredients",
  "/referral", "/returns-policy", "/advisory-board", "/my-protocol", "/the-protocol", "/nure", "/wholesale", "/account",
  "/account/subscriptions", "/wishlist", "/compare", "/reset-password", "/verify-email", "/404",
];

const mobileSkipRoutes = [
  "/products/neurovectrix-core", "/products/receptorlift", "/products/stressdefense", "/products/dermashield",
  "/cart", "/checkout", "/account", "/help", "/shipping", "/returns-policy", "/system", "/science", "/journal", "/about", "/404",
];

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(() => localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() })));
  const page = await context.newPage();

  await verify("shop presents canonical collection cards and quick view", async () => {
    await page.goto(`${baseUrl}/shop`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /shop all products/i }).waitFor();
    const productLinks = page.locator('a[href^="/products/"]');
    if (await productLinks.count() < 4) throw new Error("Expected four live collection links");
    await page.getByRole("button", { name: /quick view/i }).first().click();
    await page.locator('[role="dialog"]').waitFor();
    if (!(await page.getByText("View full details").count())) throw new Error("Quick view lacks detail route");
    await page.getByRole("button", { name: /close quick view/i }).click();
  });

  await verify("customer concern search maps dry-skin wording to DERMASHIELD without adding claims", async () => {
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Search products" }).click();
    const search = page.getByRole("searchbox");
    await search.fill("dry skin");
    await page.getByRole("link", { name: /DERMASHIELD/i }).first().waitFor();
    if (await page.getByText(/no products found/i).count()) throw new Error("Dry-skin search returned an empty state");
    await page.keyboard.press("Escape");
  });

  await verify("shop add opens the controlled cart drawer without a checkout handoff", async () => {
    await page.goto(`${baseUrl}/shop`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add to Cart" }).first().click();
    await page.getByRole("heading", { name: /your cart/i }).waitFor();
    if (!page.url().includes("/shop")) throw new Error("Add to cart unexpectedly navigated away from shop");
    await page.getByRole("link", { name: /view full cart/i }).click();
    await page.waitForURL(/\/cart$/);
  });

  await verify("Quick View Escape returns keyboard focus to its trigger", async () => {
    await page.goto(`${baseUrl}/shop`, { waitUntil: "networkidle" });
    const trigger = page.getByRole("button", { name: /quick view/i }).nth(2);
    const triggerLabel = await trigger.getAttribute("aria-label");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.locator('[role="dialog"]').waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction((label) => document.activeElement?.getAttribute("aria-label") === label, triggerLabel);
  });

  await verify("desktop customer-route matrix bypasses global navigation after Skip", async () => {
    for (const route of desktopCustomerRoutes) {
      await assertSkipDestination(page, route);
    }
  });

  for (const [slug, imageName] of Object.entries(expectedMedia)) {
    await verify(`${slug} product page preserves product information and purchase controls`, async () => {
      await page.goto(`${baseUrl}/products/${slug}`, { waitUntil: "networkidle" });
      const packageImage = page.locator(`img[src*="${imageName}"]`).first();
      if (!(await packageImage.isVisible())) throw new Error("Canonical package image is not visible");
      await page.getByRole("button", { name: /ingredient information/i }).click();
      await page.getByRole("button", { name: /directions for use/i }).click();
      await page.getByRole("button", { name: /routine and care/i }).click();
      if (!(await page.getByText(/patch test before first use/i).count())) throw new Error("Product care information is absent");
      if (slug === "neurovectrix-core") {
        if (!(await page.getByRole("button", { name: /add (to cart|another)/i }).count())) throw new Error("Live product has no cart control");
      }
    });
  }

  await verify("Dermashield directions and FAQ retain cautious procedure guidance without a verified INCI claim", async () => {
    const dermPage = await context.newPage();
    await dermPage.goto(`${baseUrl}/products/dermashield`, { waitUntil: "networkidle" });
    await dermPage.getByRole("button", { name: /directions for use/i }).click();
    const directions = (await dermPage.locator('[data-journey="directions"] li').allTextContents()).join(" ");
    if (/suitable for[^.!]{0,100}(sensiti[sz]ed|post[-\s]?procedure|compromised)/i.test(directions)) {
      throw new Error("Dermashield directions still make an unsupported suitability claim");
    }
    if (!/cannot confirm suitability after a procedure/i.test(directions)) {
      throw new Error("Dermashield directions do not include cautious procedure guidance");
    }
    await dermPage.getByRole("button", { name: /ingredient information/i }).click();
    if (!(await dermPage.getByText(/A complete verified INCI list is not in the current catalogue record/i).count())) {
      throw new Error("Dermashield did not retain its verified-INCI status notice");
    }
    const procedureFaq = dermPage.locator("summary").filter({ hasText: /laser or chemical peel/i });
    await procedureFaq.click();
    if (!(await dermPage.getByText(/We cannot confirm suitability after a procedure/i).count())) {
      throw new Error("Dermashield procedure FAQ is not cautious");
    }
    await dermPage.close();
  });

  await verify("all live product context links use published routine-reference anchors", async () => {
    const targetBySlug = {
      "neurovectrix-core": "expression-line-appearance",
      receptorlift: "firmness-appearance",
      stressdefense: "evening-skincare",
      dermashield: "moisturising-support",
    };
    for (const [slug, target] of Object.entries(targetBySlug)) {
      await page.goto(`${baseUrl}/products/${slug}`, { waitUntil: "networkidle" });
      const hrefs = await page.getByRole("link", { name: "View routine context" }).evaluateAll((links) => links.map(link => link.getAttribute("href")));
      if (!hrefs.length || hrefs.some(href => href !== `/ingredients#${target}`)) {
        throw new Error(`${slug} links to an unpublished ingredient fragment`);
      }
      let targetFound = false;
      for (let attempt = 1; attempt <= 2 && !targetFound; attempt += 1) {
        await page.goto(`${baseUrl}/ingredients#${target}`, { waitUntil: "domcontentloaded" });
        const anchor = page.locator(`#${target}`);
        try {
          await anchor.waitFor({ state: "attached", timeout: 5_000 });
          targetFound = await anchor.count() > 0;
        } catch {
          // Retry once because this lazy customer route can still be loading after navigation.
        }
      }
      if (!targetFound) throw new Error(`${slug} target is absent from the published routine reference after two settled-route checks`);
    }
  });

  await verify("sticky product price shows the currency label once", async () => {
    await page.goto(`${baseUrl}/products/stressdefense`, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const stickyPrice = page.locator(".atelier-sticky-cart-price");
    await stickyPrice.waitFor();
    if (/AUD\s*AUD/i.test(await stickyPrice.innerText())) throw new Error("Sticky price duplicates the AUD label");
  });

  await verify("all live product pages publish conservative HowTo copy and absolute image metadata", async () => {
    const expectedPrices = {
      "neurovectrix-core": "295.00",
      receptorlift: "320.00",
      stressdefense: "310.00",
      dermashield: "265.00",
    };
    for (const [slug, expectedPrice] of Object.entries(expectedPrices)) {
      await page.goto(`${baseUrl}/products/${slug}`, { waitUntil: "networkidle" });
      const metadata = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
        .flatMap((script) => {
          try { return [JSON.parse(script.textContent ?? "")]; } catch { return []; }
        }));
      const product = metadata.find((item) => item?.["@type"] === "Product");
      const howTo = metadata.find((item) => item?.["@type"] === "HowTo");
      const faq = metadata.find((item) => item?.["@type"] === "FAQPage");
      if (product?.offers?.priceCurrency !== "AUD" || product?.offers?.price !== expectedPrice) {
        throw new Error(`${slug} Product Offer does not match its approved AUD catalogue price`);
      }
      const imageUrls = [
        product?.image,
        await page.locator('meta[property="og:image"]').getAttribute("content"),
        await page.locator('meta[name="twitter:image"]').getAttribute("content"),
      ];
      if (imageUrls.some((image) => typeof image !== "string" || !image.startsWith("https://renicosmetics.com/"))) {
        throw new Error(`${slug} has a relative or non-canonical product/social image URL`);
      }
      await page.getByRole("button", { name: /directions for use/i }).click();
      const directions = await page.locator('[data-journey="directions"]').innerText();
      const publishedCopy = JSON.stringify([howTo, faq, directions]);
      if (/full structural results|prevent saturation|before any occlusive moisturiser|do not apply an occlusive moisturiser|\b(?:\d+\s*(?:to|[-–])\s*\d+|several)\s*drops?\b/i.test(publishedCopy)) {
        throw new Error(`${slug} structured data retains an unsupported result or conflicting layering claim`);
      }
    }
  });

  await verify("empty checkout retains a branded primary heading and global customer shell", async () => {
    const emptyContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await emptyContext.addInitScript(() => {
      localStorage.removeItem("reni_cart_v1");
      localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() }));
    });
    const emptyCheckout = await emptyContext.newPage();
    await emptyCheckout.goto(`${baseUrl}/checkout`, { waitUntil: "networkidle" });
    await emptyCheckout.getByRole("heading", { name: "Your cart is empty." }).waitFor();
    if (await emptyCheckout.locator("main#main-content h1").count() !== 1) throw new Error("Empty checkout has no primary heading");
    if (!(await emptyCheckout.getByRole("heading", { name: "Your cart is empty." }).count())) throw new Error("Empty checkout heading is not customer-readable");
    if (!(await emptyCheckout.getByRole("link", { name: /browse the collection/i }).count())) throw new Error("Empty checkout has no customer recovery link");
    if (await emptyCheckout.locator("[data-site-navigation]").count() !== 1 || await emptyCheckout.locator("[data-site-footer]").count() !== 1) {
      throw new Error("Empty checkout is missing global customer navigation or footer");
    }
    await emptyCheckout.close();
    await emptyContext.close();
  });

  await verify("cart and checkout presentation loads without creating a payment session", async () => {
    await page.goto(`${baseUrl}/checkout`, { waitUntil: "networkidle" });
    if (!page.url().includes("/checkout")) throw new Error("Checkout UI did not load at its local route");
    if (await page.locator('iframe[src*="stripe"]').count()) throw new Error("Unexpected payment iframe rendered before checkout submission");
    if (!(await page.getByText(/secure checkout/i).count())) throw new Error("Secure checkout presentation is absent");
    const labels = await page.locator('select[name="country"] option').allTextContents();
    const sortedLabels = [...labels].sort((left, right) => left.localeCompare(right, "en", { sensitivity: "base" }));
    if (labels.join("\n") !== sortedLabels.join("\n")) throw new Error("Checkout country labels are not alphabetical");
    if (await page.getByText(/carrier quote connection has not been configured/i).count()) throw new Error("Checkout exposed an implementation diagnostic");
    if (!(await page.getByText(/express shipping is currently unavailable/i).count())) throw new Error("Checkout has no simple unavailable Express message");
  });

  await verify("checkout blocks suspended Standard Parcel destinations before payment", async () => {
    const checkoutContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await checkoutContext.addInitScript(() => {
      localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() }));
      localStorage.setItem("reni_cart_v1", JSON.stringify({ items: [{ id: "neurovectrix-core", slug: "neurovectrix-core", name: "NEUROVÉCTRIX™ Core", price: "$295.00 AUD", priceNum: 295, image: "", size: "15 mL", quantity: 1 }], settledSessions: [] }));
    });
    const checkoutPage = await checkoutContext.newPage();
    try {
      // Server policy is tested directly in operations-hardening.test.ts. This
      // fixture isolates the customer UI from the development rate limiter.
      await checkoutPage.route("**/api/trpc/shipping.quote**", async route => {
        const input = JSON.parse(new URL(route.request().url()).searchParams.get("input") ?? "{}").json ?? {};
        const json = input.country === "SD"
          ? { available: false, cents: null, message: "Shipping is unavailable for this destination. Contact Reni before ordering." }
          : { available: true, cents: 0, message: "Complimentary shipping" };
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { data: { json } } }) });
      });
      await checkoutPage.goto(`${baseUrl}/checkout`, { waitUntil: "networkidle" });
      await checkoutPage.getByLabel("Destination country").selectOption("SD");
      await checkoutPage.getByRole("alert").getByText("Shipping is unavailable for this destination.", { exact: true }).waitFor();
      const contact = checkoutPage.getByRole("link", { name: /contact reni/i });
      if ((await contact.getAttribute("href")) !== "/contact") throw new Error("Blocked destination does not offer the Contact Reni route");
      await checkoutPage.getByLabel(/i have read and agree/i).check();
      if (!(await checkoutPage.getByRole("button", { name: /continue to payment/i }).isDisabled())) throw new Error("Blocked destination can continue to payment");
    } finally {
      await checkoutContext.close();
    }
  });

  await verify("empty cart uses the cosmetic Routine Finder and retains its quiz route", async () => {
    const emptyCartPage = await context.newPage();
    await emptyCartPage.addInitScript(() => localStorage.removeItem("reni_cart_v1"));
    await emptyCartPage.goto(`${baseUrl}/cart`, { waitUntil: "networkidle" });
    const emptyCartCopy = emptyCartPage.getByText(/Not sure where to begin\?/i);
    await emptyCartCopy.waitFor();
    const copy = await emptyCartCopy.textContent();
    if (!copy?.includes("60-second Routine Finder") || !copy.includes("cosmetic concerns and preferences")) {
      throw new Error("Empty cart does not use the approved Routine Finder wording");
    }
    if (/skin assessment|your biology/i.test(copy)) throw new Error("Empty cart retains diagnostic or biological wording");
    const finder = emptyCartCopy.locator("xpath=following-sibling::div[1]").getByRole("link", { name: /find your protocol/i });
    if ((await finder.getAttribute("href")) !== "/quiz") throw new Error("Routine Finder CTA no longer uses /quiz");
    await emptyCartPage.close();
  });

  await verify("barrier journal article references only DERMASHIELD", async () => {
    await page.goto(`${baseUrl}/journal/inflammaging-hidden-driver-structural-aging`, { waitUntil: "networkidle" });
    const formulas = page.locator(".atelier-journal-sidebar").getByRole("link", { name: /DERMASHIELD|STRESSDEFENSE/i });
    if (await formulas.count() !== 1 || !/DERMASHIELD/i.test(await formulas.first().innerText())) {
      throw new Error("Barrier article has an unrelated or missing referenced-formula card");
    }
  });

  await verify("privacy correctly states there is no public AI chat", async () => {
    await page.goto(`${baseUrl}/privacy`, { waitUntil: "networkidle" });
    const privacyCopy = await page.locator("main#main-content").innerText();
    if (!/does not offer a public AI chat assistant/i.test(privacyCopy) || /Our website chat assistant is AI-generated/i.test(privacyCopy)) {
      throw new Error("Privacy disclosure is inconsistent with the retired public chat");
    }
  });

  await verify("Layering Guide metadata remains inside 320px cards", async () => {
    const compact = await browser.newContext({ viewport: { width: 320, height: 740 } });
    await compact.addInitScript(() => localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() })));
    const compactPage = await compact.newPage();
    await compactPage.goto(`${baseUrl}/layering-guide`, { waitUntil: "networkidle" });
    const overflow = await compactPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const textureWait = compactPage.getByText("Texture", { exact: true }).first();
    await textureWait.waitFor();
    const box = await textureWait.boundingBox();
    if (overflow || !box || box.x < 0 || box.x + box.width > 320) throw new Error("Layering Guide Texture/Wait metadata clips at 320px");
    await compact.close();
  });

  await verify("account headings match sign-in, account creation, and password recovery forms", async () => {
    await page.goto(`${baseUrl}/account`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Sign In" }).waitFor();
    await page.getByRole("button", { name: "Create Account" }).click();
    await page.getByRole("heading", { name: "Create Account" }).waitFor();
    await page.getByRole("button", { name: /forgot your password/i }).click();
    await page.getByRole("heading", { name: "Password Recovery" }).waitFor();
  });

  await verify("return request and status fields have labels and inline invalid-state associations", async () => {
    await page.goto(`${baseUrl}/returns`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Start a Return" }).click();
    for (const label of ["Order Number *", "Email Address *", "Your Name", "Reason for Return *", "Preferred Resolution", "Additional Details"]) {
      if (!(await page.getByLabel(label, { exact: true }).count())) throw new Error(`Return field is not labelled: ${label}`);
    }
    await page.getByRole("button", { name: "Submit Return Request" }).click();
    if (!(await page.getByRole("alert").count())) throw new Error("Return form does not expose inline invalid-state feedback");
    await page.getByRole("button", { name: "← Back", exact: true }).click();
    await page.getByRole("button", { name: "Check Return Status" }).click();
    for (const label of ["Order Number *", "Email Address *"]) {
      if (!(await page.getByLabel(label, { exact: true }).count())) throw new Error(`Return lookup field is not labelled: ${label}`);
    }
  });

  await verify("ingredient glossary search and quiz email capture have accessible labels without email submission", async () => {
    await page.goto(`${baseUrl}/ingredients`, { waitUntil: "networkidle" });
    const glossarySearch = page.getByRole("searchbox", { name: "Search routine roles", exact: true });
    await glossarySearch.waitFor();
    if (!(await glossarySearch.count())) throw new Error("Ingredient glossary search is unnamed");
    await page.goto(`${baseUrl}/quiz`, { waitUntil: "networkidle" });
    for (const answer of [/Dullness, stress, and fatigue/i, /Dryness and compromised barrier/i, /Minimal - 1 to 2 steps/i]) {
      await page.getByRole("button", { name: answer }).click();
      await page.getByRole("button", { name: /continue|see my protocol/i }).click();
    }
    if (!(await page.getByLabel("Email address for your protocol summary", { exact: true }).count())) throw new Error("Quiz email gate is unnamed");
    if (!(await page.getByRole("button", { name: "Skip" }).count())) throw new Error("Quiz email gate no longer permits skipping email");
    if (!(await page.getByText(/this does not subscribe you to marketing/i).count())) throw new Error("Quiz email gate does not disclose the marketing boundary");
  });

  await verify("Routine Finder varies its concern-first recommendation by selected preference without sending email", async () => {
    const minimal = await context.newPage();
    await minimal.addInitScript(() => {
      sessionStorage.setItem("reni_quiz_results", "1");
      sessionStorage.setItem("reni_quiz_answers", JSON.stringify({ concern: "barrier", secondary: "firmness", routine: "minimal" }));
      sessionStorage.setItem("reni_quiz_step", "0");
    });
    await minimal.goto(`${baseUrl}/quiz`, { waitUntil: "networkidle" });
    if (!(await minimal.getByText(/DERMASHIELD/i).count())) throw new Error("Minimal barrier preference does not start with Dermashield");
    if (!(await minimal.getByText("Optional additions", { exact: true }).count())) throw new Error("Minimal preference does not separate optional additions");
    if (!(await minimal.getByText(/not required for the starting routine/i).count())) throw new Error("Optional additions lack non-required explanation");
    await minimal.close();

    const full = await context.newPage();
    await full.addInitScript(() => {
      sessionStorage.setItem("reni_quiz_results", "1");
      sessionStorage.setItem("reni_quiz_answers", JSON.stringify({ concern: "firmness", secondary: "barrier", routine: "full" }));
      sessionStorage.setItem("reni_quiz_step", "0");
    });
    await full.goto(`${baseUrl}/quiz`, { waitUntil: "networkidle" });
    for (const product of ["NEUROVÉCTRIX", "RECEPTORLIFT", "STRESSDEFENSE", "DERMASHIELD"]) {
      if (!(await full.getByText(new RegExp(product, "i")).count())) throw new Error(`Full preference omits ${product}`);
    }
    if (await full.getByText("Optional additions", { exact: true }).count()) throw new Error("Full preference should not show optional additions");
    await full.close();
  });

  await verify("utility page headings use the current hierarchy and wholesale copy follows the Privacy Policy", async () => {
    for (const route of ["/loyalty", "/gift-cards"]) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      const heading = page.getByRole("heading", { level: 1 });
      const fontFamily = await heading.evaluate(element => getComputedStyle(element).fontFamily);
      if (!/DM Sans/i.test(fontFamily) || /Cormorant/i.test(fontFamily)) {
        throw new Error(`${route} H1 does not use the approved DM Sans hierarchy (${fontFamily})`);
      }
    }
    await page.goto(`${baseUrl}/gift-cards`, { waitUntil: "networkidle" });
    if (await page.getByText(/never expire/i).count()) throw new Error("Gift card page retains an unverified expiry claim");
    await page.goto(`${baseUrl}/wholesale`, { waitUntil: "networkidle" });
    await page.getByText("Clear Trade Terms", { exact: true }).waitFor();
    if (!(await page.getByText("Clear Trade Terms", { exact: true }).count())) throw new Error("Wholesale trade-terms correction is absent");
    if (await page.getByText("No Lock-In", { exact: true }).count()) throw new Error("Wholesale retains an unverified no-lock-in promise");
    if (!(await page.getByText(/We do not sell, rent or trade your personal information/i).count())) throw new Error("Wholesale privacy wording does not match the published policy");
  });

  await verify("loyalty balances are account-bound rather than looked up by email", async () => {
    await page.goto(`${baseUrl}/loyalty`, { waitUntil: "networkidle" });
    if (await page.getByPlaceholder(/enter your email/i).count()) throw new Error("Loyalty exposes an email-only balance lookup");
    const accountLink = page.getByRole("link", { name: /sign in to your verified account/i });
    if ((await accountLink.getAttribute("href")) !== "/account") throw new Error("Loyalty does not route signed-out customers to account authentication");
    if (!(await page.getByText(/balances are never looked up by email alone/i).count())) throw new Error("Loyalty does not disclose account-bound access");
  });

  await verify("wholesale, NÛRÊ, and selected gift-card controls meet solid-surface contrast requirements", async () => {
    await page.goto(`${baseUrl}/wholesale`, { waitUntil: "networkidle" });
    await page.getByText("Trade and Wholesale", { exact: true }).waitFor({ state: "visible" });
    await assertSolidTextContrast(page.getByText("Trade and Wholesale", { exact: true }), "Wholesale hero eyebrow");
    await assertSolidTextContrast(page.getByText(/We work with clinics, spas and premium retailers/i), "Wholesale hero description");

    await page.goto(`${baseUrl}/nure`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "NURE", exact: true }).waitFor({ state: "visible" });
    await assertSolidTextContrast(page.getByText("A Reni Brands Collection", { exact: true }), "NÛRÊ hero eyebrow");
    await assertSolidTextContrast(page.getByText("Kurdish-Inspired Luxury Botanicals", { exact: true }), "NÛRÊ hero subtitle");
    await assertSolidTextContrast(page.getByText(/In development — Register Interest/i), "NÛRÊ outlined CTA");

    await page.goto(`${baseUrl}/gift-cards`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "$100", exact: true }).click();
    await page.waitForTimeout(250);
    const selectedAmount = page.locator('button[aria-pressed="true"]');
    if (await selectedAmount.count() !== 1 || (await selectedAmount.innerText()) !== "$100") throw new Error("Selected gift-card amount lacks an explicit selected state");
    await assertSolidTextContrast(selectedAmount, "Selected gift-card amount");
    await assertSolidTextContrast(page.getByRole("button", { name: /request a gift card/i }), "Gift-card request action");
  });

  await verify("layering guide keeps Dermashield before final SPF in the AM routine", async () => {
    await page.goto(`${baseUrl}/layering-guide`, { waitUntil: "networkidle" });
    const morning = page.getByRole("heading", { name: /morning protocol/i }).locator("xpath=../following-sibling::div[1]");
    const text = await morning.innerText();
    if (!/NEUROVÉCTRIX[\s\S]*RECEPTORLIFT[\s\S]*DERMASHIELD[\s\S]*SPF/i.test(text)) throw new Error("AM layering order does not include Dermashield before SPF");
  });

  await verify("malformed complimentary gift lines do not emit a virtual product route", async () => {
    await page.addInitScript(() => localStorage.setItem("reni_cart_v1", JSON.stringify({
      items: [{ id: "gwp-hydration-booster-5ml", slug: "gwp-hydration-booster-5ml", name: "Hydration Booster", price: "$0.00 AUD", priceNum: 0, image: "", size: "5 mL", quantity: 2 }],
      settledSessions: [],
    })));
    await page.goto(`${baseUrl}/cart`, { waitUntil: "networkidle" });
    const giftRoute = page.locator('a[href="/products/gwp-hydration-booster-5ml"]');
    if (await giftRoute.count()) throw new Error("Malformed complimentary gift emitted a virtual product route");
    await page.goto(`${baseUrl}/products/gwp-hydration-booster-5ml`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Product not found" }).waitFor();
    if (!(await page.getByRole("link", { name: /browse the collection/i }).count())) throw new Error("Product not found state has no storefront return action");
  });

  await verify("eligible complimentary gift badge remains readable without changing gift rules", async () => {
    const giftContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await giftContext.addInitScript(() => {
      localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() }));
      localStorage.setItem("reni_cart_v1", JSON.stringify({
        items: [
          { id: "neurovectrix-core", slug: "neurovectrix-core", name: "NEUROVÉCTRIX™ Core", price: "$295.00 AUD", priceNum: 295, image: "", size: "15 mL", quantity: 1 },
          { id: "gwp-hydration-booster-5ml", slug: "gwp-hydration-booster-5ml", name: "Hydration Booster", price: "$0.00 AUD", priceNum: 0, image: "", size: "5 mL", quantity: 1 },
        ],
        settledSessions: [],
      }));
    });
    const giftPage = await giftContext.newPage();
    try {
      // Keep the customer-side persistence/contrast check independent of the
      // shared development rate limiter. Server gift rules are unit/integration tested.
      await giftPage.route("**/api/trpc/deliveryConfiguration.publicConfig**", async route => {
        const json = {
          shipping: { domesticFeeCents: 995, internationalFeeCents: 1995, freeDomesticThresholdCents: 25_000, thresholdInclusive: true, excludedCountries: [] },
          support: { dispatchBusinessDays: 1, dispatchPostcode: "3076", domesticTransitEstimate: "Estimated carrier transit: 2–6 business days.", internationalTransitEstimate: "Estimated carrier transit: up to 15 business days.", supportEmail: "hello@renicosmetics.com", supportResponseBusinessDays: 1, supportBusinessDaysLabel: "Monday–Friday", carrierLabel: "Australia Post / MyPost Business", expressStatus: "unconfigured", expressUnavailableMessage: "Express shipping is currently unavailable. Standard delivery estimates are shown above." },
          gift: { enabled: true, productSlug: "gwp-hydration-booster-5ml", displayName: "Hydration Booster", sizeLabel: "5 mL", thresholdCents: 25_000, quantityCap: 1, packedWeightGrams: 35, weightStatus: "estimated", stockHandling: "not_tracked" },
        };
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { data: { json } } }) });
      });
      await giftPage.goto(`${baseUrl}/cart`, { waitUntil: "networkidle" });
      const badge = giftPage.getByTestId("cart-complimentary-gift-badge");
      await badge.waitFor();
      await assertSolidTextContrast(badge, "Complimentary gift badge");
      const fontSize = await badge.evaluate(element => Number.parseFloat(getComputedStyle(element).fontSize));
      if (fontSize < 10) throw new Error(`Complimentary gift badge font size is too small: ${fontSize}px`);
      if ((await badge.textContent()).trim() !== "Free Gift") throw new Error("Complimentary gift badge label changed");
    } finally {
      await giftContext.close();
    }
  });

  await verify("privacy displays the human-readable update date rather than an internal revision id", async () => {
    await page.goto(`${baseUrl}/privacy`, { waitUntil: "networkidle" });
    const header = await page.getByRole("heading", { name: "Privacy Policy" }).locator("xpath=following-sibling::p[1]").innerText();
    if (!/Last updated 22 September 2026/.test(header)) throw new Error("Privacy header lacks the human-readable update date");
    if (/journeys/.test(header)) throw new Error("Privacy header exposed an internal consent revision id");
    if (!(await page.getByRole("heading", { name: "Routine Finder", exact: true }).count())) throw new Error("Privacy does not disclose Routine Finder data handling");
    if (!(await page.getByText(/do not send individual answers to our analytics or AI systems/i).count())) throw new Error("Privacy does not state the Routine Finder analytics and AI boundary");
  });

  await verify("shipping keeps Express status simple and support routes discoverable", async () => {
    await page.goto(`${baseUrl}/shipping`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /shipping & delivery/i }).waitFor();
    if (await page.getByText(/carrier quote connection has not been configured/i).count()) throw new Error("Shipping exposed an implementation diagnostic");
    if (!(await page.getByText(/express shipping is currently unavailable/i).count())) throw new Error("Shipping has no simple unavailable Express message");
    if (!(await page.getByRole("link", { name: /contact us/i }).count())) throw new Error("Shipping lacks the contact route");
    if (!(await page.getByRole("link", { name: /returns & refunds/i }).count())) throw new Error("Shipping lacks the returns route");
  });

  await verify("comparison retains three-slug URL behaviour and canonical product images", async () => {
    await page.goto(`${baseUrl}/compare?slugs=neurovectrix-core,receptorlift,stressdefense`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /compare products/i }).waitFor();
    for (const imageName of Object.values(expectedMedia).slice(0, 3)) {
      if (!(await page.locator(`img[src*="${imageName}"]`).count())) throw new Error(`Comparison image missing: ${imageName}`);
    }
  });

  await verify("customer and admin password routes remain separated without form submission", async () => {
    await page.goto(`${baseUrl}/account`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /sign in/i }).waitFor();
    if (!(await page.getByRole("button", { name: /forgot your password/i }).count())) throw new Error("Customer recovery link missing");
    await page.goto(`${baseUrl}/reset-password`, { waitUntil: "networkidle" });
    await page.getByText(/missing or invalid/i).waitFor();
    await page.goto(`${baseUrl}/admin/login`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /welcome back/i }).waitFor();
    await page.goto(`${baseUrl}/admin/forgot-password`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /reset/i }).waitFor();
    await page.goto(`${baseUrl}/admin/reset-password`, { waitUntil: "networkidle" });
    if (await page.getByRole("button", { name: /send reset|reset password/i }).count()) throw new Error("Admin reset completion exposed a submission control without a token");
  });

  await context.close();

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mobileContext.addInitScript(() => localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() })));
  const mobile = await mobileContext.newPage();
  await verify("mobile menu and cart trigger remain keyboard-labelled", async () => {
    await mobile.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await mobile.getByRole("button", { name: "Menu" }).click();
    if (!(await mobile.getByText("Shop").count())) throw new Error("Mobile menu did not expose shop navigation");
    await mobile.getByRole("button", { name: "Menu" }).click();
    if (!(await mobile.getByRole("button", { name: /open cart/i }).count())) throw new Error("Mobile cart trigger is not labelled");
  });
  await verify("mobile PDP, cart, checkout, account, support, and legacy routes bypass global navigation after Skip", async () => {
    for (const route of mobileSkipRoutes) {
      await assertSkipDestination(mobile, route);
    }
  });
  await mobileContext.close();

  await verify("compact mobile Back-to-top clears navigation and footer email placeholder remains readable", async () => {
    const compactContext = await browser.newContext({ viewport: { width: 320, height: 740 }, isMobile: true });
    await compactContext.addInitScript(() => localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() })));
    const compact = await compactContext.newPage();
    await compact.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await compact.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const backToTop = compact.locator("[data-customer-back-to-top]");
    await backToTop.waitFor();
    const geometry = await compact.evaluate(() => {
      const button = document.querySelector("[data-customer-back-to-top]");
      const navigation = document.querySelector('nav[aria-label="Mobile navigation"]');
      const rect = button?.getBoundingClientRect();
      const navRect = navigation?.getBoundingClientRect();
      const centreElement = rect ? document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) : null;
      const input = document.querySelector("footer input[type=email]");
      const footer = input?.closest("footer");
      return {
        rect: rect && { left: rect.left, top: rect.top, width: rect.width, height: rect.height, bottom: rect.bottom },
        navTop: navRect?.top ?? null,
        centreOwnsButton: Boolean(button && centreElement && button.contains(centreElement)),
        placeholder: input ? getComputedStyle(input, "::placeholder").color : "",
        footerBackground: footer ? getComputedStyle(footer).backgroundColor : "",
      };
    });
    if (!geometry.rect || geometry.navTop === null || geometry.rect.bottom > geometry.navTop || !geometry.centreOwnsButton) {
      throw new Error(`Back-to-top overlaps mobile navigation: ${JSON.stringify(geometry)}`);
    }
    const placeholderContrast = contrastRatio(geometry.placeholder, geometry.footerBackground);
    if (placeholderContrast < 4.5) throw new Error(`Footer email placeholder contrast ${placeholderContrast.toFixed(2)}:1 is below 4.5:1`);
    const previousUrl = compact.url();
    await compact.mouse.click(geometry.rect.left + geometry.rect.width / 2, geometry.rect.top + geometry.rect.height / 2);
    await compact.waitForFunction(() => window.scrollY < 2);
    if (compact.url() !== previousUrl) throw new Error("Back-to-top centre activation navigated away from the current route");
    await compactContext.close();
  });

  await verify("footer email placeholders remain readable on their light and dark input surfaces", async () => {
    const desktopFooter = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const mobileFooter = await browser.newContext({ viewport: { width: 320, height: 740 }, isMobile: true });
    try {
      const desktopPage = await desktopFooter.newPage();
      await desktopPage.goto(`${baseUrl}/products/neurovectrix-core`, { waitUntil: "networkidle" });
      const desktopInput = desktopPage.locator("#atelier-footer-email");
      const desktopBackground = await desktopInput.evaluate(element => getComputedStyle(element).backgroundColor);
      if (desktopBackground !== "rgb(255, 255, 255)") throw new Error(`Expected PDP footer input to retain its light surface, received ${desktopBackground}`);
      await assertInputPlaceholderContrast(desktopInput, "PDP footer email placeholder");

      const mobilePage = await mobileFooter.newPage();
      await mobilePage.goto(`${baseUrl}/terms-of-use`, { waitUntil: "networkidle" });
      const mobileInput = mobilePage.locator("#atelier-footer-email");
      const mobileBackground = await mobileInput.evaluate(element => getComputedStyle(element).backgroundColor);
      if (mobileBackground !== "rgba(0, 0, 0, 0)") throw new Error(`Expected Terms footer input to retain its dark transparent surface, received ${mobileBackground}`);
      await assertInputPlaceholderContrast(mobileInput, "Terms footer email placeholder");
    } finally {
      await desktopFooter.close();
      await mobileFooter.close();
    }
  });
} finally {
  await browser.close();
}

console.log(JSON.stringify({ baseUrl, passed: results.filter(result => result.ok).length, total: results.length, results, paymentSubmitted: false, emailSubmitted: false }, null, 2));
if (results.some(result => !result.ok)) process.exit(1);
