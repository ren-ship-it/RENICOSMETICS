/* R4-6 privacy leak scan. Seed sentinel private values in the synthetic database first, then run:
   SENTINELS='{"licence":"...","cert":"...","buyerEmail":"...","orderNumber":"..."}' node scripts/e2e/privacy-leak-scan.cjs
   Any sentinel found in a response body, header or rendered page is reported as a hit. Synthetic data only. */
// R4-6 private-value leak scan: anonymous visitor, every public route, every response body captured.
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = process.env.BASE || "http://127.0.0.1:3411";
const SENTINELS = JSON.parse(process.env.SENTINELS);
const ROUTES = ["/", "/about", "/account", "/advisory-board", "/batch/TEST-1", "/bundle", "/cart", "/checkout", "/compare", "/contact", "/faq", "/gift-cards", "/help", "/ingredients", "/journal", "/layering-guide", "/loyalty", "/membership", "/my-protocol", "/order-confirmation", "/privacy", "/products/neurovectrix-core", "/products/receptorlift", "/products/stressdefense", "/products/dermashield", "/products/lipovectrix", "/products/neurovectrix-eye", "/quiz", "/referral", "/returns", "/returns-policy", "/science", "/shipping", "/shop", "/stockists", "/system", "/terms", "/terms-of-use", "/the-protocol", "/track-order", "/unsubscribe", "/wholesale", "/wishlist", "/admin/login", "/admin/forgot-password", "/robots.txt", "/sitemap.xml", "/nonexistent-page"];
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const bodies = [];
  page.on("response", async r => {
    if (!r.url().startsWith(BASE)) return;
    try { bodies.push({ url: r.url(), status: r.status(), headers: JSON.stringify(r.headers()), body: await r.text() }); } catch {}
  });
  for (const route of ROUTES) {
    try { await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 30000 }); } catch (e) { console.log("nav", route, e.message.split("\n")[0]); }
    bodies.push({ url: "DOM " + route, body: await page.content().catch(() => "") });
  }
  // Public procedures a visitor or bot could call directly.
  const call = async (path, input, method = "GET") => {
    const url = method === "GET" ? `${BASE}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: input }))}` : `${BASE}/api/trpc/${path}`;
    const res = await page.request.fetch(url, method === "GET" ? {} : { method: "POST", headers: { "content-type": "application/json" }, data: JSON.stringify({ json: input }) });
    const body = await res.text();
    bodies.push({ url: "CALL " + path, status: res.status(), body });
    return { status: res.status(), body };
  };
  const enquiry = await call("messages.save", { name: "Leak Scan", email: SENTINELS.enquiryEmail, subject: "Leak scan", message: `Phone ${SENTINELS.enquiryPhone}` }, "POST");
  console.log("enquiry", enquiry.status);
  console.log("track wrong email", (await call("orders.track", { orderNumber: SENTINELS.orderNumber, email: "someone-else@example.test" })).status);
  for (const p of ["siteSettings.public", "products.listPublic", "faq.list", "content.faqList", "reviews.list", "system.health"]) await call(p, {});
  await browser.close();
  const hits = [];
  for (const [name, value] of Object.entries(SENTINELS)) {
    if (name === "orderNumber") continue; // the number is supplied by the scan itself
    for (const b of bodies) {
      const text = (b.body || "") + (b.headers || "");
      // The enquiry form legitimately echoes nothing; any appearance of a sentinel is a leak.
      if (text.includes(value)) hits.push({ sentinel: name, url: b.url, status: b.status });
    }
  }
  fs.writeFileSync(process.env.OUT || "leak-bodies.json", JSON.stringify(bodies.map(b => ({ url: b.url, status: b.status, size: (b.body || "").length }))));
  console.log(JSON.stringify({ responses: bodies.length, hits }, null, 1));
})();
