import { describe, expect, it } from "vitest";
import { applyHeadMeta, productRouteHtml, resolveProductRoute } from "./seo/routeMeta";
import fs from "node:fs";

const shell = fs.readFileSync("client/index.html", "utf-8");
const rows = [
  { slug: "neurovectrix-core", name: "NEUROVÉCTRIX™ Core", tagline: "Expression-Line Appearance Serum", description: 'A precision "serum" <b>&</b> more', image: "/manus-storage/x.webp", status: "live" },
  { slug: "hidden-legacy", name: "Hidden", status: null, available: false },
  { slug: "soon", name: "Soon", status: "coming_soon" },
];

describe("product route status and crawler metadata", () => {
  it("unreadable catalogue is 503, never 404", () => {
    expect(resolveProductRoute("neurovectrix-core", null)).toEqual({ status: 503 });
    expect(resolveProductRoute("anything", null)).toEqual({ status: 503 });
  });
  it("authoritative catalogue: unknown or hidden slugs are 404; listed slugs 200", () => {
    expect(resolveProductRoute("nope", rows)).toEqual({ status: 404 });
    expect(resolveProductRoute("hidden-legacy", rows)).toEqual({ status: 404 });
    expect(resolveProductRoute("soon", rows).status).toBe(200);
    expect(resolveProductRoute("neurovectrix-core", rows).status).toBe(200);
  });
  it("empty catalogue only presents built-in Phase 1 slugs", () => {
    expect(resolveProductRoute("neurovectrix-core", []).status).toBe(200);
    expect(resolveProductRoute("zz-unknown", []).status).toBe(404);
  });
  it("404 and 503 pages are noindex and carry canonical; 503 has Retry-After", () => {
    const nf = productRouteHtml(shell, "nope", { status: 404 });
    expect(nf.status).toBe(404);
    expect(nf.html).toContain('<meta name="robots" content="noindex,nofollow" />');
    expect(nf.html).toContain('href="https://renicosmetics.com/products/nope"');
    const un = productRouteHtml(shell, "nope", { status: 503 });
    expect(un.status).toBe(503);
    expect(un.headers["Retry-After"]).toBe("30");
    expect(un.html).toContain("noindex,nofollow");
    expect(un.html).not.toContain("Product not found");
  });
  it("200 injects product title, escaped description, canonical, absolute og:image and index,follow", () => {
    const ok = productRouteHtml(shell, "neurovectrix-core", resolveProductRoute("neurovectrix-core", rows));
    expect(ok.status).toBe(200);
    expect(ok.html).toContain("<title>NEUROVÉCTRIX™ Core - Expression-Line Appearance Serum | Reni Cosmetics</title>");
    expect(ok.html).toContain("&quot;serum&quot; &lt;b&gt;&amp;&lt;/b&gt;");
    expect(ok.html).toContain('<link rel="canonical" href="https://renicosmetics.com/products/neurovectrix-core" />');
    expect(ok.html).toContain('property="og:image" content="https://renicosmetics.com/manus-storage/x.webp"');
    expect(ok.html).toContain('<meta name="robots" content="index,follow" />');
    expect(ok.html).not.toContain('hreflang="en-AU" href="https://renicosmetics.com/"');
  });
  it("does not alter unrelated head content", () => {
    const out = applyHeadMeta(shell, { title: "T", description: "D", canonical: "https://renicosmetics.com/x", robots: "index,follow" });
    expect(out).toContain('<meta name="theme-color" content="#2D2C2C" />');
    expect(out).toContain('<link rel="manifest" href="/manifest.json" />');
  });
});
