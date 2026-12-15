import AdminLayout from "@/components/AdminLayout";
import AdminContextSetter from "@/components/AdminContextSetter";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import {
  Package,
  ShoppingCart,
  MessageSquare,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Link } from "wouter";

const money = (value: number | string) =>
  new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 2,
  }).format(Number(value));
const options = { staleTime: 30_000, refetchInterval: 60_000 };
export default function AdminOverview() {
  const [days, setDays] = useState(30);
  const stats = trpc.admin.stats.useQuery(undefined, options);
  const revenue = trpc.admin.revenueByDay.useQuery({ days }, options);
  const recent = trpc.admin.recentOrders.useQuery({ limit: 6 }, options);
  const stock = trpc.products.lowStock.useQuery(undefined, options);
  const queries = [stats, revenue, recent, stock];
  const refresh = () => Promise.all(queries.map(query => query.refetch()));
  const updating = queries.some(query => query.isFetching);
  const dateLabel = (date: string) =>
    new Date(date + "T12:00:00").toLocaleDateString("en-AU", {
      month: "short",
      day: "numeric",
    });
  const chart =
    revenue.data?.map(row => ({
      ...row,
      label: dateLabel(row.date),
      revenue: Number(row.revenue),
    })) ?? [];
  const total = chart.reduce((sum, row) => sum + row.revenue, 0);
  const value = (number: number | undefined, asMoney = false) =>
    stats.isLoading
      ? "…"
      : stats.isError
        ? "Unavailable"
        : asMoney
          ? money(number ?? 0)
          : (number ?? 0).toLocaleString("en-AU");
  return (
    <AdminLayout>
      <AdminContextSetter context={{ kind: "overview", label: "Store overview" }} />
      <div className="admin-dashboard">
        <div className="admin-dashboard-heading">
          <div>
            <p className="admin-eyebrow">Your store at a glance</p>
            <h1>Good things, in order.</h1>
            <p className="admin-muted">
              A clear view of sales, fulfilment and the customers who need you.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="admin-muted text-xs" aria-live="polite">
              {stats.dataUpdatedAt
                ? `Updated ${new Date(stats.dataUpdatedAt).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}`
                : stats.isError
                  ? "Store data unavailable"
                  : "Loading store data"}
            </span>
            <button
              className="admin-button-secondary"
              onClick={refresh}
              disabled={updating}
            >
              <RefreshCw size={14} className={updating ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>
        {stats.isError && (
          <div className="admin-error" role="alert">
            Store totals could not be loaded. The figures below are unavailable,
            rather than zero. Use Refresh to retry.
          </div>
        )}
        <section className="admin-kpis" aria-label="All-time store totals">
          {[
            {
              label: "Net order sales · AUD",
              amount: value(stats.data?.totalRevenue, true),
              detail: stats.data?.refundAccounting === "legacy_final_status"
                ? "All time · refunded orders excluded; partial-refund totals unavailable until schema reconciliation"
                : "All time · includes credit, less recorded refunds",
            },
            {
              label: "Orders",
              amount: value(stats.data?.totalOrders),
              detail: "All recorded orders",
            },
            {
              label: "Customers",
              amount: value(stats.data?.totalCustomers),
              detail: "Accounts and guest customers",
            },
            {
              label: "Products",
              amount: value(stats.data?.totalProducts),
              detail: "All catalogue entries",
            },
          ].map(kpi => (
            <div className="admin-kpi" key={kpi.label}>
              <p className="admin-eyebrow">{kpi.label}</p>
              <strong>{kpi.amount}</strong>
              <p className="admin-muted">{kpi.detail}</p>
            </div>
          ))}
        </section>
        <section aria-labelledby="priority-heading">
          <div className="admin-panel-heading">
            <h2 id="priority-heading" className="text-sm font-medium">
              Start here
            </h2>
            <Link href="/admin/operations">
              Review the operational queue
            </Link>
          </div>
          <div className="admin-priorities">
            <Link href="/admin/orders" className="admin-priority">
              <ShoppingCart size={21} />
              <div>
                <strong>
                  {stats.data
                    ? `${stats.data.pendingOrders} orders to fulfil`
                    : "Review orders"}
                </strong>
                <span>Paid orders awaiting dispatch</span>
              </div>
              <ArrowUpRight size={16} />
            </Link>
            <Link href="/admin/products" className="admin-priority">
              <Package size={21} />
              <div>
                <strong>
                  {stats.data
                    ? `${stats.data.lowStockCount} stock alerts`
                    : "Review stock"}
                </strong>
                <span>Check availability and replenishment</span>
              </div>
              <ArrowUpRight size={16} />
            </Link>
            <Link href="/admin/messages" className="admin-priority">
              <MessageSquare size={21} />
              <div>
                <strong>
                  {stats.data
                    ? `${stats.data.unreadMessages} unread message${stats.data.unreadMessages === 1 ? "" : "s"}`
                    : "Review messages"}
                </strong>
                <span>Keep customer conversations moving</span>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </section>
        <Link href="/admin/analytics" className="admin-insight-notice">
          <ArrowUpRight size={18} />
          <span>
            <strong>Understand your sales.</strong> See period comparisons,
            measured checkout drop-off and evidence-based next actions.
          </span>
        </Link>
        <div className="admin-chart-grid">
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Net order sales</h2>
                <p className="admin-muted">
                  {revenue.isError
                    ? "Unavailable"
                    : revenue.isLoading
                      ? "Loading…"
                      : `${money(total)} over ${days} days`}
                </p>
              </div>
              <label className="text-xs flex items-center gap-2">
                Period
                <select
                  aria-label="Sales period"
                  className="border border-[#2D2C2C]/20 p-2 bg-white"
                  value={days}
                  onChange={e => setDays(Number(e.target.value))}
                >
                  <option value={7}>7 days</option>
                  <option value={30}>30 days</option>
                  <option value={90}>90 days</option>
                </select>
              </label>
            </div>
            {revenue.isError ? (
              <p role="alert" className="admin-error">
                Sales history could not be loaded. Refresh to retry.
              </p>
            ) : revenue.isLoading ? (
              <div className="admin-empty" role="status">
                Loading sales history…
              </div>
            ) : chart.every(day => day.orderCount === 0) ? (
              <div className="admin-empty">
                No paid orders in this period. Sales will appear after payment
                is confirmed.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart
                  data={chart}
                  margin={{ top: 8, right: 6, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="admin-sales"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#6B7A3E"
                        stopOpacity={0.24}
                      />
                      <stop offset="100%" stopColor="#6B7A3E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#E6E6DC" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#64665D", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    width={58}
                    tick={{ fill: "#64665D", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={v => `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#FFFFFF",
                      border: "1px solid #D8D8CC",
                      fontSize: 12,
                    }}
                    formatter={(v: any) => [money(v), "Net order sales"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#6B7A3E"
                    strokeWidth={2}
                    fill="url(#admin-sales)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
            <p className="admin-muted" style={{ fontSize: 10, marginTop: 16 }}>
              Order value including shipping and applied credit, less recorded
              refunds. Refunds are attributed to the original order date; this
              is not a cash-flow report.
            </p>
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <h2>Stock to review</h2>
              <Link href="/admin/products">Manage stock</Link>
            </div>
            {stock.isError ? (
              <p role="alert" className="admin-error">
                Stock data is unavailable.
              </p>
            ) : stock.isLoading ? (
              <p className="admin-empty">Loading stock…</p>
            ) : !stock.data?.length ? (
              <div className="admin-empty">
                <ShieldCheck
                  className="mx-auto mb-3 text-[#6B7A3E]"
                  size={26}
                />
                Low-stock check completed. No catalogue item currently meets its active alert threshold.
              </div>
            ) : (
              stock.data.slice(0, 5).map(product => (
                <Link
                  href="/admin/products"
                  key={product.id}
                  className="admin-order-row"
                >
                  <div>
                    <strong>{product.name}</strong>
                    <p>
                      {product.stockQty === 0
                        ? "Out of stock"
                        : "Available to sell"}
                    </p>
                  </div>
                  <strong
                    className={
                      product.stockQty === 0 ? "text-red-700" : "text-[#586633]"
                    }
                  >
                    {product.stockQty} left
                  </strong>
                </Link>
              ))
            )}
          </section>
        </div>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Recent orders</h2>
              <p className="admin-muted">
                Open an order to review payment and fulfilment.
              </p>
            </div>
            <Link href="/admin/orders">View all orders</Link>
          </div>
          {recent.isError ? (
            <p role="alert" className="admin-error">
              Recent orders could not be loaded.
            </p>
          ) : recent.isLoading ? (
            <div className="admin-empty">Loading orders…</div>
          ) : !recent.data?.length ? (
            <div className="admin-empty">
              No orders yet. Confirmed purchases will appear here.
            </div>
          ) : (
            recent.data.map(order => (
              <Link
                href={`/admin/orders?order=${order.id}`}
                key={order.id}
                className="admin-order-row"
              >
                <div className="min-w-0">
                  <strong>{order.orderNumber}</strong>
                  <span className="admin-status">
                    {order.status.replaceAll("_", " ")}
                  </span>
                  <p className="truncate">
                    {order.customerName || order.customerEmail}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <strong>{money(order.total)}</strong>
                  <p>{new Date(order.createdAt).toLocaleDateString("en-AU")}</p>
                </div>
              </Link>
            ))
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
