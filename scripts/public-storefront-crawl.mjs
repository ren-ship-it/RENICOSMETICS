import { chromium } from "@playwright/test";
import fs from "node:fs/promises";

const baseUrl = process.env.BASE_URL ?? "https://renicosmetics.com";
const origin = new URL(baseUrl).origin;
const outputPath = process.env.OUTPUT_PATH ?? "/home/ubuntu/reni-cosmetics/audit/public-storefront-crawl.json";
const knownRoutes = [
  "/", "/shop", "/system", "/science", "/journal", "/cart", "/bundle", "/quiz", "/about",
  "/help", "/shipping", "/faq", "/contact", "/track-order", "/returns", "/loyalty", "/membership",
  "/gift-cards", "/stockists", "/privacy", "/terms", "/terms-of-use", "/checkout", "/order-confirmation",
  "/layering-guide", "/ingredients", "/referral", "/returns-policy", "/advisory-board", "/my-protocol",
  "/the-protocol", "/nure", "/wholesale", "/account", "/account/subscriptions", "/wishlist", "/compare",
  "/reset-password", "/verify-email", "/admin/login",
];

const normalize = (href, pageUrl) => {
  try {
    const url = new URL(href, pageUrl);
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
};

const isInspectableInternal = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.origin === origin && !parsed.pathname.startsWith("/admin") && !parsed.pathname.startsWith("/api/");
  } catch {
    return false;
  }
};

const shouldIgnoreConsole = (message) => /favicon|third-party cookie|Cookie.*SameSite/i.test(message);
const soft404Pattern = /\b(?:404|page|product|article|collection)\s+not\s+found\b|\bwe (?:couldn't|could not) find\b|\bdoes not exist\b/i;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  userAgent: "ReniStorefrontAudit/2.0 (+safe public journey verification)",
});

const queue = [...knownRoutes.map(route => new URL(route, origin).href)];
const queued = new Set(queue);
const results = [];
const externalLinks = new Set();

while (queue.length > 0 && results.length < 150) {
  const url = queue.shift();
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on("console", message => {
    if (message.type() === "error" && !shouldIgnoreConsole(message.text())) consoleErrors.push(message.text());
  });
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    const failure = request.failure()?.errorText ?? "request failed";
    if (!/ERR_ABORTED/i.test(failure)) failedRequests.push({ url: request.url(), failure });
  });

  let response = null;
  let navigationError = null;
  try {
    // networkidle is inappropriate for a production SPA with long-lived analytics,
    // polling or delayed assets. It turns a rendered route into a false timeout.
    response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await page.waitForTimeout(1_000);
  } catch (error) {
    navigationError = error instanceof Error ? error.message : String(error);
  }

  const observation = navigationError ? {
    title: "",
    bodyText: "",
    headings: [],
    anchors: [],
    buttons: [],
    brokenImages: [],
    placeholders: [],
  } : await page.evaluate(() => {
    const allText = document.body?.innerText ?? "";
    const anchors = [...document.querySelectorAll("a[href]")].map(a => ({
      href: a.getAttribute("href") ?? "",
      text: (a.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 180),
      target: a.getAttribute("target") ?? "",
      ariaLabel: a.getAttribute("aria-label") ?? "",
    }));
    const buttons = [...document.querySelectorAll("button, [role=button], input[type=submit]")].map(button => ({
      text: (button.textContent ?? (button instanceof HTMLInputElement ? button.value : "")).trim().replace(/\s+/g, " ").slice(0, 180),
      disabled: button instanceof HTMLButtonElement || button instanceof HTMLInputElement ? button.disabled : button.getAttribute("aria-disabled") === "true",
      type: button.getAttribute("type") ?? "",
      ariaLabel: button.getAttribute("aria-label") ?? "",
    }));
    const brokenImages = [...document.images]
      .filter(img => img.complete && img.naturalWidth === 0)
      .map(img => ({ src: img.currentSrc || img.src, alt: img.alt }));
    const placeholderTerms = ["lorem ipsum", "TODO", "insert text here"];
    const placeholders = placeholderTerms.filter(term => allText.toLowerCase().includes(term.toLowerCase()));
    return {
      title: document.title,
      bodyText: allText,
      headings: [...document.querySelectorAll("h1, h2, [role=heading]")].map(heading => (heading.textContent ?? "").trim().replace(/\s+/g, " ")).filter(Boolean),
      anchors,
      buttons,
      brokenImages,
      placeholders,
    };
  });

  const soft404Signals = [observation.title, ...observation.headings, observation.bodyText]
    .filter(text => soft404Pattern.test(text));
  const soft404 = soft404Signals.length > 0;

  const internalAnchors = [];
  for (const anchor of observation.anchors) {
    const href = anchor.href.trim();
    if (!href || href === "#" || /^javascript:/i.test(href)) continue;
    if (/^(mailto:|tel:)/i.test(href)) continue;
    const absolute = normalize(href, url);
    if (!absolute) continue;
    if (isInspectableInternal(absolute)) {
      internalAnchors.push({ ...anchor, absolute });
      if (!queued.has(absolute)) {
        queued.add(absolute);
        queue.push(absolute);
      }
    } else if (/^https?:/i.test(absolute)) {
      externalLinks.add(absolute);
    }
  }

  results.push({
    url,
    finalUrl: page.url(),
    status: response?.status() ?? null,
    navigationError,
    title: observation.title,
    soft404,
    soft404Signals: soft404Signals.slice(0, 3),
    headingText: observation.headings,
    bodyTextPreview: observation.bodyText.slice(0, 1_000),
    anchorCount: observation.anchors.length,
    internalAnchors,
    buttons: observation.buttons,
    brokenImages: observation.brokenImages,
    placeholders: observation.placeholders,
    consoleErrors,
    pageErrors,
    failedRequests,
  });
  await page.close();
}

const externalChecks = [];
for (const url of [...externalLinks].slice(0, 100)) {
  try {
    const response = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15_000) });
    externalChecks.push({ url, status: response.status, ok: response.ok, finalUrl: response.url });
  } catch (error) {
    externalChecks.push({ url, status: null, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

await browser.close();
const report = {
  baseUrl,
  generatedAt: new Date().toISOString(),
  summary: {
    pagesVisited: results.length,
    failedNavigationCount: results.filter(item => item.navigationError).length,
    hardHttpErrorCount: results.filter(item => item.status && item.status >= 400).length,
    soft404Count: results.filter(item => item.soft404).length,
    consoleErrorCount: results.reduce((total, item) => total + item.consoleErrors.length + item.pageErrors.length, 0),
    failedRequestCount: results.reduce((total, item) => total + item.failedRequests.length, 0),
    brokenImageCount: results.reduce((total, item) => total + item.brokenImages.length, 0),
    placeholderCount: results.reduce((total, item) => total + item.placeholders.length, 0),
    externalLinkCount: externalChecks.length,
    externalBrokenCount: externalChecks.filter(item => !item.ok).length,
  },
  pages: results,
  externalChecks,
};
await fs.mkdir(new URL(".", `file://${outputPath}`).pathname, { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.summary, null, 2));
console.log(`Report written to ${outputPath}`);
