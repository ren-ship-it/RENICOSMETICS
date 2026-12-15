import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const output = new URL("../shared/policyContentBaselines.ts", import.meta.url);
const selectors = {
  returns: "section:nth-of-type(2) .container",
  shipping: "main",
  privacy: ".container.max-w-3xl.py-20",
  terms: ".container.max-w-3xl.py-20",
};
const titles = { returns: "Returns & Refund Policy", shipping: "Shipping & delivery", privacy: "Privacy Policy", terms: "Terms & Conditions" };
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const records = {};
  for (const [key, selector] of Object.entries(selectors)) {
    const path = key === "returns" ? "/returns-policy" : `/${key}`;
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    const html = await page.locator(selector).first().innerHTML();
    if (!html || html.length < 100) throw new Error(`Could not extract the current ${key} legal body`);
    records[key] = { title: titles[key], bodyHtml: html };
  }
  await writeFile(output, `/** Generated from the current rendered legal pages. Do not hand-edit without legal review. */\nexport const POLICY_CONTENT_BASELINES = ${JSON.stringify(records, null, 2)} as const;\n`);
  console.log(JSON.stringify({ output: output.pathname, keys: Object.keys(records), source: baseUrl }, null, 2));
} finally {
  await browser.close();
}
