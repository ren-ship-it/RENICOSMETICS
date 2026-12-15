import { chromium } from "@playwright/test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-admin-sidekick-fixture";
const results = [];
const contrastStates = [];
let fixtureMode = "normal";
let contextualRequests = 0;
let contentSaveCount = 0;
const contentDocument = {
  format: "reni-content-workspace-v1",
  surface: "home",
  resourceKey: "global",
  status: "draft",
  revision: 0,
  publishedRevision: null,
  updatedBy: "Fixture editor",
  updatedAt: "2026-09-24T00:00:00.000Z",
  payload: {
    title: "Homepage campaign",
    seoTitle: "Reni Cosmetics | Considered Cosmetic Skincare",
    seoDescription: "Fixture homepage description.",
    bodyHtml: "<p>Fixture formula slot.</p>",
    sections: [],
    hero: { eyebrow: "The serum edit", headline: "A more considered kind of care.", supportingText: "Targeted cosmetic skincare, considered airless packaging and a clear place in your daily routine.", ctaLabel: "Explore Core", ctaHref: "/products/neurovectrix-core", imageUrl: "/manus-storage/reni-three-serum-hero_c72cf8f3.webp", alt: "Three Reni airless cosmetic formulas" },
    evidence: [],
  },
};
const productContentDocument = {
  ...contentDocument,
  surface: "product",
  resourceKey: "neurovectrix-core",
  payload: {
    ...contentDocument.payload,
    title: "NEUROVÉCTRIX™ Core",
    product: {
      gallery: [{ url: "/manus-storage/reni-neurovectrix-core-airless-pump_ac5536bb.webp", alt: "Core airless pump", caption: "Primary product image" }],
      directions: ["Apply to clean, dry skin."],
      ingredients: "Aqua, Glycerin",
      faqs: [{ question: "Can I use this daily?", answer: "Follow the stated routine guidance." }],
      evidence: [],
    },
  },
};
const publishedProductSurface = {
  revision: 2,
  updatedAt: "2026-09-25T00:00:00.000Z",
  title: "NEUROVÉCTRIX™ Core",
  seoTitle: "Published fixture product title",
  seoDescription: "Published fixture product description.",
  bodyHtml: "<p>Published product editorial copy.</p>",
  sections: [],
  hero: { eyebrow: "Published fixture", headline: "Published formula context", supportingText: "Published product supporting text.", ctaLabel: null, ctaHref: null, imageUrl: null, alt: null },
  evidence: [],
  product: {
    gallery: [{ url: "/manus-storage/reni-neurovectrix-core-airless-pump_ac5536bb.webp", alt: "Published Core airless pump", caption: "Published gallery caption" }],
    directions: ["Published direction one.", "Published direction two."],
    ingredients: "Aqua, Glycerin, Betaine",
    faqs: [{ question: "Published product FAQ?", answer: "Published FAQ answer." }],
    evidence: [{ id: "fixture-beta-01", scope: "customer-beta", beforeImageUrl: "/manus-storage/reni-neurovectrix-core-airless-pump_ac5536bb.webp", afterImageUrl: "/manus-storage/reni-neurovectrix-core-airless-pump_ac5536bb.webp", beforeAlt: "Published before image", afterAlt: "Published after image", caption: "Published evidence caption.", source: "Fixture consented beta record", timeframe: "14 days" }],
  },
};

const allowedPages = [
  "/admin", "/admin/operations", "/admin/products", "/admin/orders", "/admin/customers",
  "/admin/messages", "/admin/copilot", "/admin/analytics", "/admin/intelligence", "/admin/content",
  "/admin/faq", "/admin/media", "/admin/returns", "/admin/settings", "/admin/team", "/admin/security",
  "/admin/launch", "/admin/campaigns", "/admin/reviews", "/admin/ai-proposals", "/admin/brand-context",
  "/admin/ai-settings", "/admin/subscriptions", "/admin/memberships", "/admin/gift-cards", "/admin/discounts",
  "/admin/waitlist", "/admin/batches", "/admin/merchandising", "/admin/price-history", "/admin/qa", "/admin/chat-logs",
];

const staff = {
  id: 9001,
  openId: "fixture:staff",
  name: "Fixture Operations Staff",
  email: "fixture.staff@example.test",
  role: "admin",
  staffRole: "operations_manager",
  allowedAdminPages: allowedPages,
};

const stats = {
  totalRevenue: 1830,
  totalOrders: 6,
  totalCustomers: 5,
  totalProducts: 4,
  pendingOrders: 2,
  lowStockCount: 1,
  unreadMessages: 1,
};
let deliveryConfiguration = {
  shipping: { domesticFeeCents: 995, internationalFeeCents: 1995, freeDomesticThresholdCents: 25000, thresholdInclusive: true, excludedCountries: [] },
  support: { dispatchBusinessDays: 1, dispatchPostcode: "3076", domesticTransitEstimate: "Estimated carrier transit: 2–6 business days.", internationalTransitEstimate: "Estimated carrier transit: up to 15 business days.", supportEmail: "hello@renicosmetics.com", supportResponseBusinessDays: 1, supportBusinessDaysLabel: "Monday–Friday", carrierLabel: "Australia Post / MyPost Business", expressStatus: "unconfigured", expressUnavailableMessage: "Express delivery is not currently available because a verified carrier quote connection has not been configured." },
  packaging: { boxLengthMm: 220, boxWidthMm: 160, boxHeightMm: 70, boxTareGrams: 129, capacityMinItems: 1, capacityMaxItems: 4, overCapacityHandling: "unavailable_quote", productWeights: [{ productSlug: "neurovectrix-core", grams: 75, status: "estimated" }] },
  gift: { enabled: true, productSlug: "gwp-hydration-booster-5ml", displayName: "Hydration Booster", sizeLabel: "5 mL", thresholdCents: 25000, quantityCap: 1, packedWeightGrams: 35, weightStatus: "estimated", stockHandling: "not_tracked" },
};

const products = [
  { id: 301, slug: "neurovectrix-core", name: "NEUROVÉCTRIX™ Core", price: "295.00", compareAtPrice: null, stockQty: 4, lowStockThreshold: 5, status: "live", available: true, image: "", phase: 1, tagline: "Expression-line appearance serum", description: "Fixture catalogue description.", format: "Airless serum", size: "15 mL", createdAt: "2026-09-24T00:00:00.000Z", updatedAt: "2026-09-24T00:00:00.000Z" },
  { id: 302, slug: "receptorlift", name: "RECEPTORLIFT™", price: "320.00", compareAtPrice: null, stockQty: 12, lowStockThreshold: 5, status: "live", available: true, image: "", phase: 1, tagline: "Firming cosmetic serum", description: "Fixture catalogue description.", format: "Airless serum", size: "30 mL", createdAt: "2026-09-24T00:00:00.000Z", updatedAt: "2026-09-24T00:00:00.000Z" },
];

const orders = [
  { id: 101, orderNumber: "RC-FIX-101", customerName: "Fixture Customer A", customerEmail: "fixture-a@example.test", status: "ready_to_pick", paymentStatus: "paid", total: "295.00", subtotal: "295.00", shipping: "0", createdAt: "2026-09-24T00:00:00.000Z", trackingNumber: null, items: [{ id: 1, productName: "NEUROVÉCTRIX™ Core", quantity: 1, unitPrice: "295.00", lineTotal: "295.00" }] },
  { id: 102, orderNumber: "RC-FIX-102", customerName: "Fixture Customer B", customerEmail: "fixture-b@example.test", status: "picking", paymentStatus: "paid", total: "320.00", subtotal: "320.00", shipping: "0", createdAt: "2026-09-23T00:00:00.000Z", trackingNumber: null, items: [{ id: 2, productName: "RECEPTORLIFT™", quantity: 1, unitPrice: "320.00", lineTotal: "320.00" }] },
];

const ok = json => ({ result: { data: { json } } });
const trpcError = message => ({ error: { json: { message, code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function requestInput(request) {
  try {
    const parsed = JSON.parse(request.postData() ?? "{}");
    const first = parsed.json ?? Object.values(parsed)[0];
    return first?.json ?? first ?? {};
  } catch { return {}; }
}

async function verify(label, action) {
  try {
    await action();
    results.push({ label, ok: true });
  } catch (error) {
    results.push({ label, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

function writeContrastMarkdown(states) {
  const measured = states.flatMap(state => state.measured.map(entry => ({ ...entry, route: state.route, state: state.state })));
  const failures = measured.filter(entry => !entry.passes);
  const unmeasured = states.flatMap(state => state.unmeasured.map(entry => ({ ...entry, route: state.route, state: state.state })));
  const rows = measured.sort((a, b) => a.ratio - b.ratio).slice(0, 50).map(entry => `| ${entry.route} | ${entry.state} | ${entry.text.replaceAll("|", "\\|")} | ${entry.foreground} | ${entry.background} | ${entry.ratio.toFixed(2)}:1 | ${entry.threshold.toFixed(2)}:1 | ${entry.passes ? "Pass" : "Fail"} |`).join("\n");
  const failRows = failures.map(entry => `| ${entry.route} | ${entry.state} | ${entry.text.replaceAll("|", "\\|")} | ${entry.foreground} | ${entry.background} | ${entry.ratio.toFixed(2)}:1 | ${entry.threshold.toFixed(2)}:1 |`).join("\n") || "| None | - | - | - | - | - | - |";
  const unmeasuredRows = unmeasured.map(entry => `| ${entry.route} | ${entry.state} | ${entry.reason} | ${entry.text.replaceAll("|", "\\|")} |`).join("\n") || "| None | - | - |";
  return `# Admin Contrast Audit\n\n**Method.** Playwright inspected computed foreground and composited ancestor backgrounds in deterministic authenticated fixture states. Normal text uses WCAG AA 4.50:1; large text uses 3.00:1. This report measures rendered CSS text, not source tokens or image/logo marks.\n\n## Summary\n\n| Metric | Result |\n|---|---:|\n| States audited | ${states.length} |\n| Measured visible text runs | ${measured.length} |\n| Passing runs | ${measured.length - failures.length} |\n| Failing runs | ${failures.length} |\n| Unmeasured cases | ${unmeasured.length} |\n\n## Failures\n\n| Route | State | Text | Foreground | Background | Ratio | Required |\n|---|---|---|---|---|---:|---:|\n${failRows}\n\n## Lowest measured ratios\n\n| Route | State | Text | Foreground | Background | Ratio | Required | Result |\n|---|---|---|---|---|---:|---:|---|\n${rows}\n\n## Unmeasured cases\n\n| Route | State | Reason | Text |\n|---|---|---|---|\n${unmeasuredRows}\n\n## Scope and limits\n\n- Audited: overview with contextual Sidekick, product list with Sidekick response, Orders with dialog, Content Workspace rich-text toolbar, AI Settings, Campaigns, full Sidekick generated response, command dialog, admin login, reset screen, and the dark mobile navigation drawer at desktop plus selected mobile states.\n- Image marks, icon-only controls, native select option menus, focus rings, disabled placeholders and text over images/gradients are reported as unmeasured because they do not provide a stable computed text/background pair in this audit.\n- Browser fixture data is synthetic and did not write production data, send customer communications, or invoke an AI provider.\n`;
}

async function auditContrast(page, route, state) {
  const report = await page.evaluate(() => {
    const parse = value => {
      const matched = value.match(/^rgba?\(([^)]+)\)$/);
      if (!matched) return null;
      const [r, g, b, alpha = "1"] = matched[1].split(",").map(part => part.trim());
      return { r: Number(r), g: Number(g), b: Number(b), a: Number(alpha) };
    };
    const composite = (foreground, background) => ({ r: foreground.r * foreground.a + background.r * (1 - foreground.a), g: foreground.g * foreground.a + background.g * (1 - foreground.a), b: foreground.b * foreground.a + background.b * (1 - foreground.a), a: 1 });
    const toHex = color => `#${[color.r, color.g, color.b].map(channel => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
    const channel = value => { const decimal = value / 255; return decimal <= 0.03928 ? decimal / 12.92 : ((decimal + 0.055) / 1.055) ** 2.4; };
    const luminance = color => 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
    const ratio = (a, b) => { const [light, dark] = [luminance(a), luminance(b)].sort((left, right) => right - left); return (light + 0.05) / (dark + 0.05); };
    const visible = element => { const box = element.getBoundingClientRect(); const style = getComputedStyle(element); return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0; };
    const backgroundFor = element => {
      const ancestors = [];
      for (let node = element; node; node = node.parentElement) ancestors.push(node);
      let background = { r: 255, g: 255, b: 255, a: 1 };
      let opacity = 1;
      let gradient = false;
      for (const node of ancestors.reverse()) {
        const style = getComputedStyle(node);
        opacity *= Number(style.opacity || "1");
        if (style.backgroundImage && style.backgroundImage !== "none") gradient = true;
        const candidate = parse(style.backgroundColor);
        if (candidate && candidate.a > 0) background = composite({ ...candidate, a: candidate.a * opacity }, background);
      }
      return { background, opacity, gradient };
    };
    const textNodes = Array.from(document.querySelectorAll("body *")).flatMap(element => {
      if (!visible(element)) return [];
      const directText = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent?.replace(/\s+/g, " ").trim() ?? "").filter(Boolean).join(" ");
      const fieldText = element.matches("input, textarea, [contenteditable='true']") ? (element.value || element.getAttribute("placeholder") || "") : "";
      const text = directText || fieldText;
      return !text || text.length > 150 ? [] : [{ element, text }];
    });
    const measured = [];
    const unmeasured = [];
    for (const { element, text } of textNodes) {
      const style = getComputedStyle(element);
      const foreground = parse(style.color);
      const { background, opacity, gradient } = backgroundFor(element);
      if (!foreground) { unmeasured.push({ text, reason: "non-RGB computed foreground" }); continue; }
      if (gradient) { unmeasured.push({ text, reason: "image or gradient background" }); continue; }
      const effectiveForeground = composite({ ...foreground, a: foreground.a * opacity }, background);
      const size = Number.parseFloat(style.fontSize);
      const weight = Number.parseInt(style.fontWeight, 10) || 400;
      const threshold = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
      const value = ratio(effectiveForeground, background);
      measured.push({
        text,
        foreground: toHex(effectiveForeground),
        background: toHex(background),
        ratio: value,
        threshold,
        passes: value >= threshold,
        trace: value >= threshold ? undefined : { tag: element.tagName, className: typeof element.className === "string" ? element.className : "" },
      });
    }
    return { measured, unmeasured };
  });
  contrastStates.push({ route, state, ...report });
}

function fixtureUser(restricted = false) {
  return restricted ? { ...staff, staffRole: "fulfilment", allowedAdminPages: ["/admin/orders"] } : staff;
}

async function installFixture(page, { restricted = false } = {}) {
  await page.route("**/api/trpc/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const procedure = decodeURIComponent(url.pathname.split("/api/trpc/")[1] ?? "").split(",")[0];
    let body = ok([]);

    if (procedure === "auth.me") body = ok(fixtureUser(restricted));
    else if (procedure === "admin.stats") body = fixtureMode === "stats-error"
      ? trpcError("Fixture stats unavailable")
      : ok(fixtureMode === "empty-priorities" ? { ...stats, pendingOrders: 0, lowStockCount: 0, unreadMessages: 0 } : stats);
    else if (procedure === "admin.revenueByDay") body = ok([
      { date: "2026-09-22", revenue: 0, orderCount: 0 },
      { date: "2026-09-23", revenue: 320, orderCount: 1 },
      { date: "2026-09-24", revenue: 295, orderCount: 1 },
    ]);
    else if (procedure === "admin.recentOrders") body = ok(orders);
    else if (procedure === "products.lowStock") body = ok([products[0]]);
    else if (procedure === "orders.list") body = ok(orders);
    else if (procedure === "orders.byId") body = ok(orders.find(order => order.id === 101) ?? orders[0]);
    else if (procedure === "orders.exportCsv") body = ok([]);
    else if (procedure === "products.list") body = ok(products);
    else if (procedure === "products.stockHistory") body = ok([]);
    else if (procedure === "siteSettings.adminList") body = ok([]);
    else if (procedure === "siteSettings.getAll") body = ok({});
    else if (procedure === "deliveryConfiguration.adminGet" || procedure === "deliveryConfiguration.publicConfig") body = ok(deliveryConfiguration);
    else if (procedure === "deliveryConfiguration.update") { deliveryConfiguration = requestInput(request); body = ok(deliveryConfiguration); }
    else if (procedure === "contentWorkspace.get") body = ok(decodeURIComponent(request.url()).includes("neurovectrix-core") ? productContentDocument : contentDocument);
    else if (procedure === "contentWorkspace.list") body = ok([{ surface: "home", resourceKey: "global", title: "Homepage campaign", status: contentDocument.status, revision: contentDocument.revision, publishedRevision: contentDocument.publishedRevision, updatedBy: contentDocument.updatedBy, updatedAt: contentDocument.updatedAt }]);
    else if (procedure === "contentWorkspace.revisions") body = ok(contentDocument.revision ? [{ revision: contentDocument.revision, status: contentDocument.status, title: contentDocument.payload.title, updatedBy: contentDocument.updatedBy, updatedAt: contentDocument.updatedAt }] : []);
    else if (procedure === "contentWorkspace.publicSurface") body = ok(decodeURIComponent(request.url()).includes("neurovectrix-core") ? publishedProductSurface : null);
    else if (procedure === "copilot.ask") body = ok({
      reply: "## Fixture evidence summary\n\n**Measured result:** sample order value is A$307.50.\n\n- Check fulfilment status before any record change.\n- Treat this as staff review guidance, not a customer-facing claim.",
      actionCards: [],
    });
    else if (procedure === "contentWorkspace.saveDraft") {
      const input = requestInput(request);
      if (!input.payload?.hero?.supportingText?.includes("Fixture caption edited in place")) throw new Error("Content fixture did not receive edited existing caption");
      contentSaveCount += 1;
      Object.assign(contentDocument, { revision: contentDocument.revision + 1, updatedAt: "2026-09-24T00:01:00.000Z", payload: input.payload });
      body = ok(contentDocument);
    }
    else if (procedure === "contentWorkspace.requestReview") { contentDocument.status = "review"; body = ok(contentDocument); }
    else if (procedure === "contextualSidekick.request") {
      contextualRequests += 1;
      if (fixtureMode === "provider-unavailable") {
        body = ok({
          state: "provider_unavailable",
          providerStatus: "not_configured",
          deterministic: { record: { limitation: "Fixture provider state only." }, evidence: [] },
          message: "AI generation is not configured. Deterministic checks remain available for staff review.",
        });
      } else if (fixtureMode === "slow-first" && contextualRequests === 1) {
        await sleep(600);
        body = ok({
          state: "ready",
          deterministic: { record: { limitation: "Old fixture record." }, evidence: [{ id: "orders", label: "Paid orders", value: "2", limitation: "Fixture" }] },
          interpretation: { headline: "STALE FIXTURE RESPONSE", explanation: "This must not render after a record change.", recommendedNextStep: "Do nothing.", evidenceIds: ["orders"], confidence: "limited" },
          message: "Sidekick interpretation. Review the cited deterministic evidence before acting.",
        });
      } else {
        body = ok({
          state: "ready",
          deterministic: { record: { limitation: "Fixture context excludes customer identity and address." }, evidence: [{ id: "orders", label: "Paid orders", value: "2", limitation: "Synthetic fixture evidence" }] },
          interpretation: { headline: "Review the selected work item", explanation: "The selected record is in the warehouse queue. This is an interpretation for staff review, not proof of a cause.", recommendedNextStep: "Confirm the status and line items before changing the fulfilment stage.", evidenceIds: ["orders"], confidence: "limited" },
          message: "Sidekick interpretation. Review the cited deterministic evidence before acting.",
        });
      }
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
}

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(120);
}

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await desktop.newPage();
  await installFixture(page);

  await verify("customer home loads independently of admin fixture", async () => {
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /a more considered kind of care/i }).waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-home.png"), fullPage: true });
  });

  await verify("authenticated overview shows persistent Sidekick and deterministic checks", async () => {
    await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /good things, in order/i }).waitFor();
    await page.getByLabel("Contextual Sidekick").getByText("Deterministic checks").waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-overview-sidekick.png"), fullPage: true });
    await auditContrast(page, "/admin", "overview with persistent Sidekick");
  });

  await verify("command search filters permitted pages and navigates", async () => {
    await page.getByRole("button", { name: "Search workspace" }).click();
    const search = page.getByLabel("Search workspace").last();
    await search.fill("Products");
    await auditContrast(page, "/admin", "command search dialog");
    await page.getByRole("link", { name: "Products" }).last().click();
    await page.waitForURL(/\/admin\/products$/);
    await page.getByRole("heading", { name: "Products" }).waitFor();
  });

  await verify("products screen selects a record and shows contextual evidence draft", async () => {
    await page.getByTitle("Edit product").first().click();
    await page.getByRole("dialog").getByText(/edit product/i).waitFor();
    await page.keyboard.press("Escape");
    await page.locator('[role="dialog"][data-state="open"]').waitFor({ state: "hidden" });
    const sidekick = page.getByLabel("Contextual Sidekick");
    await sidekick.getByRole("button", { name: /draft product task/i }).click();
    await sidekick.getByText("Draft for review").waitFor();
    await sidekick.getByText(/evidence: orders/i).waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-products-sidekick.png"), fullPage: true });
    await auditContrast(page, "/admin/products", "selected product with generated Sidekick draft");
    await page.getByRole("button", { name: /close/i }).first().click().catch(() => {});
  });

  await verify("content workspace loads an existing campaign slot and saves one caption in place", async () => {
    await page.goto(`${baseUrl}/admin/content`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /draft with control, then publish deliberately/i }).waitFor();
    await page.getByTestId("home-layout-draft-preview").getByTestId("atelier-hero").waitFor();
    const caption = page.getByLabel("Supporting text");
    await caption.fill("Fixture caption edited in place.");
    await page.getByRole("button", { name: /save draft/i }).click();
    await page.getByText("Draft r1").waitFor();
    if (contentSaveCount !== 1 || contentDocument.payload.hero.supportingText !== "Fixture caption edited in place.") throw new Error("Existing caption did not complete the fixture round trip");
    await page.screenshot({ path: resolve(outputDir, "desktop-content-workspace.png"), fullPage: true });
    await auditContrast(page, "/admin/content", "rich text editor and toolbar");
  });

  await verify("content workspace exposes product gallery, INCI, directions, FAQs and evidence review controls", async () => {
    await page.getByLabel("Content type").selectOption("product");
    await page.locator(".content-workspace-switcher label").nth(1).locator("select").selectOption("neurovectrix-core");
    await page.getByText(/product gallery, directions and inci/i).waitFor();
    await page.getByText(/before \/ after evidence review/i).waitFor();
    await page.getByLabel("Full INCI list").waitFor();
    await page.getByRole("button", { name: /add before \/ after record/i }).click();
    await page.getByText(/upload before/i).waitFor();
    await page.getByText(/upload after/i).waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-product-content-workspace.png"), fullPage: true });
  });

  await verify("published product content renders gallery, captions, formula fields, FAQs and reviewed evidence", async () => {
    await page.goto(`${baseUrl}/products/neurovectrix-core`, { waitUntil: "networkidle" });
    await page.getByAltText("Published Core airless pump").waitFor();
    await page.getByText("Published gallery caption").waitFor();
    await page.getByText("Published product supporting text.").waitFor();
    await page.getByText("Published evidence caption.").waitFor();
    await page.getByText("Source: Fixture consented beta record").waitFor();
    await page.getByRole("button", { name: /ingredient information/i }).click();
    await page.getByText("Aqua, Glycerin, Betaine").waitFor();
    await page.getByRole("button", { name: /directions for use/i }).click();
    await page.getByText("Published direction one.").first().waitFor();
    await page.getByText("Published product FAQ?").first().waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-published-product-content.png"), fullPage: true });
  });

  await verify("full Sidekick workspace renders generated evidence markdown", async () => {
    await page.goto(`${baseUrl}/admin/copilot`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /sidekick workspace/i }).waitFor();
    const question = page.getByPlaceholder(/ask about sales, conversion, customers, stock/i);
    await question.fill("Summarise current fulfilment work with evidence.");
    await page.getByRole("button", { name: "Send question to Sidekick" }).click();
    await page.getByText("Fixture evidence summary").waitFor();
    await page.getByText("Measured result:").waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-full-sidekick-markdown.png"), fullPage: true });
    await auditContrast(page, "/admin/copilot", "full Sidekick generated markdown");
  });

  await verify("orders filter persists in URL and selected context discards a late response", async () => {
    await page.goto(`${baseUrl}/admin/orders`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Orders" }).waitFor();
    await page.getByRole("button", { name: /ready to pick/i }).click();
    await page.waitForURL(/status=ready_to_pick/);
    fixtureMode = "slow-first";
    contextualRequests = 0;
    await page.getByText("RC-FIX-101").click();
    await page.getByRole("dialog").waitFor();
    await auditContrast(page, "/admin/orders", "order details dialog");
    await page.keyboard.press("Escape");
    await page.locator('[role="dialog"][data-state="open"]').waitFor({ state: "hidden" });
    const sidekick = page.getByLabel("Contextual Sidekick");
    await sidekick.getByRole("button", { name: /draft fulfilment checklist/i }).click();
    await page.getByText("RC-FIX-102").click();
    await page.keyboard.press("Escape");
    await page.locator('[role="dialog"][data-state="open"]').waitFor({ state: "hidden" });
    await page.waitForTimeout(750);
    if (await page.getByText("STALE FIXTURE RESPONSE").count()) throw new Error("Late Sidekick response rendered after a selected-record change");
    fixtureMode = "normal";
    await sidekick.getByRole("button", { name: /draft fulfilment checklist/i }).click();
    await sidekick.getByText("Draft for review").waitFor();
    await sidekick.getByText(/evidence: orders/i).waitFor();
    await page.screenshot({ path: resolve(outputDir, "desktop-orders-sidekick.png"), fullPage: true });
    await auditContrast(page, "/admin/orders?status=ready_to_pick", "orders with generated Sidekick draft");
  });

  await verify("AI-unavailable state preserves deterministic wording without claiming a request failure", async () => {
    fixtureMode = "provider-unavailable";
    await page.getByLabel("Contextual Sidekick").getByRole("button", { name: /draft fulfilment checklist/i }).click();
    await page.getByText("AI generation unavailable").waitFor();
    await page.getByText(/deterministic checks remain available/i).waitFor();
    fixtureMode = "normal";
  });

  await verify("stats error remains unavailable rather than becoming a zero count", async () => {
    fixtureMode = "stats-error";
    await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
    await page.getByText(/store totals could not be loaded/i).waitFor();
    await page.getByLabel("Contextual Sidekick").getByText("Data unavailable").waitFor();
    await page.getByLabel("Contextual Sidekick").getByText(/priorities are unavailable/i).waitFor();
    fixtureMode = "normal";
  });

  await verify("empty Sidekick state does not invent a pending priority", async () => {
    fixtureMode = "empty-priorities";
    await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
    await page.getByLabel("Contextual Sidekick").getByText(/no priority count is currently above zero/i).waitFor();
    fixtureMode = "normal";
  });

  await verify("AI settings and campaign form retain readable controls", async () => {
    await page.goto(`${baseUrl}/admin/ai-settings`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "AI Settings" }).waitFor();
    await auditContrast(page, "/admin/ai-settings", "AI settings controls");
    await page.goto(`${baseUrl}/admin/campaigns`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Campaigns" }).waitFor();
    await page.getByLabel("Subject line *").fill("Fixture campaign subject");
    await page.getByLabel("Headline *").fill("Fixture campaign headline");
    await page.getByLabel("Body *").fill("Fixture campaign body provides enough text for the form validation.");
    await auditContrast(page, "/admin/campaigns", "campaign compose form");
  });

  await verify("admin settings saves the canonical delivery configuration without provider credentials", async () => {
    await page.goto(`${baseUrl}/admin/settings`, { waitUntil: "networkidle" });
    await page.getByText("Shipping & Packaging").first().waitFor();
    const threshold = page.getByLabel("Free Australian shipping threshold (A$)");
    await threshold.fill("251.00");
    await page.getByText(/no verified carrier quote integration is configured/i).waitFor();
    if (await page.getByLabel("Express status").count()) throw new Error("Express status must not be user-enabled without a verified quote integration");
    await page.locator(".admin-delivery-save").click();
    await page.getByText(/delivery settings published/i).waitFor();
    if (deliveryConfiguration.shipping.freeDomesticThresholdCents !== 25_100) throw new Error("Delivery settings mutation did not preserve the configured threshold");
    await page.screenshot({ path: resolve(outputDir, "desktop-delivery-settings.png"), fullPage: true });
    await auditContrast(page, "/admin/settings", "delivery configuration controls");
  });

  await verify("all permitted admin destinations render without a route error and receive a computed contrast sweep", async () => {
    for (const route of allowedPages) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(120);
      const body = await page.locator("body").innerText();
      if (/page not found|this route could not be found/i.test(body)) throw new Error(`Permitted admin route did not render: ${route}`);
      await auditContrast(page, route, "permitted-route sweep");
    }
  });

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mobilePage = await mobile.newPage();
  await installFixture(mobilePage);
  await verify("mobile home screenshot renders responsive storefront", async () => {
    await mobilePage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await mobilePage.getByRole("heading", { name: /a more considered kind of care/i }).waitFor();
    await mobilePage.screenshot({ path: resolve(outputDir, "mobile-home.png"), fullPage: true });
  });
  await verify("mobile overview retains Sidekick", async () => {
    await mobilePage.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
    await mobilePage.getByLabel("Contextual Sidekick").waitFor();
    await mobilePage.screenshot({ path: resolve(outputDir, "mobile-overview-sidekick.png"), fullPage: true });
  });
  await verify("mobile navigation uses the dark workspace surface with readable labels", async () => {
    await mobilePage.getByRole("button", { name: "Open navigation" }).click();
    const drawer = mobilePage.locator(".admin-mobile-dialog");
    await drawer.waitFor({ state: "visible" });
    const styles = await mobilePage.evaluate(() => {
      const inspect = selector => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, color: style.color, filter: style.filter, opacity: style.opacity };
      };
      return {
        drawer: inspect(".admin-mobile-dialog"),
        inactiveLink: inspect(".admin-mobile-dialog .admin-nav-item:not([aria-current='page'])"),
        sectionLabel: inspect(".admin-mobile-dialog .admin-navigation summary"),
        wordmark: inspect(".admin-mobile-dialog .admin-brand .atelier-wordmark"),
      };
    });
    if (styles.drawer?.background !== "rgb(32, 36, 43)") throw new Error(`Mobile drawer used an incorrect surface: ${styles.drawer?.background}`);
    if (styles.inactiveLink?.color !== "rgb(217, 225, 236)") throw new Error(`Mobile drawer link was not readable: ${styles.inactiveLink?.color}`);
    if (styles.sectionLabel?.color !== "rgb(169, 182, 200)") throw new Error(`Mobile drawer label was not readable: ${styles.sectionLabel?.color}`);
    if (styles.wordmark?.color !== "rgb(243, 245, 242)") throw new Error(`Mobile drawer did not use the approved light wordmark: ${JSON.stringify(styles.wordmark)}`);
    await auditContrast(mobilePage, "/admin", "mobile dark navigation drawer");
    await mobilePage.screenshot({ path: resolve(outputDir, "mobile-admin-drawer.png"), fullPage: true });
    await mobilePage.getByRole("button", { name: "Close navigation" }).click();
    await drawer.waitFor({ state: "hidden" });
  });
  await verify("mobile orders retains selected Sidekick context", async () => {
    await mobilePage.goto(`${baseUrl}/admin/orders`, { waitUntil: "networkidle" });
    await mobilePage.getByText("RC-FIX-101").click();
    const orderDialog = mobilePage.getByRole("dialog");
    await orderDialog.getByRole("button", { name: /close/i }).click().catch(async () => { await mobilePage.keyboard.press("Escape"); });
    await mobilePage.locator('[role="dialog"][data-state="open"]').waitFor({ state: "hidden" });
    await mobilePage.getByLabel("Contextual Sidekick").getByRole("button", { name: /draft fulfilment checklist/i }).waitFor();
    await mobilePage.screenshot({ path: resolve(outputDir, "mobile-orders-sidekick.png"), fullPage: true });
  });
  await verify("mobile products retains persistent Sidekick", async () => {
    await mobilePage.goto(`${baseUrl}/admin/products`, { waitUntil: "networkidle" });
    await mobilePage.getByLabel("Contextual Sidekick").waitFor();
    const dimensions = await mobilePage.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      offenders: Array.from(document.querySelectorAll("body *"))
        .map(node => ({ tag: node.tagName, className: node.className, right: Math.ceil(node.getBoundingClientRect().right) }))
        .filter(node => node.right > window.innerWidth + 1)
        .slice(0, 10),
    }));
    if (Math.max(dimensions.documentWidth, dimensions.bodyWidth) > dimensions.viewport + 1) throw new Error(`Mobile products overflowed to ${Math.max(dimensions.documentWidth, dimensions.bodyWidth)}px from a ${dimensions.viewport}px viewport`);
    await mobilePage.screenshot({ path: resolve(outputDir, "mobile-products-sidekick.png"), fullPage: true });
  });
  await verify("mobile content workspace keeps editable controls in bounds", async () => {
    await mobilePage.goto(`${baseUrl}/admin/content`, { waitUntil: "networkidle" });
    await mobilePage.getByRole("heading", { name: /draft with control, then publish deliberately/i }).waitFor();
    const dimensions = await mobilePage.evaluate(() => ({ viewport: window.innerWidth, width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) }));
    if (dimensions.width > dimensions.viewport + 1) throw new Error(`Mobile content workspace overflowed to ${dimensions.width}px from ${dimensions.viewport}px viewport`);
    await mobilePage.screenshot({ path: resolve(outputDir, "mobile-content-workspace.png"), fullPage: true });
  });
  await mobile.close();

  const restricted = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const restrictedPage = await restricted.newPage();
  await installFixture(restrictedPage, { restricted: true });
  await verify("restricted staff cannot invoke or navigate to Sidekick AI", async () => {
    await restrictedPage.goto(`${baseUrl}/admin/orders`, { waitUntil: "networkidle" });
    const panel = restrictedPage.getByLabel("Contextual Sidekick");
    await panel.getByText(/AI assistance is not available for this staff role/i).waitFor();
    if (await panel.getByText(/open full sidekick workspace/i).count()) throw new Error("Restricted panel exposed Sidekick navigation");
  });
  await restricted.close();
  await desktop.close();
  const publicContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const publicPage = await publicContext.newPage();
  await verify("admin login and reset screens retain readable contrast", async () => {
    await publicPage.goto(`${baseUrl}/admin/login`, { waitUntil: "networkidle" });
    await publicPage.getByRole("heading", { name: /welcome back/i }).waitFor();
    await auditContrast(publicPage, "/admin/login", "login screen");
    await publicPage.goto(`${baseUrl}/admin/reset-password`, { waitUntil: "networkidle" });
    await publicPage.getByRole("heading", { name: /choose a new password/i }).waitFor();
    await auditContrast(publicPage, "/admin/reset-password", "reset screen without token");
  });
  await publicContext.close();
} finally {
  await browser.close();
}

if (process.env.CONTRAST_REPORT === "1") {
  await writeFile(resolve(outputDir, "admin-contrast-report.md"), writeContrastMarkdown(contrastStates));
}

console.log(JSON.stringify({
  baseUrl,
  fixtureOnly: true,
  databaseWrites: 0,
  authSubmissions: 0,
  providerRequests: 0,
  screenshots: outputDir,
  contrastReport: process.env.CONTRAST_REPORT === "1" ? resolve(outputDir, "admin-contrast-report.md") : null,
  passed: results.filter(result => result.ok).length,
  total: results.length,
  results,
}, null, 2));
if (results.some(result => !result.ok)) process.exit(1);
