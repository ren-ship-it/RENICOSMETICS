import { chromium } from "@playwright/test";
import fs from "node:fs/promises";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputPath = process.env.OUTPUT_PATH ?? "/home/ubuntu/reni-cosmetics/audit/scroll-performance.json";
const routes = [
  "/products/neurovectrix-core",
  "/products/receptorlift",
  "/products/stressdefense",
  "/products/dermashield",
  "/shop",
  "/system",
  "/journal",
];

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const results = [];

for (const route of routes) {
  const page = await context.newPage();
  const requests = [];
  const consoleErrors = [];
  page.on("request", request => {
    if (["image", "script", "stylesheet"].includes(request.resourceType())) requests.push({ type: request.resourceType(), url: request.url() });
  });
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  await page.goto(new URL(route, baseUrl).href, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const data = await page.evaluate(async () => {
    const longTasks = [];
    const observer = new PerformanceObserver(list => {
      longTasks.push(...list.getEntries().map(entry => ({ duration: entry.duration, startTime: entry.startTime })));
    });
    observer.observe({ type: "longtask", buffered: true });
    const scrollHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const frames = [];
    let previous = performance.now();
    let raf = 0;
    const tick = now => {
      frames.push(now - previous);
      previous = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const start = performance.now();
    for (let y = 0; y <= scrollHeight - innerHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise(resolve => setTimeout(resolve, 32));
    }
    window.scrollTo(0, 0);
    await new Promise(resolve => setTimeout(resolve, 250));
    cancelAnimationFrame(raf);
    observer.disconnect();
    const style = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    const heavyNodes = [...document.querySelectorAll("*")].filter(element => {
      const computed = getComputedStyle(element);
      return computed.position === "sticky" || computed.position === "fixed" || computed.backdropFilter !== "none" || computed.filter !== "none";
    }).length;
    return {
      scrollHeight,
      elapsedMs: performance.now() - start,
      frameCount: frames.length,
      frameOver32ms: frames.filter(value => value > 32).length,
      worstFrameMs: Math.max(...frames, 0),
      averageFrameMs: frames.reduce((sum, value) => sum + value, 0) / Math.max(frames.length, 1),
      longTasks: longTasks.filter(task => task.duration > 50),
      htmlOverflowY: style.overflowY,
      bodyOverflowY: bodyStyle.overflowY,
      htmlScrollBehavior: style.scrollBehavior,
      bodyScrollBehavior: bodyStyle.scrollBehavior,
      heavyNodes,
    };
  });
  results.push({ route, ...data, requestCounts: requests.reduce((counts, request) => ({ ...counts, [request.type]: (counts[request.type] ?? 0) + 1 }), {}), consoleErrors });
  await page.close();
}

await browser.close();
const summary = {
  routes: results.length,
  longTasks: results.reduce((total, result) => total + result.longTasks.length, 0),
  framesOver32ms: results.reduce((total, result) => total + result.frameOver32ms, 0),
  worstFrameMs: Math.max(...results.map(result => result.worstFrameMs), 0),
};
await fs.mkdir(new URL(".", `file://${outputPath}`).pathname, { recursive: true });
await fs.writeFile(outputPath, JSON.stringify({ baseUrl, generatedAt: new Date().toISOString(), summary, results }, null, 2));
console.log(JSON.stringify(summary, null, 2));
