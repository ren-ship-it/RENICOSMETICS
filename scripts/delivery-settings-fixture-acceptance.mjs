import { chromium } from "@playwright/test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-delivery-settings-fixture";
const results = [];
let updateRequests = 0;
let deliveryConfiguration = {
  shipping: { domesticFeeCents: 995, internationalFeeCents: 1995, freeDomesticThresholdCents: 25_000, thresholdInclusive: true, excludedCountries: [] },
  support: { dispatchBusinessDays: 1, dispatchPostcode: "3076", domesticTransitEstimate: "Estimated carrier transit: 2–6 business days.", internationalTransitEstimate: "Estimated carrier transit: up to 15 business days.", supportEmail: "hello@renicosmetics.com", supportResponseBusinessDays: 1, supportBusinessDaysLabel: "Monday–Friday", carrierLabel: "Australia Post / MyPost Business", expressStatus: "unconfigured", expressUnavailableMessage: "Express delivery is not currently available because a verified carrier quote connection has not been configured." },
  packaging: { boxLengthMm: 220, boxWidthMm: 160, boxHeightMm: 70, boxTareGrams: 129, capacityMinItems: 1, capacityMaxItems: 4, overCapacityHandling: "unavailable_quote", productWeights: [{ productSlug: "neurovectrix-core", grams: 75, status: "estimated" }] },
  gift: { enabled: true, productSlug: "gwp-hydration-booster-5ml", displayName: "Hydration Booster", sizeLabel: "5 mL", thresholdCents: 25_000, quantityCap: 1, packedWeightGrams: 35, weightStatus: "estimated", stockHandling: "not_tracked" },
};
const staff = { id: 9011, openId: "fixture:delivery-settings", name: "Fixture Operations Manager", email: "fixture.delivery@example.test", role: "admin", staffRole: "operations_manager", allowedAdminPages: ["/admin/settings"] };
const ok = json => ({ result: { data: { json } } });

function inputOf(request) {
  try {
    const parsed = JSON.parse(request.postData() ?? "{}");
    if (parsed.json) return parsed.json;
    const first = Object.values(parsed)[0];
    return first?.json ?? first ?? {};
  } catch { return {}; }
}

async function installFixture(page) {
  await page.route("**/api/trpc/**", async route => {
    const request = route.request();
    const procedure = decodeURIComponent(new URL(request.url()).pathname.split("/api/trpc/")[1] ?? "").split(",")[0];
    let body = ok([]);
    if (procedure === "auth.me") body = ok(staff);
    else if (procedure === "siteSettings.adminList") body = ok([]);
    else if (procedure === "siteSettings.getAll") body = ok({});
    else if (procedure === "deliveryConfiguration.adminGet" || procedure === "deliveryConfiguration.publicConfig") body = ok(deliveryConfiguration);
    else if (procedure === "deliveryConfiguration.update") {
      const input = inputOf(request);
      if (input.shipping?.freeDomesticThresholdCents !== 25_100) throw new Error(`Unexpected delivery threshold payload: ${JSON.stringify(input.shipping)}`);
      if (input.support?.expressStatus !== "unconfigured") throw new Error("Express must remain unavailable without a verified provider.");
      deliveryConfiguration = input;
      updateRequests += 1;
      body = ok(deliveryConfiguration);
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
}

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await desktop.newPage();
  await installFixture(page);
  await page.goto(`${baseUrl}/admin/settings`, { waitUntil: "networkidle" });
  await page.getByText("Shipping & Packaging").first().waitFor();
  await page.getByText("Delivery & Support").first().waitFor();
  await page.getByText("Complimentary Gift").first().waitFor();
  await page.getByText(/no verified carrier quote integration is configured/i).waitFor();
  if (await page.getByLabel("Express status").count()) throw new Error("Express status control must remain absent without a verified provider.");
  const threshold = page.getByLabel("Free Australian shipping threshold (A$)");
  await threshold.fill("251.00");
  const save = page.locator(".admin-delivery-save");
  await save.waitFor({ state: "visible" });
  if (await save.isDisabled()) throw new Error("Delivery save control remained disabled after a changed threshold.");
  await save.click();
  await page.getByText(/delivery settings published/i).waitFor();
  if (updateRequests !== 1 || deliveryConfiguration.shipping.freeDomesticThresholdCents !== 25_100) throw new Error("Delivery mutation was not recorded exactly once.");
  await page.screenshot({ path: resolve(outputDir, "desktop-delivery-settings.png"), fullPage: true });
  results.push("desktop settings load, edit, save and unavailable-Express guard");

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobile.newPage();
  await installFixture(mobilePage);
  await mobilePage.goto(`${baseUrl}/admin/settings`, { waitUntil: "networkidle" });
  await mobilePage.getByText("Shipping & Packaging").first().waitFor();
  const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error("Delivery settings have horizontal overflow at 390px.");
  await mobilePage.screenshot({ path: resolve(outputDir, "mobile-delivery-settings.png"), fullPage: true });
  results.push("mobile 390px settings layout without overflow");
  await desktop.close();
  await mobile.close();
} finally { await browser.close(); }

await writeFile(resolve(outputDir, "result.json"), JSON.stringify({ fixtureOnly: true, databaseWrites: 0, providerRequests: 0, updateRequests, results }, null, 2));
console.log(JSON.stringify({ fixtureOnly: true, databaseWrites: 0, providerRequests: 0, updateRequests, results, outputDir }, null, 2));
