import { chromium } from "@playwright/test";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const expected = {
  "neurovectrix-core": "reni-neurovectrix-core-airless-pump_ac5536bb.webp",
  receptorlift: "reni-receptorlift-airless-pump_ec266c0d.webp",
  stressdefense: "reni-stressdefense-airless-pump_8592a280.webp",
  dermashield: "reni-dermashield-airless-cream-pump_13e67772.webp",
};
const legacyCart = { items: [{ id: "neurovectrix-core", slug: "neurovectrix-core", name: "NEUROVÉCTRIX™ Core", price: "$295.00 AUD", priceNum: 295, size: "15ml", quantity: 1, image: "https://legacy.example/rollerball.jpg" }], settledSessions: [] };

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await context.addInitScript(cart => {
  localStorage.setItem("reni_cart_v1", JSON.stringify(cart));
  localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() }));
}, legacyCart);
const page = await context.newPage();
const results = [];

async function verify(label, action) {
  try { await action(); results.push({ label, ok: true }); }
  catch (error) { results.push({ label, ok: false, error: error instanceof Error ? error.message : String(error) }); }
}

await verify("homepage Atelier hero loads the registered Core portrait", async () => {
  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  const src = await page.getByTestId("atelier-hero-image").getAttribute("src");
  if (!src?.includes(expected["neurovectrix-core"])) throw new Error(`Unexpected hero media: ${src}`);
});

for (const [slug, imageName] of Object.entries(expected)) {
  await verify(`${slug} page uses registered packaging portrait`, async () => {
    await page.goto(`${baseUrl}/products/${slug}`, { waitUntil: "networkidle" });
    const image = page.locator(`img[src*="${imageName}"]`).first();
    if (!(await image.isVisible())) throw new Error("Registered product image is not visible");
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    if (!jsonLd.join("\n").includes(imageName)) throw new Error("Product structured data does not use the registered packaging image");
  });
}

await verify("legacy persisted cart image is normalised without changing quantity or price", async () => {
  await page.goto(`${baseUrl}/cart`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("reni_cart_v1") || "{}"));
  const item = stored.items?.[0];
  if (!item) throw new Error("Legacy cart item disappeared");
  if (item.quantity !== 1 || item.priceNum !== 295) throw new Error("Legacy cart commerce fields changed");
  if (!String(item.image).includes(expected["neurovectrix-core"])) throw new Error(`Legacy image was not replaced: ${item.image}`);
});

await verify("cart drawer presents normalised media and correct free-shipping eligibility", async () => {
  const button = page.getByRole("button", { name: /open cart/i }).first();
  await button.click();
  await page.getByRole("heading", { name: /your cart/i }).waitFor();
  const drawerImage = page.locator("#cart-drawer img").first();
  const src = await drawerImage.getAttribute("src");
  if (!src?.includes(expected["neurovectrix-core"])) throw new Error(`Drawer image mismatch: ${src}`);
  const shippingState = page.locator("#cart-drawer [data-shipping-unlocked]");
  if ((await shippingState.getAttribute("data-shipping-unlocked")) !== "true") throw new Error("A $295 cart should qualify for free Australian shipping");
});

const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
await mobileContext.addInitScript(() => localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() })));
const mobilePage = await mobileContext.newPage();
await verify("mobile Atelier hero uses the Core airless-pump portrait without a background crop", async () => {
  await mobilePage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  const image = mobilePage.getByTestId("atelier-hero-image");
  const [src, style] = await Promise.all([image.getAttribute("src"), image.evaluate(element => ({ objectFit: getComputedStyle(element).objectFit, height: getComputedStyle(element).height }))]);
  if (!src?.includes(expected["neurovectrix-core"]) || style.objectFit !== "contain") throw new Error(`Unexpected mobile hero: ${JSON.stringify({ src, style })}`);
});
await mobileContext.close();

await browser.close();
console.log(JSON.stringify({ baseUrl, passed: results.filter(result => result.ok).length, total: results.length, results }, null, 2));
if (results.some(result => !result.ok)) process.exit(1);
