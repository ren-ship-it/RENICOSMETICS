// Loopback Stripe stub for synthetic journeys. Stores sessions/refunds in memory + a JSON log.
const http = require('http'), fs = require('fs'), crypto = require('crypto'), qs = require('querystring');
const Stripe = require(process.env.DEV_DIR + '/node_modules/stripe');
const PORT = Number(process.env.FAKE_STRIPE_PORT || 12111), APP = process.env.APP_ORIGIN, WHSEC = process.env.STRIPE_WEBHOOK_SECRET;
const LOG = process.env.FAKE_STRIPE_LOG || 'fake-stripe.log';
const sessions = new Map(), refunds = new Map(); const declineRefundAmounts = new Set();
const log = (...a) => fs.appendFileSync(LOG, new Date().toISOString() + ' ' + a.join(' ') + '\n');
const rid = p => p + '_test_' + crypto.randomBytes(10).toString('hex');
// Stripe form encoding a[b][c]=v -> nested
function parse(body) { const flat = qs.parse(body), out = {}; for (const [k, v] of Object.entries(flat)) { const parts = k.replace(/\]/g, '').split('['); let o = out; parts.forEach((p, i) => { if (i === parts.length - 1) o[p] = v; else o = o[p] = o[p] || {}; }); } return out; }
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'request-id': rid('req') }); res.end(JSON.stringify(obj)); };
const list = arr => ({ object: 'list', data: arr, has_more: false, url: '/v1/x' });
async function webhook(type, session) {
  const event = { id: rid('evt'), object: 'event', type, api_version: '2025-04-30.basil', created: Math.floor(Date.now() / 1000), data: { object: session } };
  const payload = JSON.stringify(event);
  const sig = Stripe.webhooks.generateTestHeaderString({ payload, secret: WHSEC });
  const r = await fetch(APP + '/api/stripe/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': sig }, body: payload });
  log('WEBHOOK', type, session.id, r.status); return { status: r.status, event };
}
http.createServer((req, res) => {
  let body = ''; req.on('data', d => body += d); req.on('end', async () => {
    const u = new URL(req.url, 'http://x'); const p = u.pathname; const m = req.method;
    try {
      if (m === 'POST' && p === '/v1/checkout/sessions') {
        const b = parse(body); const id = rid('cs');
        const s = { id, object: 'checkout.session', mode: 'payment', status: 'open', payment_status: 'unpaid', currency: 'aud', amount_total: Number(b.line_items['0'].price_data.unit_amount), customer_email: b.customer_email, metadata: b.metadata || {}, success_url: b.success_url, cancel_url: b.cancel_url, payment_intent: null, created: Math.floor(Date.now() / 1000), url: `http://127.0.0.1:${PORT}/pay/${id}` };
        sessions.set(id, s); log('SESSION_CREATE', id, s.amount_total, s.metadata.order_number, 'idem=' + req.headers['idempotency-key']); return send(res, 200, s);
      }
      let mm;
      if (m === 'GET' && (mm = p.match(/^\/v1\/checkout\/sessions\/([^/]+)$/))) { const s = sessions.get(mm[1]); return s ? send(res, 200, s) : send(res, 404, { error: { type: 'invalid_request_error', message: 'No such checkout.session' } }); }
      if (m === 'GET' && p === '/v1/checkout/sessions') return send(res, 200, list([...sessions.values()]));
      if (m === 'POST' && p === '/v1/refunds') {
        const b = parse(body); const amount = Number(b.amount); const id = rid('re');
        const status = declineRefundAmounts.has(amount) ? 'failed' : 'succeeded';
        const r = { id, object: 'refund', amount, currency: 'aud', payment_intent: b.payment_intent, status, metadata: b.metadata || {}, created: Math.floor(Date.now() / 1000) };
        refunds.set(id, r); log('REFUND_CREATE', id, amount, status, b.payment_intent); return send(res, 200, r);
      }
      if (m === 'GET' && (mm = p.match(/^\/v1\/refunds\/([^/]+)$/))) { const r = refunds.get(mm[1]); return r ? send(res, 200, r) : send(res, 404, { error: { type: 'invalid_request_error', message: 'No such refund' } }); }
      if (m === 'GET' && p === '/v1/refunds') return send(res, 200, list([...refunds.values()].filter(r => r.payment_intent === u.searchParams.get('payment_intent'))));
      // ---- harness controls (the "customer at the provider") ----
      if ((mm = p.match(/^\/pay\/([^/]+)$/))) { const s = sessions.get(mm[1]); if (!s) { res.writeHead(404); return res.end('no session'); }
        res.writeHead(200, { 'content-type': 'text/html' }); return res.end(`<!doctype html><title>Synthetic payment</title><h1>Synthetic payment provider (loopback stub)</h1><p data-amount>${(s.amount_total / 100).toFixed(2)} AUD</p><a id="pay" href="/complete/${s.id}">Pay</a> <a id="cancel" href="${s.cancel_url}">Back</a>`); }
      if ((mm = p.match(/^\/complete\/([^/]+)$/))) { const s = sessions.get(mm[1]); if (s.status === 'open') { Object.assign(s, { status: 'complete', payment_status: s.amount_total === 0 ? 'no_payment_required' : 'paid', payment_intent: s.amount_total === 0 ? null : rid('pi') }); await webhook('checkout.session.completed', s); }
        res.writeHead(302, { location: s.success_url.replace('{CHECKOUT_SESSION_ID}', s.id) }); return res.end(); }
      if (m === 'POST' && (mm = p.match(/^\/control\/(expire|complete-silent|redeliver)\/([^/]+)$/))) { const s = sessions.get(mm[2]); if (!s) return send(res, 404, {});
        if (mm[1] === 'expire') { s.status = 'expired'; return send(res, 200, await webhook('checkout.session.expired', s)); }
        if (mm[1] === 'complete-silent') { Object.assign(s, { status: 'complete', payment_status: 'paid', payment_intent: rid('pi') }); return send(res, 200, { ok: true }); }
        if (mm[1] === 'redeliver') return send(res, 200, await webhook('checkout.session.completed', s)); }
      if (m === 'POST' && p === '/control/decline-refund-amount') { declineRefundAmounts.add(Number(JSON.parse(body).amount)); return send(res, 200, { ok: true }); }
      if (m === 'GET' && p === '/control/state') return send(res, 200, { sessions: [...sessions.values()], refunds: [...refunds.values()] });
      log('UNHANDLED', m, p); return send(res, 404, { error: { type: 'invalid_request_error', message: 'stub: unhandled ' + p } });
    } catch (e) { log('ERROR', e.stack); return send(res, 500, { error: { type: 'api_error', message: e.message } }); }
  });
}).listen(PORT, '127.0.0.1', () => log('fake stripe listening', PORT));
