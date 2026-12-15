import { useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, RefreshCw, ShieldCheck, Info } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/lib/trpc";
import FinancialSummaryPanel from "@/components/FinancialSummaryPanel";
const money = (n: number) =>
  new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  }).format(n);
const label = (s: string) => s.replaceAll("_", " ");
const stepLabels: Record<string, string> = {
  page_view: "Visited the store",
  add_to_cart: "Added to cart",
  begin_checkout: "Started checkout",
  purchase: "Returned with a paid receipt",
};
export default function AdminAnalytics() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const report = trpc.analytics.businessReport.useQuery(
    { days },
    { staleTime: 60_000, retry: false }
  );
  const d = report.data;
  return (
    <AdminLayout>
      <div className="admin-dashboard">
        <FinancialSummaryPanel />
        <div className="admin-dashboard-heading">
          <div>
            <p className="admin-eyebrow">
              Business insights / sales & conversion
            </p>
            <h1>Sales, explained.</h1>
            <p className="admin-muted">
              What changed, where shoppers stop, and what to investigate next.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <label className="admin-muted">
              Period{" "}
              <select
                aria-label="Insights period"
                className="border p-2 bg-white"
                value={days}
                onChange={e => setDays(Number(e.target.value) as 7 | 30 | 90)}
              >
                <option value={7}>7 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
              </select>
            </label>
            <button
              className="admin-button-secondary"
              disabled={report.isFetching}
              onClick={() => report.refetch()}
            >
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>
        </div>
        {report.isError ? (
          <div role="alert" className="admin-error">
            Insights could not be loaded. {report.error.message}{" "}
            <button className="underline" onClick={() => report.refetch()}>
              Try again
            </button>
          </div>
        ) : !d ? (
          <div className="admin-panel admin-empty" role="status">
            Preparing your business insights…
          </div>
        ) : (
          <>
            <div className="admin-insight-notice">
              <ShieldCheck size={18} />
              <p>
                Sales come from paid order records. Browsing insights cover
                consenting visitors only. No customer names, email addresses,
                raw searches or skin answers are shown here.
              </p>
            </div>
            <section
              className="admin-kpis"
              aria-label="Selected period performance"
            >
              {[
                {
                  title: "Net order sales · AUD",
                  value: money(d.metrics.sales),
                  note:
                    d.metrics.salesChange === null
                      ? "No previous sales baseline"
                      : `${d.metrics.salesChange > 0 ? "+" : ""}${d.metrics.salesChange}% vs previous ${days} days`,
                },
                {
                  title: "Paid orders",
                  value: d.metrics.orders.toLocaleString(),
                  note:
                    d.metrics.ordersChange === null
                      ? "No previous orders baseline"
                      : `${d.metrics.ordersChange > 0 ? "+" : ""}${d.metrics.ordersChange}% vs previous ${days} days`,
                },
                {
                  title: "Net average order",
                  value: d.metrics.aov === null ? "—" : money(d.metrics.aov),
                  note: "Net sales ÷ paid orders",
                },
                {
                  title: "Repeat-order share",
                  value:
                    d.metrics.repeatRate === null
                      ? "—"
                      : `${d.metrics.repeatRate}%`,
                  note: "Order followed an earlier purchase",
                },
              ].map(m => (
                <div className="admin-kpi" key={m.title}>
                  <p className="admin-eyebrow">{m.title}</p>
                  <strong>{m.value}</strong>
                  <p className="admin-muted">{m.note}</p>
                </div>
              ))}
            </section>
            <section aria-labelledby="actions-title">
              <div className="admin-panel-heading">
                <div>
                  <h2 id="actions-title" className="font-medium">
                    Your next best investigations
                  </h2>
                  <p className="admin-muted">
                    Rules grounded in this period’s evidence. Recommendations
                    are not automatic decisions.
                  </p>
                </div>
              </div>
              <div className="admin-action-grid">
                {d.actions.map((a, i) => (
                  <article className="admin-panel" key={a.title}>
                    <div className="flex justify-between mb-4">
                      <span className="admin-eyebrow">
                        {String(i + 1).padStart(2, "0")} /{" "}
                        {a.priority === "high"
                          ? "Review first"
                          : a.priority === "medium"
                            ? "Opportunity"
                            : "Context"}
                      </span>
                      <ArrowUpRight size={16} />
                    </div>
                    <h2>{a.title}</h2>
                    <p className="admin-muted mt-3">{a.evidence}</p>
                    <p className="text-sm leading-relaxed my-4">{a.action}</p>
                    <p className="admin-muted text-xs mb-4">{a.confidence}</p>
                    <Link
                      href={a.href}
                      className="underline text-xs underline-offset-4"
                    >
                      Investigate
                    </Link>
                  </article>
                ))}
              </div>
            </section>
            <div className="admin-detail-grid">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Where the journey stops</h2>
                    <p className="admin-muted">
                      Consented sessions that completed each step in order.
                    </p>
                  </div>
                </div>
                {d.funnel.map((s, i) => (
                  <div key={s.step} className="mb-5">
                    <div className="flex justify-between text-xs gap-3 mb-2">
                      <span>
                        {i + 1}. {stepLabels[s.step]}
                      </span>
                      <strong>{s.count}</strong>
                    </div>
                    <div className="admin-funnel-track">
                      <div
                        style={{
                          width: `${d.funnel[0].count ? Math.max(0, (s.count / d.funnel[0].count) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <p className="admin-muted mt-1">
                      {i === 0
                        ? "Measured visits; excludes visitors who declined analytics"
                        : s.rate === null
                          ? "No previous step to compare"
                          : `${s.rate}% progressed from the preceding step`}
                    </p>
                  </div>
                ))}
                <p className="admin-muted">
                  This is a same-session journey, not all orders. Direct
                  checkout, different devices, declined consent and purchases
                  without a return visit can be absent. Drop-off suggests where
                  to investigate, not why.
                </p>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>How much can we trust this?</h2>
                  <Info size={17} />
                </div>
                <dl className="admin-quality">
                  <div>
                    <dt>Consented visit sessions</dt>
                    <dd>{d.quality.consentedSessions}</dd>
                  </div>
                  <div>
                    <dt>Observed purchase sessions</dt>
                    <dd>{d.quality.observedPurchaseSessions}</dd>
                  </div>
                  <div>
                    <dt>Paid order records</dt>
                    <dd>{d.metrics.orders}</dd>
                  </div>
                  <div>
                    <dt>Orders with recorded refunds</dt>
                    <dd>{d.metrics.refundedOrders}</dd>
                  </div>
                  <div>
                    <dt>Last browser event</dt>
                    <dd>
                      {d.quality.lastEventAt
                        ? new Date(d.quality.lastEventAt).toLocaleString(
                            "en-AU"
                          )
                        : "No events yet"}
                    </dd>
                  </div>
                </dl>
                <p className="admin-muted mt-5">
                  {d.quality.consentedSessions < 30
                    ? "Early sample: avoid strong conversion conclusions. At least 30 sessions is an operating threshold, not statistical significance."
                    : "This is a consented sample and may differ from all customers. Test changes with a comparison group before attributing uplift."}
                </p>
                <p className="admin-muted mt-4">
                  No ad costs are connected, so this report does not claim ROAS,
                  profit or acquisition cost.
                </p>
              </section>
            </div>
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Products that deserve attention</h2>
                  <p className="admin-muted">
                    Connect observed interest with sales, stock and waitlist
                    demand.
                  </p>
                </div>
                <Link href="/admin/products">Manage products</Link>
              </div>
              <div className="admin-table-scroll">
                <table className="admin-insights-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>View sessions</th>
                      <th>Add sessions</th>
                      <th>Units ordered</th>
                      <th>Stock now</th>
                      <th>Waitlist requests</th>
                      <th>Estimated cover</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.products.map(p => (
                      <tr key={p.slug}>
                        <td>{p.name}</td>
                        <td>{p.views}</td>
                        <td>{p.adds}</td>
                        <td>{p.units}</td>
                        <td>{p.stockQty}</td>
                        <td>{p.waiters}</td>
                        <td>
                          {p.daysCover === null
                            ? "Insufficient sales"
                            : `${p.daysCover} days`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!d.products.length && (
                <p className="admin-empty">No catalogue products yet.</p>
              )}
              <p className="admin-muted mt-4">
                Units are gross ordered quantities, including subsequently
                refunded orders; item-level return allocation is unavailable.
                Cover uses stock ÷ average daily units ordered, with at least 5
                units observed. It is a simple estimate, not a seasonal demand
                forecast.
              </p>
            </section>
            <div className="admin-detail-grid">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>Which channels bring measured visits?</h2>
                </div>
                {d.channels.length ? (
                  <div className="admin-table-scroll">
                    <table className="admin-insights-table">
                      <thead>
                        <tr>
                          <th>Entry channel</th>
                          <th>Visits</th>
                          <th>Purchase sessions</th>
                          <th>Observed rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.channels.map(c => (
                          <tr key={c.channel}>
                            <td className="capitalize">{label(c.channel)}</td>
                            <td>{c.visits}</td>
                            <td>{c.purchases}</td>
                            <td>
                              {c.visits >= 30
                                ? `${Math.round((c.purchases / c.visits) * 1000) / 10}%`
                                : "Small sample"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="admin-empty">
                    Channel data appears after shoppers opt into analytics.
                  </p>
                )}
                <p className="admin-muted mt-4">
                  Coarse first-observed session attribution. Referrer
                  restrictions and missing tags limit accuracy; these are not
                  causal campaign results.
                </p>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>What shoppers are trying to find</h2>
                </div>
                {d.searches.length ? (
                  d.searches.map(s => (
                    <div className="admin-order-row" key={s.category}>
                      <strong className="capitalize">
                        {label(s.category)}
                      </strong>
                      <span>
                        {s.searches} searches · {s.noResults} no results
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="admin-empty">
                    No consented search events yet. Only broad categories are
                    collected.
                  </p>
                )}
                <div className="mt-6 pt-5 border-t">
                  <h2>Routine quiz</h2>
                  <p className="admin-muted mt-2">
                    {d.quiz.started} measured starts · {d.quiz.completed}{" "}
                    completed in the same session. Quiz answers and skin details
                    are excluded from analytics.
                  </p>
                </div>
              </section>
            </div>
            <details className="admin-panel">
              <summary className="cursor-pointer text-sm">
                Metric definitions and collection rules
              </summary>
              <div className="admin-muted mt-4 space-y-3">
                <p>
                  The period is the last {days} × 24 hours, compared with the
                  preceding equal window. Last refreshed{" "}
                  {new Date(d.generatedAt).toLocaleString("en-AU")}.
                </p>
                <p>
                  Net order sales include shipping and applied gift/store
                  credit, less recorded refunds, attributed to the original
                  order date. They are not cash flow or profit. Paid-order
                  counts include subsequently refunded orders.
                </p>
                <p>
                  Repeat-order share counts orders with an earlier paid purchase
                  using the same email, including earlier refunded purchases. It
                  is not a cohort retention rate and does not identify a unique
                  household.
                </p>
                <p>
                  Analytics is optional and off by default. The server requires
                  a signed consent cookie and a current matching consent record.
                  It strips arbitrary metadata, raw search queries and referrer
                  URLs. Accounts and admin pages do not emit these events.
                </p>
                <p>
                  Operational records have a separate purpose from analytics or
                  marketing consent. Marketing email permission must be checked
                  independently before contacting anyone.
                </p>
              </div>
            </details>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
