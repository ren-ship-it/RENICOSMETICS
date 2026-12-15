import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-customer-contrast";
await mkdir(outputDir, { recursive: true });

const consent = {
  essential: true,
  journeys: false,
  analytics: false,
  marketing: false,
  personalisation: false,
  version: "2026-09-22-journeys",
  timestamp: Date.now(),
};

function luminance([r, g, b]) {
  const linear = [r, g, b].map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function ratio(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function audit(page, label, locator, threshold = 4.5) {
  const result = await locator.evaluate((element, minimum) => {
    const parse = value => {
      const match = value.match(/rgba?\(([^)]+)\)/i);
      if (!match) return [0, 0, 0, 0];
      const parts = match[1].split(",").map(part => Number.parseFloat(part.trim()));
      return [parts[0], parts[1], parts[2], parts[3] ?? 1];
    };
    const composite = (under, over) => {
      const alpha = over[3];
      return [
        Math.round(over[0] * alpha + under[0] * (1 - alpha)),
        Math.round(over[1] * alpha + under[1] * (1 - alpha)),
        Math.round(over[2] * alpha + under[2] * (1 - alpha)),
      ];
    };
    const lum = rgb => {
      const values = rgb.map(channel => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
    };
    let background = [255, 255, 255];
    for (const ancestor of [...document.documentElement.querySelectorAll("body *")]) {
      if (ancestor === element || ancestor.contains(element)) {
        background = composite(background, parse(getComputedStyle(ancestor).backgroundColor));
      }
    }
    const computed = getComputedStyle(element);
    const foreground = composite(background, parse(computed.color));
    const light = Math.max(lum(foreground), lum(background));
    const dark = Math.min(lum(foreground), lum(background));
    return {
      text: (element.textContent || "").trim().replace(/\s+/g, " ").slice(0, 90),
      foreground,
      background,
      ratio: (light + 0.05) / (dark + 0.05),
      fontSize: computed.fontSize,
      minimum,
    };
  }, threshold);
  return { label, ...result, pass: result.ratio >= threshold };
}

const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "mobile", width: 390, height: 844, isMobile: true },
  ]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile });
    await context.addInitScript(state => localStorage.setItem("reni_consent_v3", JSON.stringify(state)), consent);
    const page = await context.newPage();

    await page.goto(`${baseUrl}/account`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /sign in/i }).waitFor();
    results.push({ viewport: viewport.name, route: "/account", ...(await audit(page, "Account eyebrow", page.getByText("Account", { exact: true }).first())) });
    results.push({ viewport: viewport.name, route: "/account", ...(await audit(page, "Email label", page.getByText("Email", { exact: true }).first())) });
    results.push({ viewport: viewport.name, route: "/account", ...(await audit(page, "Password label", page.getByText("Password", { exact: true }).first())) });
    results.push({ viewport: viewport.name, route: "/account", ...(await audit(page, "Forgot-password link", page.getByRole("button", { name: /forgot your password/i }))) });
    await page.getByRole("button", { name: "Create Account" }).click();
    results.push({ viewport: viewport.name, route: "/account", ...(await audit(page, "Create-account tab", page.getByRole("button", { name: "Create Account" }).first())) });
    await page.screenshot({ path: path.join(outputDir, `${viewport.name}-account-contrast.png`), fullPage: true });

    await page.goto(`${baseUrl}/help`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /how can we help/i }).waitFor();
    results.push({ viewport: viewport.name, route: "/help", ...(await audit(page, "Help intro", page.getByText(/Browse the topics below/i))) });
    results.push({ viewport: viewport.name, route: "/help", ...(await audit(page, "Help card description", page.getByText(/Delivery timeframes/i))) });
    results.push({ viewport: viewport.name, route: "/help", ...(await audit(page, "Quick-answer description", page.getByText(/There is no minimum order value/i))) });
    results.push({ viewport: viewport.name, route: "/help", ...(await audit(page, "Help callout description", page.getByText(/Our team responds within 1 business day, Monday-Friday/i))) });
    await page.screenshot({ path: path.join(outputDir, `${viewport.name}-help-contrast.png`), fullPage: true });
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({ baseUrl, outputDir, total: results.length, passing: results.filter(result => result.pass).length, failing: results.filter(result => !result.pass), results }, null, 2));
if (results.some(result => !result.pass)) process.exit(1);
