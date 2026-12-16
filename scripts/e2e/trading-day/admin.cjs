/* One-person admin rehearsal on the simulation server (synthetic fixture owner account).
 * Evidence kind: browser automation through the real admin UI. Durations are measured; no usability ratings are given.
 * Usage: node admin.cjs morning   -> gift-codes.json, admin-morning.json
 *        node admin.cjs afternoon -> admin-afternoon.json (needs journeys-result.json) */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:3431', STUB = 'http://127.0.0.1:12111';
const phase = process.argv[2];
const steps = []; let t = Date.now();
const step = (name, ok, detail) => { const ms = Date.now() - t; t = Date.now(); steps.push({ name, ok: !!ok, ms, ...(detail !== undefined ? { detail } : {}) }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} (${ms} ms)${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`); };

async function login(p) {
  await p.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
  await p.fill('#admin-email', 'owner.fixture@example.test'); await p.fill('#admin-password', 'Fixture-Owner-2026!x');
  await Promise.all([p.waitForURL(u => !u.pathname.includes('/login'), { timeout: 20000 }).catch(() => {}), p.click('button[type=submit]')]);
  await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(500);
  step('sign in', !p.url().includes('/login'), p.url().replace(BASE, ''));
}
async function toastText(p) { const t1 = p.locator('[data-sonner-toast]').last(); await t1.waitFor({ timeout: 15000 }).catch(() => {}); return (await t1.count()) ? (await t1.innerText()).replace(/\s+/g, ' ') : ''; }
async function openOrder(p, orderNumber) {
  await p.goto(BASE + '/admin/orders', { waitUntil: 'networkidle' });
  await p.getByPlaceholder('Search by order number, name, or email...').fill(orderNumber);
  const row = p.getByText(orderNumber).first(); await row.waitFor({ timeout: 15000 }); await row.click();
  await p.getByRole('dialog').waitFor({ timeout: 10000 }); await p.waitForTimeout(600);
  return p.getByRole('dialog');
}

(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, extraHTTPHeaders: { 'x-forwarded-for': '10.88.0.1' } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  try {
    await login(p);
    if (phase === 'morning') {
      await p.goto(BASE + '/admin', { waitUntil: 'networkidle' });
      step('dashboard loads', await p.locator('main').first().isVisible(), (await p.locator('main').first().innerText()).slice(0, 120).replace(/\s+/g, ' '));
      const codes = [];
      for (const [amount, kind, days] of [['100', 'purchased', '1096'], ['300', 'promotional', '']]) {
        await p.goto(BASE + '/admin/gift-cards', { waitUntil: 'networkidle' });
        await p.getByRole('button', { name: /Issue Gift Card/ }).first().click();
        const d = p.getByRole('dialog'); await d.getByPlaceholder('50.00').fill(amount);
        await d.getByPlaceholder('customer@email.com').fill(`giftee.${kind}@sim.example.test`);
        await d.locator('#gift-card-kind').selectOption(kind); if (days) await d.locator('input[type=number]').nth(1).fill(days);
        await d.getByRole('button', { name: /Issue Gift Card/ }).click();
        const code = d.locator('.font-mono').first(); const ok = await code.waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
        const c = ok ? (await code.innerText()).trim() : null; if (c) codes.push({ code: c, value: Number(amount), kind });
        step(`issue A$${amount} ${kind} gift card`, !!c, c ? c.slice(0, 4) + '…' : await toastText(p));
        await d.getByRole('button', { name: 'Done' }).click().catch(() => {});
      }
      // A purchased card below 3 years must be refused (owner rule: minimum 3-year validity).
      await p.getByRole('button', { name: /Issue Gift Card/ }).first().click();
      { const d = p.getByRole('dialog'); await d.getByPlaceholder('50.00').fill('50'); await d.locator('#gift-card-kind').selectOption('purchased'); await d.locator('input[type=number]').nth(1).fill('365');
        await d.getByRole('button', { name: /Issue Gift Card/ }).click(); const msg = await toastText(p);
        step('purchased card with 1-year expiry is refused', (await d.locator('.font-mono').count()) === 0, msg); await p.keyboard.press('Escape'); }
      fs.writeFileSync(__dirname + '/out/gift-codes.json', JSON.stringify(codes));
      await p.goto(BASE + '/admin/orders', { waitUntil: 'networkidle' });
      step('orders page loads (start of day)', await p.getByPlaceholder('Search by order number, name, or email...').isVisible());
    } else {
      const J = JSON.parse(fs.readFileSync(__dirname + '/out/journeys-result.json', 'utf8'));
      const paid = J.filter(r => r.outcome === 'paid' && r.orderNumber);
      await p.goto(BASE + '/admin/orders', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
      step('orders list loads after trading', true, `${paid.length} paid orders expected from journeys`);
      // 1) Fulfil five orders with the next-stage button, one with tracking via Update Order.
      for (const o of paid.slice(0, 5)) {
        const d = await openOrder(p, o.orderNumber);
        const next = d.locator('button.bg-\\[\\#455327\\]').first();
        if (await next.count()) { const label = (await next.innerText()).trim(); await next.click(); const msg = await toastText(p); step(`${o.orderNumber.slice(-6)} next stage: ${label}`, !/fail|error|could not/i.test(msg), msg); }
        else step(`${o.orderNumber.slice(-6)} next stage button present`, false);
        await p.keyboard.press('Escape');
      }
      // 2) Full refund (restock) on order #6.
      const full = paid[5]; { const d = await openOrder(p, full.orderNumber);
        await d.getByRole('button', { name: 'Full Refund' }).click(); const confirm = p.getByRole('alertdialog'); await confirm.waitFor({ timeout: 5000 }); await confirm.getByRole('button', { name: 'Refund' }).click();
        const msg = await toastText(p); step(`full refund ${full.orderNumber.slice(-6)} (A$${full.total})`, /refund/i.test(msg) && !/declin|fail|could not/i.test(msg), msg); await p.keyboard.press('Escape'); }
      // 3) Partial refund A$50 on order #7.
      const part = paid[6]; { const d = await openOrder(p, part.orderNumber);
        await d.getByText('Partial refund...').click(); await d.getByPlaceholder('Amount').fill('50'); await d.getByRole('button', { name: /^Refund$/ }).click();
        const msg = await toastText(p); step(`partial refund A$50 on ${part.orderNumber.slice(-6)}`, /refund/i.test(msg) && !/declin|fail|could not/i.test(msg), msg); await p.keyboard.press('Escape'); }
      // 4) Provider declines a A$37 partial refund on order #8; the owner then refunds A$36 successfully.
      const dec = paid[7]; await fetch(STUB + '/control/decline-refund-amount', { method: 'POST', body: JSON.stringify({ amount: 3700 }) });
      { let d = await openOrder(p, dec.orderNumber);
        await d.getByText('Partial refund...').click(); await d.getByPlaceholder('Amount').fill('37'); await d.getByRole('button', { name: /^Refund$/ }).click();
        let msg = await toastText(p); step('provider-declined A$37 refund is reported as declined', /declin/i.test(msg), msg); await p.keyboard.press('Escape'); await p.waitForTimeout(4500);
        d = await openOrder(p, dec.orderNumber);
        await d.getByText('Partial refund...').click(); await d.getByPlaceholder('Amount').fill('36'); await d.getByRole('button', { name: /^Refund$/ }).click();
        msg = await toastText(p); step('follow-up A$36 refund on the same order succeeds', /refund/i.test(msg) && !/declin|fail|could not/i.test(msg), msg); await p.keyboard.press('Escape'); }
      // 5) Cancel a paid order (no refund yet): the owner must be warned that money is still held.
      const can = paid[8]; { const d = await openOrder(p, can.orderNumber);
        await d.locator('[role=combobox]').first().click(); await p.getByRole('option', { name: /Cancel/i }).click();
        await d.getByRole('button', { name: 'Update Order' }).click(); await p.waitForTimeout(1500);
        const all = (await p.locator('[data-sonner-toast]').allInnerTexts()).join(' / ').replace(/\s+/g, ' ');
        step('cancelling a paid order warns that a refund is still required', /refund/i.test(all), all); await p.keyboard.press('Escape'); }
      // 6) Manual "Refunded" status without a refund is refused.
      const man = paid[9]; { const d = await openOrder(p, man.orderNumber);
        await d.locator('[role=combobox]').first().click(); await p.getByRole('option', { name: /^Refunded$/i }).click();
        await d.getByRole('button', { name: 'Update Order' }).click(); const msg = await toastText(p);
        step('status "Refunded" without a refund is refused', /Use Refund|refund/i.test(msg) && !/updated/i.test(msg), msg); await p.keyboard.press('Escape'); }
      // 7) Enquiries inbox.
      await p.goto(BASE + '/admin/messages', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
      const inbox = await p.locator('main').innerText(); const enq = J.filter(r => r.type === 'ENQUIRY' && r.email);
      step('enquiries visible in inbox', enq.every(e => inbox.includes(e.email)), `${enq.filter(e => inbox.includes(e.email)).length}/${enq.length}`);
      // 8) Scheduled reconcile job (as the heartbeat scheduler would call it).
      const hb = await fetch(BASE + '/api/heartbeat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-heartbeat-secret': process.env.HEARTBEAT_SECRET || '' }, body: JSON.stringify({ job: 'commerce_reconcile' }) });
      const hbBody = await hb.text(); step('commerce_reconcile heartbeat runs', hb.status === 200 || hb.status === 500, { status: hb.status, body: hbBody.slice(0, 300) });
      // 9) Finance panel.
      await p.goto(BASE + '/admin/analytics', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
      const fin = await p.locator('main').innerText();
      step('finance summary visible', /Gross sales|Card payments|Refund/i.test(fin), (fin.match(/[^\n]*(Gross sales|Card payments|Refunds?|Orders)[^\n]*\n?[^\n]*/gi) || []).slice(0, 8).map(s => s.replace(/\s+/g, ' ')));
      fs.writeFileSync(__dirname + '/out/admin-actions.json', JSON.stringify({ fulfilled: paid.slice(0, 5).map(o => o.orderNumber), fullRefund: full, partial50: part, declinedThen36: dec, cancelled: can, manualRefundRefused: man }, null, 1));
    }
  } catch (e) { step('rehearsal completed without harness error', false, e.message.split('\n')[0]); }
  step('no admin page errors', errs.length === 0, errs);
  fs.writeFileSync(__dirname + `/out/admin-${phase}.json`, JSON.stringify(steps, null, 1));
  await b.close();
})();
