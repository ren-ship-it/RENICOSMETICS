import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-customer-contrast-sweep";
await mkdir(outputDir, { recursive: true });
const routes = ["/", "/shop", "/products/dermashield", "/bundle", "/cart", "/account", "/help", "/journal", "/faq", "/contact", "/shipping", "/returns", "/compare", "/system", "/science", "/quiz", "/the-protocol", "/layering-guide", "/wishlist", "/stockists", "/gift-cards", "/loyalty", "/track-order", "/returns-portal", "/subscriptions", "/membership", "/batch-transparency", "/privacy", "/terms"];
const consent = { essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() };
const browser = await chromium.launch({ headless: true });
try {
  const results = [];
  for (const viewport of [{ label: "desktop", width: 1440, height: 1000 }, { label: "mobile", width: 390, height: 844, isMobile: true }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile });
    await context.addInitScript(state => localStorage.setItem("reni_consent_v3", JSON.stringify(state)), consent);
    const page = await context.newPage();
    for (const route of routes) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle", timeout: 45000 });
      const audited = await page.evaluate(() => {
        const parse = value => {
          const values = (value.match(/\d+(?:\.\d+)?/g) || []).map(Number);
          return values.length >= 3 ? { rgb: values.slice(0, 3), alpha: values.length > 3 ? values[3] : 1 } : null;
        };
        const composite = (foreground, background) => foreground.rgb.map((value, index) => Math.round(value * foreground.alpha + background[index] * (1 - foreground.alpha)));
        const luminance = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((sum, v, index) => sum + v * [0.2126, 0.7152, 0.0722][index], 0);
        const ratio = (fg, bg) => { const a = luminance(fg), b = luminance(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
        const runs = [];
        const unmeasured = [];
        const nodes = document.querySelectorAll("h1,h2,h3,h4,p,span,label,button,a,li,td,th,[role=alert],[role=status]");
        for (const node of nodes) {
          if (node.closest('[aria-hidden="true"]')) continue;
          if (node.children.length || !node.textContent?.trim()) continue;
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          if (style.display === "none" || style.visibility !== "visible" || Number(style.opacity) === 0 || rect.width < 2 || rect.height < 2) continue;
          const fg = parse(style.color); if (!fg) continue;
          const ancestors = []; let ancestor = node;
          while (ancestor && ancestor !== document.documentElement) { ancestors.push(ancestor); ancestor = ancestor.parentElement; }
          let bg = [255, 255, 255]; let gradientOrImage = false; let hiddenByAncestor = false;
          for (const element of ancestors.reverse()) {
            const ancestorStyle = getComputedStyle(element);
            if (Number(ancestorStyle.opacity) === 0 || ancestorStyle.visibility !== "visible") hiddenByAncestor = true;
            if (ancestorStyle.backgroundImage !== "none") gradientOrImage = true;
            const candidate = parse(ancestorStyle.backgroundColor);
            if (candidate && candidate.alpha > 0) bg = composite(candidate, bg);
          }
          if (hiddenByAncestor) continue;
          if (gradientOrImage) { unmeasured.push(node.textContent.trim().slice(0, 55)); continue; }
          const effectiveForeground = composite(fg, bg);
          const size = parseFloat(style.fontSize) || 0; const weight = parseInt(style.fontWeight, 10) || 400; const required = size >= 24 || (size >= 18.67 && weight >= 700) ? 3 : 4.5;
          const actual = ratio(effectiveForeground, bg);
          runs.push({ text: node.textContent.trim().replace(/\s+/g, " ").slice(0, 70), actual, required, pass: actual >= required, foreground: `rgb(${effectiveForeground.join(", ")})`, background: `rgb(${bg.join(", ")})` });
        }
        return { runs, unmeasured: [...new Set(unmeasured)].slice(0, 30), overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
      });
      results.push({ viewport: viewport.label, route, ...audited });
    }
    await context.close();
  }
  const allRuns = results.flatMap(entry => entry.runs);
  const failures = results.flatMap(entry => entry.runs.filter(run => !run.pass).map(run => ({ viewport: entry.viewport, route: entry.route, ...run })));
  const overflow = results.filter(entry => entry.overflow).map(entry => `${entry.viewport} ${entry.route}`);
  const report = [
    "# Customer contrast sweep", "", `- Routes: ${routes.length} desktop + ${routes.length} mobile`, `- Measured visible text runs: ${allRuns.length}`, `- Passing runs: ${allRuns.length - failures.length}`, `- Failing runs: ${failures.length}`, `- Horizontal overflow: ${overflow.length ? overflow.join(", ") : "none"}`, "", "## Unmeasured cases", "", "Text over images, gradients, canvas/chart output and transparent multi-layer backdrops is listed as unmeasured because a simple DOM colour calculation cannot establish its composited background. Those cases require screenshot inspection.", "", "## Failures", "", failures.length ? failures.map(f => `- ${f.viewport} ${f.route}: ${f.actual.toFixed(2)}:1 < ${f.required}:1, ${f.text}`).join("\n") : "None.", "",
  ].join("\n");
  await writeFile(path.join(outputDir, "customer-contrast-report.md"), report);
  console.log(JSON.stringify({ routes: routes.length, measured: allRuns.length, passing: allRuns.length - failures.length, failing: failures.length, overflow, unmeasured: results.reduce((sum, entry) => sum + entry.unmeasured.length, 0), report: path.join(outputDir, "customer-contrast-report.md") }, null, 2));
  if (failures.length || overflow.length) process.exitCode = 1;
} finally { await browser.close(); }
