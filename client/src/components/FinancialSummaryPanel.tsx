import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";

const fmt = (n: number) => `A$${n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Financial summary from order and refund records (not marketing analytics).
 * Dates are whole UTC days; the end date is included.
 */
export default function FinancialSummaryPanel() {
  const today = new Date();
  const [from, setFrom] = useState(isoDay(new Date(Date.now() - 29 * 86_400_000)));
  const [to, setTo] = useState(isoDay(today));
  const range = useMemo(() => {
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(new Date(`${to}T00:00:00.000Z`).getTime() + 86_400_000);
    return Number.isNaN(+start) || Number.isNaN(+end) || +start >= +end ? null : { from: start.toISOString(), to: end.toISOString() };
  }, [from, to]);
  const report = trpc.finance.report.useQuery(range ?? { from: "", to: "" }, { enabled: !!range, retry: 1, staleTime: 60_000 });
  const r = report.data;
  const integrityIssues = r ? Object.values(r.integrity).reduce((a, b) => a + b, 0) : 0;
  return (
    <section className="admin-panel" aria-labelledby="finance-heading" data-finance-state={!range ? "invalid" : report.isLoading ? "loading" : report.isError ? "unavailable" : "ready"}>
      <h2 id="finance-heading">Financial summary</h2>
      <p className="admin-muted text-xs">From confirmed orders and recorded refunds only. Pending and failed payments are never counted as sales.</p>
      <div className="flex flex-wrap gap-3 items-end my-3">
        <label className="text-xs">From <input type="date" className="border p-1 bg-white" value={from} onChange={e => setFrom(e.target.value)} aria-label="Report start date" /></label>
        <label className="text-xs">To (inclusive) <input type="date" className="border p-1 bg-white" value={to} onChange={e => setTo(e.target.value)} aria-label="Report end date" /></label>
      </div>
      {!range && <p className="text-xs text-amber-700">Choose a start date on or before the end date.</p>}
      {report.isLoading && range && <p className="text-xs">Loading financial records…</p>}
      {report.isError && (
        <p className="text-xs text-amber-700">Financial records are unavailable right now. These are not zero figures. <button type="button" className="underline" onClick={() => report.refetch()}>Retry</button></p>
      )}
      {r && (
        <>
          {integrityIssues > 0 && (
            <p className="text-xs text-red-700 my-2" role="alert">
              {integrityIssues} record(s) need checking: {r.integrity.ordersWhereValueDoesNotEqualPayments} order value mismatch, {r.integrity.paymentIntentsRecordedOnMoreThanOneOrder} duplicated payment, {r.integrity.ordersWhereRefundTotalDiffersFromRefundRecords} refund total mismatch.
            </p>
          )}
          <table className="text-xs w-full max-w-xl">
            <tbody>
              <tr><td>Confirmed orders</td><td className="text-right">{r.orders}</td></tr>
              <tr><td>Product value before discounts</td><td className="text-right">{fmt(r.sales.productValueBeforeDiscounts)}</td></tr>
              <tr><td>Bundle discounts</td><td className="text-right">−{fmt(r.sales.bundleDiscounts)}</td></tr>
              <tr><td>Shipping charged</td><td className="text-right">{fmt(r.sales.shippingCharged)}</td></tr>
              <tr className="font-semibold"><td>Gross sales (after discounts, incl. shipping)</td><td className="text-right">{fmt(r.sales.grossSales)}</td></tr>
              <tr><td>Paid by card</td><td className="text-right">{fmt(r.paidWith.cardPayments)}</td></tr>
              <tr><td>Paid by gift card</td><td className="text-right">{fmt(r.paidWith.giftCardRedeemed)}</td></tr>
              <tr><td>Paid by store credit</td><td className="text-right">{fmt(r.paidWith.storeCreditRedeemed)}</td></tr>
              <tr><td>Card refunds recorded in period</td><td className="text-right">−{fmt(r.refunds.cardRefunds)}</td></tr>
              <tr><td>Store-credit refunds recorded in period</td><td className="text-right">{fmt(r.refunds.storeCreditRefunds)}</td></tr>
              <tr className="font-semibold"><td>Net card receipts</td><td className="text-right">{fmt(r.netReceipts)}</td></tr>
              <tr><td>GST estimate on net card receipts (1/11)</td><td className="text-right">{fmt(r.gstEstimate.onNetCardReceipts)}</td></tr>
            </tbody>
          </table>
          <h3 className="text-xs font-semibold mt-4">Balances customers can still spend</h3>
          <table className="text-xs w-full max-w-xl" data-finance-balances>
            <tbody>
              <tr><td>Gift cards ({r.balances.giftCards.cards} cards)</td><td className="text-right">{fmt(r.balances.giftCards.spendable)}</td></tr>
              {Object.entries(r.balances.giftCards.byKind).map(([kind, v]) => (
                <tr key={kind}><td className="pl-3">{kind === "purchased" ? "Purchased" : kind === "promotional" ? "Promotional" : "Type not recorded"} ({v.cards})</td><td className="text-right">{fmt(v.balance)}</td></tr>
              ))}
              {r.balances.giftCards.expiredWithBalance.cards > 0 && (
                <tr><td>Expired gift cards with a balance ({r.balances.giftCards.expiredWithBalance.cards})</td><td className="text-right">{fmt(r.balances.giftCards.expiredWithBalance.balance)}</td></tr>
              )}
              <tr><td>Store credit ({r.balances.storeCredit.customers} customers)</td><td className="text-right">{fmt(r.balances.storeCredit.spendable)}</td></tr>
              <tr><td>Loyalty points ({r.balances.loyaltyPoints.customers} customers)</td><td className="text-right">{r.balances.loyaltyPoints.outstanding.toLocaleString("en-AU")} pts</td></tr>
              <tr><td>Referral codes issued / used / rewards sent</td><td className="text-right">{r.balances.referrals.codesIssued} / {r.balances.referrals.codesUsed} / {r.balances.referrals.referrerRewardsSent}</td></tr>
            </tbody>
          </table>
          <p className="admin-muted text-[11px] mt-1">{r.definitions.balances} {r.balances.loyaltyPoints.note} {r.balances.referrals.note}</p>
          {r.notCountedAsSales.length > 0 && (
            <p className="text-xs mt-2">Not counted: {r.notCountedAsSales.map(x => `${x.orders} ${x.paymentStatus} (${fmt(x.value)})`).join(", ")}.</p>
          )}
          <p className="admin-muted text-[11px] mt-2">{r.definitions.attribution} {r.definitions.gst} {r.definitions.giftCards}</p>
          {r.products.length > 0 && (
            <table className="text-xs w-full max-w-xl mt-3">
              <thead><tr><th className="text-left">Product</th><th className="text-right">Units</th><th className="text-right">Value before discounts</th></tr></thead>
              <tbody>{r.products.map(p => <tr key={p.productSlug ?? p.productName}><td>{p.productName}</td><td className="text-right">{p.units}</td><td className="text-right">{fmt(p.lineValueBeforeDiscounts)}</td></tr>)}</tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
