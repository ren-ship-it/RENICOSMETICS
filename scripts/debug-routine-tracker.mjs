import { chromium } from "@playwright/test";

const baseUrl = process.env.BASE_URL ?? "https://renicosmetics.com";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  userAgent: "ReniStorefrontTrackerDiagnostic/1.0",
});
const page = await context.newPage();
await page.addInitScript(() => {
  localStorage.clear();
  sessionStorage.clear();
});
const events = [];
page.on("console", event => events.push({ type: "console", level: event.type(), text: event.text() }));
page.on("pageerror", error => events.push({ type: "pageerror", text: error.message }));
page.on("requestfailed", request => events.push({ type: "requestfailed", url: request.url(), failure: request.failure()?.errorText ?? "unknown" }));
page.on("response", response => {
  if (response.url().includes("/api/trpc/customerAuth")) events.push({ type: "auth-response", status: response.status(), url: response.url() });
});

const response = await page.goto(new URL("/my-protocol", baseUrl).href, { waitUntil: "domcontentloaded", timeout: 30_000 });
await page.waitForTimeout(10_000);
const report = await page.evaluate(() => ({
  title: document.title,
  body: (document.body?.innerText ?? "").slice(0, 2_000),
  signInLinks: [...document.querySelectorAll("a")].filter(a => /sign in to your account/i.test(a.textContent ?? "")).map(a => ({ text: a.textContent?.trim(), href: a.getAttribute("href") })),
  rootHtml: (document.getElementById("root")?.innerHTML ?? "").slice(0, 4_000),
}));
console.log(JSON.stringify({ responseStatus: response?.status(), finalUrl: page.url(), events, ...report }, null, 2));
await browser.close();
