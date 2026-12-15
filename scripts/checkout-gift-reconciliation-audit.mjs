import { chromium } from "@playwright/test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-checkout-gift-reconciliation";
const giftSlug = "gwp-hydration-booster-5ml";

const deliveryConfiguration = {
  shipping: {
    domesticFeeCents: 995,
    internationalFeeCents: 1995,
    freeDomesticThresholdCents: 25_000,
    thresholdInclusive: true,
    excludedCountries: [],
  },
  support: {
    dispatchBusinessDays: 1,
    dispatchPostcode: "3076",
    domesticTransitEstimate: "Estimated carrier transit: 2–6 business days.",
    internationalTransitEstimate: "Estimated carrier transit: up to 15 business days.",
    supportEmail: "hello@renicosmetics.com",
    supportResponseBusinessDays: 1,
    supportBusinessDaysLabel: "Monday–Friday",
    carrierLabel: "Australia Post / MyPost Business",
    expressStatus: "unconfigured",
    expressUnavailableMessage: "Express shipping is currently unavailable. Standard delivery estimates are shown above.",
  },
  gift: {
    enabled: true,
    productSlug: giftSlug,
    displayName: "Hydration Booster Sample (5 mL)",
    sizeLabel: "5 mL",
    thresholdCents: 30_000,
    quantityCap: 1,
  },
};

const seededCart = {
  items: [
    {
      id: "neurovectrix-core",
      slug: "neurovectrix-core",
      name: "NEUROVÉCTRIX™ Core",
      price: "$295.00 AUD",
      priceNum: 295,
      image: "",
      size: "15 mL",
      quantity: 1,
    },
    {
      id: giftSlug,
      slug: giftSlug,
      name: "Hydration Booster Sample (5 mL)",
      price: "$0.00 AUD",
      priceNum: 0,
      image: "",
      size: "5 mL",
      quantity: 1,
    },
  ],
  settledSessions: [],
};

const results = [];
const ok = json => ({ result: { data: { json } } });

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  await context.addInitScript(cart => {
    localStorage.setItem("reni_cart_v1", JSON.stringify(cart));
    localStorage.setItem("reni_consent_v3", JSON.stringify({
      essential: true,
      journeys: false,
      analytics: false,
      marketing: false,
      personalisation: false,
      version: "2026-09-22-journeys",
      timestamp: Date.now(),
    }));
  }, seededCart);
  const page = await context.newPage();

  await page.route("**/api/trpc/**", async route => {
    const procedure = decodeURIComponent(new URL(route.request().url()).pathname.split("/api/trpc/")[1] ?? "").split(",")[0];
    if (procedure === "deliveryConfiguration.publicConfig") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(ok(deliveryConfiguration)) });
      return;
    }
    await route.continue();
  });

  await page.goto(`${baseUrl}/checkout`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /order summary/i }).waitFor();
  await page.waitForFunction(slug => {
    const stored = JSON.parse(localStorage.getItem("reni_cart_v1") || "{}");
    return Array.isArray(stored.items) && !stored.items.some(item => item.slug === slug);
  }, giftSlug);

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("reni_cart_v1") || "{}"));
  if (stored.items.some(item => item.slug === giftSlug)) {
    throw new Error("Stale complimentary gift remained in persisted cart below the current threshold");
  }
  if (!stored.items.some(item => item.slug === "neurovectrix-core" && item.quantity === 1 && item.priceNum === 295)) {
    throw new Error("Paid cart line changed while reconciling a stale complimentary gift");
  }
  if (await page.getByText(/Hydration Booster Sample/i).count()) {
    throw new Error("Checkout displayed a complimentary gift below the current server-owned threshold");
  }
  if (!(await page.getByText(/NEUROVÉCTRIX/i).count())) {
    throw new Error("Checkout no longer displayed the paid product after reconciliation");
  }
  if (await page.locator('iframe[src*="stripe"]').count()) {
    throw new Error("A Stripe payment surface rendered before a checkout submission");
  }

  await page.screenshot({ path: resolve(outputDir, "mobile-below-threshold-checkout.png"), fullPage: true });
  results.push("below-threshold complimentary gift removed from persisted cart and checkout display");
  await context.close();
} finally {
  await browser.close();
}

await writeFile(resolve(outputDir, "report.json"), JSON.stringify({ baseUrl, passed: results.length, total: 1, results, paymentSubmitted: false, emailSubmitted: false }, null, 2));
console.log(JSON.stringify({ baseUrl, passed: results.length, total: 1, results, paymentSubmitted: false, emailSubmitted: false }, null, 2));
