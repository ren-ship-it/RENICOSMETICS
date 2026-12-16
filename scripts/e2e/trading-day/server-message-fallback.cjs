// Fallback check: the browser's parcel check is bypassed (publicConfig altered to 10 items); the server must still refuse and the customer must see its reason.
const { chromium } = require('playwright');
const BASE='http://127.0.0.1:3431';
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900},extraHTTPHeaders:{'x-forwarded-for':'10.99.0.2'}}); const p=await ctx.newPage();
 await p.route('**/api/trpc/**', async r => { if (!/deliveryConfiguration\.publicConfig/.test(r.request().url())) return r.continue(); const res = await r.fetch(); let body = await res.text(); body = body.replace(/"maxItems":4/g, '"maxItems":10'); await r.fulfill({ response: res, body }); });
 for (const s of ['neurovectrix-core','receptorlift','stressdefense','dermashield']) { await p.goto(BASE+'/products/'+s,{waitUntil:'domcontentloaded'}); const btn=p.locator('[data-journey="add_to_cart"]').first(); await btn.waitFor(); await btn.click(); await p.waitForTimeout(500); await p.keyboard.press('Escape'); }
 await p.goto(BASE+'/checkout',{waitUntil:'networkidle'});
 const f=p.locator('form[data-journey="checkout_details"]');
 await f.locator('[name=email]').fill('fallback@sim.example.test'); await f.locator('[name=firstName]').fill('A'); await f.locator('[name=lastName]').fill('B');
 await f.locator('input[autocomplete=street-address]').fill('1 Synthetic St'); await f.locator('[name=suburb]').fill('Melbourne'); await f.locator('[name=postcode]').fill('3000');
 await p.locator('#tosAccepted').check(); await f.locator('button[type=submit]').click();
 const rv=p.locator('form[data-journey="checkout_review"]'); await rv.waitFor(); await rv.locator('button[type=submit]').click();
 const t=p.locator('[data-sonner-toast][data-type="error"]').first(); await t.waitFor({timeout:15000});
 console.log(JSON.stringify({url:p.url(), toast: await t.innerText()}));
 await b.close(); })();
