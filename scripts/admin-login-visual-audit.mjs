import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-admin-login-audit";
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const pages = [
    ["login", "/admin/login", /welcome back/i],
    ["forgot-password", "/admin/forgot-password", /reset your password/i],
    ["reset-password", "/admin/reset-password", /set a new password/i],
  ];
  for (const [viewportName, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
    for (const [pageName, route, heading] of pages) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await page.getByRole("heading", { name: heading }).waitFor();
      const logo = page.locator(".admin-login-editorial .admin-brand .atelier-wordmark");
      const styles = await logo.evaluate(element => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return {
          filter: style.filter,
          opacity: style.opacity,
          width: box.width,
          height: box.height,
          variant: element.getAttribute("data-brand-variant"),
          source: element.getAttribute("data-brand-source"),
          fontFamily: style.fontFamily,
        };
      });
      if (
        styles.filter !== "none" ||
        styles.opacity !== "1" ||
        styles.width < 70 ||
        styles.width / styles.height < 1.5 ||
        styles.variant !== "dark" ||
        styles.source !== "approved-customer-wordmark" ||
        !styles.fontFamily.includes("Georgia")
      ) throw new Error(`${route} logo does not use the approved serif customer wordmark: ${JSON.stringify(styles)}`);
      await page.screenshot({ path: resolve(outputDir, `admin-${pageName}-${viewportName}.png`), fullPage: true });
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify({ baseUrl, outputDir, checks: 6, result: "passed" }));
