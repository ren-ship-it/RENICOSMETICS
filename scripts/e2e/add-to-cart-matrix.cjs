// First-click Add to Cart investigation matrix (synthetic, loopback). Usage: node scripts/e2e/add-to-cart-matrix.cjs [baseUrl]
// For every condition: the FIRST click/tap is made as soon as the control is visible, then the persisted cart
// (localStorage reni_cart_v1), the drawer and what element actually received the pointer are recorded.
// Chromium only (desktop and touch-enabled phone emulation). This is NOT genuine iPhone Safari / Android Chrome evidence.
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || process.env.BASE_URL || 'http://127.0.0.1:3411';
const PRODUCT = '/products/neurovectrix-core';
const phone = { ...devices['iPhone 13'] }; delete phone.defaultBrowserType;
const results = [];

const cartLines = p => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('reni_cart_v1') || '{"items":[]}').items || []).filter(i => i.priceNum > 0).map(i => `${i.slug}x${i.quantity}`); } catch { return ['unreadable']; } });
const mainAdd = p => p.locator('[data-journey="add_to_cart"]').first();

async function probe(p, locator) {
  // Which element is on top at the centre of the control (overlays, cookie banner, sticky bars)?
  await locator.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
  const box = await locator.boundingBox();
  if (!box) return { box: null, topElement: 'not-rendered' };
  const scrollY = await p.evaluate(() => window.scrollY);
  const top = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); if (!e) return 'none';
    const o = e.closest('[data-customer-overlay]'); return o ? `overlay:${o.getAttribute('data-customer-overlay')}` : (e.closest('[data-journey="add_to_cart"]') ? 'add-button' : `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)}`); }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  return { box: { y: Math.round(box.y), docY: Math.round(box.y + scrollY), h: Math.round(box.height) }, topElement: top };
}

async function scenario(name, opts, run) {
  const b = await chromium.launch();
  const ctx = await b.newContext(opts.mobile ? phone : { viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message.slice(0, 120)));
  try {
    if (opts.setup) await opts.setup(p, ctx);
    const r = await run(p, ctx);
    results.push({ name, ...r, pageErrors: errors });
  } catch (e) { results.push({ name, error: e.message.slice(0, 200), pageErrors: errors }); }
  await b.close();
}

async function firstClickOnProduct(p, { tap, clickWhenVisible = true, waitBefore = 0 } = {}) {
  const t0 = Date.now();
  await p.goto(BASE + PRODUCT, { waitUntil: 'commit' });
  const btn = mainAdd(p);
  await btn.waitFor({ state: 'visible', timeout: 60000 });
  const visibleMs = Date.now() - t0;
  if (waitBefore) await p.waitForTimeout(waitBefore);
  const before = await probe(p, btn);
  if (clickWhenVisible) { if (tap) await btn.tap({ timeout: 5000 }); else await btn.click({ timeout: 5000 }); }
  await p.waitForTimeout(600);
  // The drawer is not mounted while closed; never wait on it (a 30 s wait triggers the exit-intent inactivity signal).
  const drawer = p.locator('[data-customer-overlay="cart"]');
  const drawerOpen = (await drawer.count()) ? await drawer.first().evaluate(e => getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0 && !e.hasAttribute('inert')) : false;
  await p.waitForTimeout(2500);
  const after = await probe(p, btn);
  return { visibleMs, before, layoutShiftPx: before.box && after.box ? after.box.docY - before.box.docY : null, cart: await cartLines(p), drawerOpen };
}

(async () => {
  await scenario('S01 desktop cold, healthy', {}, p => firstClickOnProduct(p));
  await scenario('S02 phone cold, healthy, tap', { mobile: true }, p => firstClickOnProduct(p, { tap: true }));
  await scenario('S03 phone, slow network (400kbps, 400ms RTT) + 4x CPU, tap at first visibility', { mobile: true, setup: async (p, ctx) => {
    const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50000, uploadThroughput: 50000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); } }, p => firstClickOnProduct(p, { tap: true }));
  await scenario('S04 phone, product data delayed 4s, tap during loading', { mobile: true, setup: p => p.route('**/api/trpc/products.listPublic*', async r => { await new Promise(x => setTimeout(x, 4000)); r.continue(); }) }, p => firstClickOnProduct(p, { tap: true }));
  await scenario('S05 phone, product data 500', { mobile: true, setup: p => p.route('**/api/trpc/products.listPublic*', r => r.fulfill({ status: 500, body: '{}' })) }, p => firstClickOnProduct(p, { tap: true }));
  await scenario('S06 phone, every API call 429', { mobile: true, setup: p => p.route('**/api/**', r => r.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"Too many requests."}' })) }, p => firstClickOnProduct(p, { tap: true }));
  await scenario('S07 phone, application bundle delayed 3s (late JS start)', { mobile: true, setup: p => p.route(/\/src\/main\.tsx|\/assets\/index-[^/]*\.js/, async r => { await new Promise(x => setTimeout(x, 3000)); r.continue(); }) }, p => firstClickOnProduct(p, { tap: true }));
  await scenario('S08 phone, network drops after load then add', { mobile: true }, async (p, ctx) => {
    const r = await firstClickOnProduct(p, { tap: true, clickWhenVisible: false });
    await ctx.setOffline(true); await mainAdd(p).tap(); await p.waitForTimeout(800); const cart = await cartLines(p); await ctx.setOffline(false);
    return { ...r, cart, note: 'add while offline' };
  });
  await scenario('S09 rapid duplicate taps (2 taps, 60ms apart)', { mobile: true }, async p => {
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' }); const btn = mainAdd(p);
    await btn.tap(); await p.waitForTimeout(60); await btn.tap({ force: true }).catch(e => null); await p.waitForTimeout(800);
    return { cart: await cartLines(p), note: 'second tap may land on the opened drawer backdrop' };
  });
  await scenario('S10 desktop double-click', {}, async p => {
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' }); await mainAdd(p).dblclick(); await p.waitForTimeout(800);
    return { cart: await cartLines(p) };
  });
  await scenario('S11 in-app navigation shop -> product -> add -> checkout', { mobile: true }, async p => {
    await p.goto(BASE + '/shop', { waitUntil: 'networkidle' });
    await p.locator(`a[href="${PRODUCT}"]`).first().click(); await mainAdd(p).waitFor({ state: 'visible' });
    const before = await probe(p, mainAdd(p)); await mainAdd(p).tap(); await p.waitForTimeout(600);
    const cart = await cartLines(p);
    await p.goto(BASE + '/checkout', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
    const checkoutText = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
    return { before, cart, checkoutShowsLine: /NEUROV[ÉE]CTRIX/i.test(checkoutText), checkoutShowsPrice: /295\.00/.test(checkoutText) };
  });
  await scenario('S12 drawer: add, close drawer, add again, reload', { mobile: true }, async p => {
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' }); await mainAdd(p).tap(); await p.waitForTimeout(600);
    const drawerText = (await p.locator('[data-customer-overlay="cart"]').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120);
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); await mainAdd(p).tap(); await p.waitForTimeout(600);
    const cartBeforeReload = await cartLines(p); await p.reload({ waitUntil: 'networkidle' });
    return { drawerText, cartBeforeReload, cartAfterReload: await cartLines(p) };
  });
  await scenario('S13 phone sticky bar add after scrolling past the main button', { mobile: true }, async p => {
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' });
    await p.getByRole('button', { name: /reject optional/i }).first().click().catch(() => {}); // consent answered first
    await p.mouse.wheel(0, 2500); await p.evaluate(() => window.scrollBy(0, 2500)); await p.waitForTimeout(800);
    const bar = p.locator('[data-customer-overlay="sticky-cart"] button:visible').first();
    const before = await probe(p, bar); await bar.tap(); await p.waitForTimeout(600);
    return { before, cart: await cartLines(p) };
  });
  await scenario('S14 shop quick view add', {}, async p => {
    await p.goto(BASE + '/shop', { waitUntil: 'networkidle' }); const card = p.locator('button[aria-label^="Quick view"]').first();
    await card.hover(); await card.click(); await p.waitForTimeout(500);
    const add = p.getByRole('dialog').getByRole('button', { name: /add to cart/i }).first();
    await add.click(); await p.waitForTimeout(600); return { cart: await cartLines(p) };
  });
  await scenario('S15 expired/garbage customer session cookie', { mobile: true, setup: (p, ctx) => ctx.addCookies([{ name: 'reni_customer_session', value: 'expired.invalid.token', url: BASE }]) }, p => firstClickOnProduct(p, { tap: true }));
  // First visit: the consent banner is open. A visitor who scrolls so the button sits in the thumb zone
  // (lower third of the screen) and taps it: which element receives the tap?
  const thumbZoneTap = async (p, answerConsent) => {
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' });
    if (answerConsent) { await p.getByRole('button', { name: /reject optional/i }).first().click(); await p.waitForTimeout(400); }
    const btn = mainAdd(p); const doc = await btn.evaluate(e => e.getBoundingClientRect().top + window.scrollY);
    await p.evaluate(y => window.scrollTo(0, y), doc - 500); await p.waitForTimeout(400);
    const box = await btn.boundingBox(); const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const top = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); const o = e?.closest('[data-customer-overlay]'); return o ? `overlay:${o.getAttribute('data-customer-overlay')}` : (e?.closest('[data-journey="add_to_cart"]') ? 'add-button' : e?.tagName); }, { x, y });
    await p.touchscreen.tap(x, y); await p.waitForTimeout(600);
    return { buttonScreenY: Math.round(box.y), tapLandedOn: top, cart: await cartLines(p) };
  };
  await scenario('S16 phone first visit, consent banner open, tap button in thumb zone', { mobile: true }, p => thumbZoneTap(p, false));
  await scenario('S17 phone, consent answered, tap button in thumb zone', { mobile: true }, p => thumbZoneTap(p, true));
  // Typical phone reading pattern: scroll past the button to read, scroll back up to it, tap it.
  const readThenTap = async (p, { answerConsent = true, exitIntentSeen = false, upStep = 150 } = {}) => {
    if (exitIntentSeen) await p.addInitScript(() => { try { for (const k of Object.keys(localStorage)) if (/exit/i.test(k)) localStorage.setItem(k, String(Date.now())); localStorage.setItem('reni_exit_intent_ts', String(Date.now())); } catch {} });
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' });
    if (answerConsent) { await p.getByRole('button', { name: /reject optional/i }).first().click().catch(() => {}); await p.waitForTimeout(300); }
    const btn = mainAdd(p); const doc = await btn.evaluate(e => e.getBoundingClientRect().top + window.scrollY);
    for (let y = 0; y <= doc + 600; y += 150) { await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(60); } // read down past the button
    await p.waitForTimeout(800);
    for (let y = doc + 600; y >= doc - 250; y -= upStep) { await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(60); } // back up to it
    await p.waitForTimeout(400);
    const box = await btn.boundingBox(); const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const top = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); const o = e?.closest('[data-customer-overlay]'); return o ? `overlay:${o.getAttribute('data-customer-overlay')}` : (e?.closest('[data-journey="add_to_cart"]') ? 'add-button' : e?.tagName); }, { x, y });
    await p.touchscreen.tap(x, y); await p.waitForTimeout(600);
    const firstTapCart = await cartLines(p);
    const exitIntentOpen = await p.locator('[data-customer-overlay="exit-intent"]').count();
    return { tapLandedOn: top, firstTapCart, exitIntentOpenAfterTap: exitIntentOpen > 0 };
  };
  await scenario('S18 phone first visit: read below the button, scroll back up, tap', { mobile: true }, p => readThenTap(p));
  await scenario('S19 phone, quick flick back up (300px between scroll events), first visit', { mobile: true }, p => readThenTap(p, { upStep: 300 }));
  await scenario('S20 phone, quick flick back up, exit-intent already shown this month', { mobile: true }, p => readThenTap(p, { upStep: 300, exitIntentSeen: true }));
  await scenario('S21 phone first visit, reads for 31 s without touching, then taps', { mobile: true }, async p => {
    await p.goto(BASE + PRODUCT, { waitUntil: 'networkidle' }); await p.getByRole('button', { name: /reject optional/i }).first().click().catch(() => {});
    const btn = mainAdd(p); await btn.scrollIntoViewIfNeeded(); await p.waitForTimeout(31000);
    const modalVisibleBeforeTap = await p.locator('[data-customer-overlay="exit-intent"]').count() > 0;
    const box = await btn.boundingBox(); await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(600);
    return { modalVisibleBeforeTap, firstTapCart: await cartLines(p), note: 'inactivity signal: the modal is already on screen before the tap (visible, not a hidden intercept)' };
  });
  for (const r of results) console.log(JSON.stringify(r));
})();
