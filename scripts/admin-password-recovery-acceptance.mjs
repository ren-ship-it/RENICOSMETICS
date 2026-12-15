import { chromium } from "@playwright/test";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const outbound = [];
page.on("request", request => {
  const url = request.url();
  if (/google-analytics|googletagmanager|facebook\.net|tiktok|clarity/i.test(url)) {
    outbound.push(url);
  }
});

try {
  await page.goto(`${baseUrl}/admin/login`, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /forgot your password/i }).click();
  await page.waitForURL(/\/admin\/forgot-password$/);
  await page.getByTestId("admin-forgot-password-page").waitFor();
  await page.getByLabel("Admin email address").fill("nobody@example.test");
  // Deliberately do not submit: this visual acceptance check sends no email.
  const resetResponse = await page.goto(`${baseUrl}/admin/reset-password?token=not-a-real-token`, { waitUntil: "networkidle" });
  if (resetResponse?.headers()["referrer-policy"] !== "no-referrer") throw new Error("Reset response is missing Referrer-Policy: no-referrer");
  if (!String(resetResponse.headers()["cache-control"] ?? "").includes("no-store")) throw new Error("Reset response is missing Cache-Control: no-store");
  await page.getByTestId("admin-reset-password-page").waitFor();
  const referrerPolicy = await page.locator('meta[name="referrer"]').getAttribute("content");
  if (referrerPolicy !== "no-referrer") throw new Error("Reset page is missing no-referrer metadata");
  await page.getByLabel("New password", { exact: true }).fill("ValidReset123");
  await page.getByLabel("Confirm new password", { exact: true }).fill("ValidReset123");
  await page.getByTestId("admin-reset-password-submit").click();
  await page.getByRole("alert").waitFor();
  const message = await page.getByRole("alert").textContent();
  if (!/invalid, expired or has already been used/i.test(message ?? "")) throw new Error("Invalid token error is not safely generic");
  if (outbound.length) throw new Error(`Reset pages attempted analytics requests: ${outbound.join(", ")}`);
  console.log(JSON.stringify({
    adminLoginRecoveryLink: true,
    requestPageRendered: true,
    resetPageRendered: true,
    noReferrerHeader: true,
    noStoreHeader: true,
    noAnalyticsRequests: true,
    invalidTokenHandled: true,
  }));
} finally {
  await browser.close();
}
