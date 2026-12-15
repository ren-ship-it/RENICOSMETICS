/* Real-browser regression: contact enquiry success, focus, notification-outage tolerance and lost-response retry.
 * Requires the app on BASE_URL (loopback) with an isolated synthetic DB and no owner-notification service configured. */
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3411';
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE)) throw new Error('Refusing non-local BASE_URL');
const sql = q => execFileSync('mariadb', ['-uroot', '-h127.0.0.1', '-P3399', '-N', 'reni_dev', '-e', q]).toString().trim();
const results = []; const check = (name, ok, extra) => results.push({ name, ok, ...extra });
(async () => {
  sql("delete from contactMessages where email like '%@e2e.example.test'");
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  let dropNextResponse = false;
  await p.route('**/*', async r => {
    const u = r.request().url();
    if (!u.startsWith(BASE) && !u.startsWith('data:')) return r.abort();
    if (dropNextResponse && /messages\.save/.test(u)) { dropNextResponse = false; await r.fetch(); return r.abort('connectionreset'); } // server saved, client never hears
    r.continue();
  });
  await p.goto(`${BASE}/contact`, { waitUntil: 'domcontentloaded' });
  await p.fill('#contact-name', 'E2E Customer'); await p.fill('#contact-email', 'lost@e2e.example.test'); await p.fill('textarea', 'Lost response scenario');
  dropNextResponse = true;
  await p.getByRole('button', { name: /send/i }).last().click();
  await p.waitForTimeout(2500);
  check('lost response: customer is not told it was received', (await p.locator('[data-enquiry-success]').count()) === 0);
  check('lost response: server nevertheless stored exactly one row', sql("select count(*) from contactMessages where email='lost@e2e.example.test'") === '1');
  await p.getByRole('button', { name: /send/i }).last().click();   // customer presses Send again
  await p.locator('[data-enquiry-success]').waitFor({ timeout: 10000 });
  check('retry after lost response: still exactly one row (no duplicate)', sql("select count(*) from contactMessages where email='lost@e2e.example.test'") === '1');
  check('success panel receives focus', await p.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-enquiry-success')));
  check('success shows a reference', /RC-ENQ-\d{6}/.test(await p.locator('[data-enquiry-success]').innerText()));
  check('notification outage recorded, enquiry kept', sql("select notificationStatus from contactMessages where email='lost@e2e.example.test'") === 'failed');
  await b.close();
  console.log(JSON.stringify(results, null, 1)); process.exit(results.every(r => r.ok) ? 0 : 1);
})();
