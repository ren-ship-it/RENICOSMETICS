// Synthetic browsing session: one cold load, then in-app navigation and app switches. Counts /api requests.
const { chromium } = require('playwright');
const base = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  const byProc = {}; let n = 0, r429 = 0;
  p.on('response', r => { const u = new URL(r.url()); if (!u.pathname.startsWith('/api/')) return; n++; if (r.status() === 429) r429++;
    const k = u.pathname.replace('/api/trpc/', ''); byProc[k] = (byProc[k] || 0) + 1; });
  await p.goto(base + '/', { waitUntil: 'networkidle' });
  const cold = n;
  const route = ['/shop', '/products/neurovectrix-core', '/shop', '/products/receptorlift', '/the-protocol', '/products/stressdefense', '/shop', '/faq', '/products/dermashield', '/'];
  for (const s of route) {
    await p.evaluate(path => { history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate')); }, s);
    await p.waitForLoadState('networkidle'); await p.waitForTimeout(400);
  }
  const nav = n - cold;
  for (let i = 0; i < 5; i++) { // app switches on mobile (tab hidden then visible)
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); window.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); window.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(600);
  }
  const focus = n - cold - nav;
  console.log(JSON.stringify({ base, coldLoad: cold, inAppNavigation10: nav, appSwitches5: focus, total: n, r429, top: Object.entries(byProc).sort((a, b) => b[1] - a[1]).slice(0, 8) }));
  await b.close();
})();
