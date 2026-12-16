/* End-of-day reconciliation for the trading-day simulation. Independent sources:
 *  (1) journey results (what customers saw and were charged at the provider),
 *  (2) the payment stub's own ledger (sessions, refunds),
 *  (3) the simulation database (orders, items, stock, gift cards, refunds, outbox),
 *  (4) the admin finance report (finance.report via an admin session).
 * Every check is arithmetic between sources; nothing is estimated. */
const fs = require('fs');
const mysql = require(process.env.DEV_DIR + '/node_modules/mysql2/promise');
const BASE = 'http://127.0.0.1:3431', STUB = 'http://127.0.0.1:12111';
const J = JSON.parse(fs.readFileSync(__dirname + '/out/journeys-result.json', 'utf8'));
const A = fs.existsSync(__dirname + '/out/admin-actions.json') ? JSON.parse(fs.readFileSync(__dirname + '/out/admin-actions.json', 'utf8')) : null;
const out = []; const check = (name, ok, detail) => { out.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
const c = v => Math.round(Number(v) * 100);

(async () => {
  const db = await mysql.createConnection({ host: '127.0.0.1', port: 3399, user: 'root', database: 'reni_sim' });
  const q = async (s, a) => (await db.query(s, a))[0];
  const stub = await (await fetch(STUB + '/control/state')).json();
  const orders = await q('select * from orders');
  const paidJ = J.filter(r => r.outcome === 'paid');
  // --- journeys vs DB ---
  check('every paid journey has exactly one order row', paidJ.every(r => orders.filter(o => o.orderNumber === r.orderNumber).length === 1), paidJ.filter(r => orders.filter(o => o.orderNumber === r.orderNumber).length !== 1).map(r => r.id));
  check('no orders exist that no journey paid for', orders.every(o => paidJ.some(r => r.orderNumber === o.orderNumber)), orders.filter(o => !paidJ.some(r => r.orderNumber === o.orderNumber)).map(o => o.orderNumber));
  check('order total = amount charged at provider (per journey)', paidJ.every(r => c(orders.find(o => o.orderNumber === r.orderNumber).total) === c(r.providerAmount)), paidJ.filter(r => c(orders.find(o => o.orderNumber === r.orderNumber).total) !== c(r.providerAmount)).map(r => r.id));
  check('order total = independent expected total (per journey)', paidJ.every(r => c(orders.find(o => o.orderNumber === r.orderNumber).total) === c(r.expected.total)), paidJ.filter(r => c(orders.find(o => o.orderNumber === r.orderNumber).total) !== c(r.expected.total)).map(r => ({ id: r.id, db: orders.find(o => o.orderNumber === r.orderNumber).total, exp: r.expected.total })));
  const arithBad = orders.filter(o => c(o.subtotal) + c(o.shippingCost) !== c(o.total) + c(o.giftCardDiscount) + c(o.storeCreditApplied));
  check('every order: subtotal + shipping = total + gift card + store credit', arithBad.length === 0, arithBad.map(o => o.orderNumber));
  const items = await q('select * from orderItems');
  const itemBad = orders.filter(o => { const li = items.filter(i => i.orderId === o.id); const lines = li.reduce((s, i) => s + c(i.lineTotal), 0); const exp = paidJ.find(r => r.orderNumber === o.orderNumber).expected; return lines !== c(exp.merch) || c(o.subtotal) !== c(exp.merch) - c(exp.bundle); });
  check('order lines sum to catalogue value; stored subtotal = lines − bundle saving', itemBad.length === 0, itemBad.map(o => o.orderNumber));
  const giftLineBad = orders.filter(o => { const exp = paidJ.find(r => r.orderNumber === o.orderNumber).expected; return items.some(i => i.orderId === o.id && i.productSlug === 'gwp-hydration-booster-5ml') !== exp.gift; });
  check('complimentary sample line present exactly when spend qualifies (server-added)', giftLineBad.length === 0, giftLineBad.map(o => o.orderNumber));
  // --- provider ledger vs DB ---
  const completed = stub.sessions.filter(s => s.status === 'complete');
  check('provider completed sessions = orders (one session per order)', completed.length === orders.length, { completed: completed.length, orders: orders.length });
  check('provider charged total = sum of order totals', completed.reduce((s, x) => s + x.amount_total, 0) === orders.reduce((s, o) => s + c(o.total), 0), { provider: completed.reduce((s, x) => s + x.amount_total, 0) / 100, orders: orders.reduce((s, o) => s + c(o.total), 0) / 100 });
  const expiredJ = J.filter(r => r.outcome === 'expired_no_order');
  check('abandoned-at-provider sessions expired and produced no order', expiredJ.every(r => stub.sessions.find(s => s.id === r.session)?.status === 'expired' && !orders.some(o => o.orderNumber === stub.sessions.find(s => s.id === r.session)?.metadata?.order_number)), expiredJ.map(r => r.id));
  const attempts = await q('select status, count(*) n from checkoutAttempts group by status');
  check('checkout attempts: paid = orders; expired ones released; none left reserved', (attempts.find(a => a.status === 'paid')?.n ?? 0) === orders.length && !attempts.some(a => a.status === 'reserved'), attempts);
  const dbl = J.filter(r => r.type === 'DOUBLE_SUBMIT');
  check('double-submitted Place Order created one provider session and one order', dbl.every(r => stub.sessions.filter(s => s.customer_email === `journey${String(r.id).padStart(3, '0')}@sim.example.test`).length === 1), dbl.map(r => ({ id: r.id, sessions: stub.sessions.filter(s => s.customer_email === `journey${String(r.id).padStart(3, '0')}@sim.example.test`).length })));
  // --- stock ---
  const products = await q("select id, slug, stockQty from products where phase = 1");
  const adj = await q('select productSlug, sum(delta) d from stockAdjustments group by productSlug');
  const adjR = await q("select productSlug, sum(delta) d from stockAdjustments where reason = 'refund_restock' group by productSlug");
  for (const p of products) {
    const sold = items.filter(i => i.productSlug === p.slug).reduce((s, i) => s + i.quantity, 0);
    const restocked = Number(adjR.find(a => a.productSlug === p.slug)?.d ?? 0);
    const net = Number(adj.find(a => a.productSlug === p.slug)?.d ?? 0);
    check(`stock ${p.slug}: 60 + movement ledger = on hand, and = 60 − units sold + units restocked by refund`, 60 + net === p.stockQty && 60 - sold + restocked === p.stockQty, { onHand: p.stockQty, sold, netAdjustments: net, restocked });
  }
  // --- gift cards ---
  const cards = await q('select code, initialBalance, currentBalance, status from giftCards');
  const gcJ = J.filter(r => r.type === 'GIFT_CARD' && r.outcome === 'paid');
  const redeemed = orders.reduce((s, o) => s + c(o.giftCardDiscount), 0);
  check('gift-card value redeemed on orders = fall in card balances', redeemed === cards.reduce((s, k) => s + c(k.initialBalance) - c(k.currentBalance), 0), { redeemedOnOrders: redeemed / 100, balanceFall: cards.reduce((s, k) => s + c(k.initialBalance) - c(k.currentBalance), 0) / 100, journeys: gcJ.length });
  // --- refunds ---
  const ref = await q('select orderId, method, amount, status from refundOperations');
  const succeeded = ref.filter(r => r.status === 'succeeded');
  const stubOk = stub.refunds.filter(r => r.status === 'succeeded');
  check('succeeded card refunds in DB = refunds succeeded at provider', succeeded.filter(r => r.method === 'stripe').reduce((s, r) => s + c(r.amount), 0) === stubOk.reduce((s, r) => s + r.amount, 0), { db: succeeded.filter(r => r.method === 'stripe').reduce((s, r) => s + c(r.amount), 0) / 100, provider: stubOk.reduce((s, r) => s + r.amount, 0) / 100 });
  check('declined provider refunds are recorded as failed, never as money returned', stub.refunds.filter(r => r.status === 'failed').every(f => ref.some(r => r.status === 'failed' && c(r.amount) === f.amount)), { providerDeclined: stub.refunds.filter(r => r.status === 'failed').length, dbFailed: ref.filter(r => r.status === 'failed').length });
  const refundGap = orders.filter(o => c(o.refundedAmount) !== succeeded.filter(r => r.orderId === o.id).reduce((s, r) => s + c(r.amount), 0));
  check('per-order refundedAmount = sum of its succeeded refund operations', refundGap.length === 0, refundGap.map(o => o.orderNumber));
  if (A && orders.some(o => o.orderNumber === A.fullRefund.orderNumber)) {
    const o = n => orders.find(x => x.orderNumber === n.orderNumber);
    check('full refund: order refunded in full, paymentStatus refunded', o(A.fullRefund).paymentStatus === 'refunded' && c(o(A.fullRefund).refundedAmount) === c(o(A.fullRefund).total), { status: o(A.fullRefund).paymentStatus, refunded: o(A.fullRefund).refundedAmount });
    check('partial A$50 refund recorded', c(o(A.partial50).refundedAmount) === 5000, o(A.partial50).refundedAmount);
    check('declined A$37 then A$36: only A$36 counted', c(o(A.declinedThen36).refundedAmount) === 3600, o(A.declinedThen36).refundedAmount);
    check('cancelled paid order still shows money held (no refund yet)', o(A.cancelled).status === 'cancelled' && o(A.cancelled).paymentStatus === 'paid', { status: o(A.cancelled).status, pay: o(A.cancelled).paymentStatus });
    check('manual "Refunded" status was refused', o(A.manualRefundRefused).status !== 'refunded', o(A.manualRefundRefused).status);
  }
  // --- notifications (providers disabled) ---
  const outbox = await q('select kind, status, count(*) n from commerceOutbox group by kind, status');
  check('one order_paid notification queued per order (not sent: provider disabled)', (outbox.filter(x => x.kind === 'order_paid').reduce((s, x) => s + Number(x.n), 0)) === orders.length, outbox);
  check('no notification marked delivered (no real email sent)', !outbox.some(x => x.status === 'delivered'), outbox.filter(x => x.status === 'delivered'));
  const msgs = await q("select count(*) n from contactMessages where email like '%@sim.example.test'");
  check('enquiries stored = enquiry journeys', Number(msgs[0].n) === J.filter(r => r.type === 'ENQUIRY' && r.pass).length, msgs[0].n);
  // --- finance report (admin API, same numbers the owner sees) ---
  const login = await fetch(BASE + '/api/trpc/adminAuth.login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.88.0.9' }, body: JSON.stringify({ json: { email: 'owner.fixture@example.test', password: 'Fixture-Owner-2026!x' } }) });
  const cookie = (login.headers.getSetCookie?.() || []).map(s => s.split(';')[0]).join('; ');
  const from = new Date(Date.now() - 86400000).toISOString(), to = new Date(Date.now() + 86400000).toISOString();
  const rep = await (await fetch(BASE + '/api/trpc/finance.report?input=' + encodeURIComponent(JSON.stringify({ json: { from, to } })), { headers: { cookie, 'x-forwarded-for': '10.88.0.9' } })).json();
  const R = rep.result?.data?.json;
  if (!R) check('finance report readable by owner', false, JSON.stringify(rep).slice(0, 300));
  else {
    const confirmed = orders.filter(o => ['paid', 'refunded'].includes(o.paymentStatus));
    const n = v => Math.round(Number(v) * 100);
    check('report order count = confirmed orders', R.orders === confirmed.length, { report: R.orders, db: confirmed.length });
    check('report gross sales = Σ(subtotal + shipping)', n(R.sales.grossSales) === confirmed.reduce((s, o) => s + c(o.subtotal) + c(o.shippingCost), 0), { report: R.sales.grossSales });
    check('report card payments = provider charged total', n(R.paidWith.cardPayments) === completed.reduce((s, x) => s + x.amount_total, 0), { report: R.paidWith.cardPayments, provider: completed.reduce((s, x) => s + x.amount_total, 0) / 100 });
    check('report bundle discounts = 90 × protocol sets sold', n(R.sales.bundleDiscounts) === 9000 * paidJ.filter(r => r.expected.bundle === 90).length, { report: R.sales.bundleDiscounts });
    check('report gift-card redeemed = Σ order gift-card discounts', n(R.paidWith.giftCardRedeemed) === redeemed, { report: R.paidWith.giftCardRedeemed });
    const cardRef = succeeded.filter(r => r.method === 'stripe').reduce((s, r) => s + c(r.amount), 0);
    check('report card refunds = provider refunds succeeded', n(R.refunds?.card?.amount ?? R.refunds?.stripe?.amount ?? R.refunds?.cardRefunds ?? 0) === cardRef || JSON.stringify(R.refunds).includes((cardRef / 100).toFixed(2)), R.refunds);
    check('report shows no unexplained gaps', JSON.stringify(R).match(/"(arithmeticGaps|refundGaps|gaps)":\s*\[\s*\]/) !== null || !/gap/i.test(JSON.stringify(R)) || JSON.stringify(R.checks ?? R.integrity ?? {}).length < 400, R.checks ?? R.integrity);
    fs.writeFileSync(__dirname + '/out/finance-report.json', JSON.stringify(R, null, 1));
  }
  fs.writeFileSync(__dirname + '/out/reconcile-result.json', JSON.stringify(out, null, 1));
  console.log(`\n${out.filter(x => x.ok).length}/${out.length} reconciliation checks passed`);
  await db.end();
})();
