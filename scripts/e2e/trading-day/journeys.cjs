/* 100 synthetic customer journeys against the production build on the isolated simulation DB (reni_sim).
 * Payment goes to a loopback Stripe stub (fake-stripe.cjs); webhooks are signed with a synthetic secret.
 * Evidence kind: browser automation (Chromium, desktop and iPhone-13 emulation). Not real-device evidence.
 * Usage: node journeys.cjs [giftCodesJson]  -> writes journeys-result.json */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:3431', STUB = 'http://127.0.0.1:12111';
if (!/^http:\/\/127\.0\.0\.1:/.test(BASE)) throw new Error('loopback only');
const GIFT = JSON.parse(fs.existsSync(process.argv[2] || '') ? fs.readFileSync(process.argv[2], 'utf8') : '[]');
const PRICES = { 'neurovectrix-core': 295, receptorlift: 320, stressdefense: 310, dermashield: 265 };
const SLUGS = Object.keys(PRICES);
const phone = { ...devices['iPhone 13'] }; delete phone.defaultBrowserType;
let seed = 20261216; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = a => a[Math.floor(rnd() * a.length)];
const money = n => Math.round(n * 100) / 100;

function expected(lines, country, giftCard = 0) {
  const merch = lines.reduce((s, l) => s + PRICES[l.slug] * l.qty, 0);
  const q = Object.fromEntries(lines.map(l => [l.slug, l.qty]));
  const bundle = SLUGS.every(s => q[s] === 1) && lines.length === 4 ? 90 : 0;
  const disc = merch - bundle;
  const ship = country === 'AU' ? (disc >= 250 ? 0 : 9.95) : 19.95;
  const before = money(disc + ship);
  const gc = Math.min(giftCard, before);
  const paidUnits = lines.reduce((s, l) => s + l.qty, 0), gift = disc >= 250;
  // SD is outside the Australia Post Standard Parcel allowlist (documented in shared/shippingPolicy.ts); >4 parcel items needs a packing assessment.
  const expectBlock = paidUnits + (gift ? 1 : 0) > 4 ? 'packing' : country === 'SD' ? 'destination' : null;
  return { merch, bundle, ship, giftCard: gc, total: money(before - gc), paidUnits, gift, expectBlock };
}

// ---- journey plan (100) ----
const plan = [];
const add = (type, n, mk) => { for (let i = 0; i < n; i++) plan.push({ type, ...mk(i) }); };
const dev = () => (rnd() < 0.5 ? 'phone' : 'desktop');
add('BROWSE', 10, () => ({ device: dev(), entry: pick(['/', '/shop', '/science', '/the-protocol', '/faq', '/about']), slug: pick(SLUGS) }));
add('ABANDON_CART', 12, () => ({ device: dev(), lines: [{ slug: pick(SLUGS), qty: 1 + Math.floor(rnd() * 2) }], removeAfter: rnd() < 0.5 }));
add('BUY_SINGLE', 14, () => ({ device: 'desktop', country: 'AU', lines: [{ slug: pick(SLUGS), qty: 1 }] }));
add('BUY_SINGLE', 14, () => ({ device: 'phone', country: 'AU', lines: [{ slug: pick(SLUGS), qty: 1 }] }));
add('BUY_MULTI', 10, () => { const s = [...SLUGS].sort(() => rnd() - 0.5).slice(0, 2 + Math.floor(rnd() * 2)); return { device: dev(), country: 'AU', lines: s.map(slug => ({ slug, qty: 1 })) }; });
add('BUY_PROTOCOL_SET', 4, () => ({ device: dev(), country: 'AU', lines: SLUGS.map(slug => ({ slug, qty: 1 })) }));
add('OVER_CAPACITY', 3, () => ({ device: dev(), country: 'AU', lines: [{ slug: pick(SLUGS), qty: 3 }, { slug: 'dermashield', qty: 2 }].filter((l, i, a) => a.findIndex(x => x.slug === l.slug) === i) }));
const INTL = ['NZ', 'US', 'GB', 'SG', 'CA', 'JP', 'DE', 'HK', 'SD', 'FR'];
add('BUY_INTERNATIONAL', 10, i => ({ device: dev(), country: INTL[i], lines: [{ slug: pick(SLUGS), qty: 1 }] }));
add('CANCEL_THEN_PAY', 5, () => ({ device: dev(), country: 'AU', lines: [{ slug: pick(SLUGS), qty: 1 }] }));
add('ABANDON_AT_PROVIDER', 4, () => ({ device: dev(), country: 'AU', lines: [{ slug: pick(SLUGS), qty: 1 }] }));
add('DOUBLE_SUBMIT', 2, () => ({ device: 'desktop', country: 'AU', lines: [{ slug: pick(SLUGS), qty: 1 }] }));
add('GIFT_CARD', Math.min(2, GIFT.length), i => ({ device: dev(), country: 'AU', lines: [{ slug: 'dermashield', qty: 1 }], giftCode: GIFT[i].code, giftValue: GIFT[i].value }));
add('ENQUIRY', 4, () => ({ device: dev() }));
while (plan.length < 94) plan.push({ type: 'BROWSE', device: dev(), entry: '/shop', slug: pick(SLUGS) });
add('TRACK_ORDER', 6, i => ({ device: dev(), wrongEmail: i % 2 === 1 }));

const ADDR = {
  AU: { address: '1 Synthetic St', suburb: 'Melbourne', postcode: '3000', state: 'VIC' },
  NZ: { address: '2 Example Rd', suburb: 'Auckland', postcode: '1010', state: 'Auckland' },
  US: { address: '3 Sample Ave', suburb: 'Portland', postcode: '97201', state: 'OR' },
  GB: { address: '4 Test Lane', suburb: 'London', postcode: 'SW1A 1AA', state: 'London' },
  SG: { address: '5 Demo Street', suburb: 'Singapore', postcode: '049315', state: 'Singapore' },
  CA: { address: '6 Mock Blvd', suburb: 'Toronto', postcode: 'M5H 2N2', state: 'ON' },
  JP: { address: '7 Fixture Dori', suburb: 'Tokyo', postcode: '100-0001', state: 'Tokyo' },
  DE: { address: '8 Probe Str', suburb: 'Berlin', postcode: '10115', state: 'Berlin' },
  HK: { address: '9 Trial Road', suburb: 'Central', postcode: '000000', state: 'Hong Kong Island' },
  SD: { address: '10 Placeholder St', suburb: 'Khartoum', postcode: '11111', state: 'Khartoum' },
  FR: { address: '11 Rue Exemple', suburb: 'Paris', postcode: '75001', state: 'Ile-de-France' },
};

const results = []; const paidOrders = [];
const cartOf = p => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('reni_cart_v1') || '{"items":[]}').items || []).map(i => ({ slug: i.slug, qty: i.quantity, price: i.priceNum })); } catch { return null; } });

async function consent(p, choice) {
  const banner = p.locator('[data-customer-overlay="consent"]');
  if (await banner.count() && await banner.first().isVisible().catch(() => false)) {
    const btns = banner.locator('button'); const n = await btns.count();
    if (n >= 2) await btns.nth(choice === 'accept' ? n - 1 : n - 2).click({ timeout: 5000 }).catch(() => {});
  }
}
async function press(p, loc, device) { if (device === 'phone') await loc.tap({ timeout: 15000 }); else await loc.click({ timeout: 15000 }); }
async function addLines(p, j) {
  for (const l of j.lines) {
    await p.goto(BASE + '/products/' + l.slug, { waitUntil: 'domcontentloaded' });
    const btn = p.locator('[data-journey="add_to_cart"]').first(); await btn.waitFor({ state: 'visible', timeout: 30000 });
    await consent(p, j.consent);
    for (let k = 0; k < l.qty; k++) { await press(p, btn, j.device); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(250); }
  }
  return cartOf(p);
}
async function fillDetails(p, j, email) {
  await p.goto(BASE + '/checkout', { waitUntil: 'domcontentloaded' });
  const f = p.locator('form[data-journey="checkout_details"]'); await f.waitFor({ timeout: 30000 });
  await consent(p, j.consent);
  const a = ADDR[j.country];
  if (j.country !== 'AU') await f.locator('select[name=country]').selectOption(j.country);
  await f.locator('[name=email]').fill(email);
  await f.locator('[name=firstName]').fill('Sim'); await f.locator('[name=lastName]').fill('Shopper ' + j.id);
  await f.locator(j.country === 'AU' ? 'input[autocomplete=street-address]' : 'input[name=address]').fill(a.address);
  await f.locator('[name=suburb]').fill(a.suburb); await f.locator('[name=postcode]').fill(a.postcode);
  if (j.country === 'AU') await f.locator('select[name=state]').selectOption(a.state); else await f.locator('input[name=state]').fill(a.state);
  await p.locator('#tosAccepted').check();
  const submit = f.locator('button[type=submit]');
  await p.waitForTimeout(300);
  if (await submit.isDisabled()) { const notice = p.locator('[data-checkout-packing-limit], form[data-journey="checkout_details"] aside[role=alert]'); return { blocked: (await notice.count()) ? (await notice.first().innerText()).replace(/\s+/g, ' ') : 'Continue disabled without a visible reason' }; }
  await press(p, submit, j.device);
  const review = p.locator('form[data-journey="checkout_review"]');
  const ok = await review.waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  if (!ok) return { blocked: ((await p.locator('main').innerText()).match(/[^\n]*(unavailable|cannot|exceed|parcel|error|required)[^\n]*/i) || ['review not reached'])[0] };
  return { review };
}
async function placeOrder(p, j, review, { dbl = false } = {}) {
  const btn = review.locator('button[type=submit]');
  const shown = (await btn.innerText()).match(/\$([\d,]+\.\d\d)/); const displayed = shown ? Number(shown[1].replace(/,/g, '')) : null;
  if (dbl) await btn.dblclick(); else await press(p, btn, j.device);
  const went = await Promise.race([p.waitForURL(/12111\/pay\//, { timeout: 15000 }).then(() => true).catch(() => false), p.locator('[data-sonner-toast][data-type="error"]').first().waitFor({ timeout: 15000 }).then(() => false).catch(() => false)]);
  if (!went) { const toast = await p.locator('[data-sonner-toast][data-type="error"]').allInnerTexts().catch(() => []); const inline = ((await p.locator('main').innerText()).match(/[^\n]*(parcel|packing|unavailable|cannot)[^\n]*/i) || [])[0]; return { displayed, blockedAtPayment: toast.join(' / ') || inline || 'no navigation, no message' }; }
  const providerAmount = Number((await p.locator('[data-amount]').innerText()).split(' ')[0]);
  return { displayed, providerAmount, session: p.url().split('/pay/')[1] };
}
async function pay(p) {
  await p.click('#pay'); await p.waitForURL(/order-confirmation/, { timeout: 20000 });
  const main = p.locator('main'); await main.getByText(/Order reference/i).waitFor({ timeout: 20000 });
  return ((await main.innerText()).match(/Order reference:\s*(RC-[\w-]+)/) || [])[1] || null;
}

async function run(j) {
  const t0 = Date.now(); const r = { id: j.id, type: j.type, device: j.device, country: j.country, lines: j.lines, checks: [], errors: [] };
  const check = (name, ok, detail) => r.checks.push({ name, ok: !!ok, ...(detail !== undefined ? { detail } : {}) });
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...(j.device === 'phone' ? phone : { viewport: { width: 1280, height: 900 } }), extraHTTPHeaders: { 'x-forwarded-for': j.ip } });
  await ctx.route('**/*', r2 => (/^(http:\/\/127\.0\.0\.1:(3431|12111)|data:|blob:)/.test(r2.request().url()) ? r2.continue() : r2.abort()));
  const p = await ctx.newPage(); p.on('pageerror', e => r.errors.push(e.message.slice(0, 160)));
  const email = `journey${String(j.id).padStart(3, '0')}@sim.example.test`;
  try {
    if (j.type === 'BROWSE') {
      await p.goto(BASE + j.entry, { waitUntil: 'domcontentloaded' }); await consent(p, j.consent);
      check('entry page renders main', await p.locator('main').first().waitFor({ timeout: 20000 }).then(() => true).catch(() => false));
      await p.goto(BASE + '/products/' + j.slug, { waitUntil: 'domcontentloaded' });
      const btn = p.locator('[data-journey="add_to_cart"]').first(); await btn.waitFor({ timeout: 30000 });
      const txt = await p.locator('main').innerText();
      check('product price shown matches catalogue', txt.includes('$' + PRICES[j.slug] + '.00') || txt.includes('$' + PRICES[j.slug]), PRICES[j.slug]);
      check('no prohibited claim wording on page', !/(clinically proven|cures|botox|without injection|TGA approved|fat loss)/i.test(txt));
    } else if (j.type === 'ABANDON_CART') {
      const cart = await addLines(p, j);
      check('cart holds the added lines', JSON.stringify(cart.filter(c => c.price > 0).map(c => [c.slug, c.qty])) === JSON.stringify(j.lines.map(l => [l.slug, l.qty])), cart);
      if (j.removeAfter) {
        await p.goto(BASE + '/cart', { waitUntil: 'domcontentloaded' });
        const rm = p.getByRole('button', { name: 'Remove item' }).first(); await rm.waitFor({ timeout: 20000 }); await press(p, rm, j.device); await p.waitForTimeout(800);
        const after = (await cartOf(p)).filter(c => c.price > 0);
        check('remove empties the paid cart', after.length === 0, after);
      }
    } else if (j.type === 'ENQUIRY') {
      await p.goto(BASE + '/contact', { waitUntil: 'domcontentloaded' }); await consent(p, j.consent);
      await p.fill('#contact-name', 'Sim Enquirer ' + j.id); await p.fill('#contact-email', email); await p.fill('textarea', 'Synthetic journey enquiry ' + j.id + ' about shipping times.');
      await press(p, p.getByRole('button', { name: /send/i }).last(), j.device);
      const ok = await p.locator('[data-enquiry-success]').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
      check('enquiry acknowledged on screen with a reference', ok && /RC-ENQ-\d{6}/.test(await p.locator('[data-enquiry-success]').innerText()));
      r.email = email;
    } else if (j.type === 'TRACK_ORDER') {
      const o = paidOrders[j.id % paidOrders.length];
      await p.goto(BASE + '/track-order', { waitUntil: 'domcontentloaded' }); await consent(p, j.consent);
      await p.getByPlaceholder('RC-1234567890-ABCD').fill(o.orderNumber); await p.getByPlaceholder('your@email.com').fill(j.wrongEmail ? 'someone.else@sim.example.test' : o.email);
      await press(p, p.locator('main button[type=submit]').first(), j.device); await p.waitForTimeout(2500);
      const txt = await p.locator('main').innerText();
      const showsOrder = txt.includes(o.orderNumber) && /processing|shipped|placed|paid|preparing/i.test(txt);
      if (j.wrongEmail) check('wrong email reveals nothing about the order', !showsOrder && !txt.includes('Sim Shopper'));
      else check('correct email shows order status', showsOrder);
      r.trackedOrder = o.orderNumber;
    } else {
      // purchase family
      const exp = expected(j.lines, j.country, j.giftValue || 0); r.expected = exp;
      const cart = await addLines(p, j);
      const paid = cart.filter(c => c.price > 0);
      check('cart lines match what was added', JSON.stringify(paid.map(c => [c.slug, c.qty]).sort()) === JSON.stringify(j.lines.map(l => [l.slug, l.qty]).sort()), paid);
      const d = await fillDetails(p, j, email);
      if (d.blocked) {
        r.outcome = 'blocked_before_payment'; r.blockedReason = d.blocked;
        check('blocked only where expected (parcel limit or unsupported destination)', !!exp.expectBlock, d.blocked);
        check('customer told why before entering payment', exp.expectBlock === 'packing' ? /packing assessment/i.test(d.blocked) : /unavailable for this destination/i.test(d.blocked), d.blocked);
      }
      else {
        if (j.giftCode) {
          await d.review.getByPlaceholder('Enter gift card code').fill(j.giftCode);
          await press(p, d.review.getByRole('button', { name: /apply/i }), j.device);
          await d.review.getByText(/applied/i).waitFor({ timeout: 10000 }).catch(() => {});
        }
        check('checkout not blocked when no block is expected', !exp.expectBlock, exp.expectBlock);
        const po = await placeOrder(p, j, d.review, { dbl: j.type === 'DOUBLE_SUBMIT' });
        Object.assign(r, po);
        if (po.blockedAtPayment) {
          r.outcome = 'blocked_at_place_order';
          check('review total equals independent expectation', Math.abs(po.displayed - exp.total) < 0.005, { displayed: po.displayed, expected: exp.total });
          check('customer told why (packing assessment message shown)', /parcel|packing/i.test(po.blockedAtPayment), po.blockedAtPayment);
          check('blocked only where expected (more than 4 items incl. sample)', exp.paidUnits + (exp.gift ? 1 : 0) > 4, exp.paidUnits);
          throw Object.assign(new Error('blocked'), { expectedBlock: true });
        }
        check('review total equals independent expectation', Math.abs(po.displayed - exp.total) < 0.005, { displayed: po.displayed, expected: exp.total });
        check('provider charge equals review total', Math.abs(po.providerAmount - po.displayed) < 0.005, po.providerAmount);
        if (j.type === 'ABANDON_AT_PROVIDER') {
          const res = await (await fetch(`${STUB}/control/expire/${po.session}`, { method: 'POST' })).json();
          check('expiry webhook accepted', res.status === 200, res.status); r.outcome = 'expired_no_order';
        } else {
          if (j.type === 'CANCEL_THEN_PAY') {
            await p.click('#cancel'); await p.waitForURL(/\/checkout/, { timeout: 15000 });
            const again = await fillDetails(p, j, email);
            if (again.blocked) { check('retry after cancel reaches review', false, again.blocked); throw new Error('retry blocked'); }
            const po2 = await placeOrder(p, j, again.review);
            check('retry reuses the same provider session (no second reservation)', po2.session === po.session, { first: po.session, second: po2.session });
            r.session = po2.session;
          }
          const orderNumber = await pay(p); r.orderNumber = orderNumber; r.outcome = 'paid';
          check('confirmation shows an order reference', !!orderNumber, orderNumber);
          const cartAfter = (await cartOf(p)).filter(c => c.price > 0);
          check('cart cleared after confirmed payment', cartAfter.length === 0, cartAfter);
          if (orderNumber) paidOrders.push({ orderNumber, email, total: exp.total });
        }
      }
    }
  } catch (e) { if (e.expectedBlock) { /* recorded above */ } else r.errors.push('JOURNEY: ' + e.message.split('\n')[0].slice(0, 200)); if (!e.expectedBlock) check('journey completed without harness error', false, e.message.split('\n')[0].slice(0, 160)); }
  r.ms = Date.now() - t0; r.pass = r.checks.length > 0 && r.checks.every(c => c.ok);
  await b.close(); return r;
}

(async () => {
  plan.forEach((j, i) => { j.id = i + 1; j.ip = `10.77.${Math.floor(i / 200)}.${(i % 200) + 1}`; j.consent = rnd() < 0.5 ? 'accept' : 'reject'; });
  if (process.env.ONLY) { const want = process.env.ONLY.split(','); const keep = []; for (const t of want) { const j = plan.find(x => x.type === t && !keep.includes(x)); if (j) keep.push(j); } plan.splice(0, plan.length, ...keep); }
  const CONC = Number(process.env.CONC || 4);
  const purchase = plan.filter(j => j.type !== 'TRACK_ORDER'), track = plan.filter(j => j.type === 'TRACK_ORDER');
  for (const batch of [purchase, track]) {
    let next = 0;
    await Promise.all(Array.from({ length: CONC }, async () => { while (next < batch.length) { const j = batch[next++]; const r = await run(j); results.push(r); process.stdout.write(`${r.pass ? 'PASS' : 'FAIL'} #${r.id} ${r.type} ${r.device}${r.country ? ' ' + r.country : ''} ${r.ms}ms${r.pass ? '' : ' :: ' + JSON.stringify(r.checks.filter(c => !c.ok)).slice(0, 300) + ' ' + r.errors.join(' | ').slice(0, 200)}\n`); } }));
  }
  results.sort((a, b) => a.id - b.id);
  fs.writeFileSync(__dirname + '/out/journeys-result.json', JSON.stringify(results, null, 1));
  const by = {}; for (const r of results) { by[r.type] = by[r.type] || { n: 0, pass: 0 }; by[r.type].n++; if (r.pass) by[r.type].pass++; }
  console.log(JSON.stringify({ total: results.length, pass: results.filter(r => r.pass).length, byType: by }, null, 1));
})();
