import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-atelier-hero";
const viewports = [
  { width: 320, height: 650, mode: "mobile" },
  { width: 390, height: 650, mode: "mobile" },
  { width: 443, height: 610, mode: "mobile" },
  { width: 768, height: 900, mode: "tablet" },
  { width: 1440, height: 1000, mode: "desktop" },
];
const expectedImageNames = {
  Core: "reni-neurovectrix-core-airless-pump_ac5536bb.webp",
  Receptorlift: "reni-receptorlift-airless-pump_ec266c0d.webp",
  Stressdefense: "reni-stressdefense-airless-pump_8592a280.webp",
};

await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];

try {
  for (const viewport of viewports) {
    const { width, height, mode } = viewport;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mode === "mobile", deviceScaleFactor: 1 });
    await context.addInitScript(() => {
      localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() }));
    });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/?atelier-framing=${width}x${height}`, { waitUntil: "networkidle" });

    const hero = page.getByTestId("atelier-hero");
    const copy = page.getByTestId("atelier-hero-copy");
    const productPanel = page.getByTestId("atelier-hero-product");
    const image = page.getByTestId("atelier-hero-image");
    const action = page.getByTestId("atelier-hero-action");
    await image.waitFor({ state: "visible", timeout: 12_000 });
    await image.evaluate(element => element.decode?.());

    const [heroBox, copyBox, productBox, imageBox, actionBox, media] = await Promise.all([
      hero.boundingBox(), copy.boundingBox(), productPanel.boundingBox(), image.boundingBox(), action.boundingBox(),
      image.evaluate(element => {
        const style = getComputedStyle(element);
        const parentStyle = getComputedStyle(element.parentElement);
        return {
          src: element.currentSrc || element.src,
          naturalWidth: element.naturalWidth,
          naturalHeight: element.naturalHeight,
          objectFit: style.objectFit,
          renderedHeight: style.height,
          parentOverflow: parentStyle.overflow,
        };
      }),
    ]);

    if (!heroBox || !copyBox || !productBox || !imageBox || !actionBox || !media.naturalWidth || !media.naturalHeight) {
      throw new Error(`Missing Atelier hero geometry at ${width}x${height}`);
    }
    if (!media.src.includes(expectedImageNames.Core)) throw new Error(`Core registry portrait missing at ${width}x${height}: ${media.src}`);
    if (media.objectFit !== "contain") throw new Error(`Hero image must use contain, not crop, at ${width}x${height}: ${media.objectFit}`);
    if (mode === "mobile") {
      const intrinsicRatio = media.naturalHeight / media.naturalWidth;
      const renderedRatio = imageBox.height / imageBox.width;
      if (Math.abs(intrinsicRatio - renderedRatio) > 0.015) throw new Error(`Mobile hero image is cropped or distorted at ${width}x${height}`);
      if (copyBox.y + copyBox.height > productBox.y + 1) throw new Error(`Mobile copy and package overlap at ${width}x${height}`);
      if (heroBox.height < copyBox.height + productBox.height) throw new Error(`Mobile hero clips normal-flow content at ${width}x${height}`);
      if (imageBox.y < productBox.y || imageBox.y + imageBox.height > productBox.y + productBox.height + 1) throw new Error(`Mobile portrait is clipped at ${width}x${height}`);
      if (actionBox.y < copyBox.y || actionBox.y + actionBox.height > copyBox.y + copyBox.height) throw new Error(`Mobile action escapes copy flow at ${width}x${height}`);
    } else {
      if (copyBox.x + copyBox.width > productBox.x + 1) throw new Error(`Desktop/tablet campaign panels overlap at ${width}x${height}`);
      if (imageBox.height > productBox.height) throw new Error(`Product image exceeds its contained panel at ${width}x${height}`);
    }

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${outputDir}/atelier-hero-${width}x${height}.png`, clip: { x: 0, y: 0, width, height } });

    for (const [label, imageName] of Object.entries(expectedImageNames)) {
      await page.getByRole("button", { name: new RegExp(label, "i") }).click();
      await page.waitForFunction(expected => document.querySelector('[data-testid="atelier-hero-image"]')?.getAttribute("src")?.includes(expected), imageName);
      const selected = await image.getAttribute("src");
      if (!selected?.includes(imageName)) throw new Error(`${label} selector did not update to registered media at ${width}x${height}`);
    }

    results.push({ viewport, mode, heroBox, copyBox, productBox, imageBox, media });
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({ baseUrl, results }, null, 2));
