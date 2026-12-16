// Synthetic owner session: sign in, open the overview and leave it idle; count /api requests per minute, then check system.requestOrigin.
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3411';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
  await p.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
  await p.fill('#admin-email', process.env.ADMIN_EMAIL || 'owner.fixture@example.test'); await p.fill('#admin-password', process.env.ADMIN_PASSWORD || 'Fixture-Owner-2026!x');
  await Promise.all([p.waitForURL(u => !u.pathname.includes('/login'), { timeout: 15000 }).catch(() => {}), p.click('button[type=submit]')]);
  await p.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  let n = 0; const procs = {}; let limit = null;
  p.on('response', r => { const u = new URL(r.url()); if (!u.pathname.startsWith('/api/')) return; n++; const k = u.pathname.replace('/api/trpc/', ''); procs[k] = (procs[k] || 0) + 1; limit = r.headers()['ratelimit'] || r.headers()['ratelimit-limit'] || limit; });
  await p.waitForTimeout(120000);
  const origin = await p.evaluate(async () => (await fetch('/api/trpc/system.requestOrigin', { credentials: 'include' })).json());
  console.log(JSON.stringify({ idleRequestsIn2Min: n, perFifteenMinutes: Math.round(n * 7.5), procs, rateLimitHeader: limit, requestOrigin: origin }));
  await b.close();
})();
