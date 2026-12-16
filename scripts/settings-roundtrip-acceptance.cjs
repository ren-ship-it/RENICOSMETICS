/* Admin settings acceptance: Edit -> Save -> Reload -> Storefront read-back -> business effect. Synthetic data only; restores original values. */
const { chromium } = require('playwright');
const BASE=process.env.BASE_URL||'http://127.0.0.1:3411';
if(!process.env.ADMIN_EMAIL||!process.env.ADMIN_PASSWORD){console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD for a synthetic admin account.');process.exit(2)}
const out=[]; const check=(name,ok,detail='')=>{out.push(`${ok?'PASS':'FAIL'}  ${name}${detail?'  — '+detail:''}`)};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}}); const p = await ctx.newPage();
  await p.goto(BASE+'/admin/login',{waitUntil:'networkidle'});
  await p.fill('#admin-email',process.env.ADMIN_EMAIL); await p.fill('#admin-password',process.env.ADMIN_PASSWORD);
  await Promise.all([p.waitForURL(u=>!u.pathname.includes('/login'),{timeout:15000}).catch(()=>{}), p.click('button[type=submit]')]);
  check('admin sign-in', !p.url().includes('/login'), p.url());
  await p.goto(BASE+'/admin/settings',{waitUntil:'networkidle'});
  const sel=k=>`[data-setting="${k}"]`;
  await p.waitForSelector(sel('announcement_bar_text'),{timeout:15000});
  const original={ ann: await p.inputValue(sel('announcement_bar_text')), abn: await p.inputValue(sel('business_abn')), lic: await p.inputValue(sel('licence_numbers')), licPub: await p.isChecked(sel('licence_numbers_public')), tag: await p.inputValue(sel('footer_tagline')) };
  const T={ ann:'Synthetic announcement RT-'+Date.now()%100000, abn:'11 111 111 111', lic:'SYNTH-LIC-0001', tag:'Synthetic tagline for read-back' };
  await p.fill(sel('announcement_bar_text'),T.ann); await p.fill(sel('business_abn'),T.abn); await p.fill(sel('licence_numbers'),T.lic); await p.fill(sel('footer_tagline'),T.tag);
  if(!original.licPub) await p.check(sel('licence_numbers_public'));
  await p.getByRole('button',{name:/Save Changes/}).first().click();
  await p.getByText(/Saved \d+ setting/).first().waitFor({timeout:10000}).then(()=>check('save confirmed by server',true)).catch(()=>check('save confirmed by server',false));
  await p.reload({waitUntil:'networkidle'}); await p.waitForSelector(sel('announcement_bar_text'),{timeout:15000}).catch(async e=>{console.log('DEBUG url',p.url()); console.log((await p.evaluate(()=>document.body.innerText)).slice(0,600)); throw e;});
  check('reload: announcement persisted', await p.inputValue(sel('announcement_bar_text'))===T.ann);
  check('reload: ABN persisted', await p.inputValue(sel('business_abn'))===T.abn);
  check('reload: licence persisted', await p.inputValue(sel('licence_numbers'))===T.lic);
  check('reload: licence public switch persisted', await p.isChecked(sel('licence_numbers_public')));
  check('reload: footer tagline persisted', await p.inputValue(sel('footer_tagline'))===T.tag);
  // Storefront in a fresh, signed-out context
  const anon = await (await b.newContext()).newPage();
  await anon.goto(BASE+'/',{waitUntil:'networkidle'}); await anon.waitForTimeout(800);
  const txt = await anon.evaluate(()=>document.body.innerText);
  check('storefront: announcement shown', txt.toLowerCase().includes(T.ann.toLowerCase()));
  check('storefront: ABN shown in footer', txt.includes(T.abn));
  check('storefront: licence shown when public', txt.includes(T.lic));
  check('storefront: footer tagline shown', txt.includes(T.tag));
  // turn licence private -> storefront must hide it
  await p.uncheck(sel('licence_numbers_public')); await p.getByRole('button',{name:/Save Changes/}).first().click(); await p.getByText(/Saved \d+ setting/).first().waitFor({timeout:10000}).catch(()=>{});
  await anon.reload({waitUntil:'networkidle'}); await anon.waitForTimeout(800);
  check('storefront: licence hidden when switched private', !(await anon.evaluate(()=>document.body.innerText)).includes(T.lic));
  const pub = await anon.evaluate(async()=> (await fetch('/api/trpc/siteSettings.getAll')).text());
  check('public API: private licence value not exposed', !pub.includes(T.lic));
  check('public API: certifications_private never exposed', !pub.includes('certifications_private'));

  // Enquiry acknowledgement switch: off by default; turning it on changes Contact copy and queues one acknowledgement per enquiry
  const ackWas = await p.isChecked(sel('enquiry_ack_email_enabled'));
  const contact = await (await b.newContext()).newPage();
  await contact.goto(BASE+'/contact',{waitUntil:'networkidle'}); await contact.waitForTimeout(600);
  check('contact: no automatic-email promise while switch is off', ackWas || !(await contact.evaluate(()=>document.body.innerText)).includes('An automatic email confirms'));
  await p.check(sel('enquiry_ack_email_enabled')); await p.getByRole('button',{name:/Save Changes/}).first().click(); await p.getByText(/Saved \d+ setting/).first().waitFor({timeout:10000}).catch(()=>{});
  await p.reload({waitUntil:'networkidle'}); await p.waitForSelector(sel('enquiry_ack_email_enabled'));
  check('reload: acknowledgement switch persisted', await p.isChecked(sel('enquiry_ack_email_enabled')));
  await contact.reload({waitUntil:'networkidle'}); await contact.waitForTimeout(600);
  check('contact: copy discloses the automatic receipt email when on', (await contact.evaluate(()=>document.body.innerText)).includes('An automatic email confirms'));
  await contact.fill('#contact-name','Synthetic Customer'); await contact.fill('#contact-email','synthetic.customer@example.test');
  await contact.selectOption('#contact-topic',{index:1}).catch(()=>{}); await contact.fill('#contact-message','Synthetic acceptance enquiry. Please ignore. This is test data only.');
  await contact.click('button[type=submit]');
  await contact.getByText(/confirmation email with this reference is on its way/i).waitFor({timeout:10000}).then(()=>check('contact: success shows reference and queued confirmation',true)).catch(async()=>check('contact: success shows reference and queued confirmation',false,(await contact.evaluate(()=>document.body.innerText)).slice(0,300)));
  const ackText = (await contact.evaluate(()=>document.body.innerText));
  check('contact: success copy does not claim staff review', !/has been reviewed|we have reviewed|reviewed your/i.test(ackText));
  if(!ackWas){ await p.uncheck(sel('enquiry_ack_email_enabled')); await p.getByRole('button',{name:/Save Changes/}).first().click(); await p.waitForTimeout(1500); }
  await p.reload({waitUntil:'networkidle'}); await p.waitForSelector(sel('enquiry_ack_email_enabled'));
  check('restore: acknowledgement switch back to original', (await p.isChecked(sel('enquiry_ack_email_enabled')))===ackWas);
  // restore originals
  await p.fill(sel('announcement_bar_text'),original.ann); await p.fill(sel('business_abn'),original.abn); await p.fill(sel('licence_numbers'),original.lic); await p.fill(sel('footer_tagline'),original.tag);
  if(original.licPub) await p.check(sel('licence_numbers_public'));
  await p.getByRole('button',{name:/Save Changes/}).first().click(); await p.waitForTimeout(1500);
  await p.reload({waitUntil:'networkidle'}); await p.waitForSelector(sel('business_abn'));
  check('restore: original values saved back', await p.inputValue(sel('business_abn'))===original.abn && await p.inputValue(sel('announcement_bar_text'))===original.ann);
  await p.screenshot({path:(process.env.OUTPUT_DIR||'/tmp')+'/settings-roundtrip.png', fullPage:false});
  console.log(out.join('\n')); await b.close();
})().catch(async e=>{console.log(out.join('\n')); console.error('ERROR',e.message); process.exit(1)});
