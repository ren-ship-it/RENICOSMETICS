/* Real-browser regression: catalogue state contract on the product page.
 * Requires the app running against an ISOLATED synthetic database (BASE_URL, default http://127.0.0.1:3411)
 * with a product slug E2E_DB_ONLY_SLUG present only in the database. All non-local requests are aborted. */
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3411';
const DB_ONLY = process.env.E2E_DB_ONLY_SLUG || 'zz-db-only-slug';
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE)) throw new Error('Refusing non-local BASE_URL');
const results = []; const check = (name, ok, extra) => { results.push({ name, ok, ...extra }); };

async function page(mode) {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  let failList = mode === 'fail-then-ok';
  await p.route('**/*', r => {
    const u = r.request().url();
    if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) return r.abort();
    if (/products\.listPublic/.test(u)) {
      // tRPC batches procedures into one URL: patch only the listPublic entry.
      const names = decodeURIComponent(new URL(u).pathname.split('/api/trpc/')[1] || '').split(',');
      const idx = names.indexOf('products.listPublic');
      const outage = mode === 'fail' || (mode === 'fail-then-ok' && failList);
      if (outage || mode === 'empty') {
        const err = { error: { json: { message: 'synthetic outage', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500 } } } };
        const patched = { result: { data: { json: [] } } };
        return r.fetch().then(async resp => {
          let body; try { body = await resp.json(); } catch { body = null; }
          const entry = outage ? err : patched;
          if (Array.isArray(body)) { body[idx] = entry; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }); }
          else r.fulfill({ status: outage ? 500 : 200, contentType: 'application/json', body: JSON.stringify(entry) });
        });
      }
      if (mode === 'slow') return setTimeout(() => r.continue(), 4000);
    }
    r.continue();
  });
  p.heal = () => { failList = false; };
  return { b, p };
}
(async () => {
  // 1. Outage on a DB-only slug must NOT say "Product not found"; must offer retry.
  { const { b, p } = await page('fail');
    await p.goto(`${BASE}/products/${DB_ONLY}`, { waitUntil: 'domcontentloaded' }); await p.locator('[data-catalogue-state="unavailable"]').waitFor({ timeout: 15000 });
    check('outage: not shown as confirmed missing', (await p.getByRole('heading', { name: 'Product not found' }).count()) === 0);
    check('outage: unavailable state with Try again', (await p.locator('[data-catalogue-state="unavailable"]').count()) === 1 && (await p.getByRole('button', { name: /try again/i }).count()) === 1);
    await b.close(); }
  // 2. Recovery: outage, then retry succeeds and the product page renders.
  { const { b, p } = await page('fail-then-ok');
    await p.goto(`${BASE}/products/${DB_ONLY}`, { waitUntil: 'domcontentloaded' }); await p.locator('[data-catalogue-state="unavailable"]').waitFor({ timeout: 15000 });
    p.heal(); await p.getByRole('button', { name: /try again/i }).click(); await p.waitForTimeout(2000);
    check('recovery: product renders after retry', (await p.getByRole('heading', { name: /DB Only Synthetic/i }).count()) >= 1);
    await b.close(); }
  // 3. Slow catalogue on DB-only slug: loading state, not missing.
  { const { b, p } = await page('slow');
    await p.goto(`${BASE}/products/${DB_ONLY}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    check('loading: neither missing nor unavailable while pending', (await p.locator('[data-catalogue-state="loading"]').count()) === 1);
    await b.close(); }
  // 4. Authoritative answer with the slug absent => confirmed missing.
  { const { b, p } = await page('ok');
    await p.goto(`${BASE}/products/definitely-not-a-product`, { waitUntil: 'domcontentloaded' });
    // Wait for a settled state (the page may briefly report "loading" first); it must then be "missing".
    await p.waitForFunction(() => { const e = document.querySelector('[data-catalogue-state]'); return e && e.getAttribute('data-catalogue-state') !== 'loading'; }, null, { timeout: 15000 });
    check('missing: confirmed from authoritative catalogue', (await p.locator('[data-catalogue-state="missing"]').count()) === 1);
    await b.close(); }
  // 5. Fallback never presented as confirmed stock; empty catalogue blocks purchase.
  { const { b, p } = await page('empty');
    await p.goto(`${BASE}/products/neurovectrix-core`, { waitUntil: 'domcontentloaded' }); await p.locator('[data-catalogue-notice]').waitFor({ timeout: 15000 }); await p.waitForTimeout(500);
    check('empty: purchase blocked, add-to-cart absent', (await p.getByRole('button', { name: /add to (cart|bag)/i }).count()) === 0 && (await p.getByText('Purchasing is temporarily unavailable').count()) === 1);
    await b.close(); }
  { const { b, p } = await page('fail');
    await p.goto(`${BASE}/products/neurovectrix-core`, { waitUntil: 'domcontentloaded' }); await p.locator('[data-catalogue-notice]').waitFor({ timeout: 15000 });
    check('outage on static slug: fallback shown with unconfirmed notice, cart still works',
      (await p.locator('[data-catalogue-notice="unconfirmed"]').count()) === 1 && (await p.getByRole('button', { name: /add to (cart|bag)/i }).count()) >= 1);
    const ld = await p.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent).join('\n'));
    check('outage: structured data does not assert InStock', !/InStock/.test(ld));
    await b.close(); }
  // 6. Healthy path: confirmed live row, first click adds exactly one line.
  { const { b, p } = await page('ok');
    await p.goto(`${BASE}/products/neurovectrix-core`, { waitUntil: 'domcontentloaded' });
    const btn = p.getByRole('button', { name: /add to (cart|bag)/i }).first(); await btn.waitFor({ timeout: 15000 }); await btn.click(); await p.waitForTimeout(900);
    const items = await p.evaluate(() => JSON.parse(localStorage.getItem('reni_cart_v1') || '{"items":[]}').items);
    check('healthy: first click adds one line, qty 1', items.length === 1 && items[0].quantity === 1);
    await b.close(); }
  console.log(JSON.stringify(results, null, 1));
  process.exit(results.every(r => r.ok) ? 0 : 1);
})();
