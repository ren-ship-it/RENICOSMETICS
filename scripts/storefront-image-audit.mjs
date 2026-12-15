import { chromium } from "@playwright/test";
import fs from "node:fs/promises";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const origin = new URL(baseUrl).origin;
const outputPath = process.env.OUTPUT_PATH ?? "/home/ubuntu/reni-cosmetics/audit/storefront-image-audit.json";

const knownRoutes = [
  "/", "/shop", "/system", "/science", "/journal", "/cart", "/bundle", "/quiz", "/about",
  "/help", "/shipping", "/faq", "/contact", "/track-order", "/returns", "/loyalty", "/membership",
  "/gift-cards", "/stockists", "/privacy", "/terms", "/terms-of-use", "/checkout", "/order-confirmation",
  "/layering-guide", "/ingredients", "/referral", "/returns-policy", "/advisory-board", "/my-protocol",
  "/the-protocol", "/nure", "/wholesale", "/account", "/account/subscriptions", "/wishlist", "/compare",
  "/reset-password", "/verify-email", "/products/neurovectrix-core", "/products/receptorlift",
  "/products/stressdefense", "/products/dermashield",
];

function toAbsolute(href, pageUrl) {
  try {
    return new URL(href, pageUrl).href;
  } catch {
    return null;
  }
}

function internalRoute(href) {
  try {
    const url = new URL(href);
    return url.origin === origin && !url.pathname.startsWith("/admin") && !url.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

function urlsFromCss(value) {
  return [...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(match => match[1]);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  userAgent: "ReniImageAudit/1.0 (+safe image verification)",
});
const queue = knownRoutes.map(route => new URL(route, origin).href);
const queued = new Set(queue);
const pages = [];

while (queue.length > 0 && pages.length < 150) {
  const url = queue.shift();
  const page = await context.newPage();
  const imageResponses = [];
  const failedImageRequests = [];
  const abortedImageRequests = [];
  const pageErrors = [];

  page.on("response", response => {
    if (response.request().resourceType() === "image" && response.status() >= 400) {
      imageResponses.push({ url: response.url(), status: response.status() });
    }
  });
  page.on("requestfailed", request => {
    if (request.resourceType() === "image") {
      const failure = request.failure()?.errorText ?? "request failed";
      const record = { url: request.url(), failure };
      if (/ERR_ABORTED/i.test(failure)) abortedImageRequests.push(record);
      else failedImageRequests.push(record);
    }
  });
  page.on("pageerror", error => pageErrors.push(error.message));

  let navigationError = null;
  let response = null;
  try {
    response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await page.waitForTimeout(500);
    await page.evaluate(async () => {
      const limit = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      for (let y = 0; y < limit; y += 850) {
        window.scrollTo(0, y);
        await new Promise(resolve => window.setTimeout(resolve, 120));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(800);
  } catch (error) {
    navigationError = error instanceof Error ? error.message : String(error);
  }

  const observation = navigationError ? {
    images: [], backgrounds: [], links: [],
  } : await page.evaluate(() => {
    const urlsFromCss = (value) => [...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(match => match[1]);
    const images = [...document.images].map(image => ({
      src: image.currentSrc || image.src,
      alt: image.alt,
      complete: image.complete,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
    }));
    const backgrounds = [...document.querySelectorAll("*")].flatMap(element => {
      const backgroundImage = window.getComputedStyle(element).backgroundImage;
      return backgroundImage && backgroundImage !== "none"
        ? urlsFromCss(backgroundImage).map(src => ({ src, tag: element.tagName, className: element.className }))
        : [];
    });
    const links = [...document.querySelectorAll("a[href]")].map(anchor => anchor.getAttribute("href") ?? "");
    return { images, backgrounds, links };
  });

  for (const href of observation.links) {
    const absolute = toAbsolute(href, url);
    if (absolute && internalRoute(absolute) && !queued.has(absolute)) {
      queued.add(absolute);
      queue.push(absolute);
    }
  }

  const brokenImages = observation.images.filter(image => image.complete && image.naturalWidth === 0);
  pages.push({
    url,
    finalUrl: page.url(),
    status: response?.status() ?? null,
    navigationError,
    imageCount: observation.images.length,
    backgroundImageCount: observation.backgrounds.length,
    brokenImages,
    imageHttpErrors: imageResponses,
    failedImageRequests,
    abortedImageRequests,
    pageErrors,
  });
  await page.close();
}

await browser.close();
const summary = {
  pagesVisited: pages.length,
  imagesObserved: pages.reduce((total, page) => total + page.imageCount, 0),
  backgroundImagesObserved: pages.reduce((total, page) => total + page.backgroundImageCount, 0),
  brokenRenderedImages: pages.reduce((total, page) => total + page.brokenImages.length, 0),
  imageHttpErrors: pages.reduce((total, page) => total + page.imageHttpErrors.length, 0),
  failedImageRequests: pages.reduce((total, page) => total + page.failedImageRequests.length, 0),
  abortedImageRequests: pages.reduce((total, page) => total + page.abortedImageRequests.length, 0),
  pageErrors: pages.reduce((total, page) => total + page.pageErrors.length, 0),
};
const report = { baseUrl, generatedAt: new Date().toISOString(), summary, pages };
await fs.mkdir(new URL(".", `file://${outputPath}`).pathname, { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(summary, null, 2));
console.log(`Report written to ${outputPath}`);
