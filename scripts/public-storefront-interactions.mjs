import { chromium } from "@playwright/test";
import fs from "node:fs/promises";

const baseUrl = process.env.BASE_URL ?? "https://renicosmetics.com";
const outputPath = process.env.OUTPUT_PATH ?? "/home/ubuntu/reni-cosmetics/audit/public-storefront-interactions.json";
const url = (path) => new URL(path, baseUrl).href;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  userAgent: "ReniStorefrontInteractionAudit/1.0 (+safe non-payment verification)",
});

const checks = [];
const record = async (name, scenario) => {
  const startedAt = new Date().toISOString();
  try {
    const details = await scenario();
    checks.push({ name, status: "passed", startedAt, ...details });
  } catch (error) {
    checks.push({
      name,
      status: "failed",
      startedAt,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

const freshPage = async () => {
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  return page;
};

const open = async (page, path) => {
  const response = await page.goto(url(path), { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(600);
  if (!response || response.status() >= 400) throw new Error(`${path} returned HTTP ${response?.status() ?? "no response"}`);
};

const mustBeVisible = async (locator, description) => {
  // Storefront account state is fetched after hydration. Fifteen seconds allows
  // a production request to settle without turning a slow but valid state into a false failure.
  try {
    await locator.first().waitFor({ state: "visible", timeout: 15_000 });
  } catch {
    throw new Error(`Missing ${description}`);
  }
};

// Each scenario starts with clean browser storage. It does not enter payment data,
// submit an order, submit an email address, or access an authenticated account.
await record("Navigation menu opens a first-party destination", async () => {
  const page = await freshPage();
  await open(page, "/");
  await page.getByRole("button", { name: "Shop", exact: true }).first().click();
  const shopDestination = page.locator('a[href="/shop"]').filter({ hasText: "Shop All" }).first();
  await mustBeVisible(shopDestination, "Shop menu destination");
  await page.close();
  return { destination: "/shop" };
});

await record("Predictive search opens the selected live product", async () => {
  const page = await freshPage();
  await open(page, "/");
  await page.locator('button[aria-label="Search products"]').first().click();
  const search = page.locator('input[placeholder="Search products, ingredients, concerns..."]');
  await mustBeVisible(search, "predictive search input");
  await search.fill("receptorlift");
  const result = page.locator('[role="dialog"] a[href="/products/receptorlift"]').first();
  await mustBeVisible(result, "RECEPTORLIFT search result");
  await result.click();
  await page.waitForURL(/\/products\/receptorlift$/, { timeout: 8_000 });
  await mustBeVisible(page.getByRole("heading", { name: /RECEPTORLIFT/i }), "RECEPTORLIFT product heading");
  await page.close();
  return { destination: "/products/receptorlift" };
});

await record("Add to Bag persists into cart and opens checkout details", async () => {
  const page = await freshPage();
  await open(page, "/products/neurovectrix-core");
  const addToBag = page.getByRole("button", { name: "Add to Bag", exact: true }).first();
  await mustBeVisible(addToBag, "Add to Bag control");
  await addToBag.click();
  await page.waitForTimeout(250);
  const cartLink = page.locator('a[href="/cart"]').filter({ hasText: /1/ }).first();
  await mustBeVisible(cartLink, "updated cart count");
  await cartLink.click();
  await page.waitForURL(/\/cart$/, { timeout: 8_000 });
  await mustBeVisible(page.getByText("NEUROVÉCTRIX", { exact: false }).first(), "added cart item");
  const checkout = page.getByRole("button", { name: "Proceed to Checkout", exact: true });
  await mustBeVisible(checkout, "Proceed to Checkout control");
  await checkout.click();
  await page.waitForURL(/\/checkout$/, { timeout: 8_000 });
  await mustBeVisible(page.getByRole("heading", { name: "Delivery Details", exact: true }), "checkout details heading");
  await page.close();
  return { destination: "/checkout", paymentSubmitted: false };
});

await record("Routine finder completes through the no-email path", async () => {
  const page = await freshPage();
  await open(page, "/quiz");
  const choices = [
    "Expression lines and wrinkles",
    "Loss of firmness and elasticity",
    "40s - Targeted routine focus",
    "Moderate - occasional reactivity",
    "Full protocol - 5 or more steps",
  ];
  for (let index = 0; index < choices.length; index += 1) {
    const choice = page.getByRole("button", { name: new RegExp(choices[index]) });
    await mustBeVisible(choice, `routine finder option ${index + 1}`);
    await choice.click();
    const next = page.getByRole("button", { name: index === choices.length - 1 ? "See My Protocol" : "Continue", exact: true });
    await mustBeVisible(next, `routine finder next control ${index + 1}`);
    if (await next.isDisabled()) throw new Error(`Routine finder next control ${index + 1} remained disabled after selection`);
    await next.click();
  }
  const skip = page.getByRole("button", { name: "Skip", exact: true });
  await mustBeVisible(skip, "no-email Skip control");
  await skip.click();
  await mustBeVisible(page.getByRole("heading", { name: "Your cosmetic routine.", exact: true }), "routine finder result");
  await page.close();
  return { emailSubmitted: false, destination: "routine recommendation" };
});

await record("Routine check-ins gives signed-out customers a real next step", async () => {
  const page = await freshPage();
  await open(page, "/my-protocol");
  const signIn = page.getByRole("link", { name: "Sign In to Your Account", exact: true });
  await mustBeVisible(signIn, "customer account sign-in action");
  if (new URL(await signIn.getAttribute("href"), baseUrl).pathname !== "/account") {
    throw new Error("Routine check-ins sign-in action does not target the storefront account route");
  }
  await page.close();
  return { destination: "/account" };
});

await record("Reference pages do not link customers to unavailable products", async () => {
  const pages = ["/science", "/ingredients"];
  for (const path of pages) {
    const page = await freshPage();
    await open(page, path);
    for (const unavailable of ["/products/neurovectrix-eye", "/products/lipovectrix"]) {
      const links = page.locator(`a[href="${unavailable}"]`);
      if (await links.count() > 0) throw new Error(`${path} still links to unavailable ${unavailable}`);
    }
    await page.close();
  }
  return { checked: pages };
});

await record("Unavailable historical product URLs are explicitly classified as not purchasable", async () => {
  for (const path of ["/products/neurovectrix-eye", "/products/lipovectrix"]) {
    const page = await freshPage();
    await open(page, path);
    if (!/Product Not Found/i.test(await page.title())) throw new Error(`${path} did not expose an intentional unavailable-product state`);
    await page.close();
  }
  return { checked: ["/products/neurovectrix-eye", "/products/lipovectrix"], classification: "intentional unavailable route" };
});

await browser.close();
const report = {
  baseUrl,
  generatedAt: new Date().toISOString(),
  summary: {
    checks: checks.length,
    passed: checks.filter(check => check.status === "passed").length,
    failed: checks.filter(check => check.status === "failed").length,
  },
  checks,
};
await fs.mkdir(new URL(".", `file://${outputPath}`).pathname, { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.summary, null, 2));
for (const check of checks) console.log(`${check.status.toUpperCase()}: ${check.name}${check.error ? ` — ${check.error}` : ""}`);
if (report.summary.failed > 0) process.exitCode = 1;
