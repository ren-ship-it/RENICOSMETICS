// Once a visitor is over the limit every /api call returns 429. Count requests the page then makes, and check the cart still works.
const { chromium } = require('playwright');
const base = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  let n = 0;
  await p.route('**/api/**', route => { n++; route.fulfill({ status: 429, contentType: 'application/json', headers: { 'retry-after': '900' }, body: JSON.stringify({ error: 'Too many requests. Please try again shortly.' }) }); });
  await p.goto(base + '/products/neurovectrix-core', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(12000); // long enough for React Query's 1s+2s+4s default back-off to complete
  const toast = await p.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  const btn = p.getByRole('button', { name: /add to (cart|bag)/i }).first();
  const btnState = await btn.count() ? (await btn.isEnabled() ? 'enabled' : 'disabled') : 'absent';
  const bodyText = (await p.locator('main').innerText().catch(() => '')).slice(0, 4000);
  console.log(JSON.stringify({ base, apiRequestsAfterOnePageLoad: n, toast, addToCartButton: btnState, availabilityNotice: /availability|could not confirm|unable to confirm/i.test(bodyText) }));
  await b.close();
})();
