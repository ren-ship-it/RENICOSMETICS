const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage();
  await p.goto(process.argv[2] + '/products/neurovectrix-core', { waitUntil: 'networkidle' });
  // Add to cart while healthy, then the visitor goes over the limit.
  await p.getByRole('button', { name: /^add to cart$/i }).first().click(); await p.waitForTimeout(500);
  const before = await p.evaluate(() => localStorage.getItem('reni_cart_v1'));
  await p.route('**/api/**', r => r.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"Too many requests. Please try again shortly."}' }));
  await p.evaluate(() => { history.pushState({}, '', '/products/receptorlift'); dispatchEvent(new PopStateEvent('popstate')); });
  await p.waitForTimeout(1500);
  const toast = await p.locator('[data-sonner-toast]').allInnerTexts();
  await p.getByRole('button', { name: /^add to cart$/i }).first().click(); await p.waitForTimeout(500);
  const after = await p.evaluate(() => localStorage.getItem('reni_cart_v1'));
  const qty = s => (JSON.parse(s || '{"items":[]}').items || []).map(i => `${i.slug}x${i.quantity}`);
  console.log(JSON.stringify({ toast, cartBefore429: qty(before), cartAfterAddDuring429: qty(after) }));
  await b.close(); })();
