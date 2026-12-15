import fs from 'node:fs/promises';
const base=new URL(process.env.CHECK_URL||'https://renicosmetics.com');
if(base.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(base.hostname))throw Error('HTTPS is required');
const release=JSON.parse(await fs.readFile(new URL('../client/public/release.json',import.meta.url),'utf8')).release;
const checks=[];const check=(label,passed,detail)=>checks.push({label,passed,detail});
async function get(p){return fetch(new URL(p,base),{redirect:'follow',signal:AbortSignal.timeout(20000)});}
try{
 const health=await get('/api/health');const body=await health.json();check('Deployed release',health.ok&&body.release===release,body.release||'missing');
 const home=await get('/');const html=await home.text();check('Storefront HTML',home.ok&&home.headers.get('content-type')?.includes('text/html'),String(home.status));
 check('Content Security Policy',!!home.headers.get('content-security-policy'),'Header presence only; policy strength requires review');
 check('HTML revalidation',/no-cache|no-store/.test(home.headers.get('cache-control')||''),'Prevents stale page references to removed chunks');
 const assets=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m=>new URL(m[1],base)).filter(u=>u.origin===base.origin);
 check('Entry assets referenced',assets.length>0,`${assets.length} same-origin assets`);
 for(const url of assets){const r=await get(url);const content=await r.text();check(`Asset ${url.pathname}`,r.ok&&!content.trimStart().startsWith('<')&&/javascript|css/.test(r.headers.get('content-type')||''),`${r.status}; ${Buffer.byteLength(content)} decoded bytes`);}
 const missing=await get('/assets/reni-verification-missing.js');check('Missing assets do not return HTML',missing.status===404&&!missing.headers.get('content-type')?.includes('text/html'),String(missing.status));
}catch(e){check('Connection and response validation',false,e.cause?.code||e.message);}
const report={checkedAt:new Date().toISOString(),origin:base.origin,expectedRelease:release,checks,passed:checks.every(c=>c.passed),scope:'Read-only public endpoints. Does not verify payments, email delivery, authenticated functions, legal compliance or backups.'};
console.log(JSON.stringify(report,null,2));process.exitCode=report.passed?0:1;
