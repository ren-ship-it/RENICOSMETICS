/**
 * AdminMerchandisingPage /admin/merchandising
 *
 * Merchandising analytics dashboard showing:
 * - Recommendation block CTR (views vs clicks vs add-to-cart)
 * - Purchase funnel drop-off (view_item → add_to_cart → begin_checkout → purchase)
 * - Top co-purchased product pairs
 * - Date range selector (7 / 30 / 90 days)
 */
import { useState } from "react";
import { BarChart3, TrendingUp, ShoppingBag, Eye, MousePointerClick, Package } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/lib/trpc";

const RANGES = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
];

const BLOCK_LABELS: Record<string, string> = {
  complete_protocol: "Complete Your Protocol",
  frequently_bought: "Frequently Bought Together",
  recently_viewed: "Recently Viewed",
  cart_suggestion: "Cart Suggestions",
};

const FUNNEL_LABELS: Record<string, string> = {
  view_item: "Product Views",
  add_to_cart: "Add to Cart",
  begin_checkout: "Begin Checkout",
  purchase: "Purchase",
};

export default function AdminMerchandisingPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = trpc.merchandising.stats.useQuery({ days });

  // Build CTR table from ctrRows
  const ctrByBlock: Record<string, { views: number; clicks: number; addToCart: number }> = {};
  (data?.ctrRows ?? []).forEach(row => {
    if (!ctrByBlock[row.blockType]) ctrByBlock[row.blockType] = { views: 0, clicks: 0, addToCart: 0 };
    if (row.eventType === "view") ctrByBlock[row.blockType].views = Number(row.count);
    if (row.eventType === "click") ctrByBlock[row.blockType].clicks = Number(row.count);
    if (row.eventType === "add_to_cart") ctrByBlock[row.blockType].addToCart = Number(row.count);
  });

  const funnelSteps = ["view_item", "add_to_cart", "begin_checkout", "purchase"];
  const funnelCounts = data?.funnelCounts ?? {};
  const maxFunnel = Math.max(...funnelSteps.map(s => Number(funnelCounts[s] ?? 0)), 1);

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: "#2D2C2C" }}>
              Merchandising Analytics
            </h1>
            <p className="text-sm mt-1" style={{ color: "#566172" }}>
              Recommendation performance, funnel drop-off, and product affinity
            </p>
          </div>
          <div className="flex items-center gap-2">
            {RANGES.map(r => (
              <button
                key={r.value}
                type="button"
                onClick={() => setDays(r.value)}
                className="px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  background: days === r.value ? "#2D2C2C" : "transparent",
                  color: days === r.value ? "#EAEADF" : "#566172",
                  border: "1px solid rgba(45,44,44,0.15)",
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-40 rounded" style={{ background: "#F5F4EF" }}>
                <div className="h-full reni-shimmer" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* ── Recommendation CTR Table ── */}
            <section className="mb-10">
              <div className="flex items-center gap-2 mb-4">
                <MousePointerClick size={16} style={{ color: "#6B7A3E" }} />
                <h2 className="text-sm font-semibold tracking-wide uppercase" style={{ color: "#2D2C2C" }}>
                  Recommendation Block Performance
                </h2>
              </div>

              {Object.keys(ctrByBlock).length === 0 ? (
                <div
                  className="text-center py-12 text-sm"
                  style={{ background: "#F5F4EF", color: "#566172" }}
                >
                  No recommendation events recorded in this period.
                  Events are tracked when customers view or interact with recommendation blocks.
                </div>
              ) : (
                <div style={{ border: "1px solid rgba(45,44,44,0.08)" }}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ background: "#F5F4EF", borderBottom: "1px solid rgba(45,44,44,0.08)" }}>
                        <th className="text-left px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>Block</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>
                          <span className="flex items-center justify-end gap-1"><Eye size={11} /> Views</span>
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>
                          <span className="flex items-center justify-end gap-1"><MousePointerClick size={11} /> Clicks</span>
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>
                          <span className="flex items-center justify-end gap-1"><ShoppingBag size={11} /> Add to Cart</span>
                        </th>
                        <th className="text-right px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>CTR</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>Cart Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(ctrByBlock).map(([blockType, counts], idx) => {
                        const ctr = counts.views > 0 ? ((counts.clicks / counts.views) * 100).toFixed(1) : "—";
                        const cartRate = counts.views > 0 ? ((counts.addToCart / counts.views) * 100).toFixed(1) : "—";
                        return (
                          <tr
                            key={blockType}
                            style={{ borderBottom: "1px solid rgba(45,44,44,0.05)", background: idx % 2 === 0 ? "white" : "#FAFAF7" }}
                          >
                            <td className="px-4 py-3 font-medium" style={{ color: "#2D2C2C" }}>
                              {BLOCK_LABELS[blockType] ?? blockType}
                            </td>
                            <td className="px-4 py-3 text-right" style={{ color: "rgba(45,44,44,0.7)" }}>{counts.views.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right" style={{ color: "rgba(45,44,44,0.7)" }}>{counts.clicks.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right" style={{ color: "rgba(45,44,44,0.7)" }}>{counts.addToCart.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right font-semibold" style={{ color: "#6B7A3E" }}>{ctr}{ctr !== "—" ? "%" : ""}</td>
                            <td className="px-4 py-3 text-right font-semibold" style={{ color: "#6B7A3E" }}>{cartRate}{cartRate !== "—" ? "%" : ""}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* ── Funnel Drop-off ── */}
            <section className="mb-10">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={16} style={{ color: "#6B7A3E" }} />
                <h2 className="text-sm font-semibold tracking-wide uppercase" style={{ color: "#2D2C2C" }}>
                  Purchase Funnel
                </h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {funnelSteps.map((step, idx) => {
                  const count = Number(funnelCounts[step] ?? 0);
                  const prevCount = idx > 0 ? Number(funnelCounts[funnelSteps[idx - 1]] ?? 0) : count;
                  const dropOff = idx > 0 && prevCount > 0 ? (((prevCount - count) / prevCount) * 100).toFixed(0) : null;
                  const barWidth = maxFunnel > 0 ? (count / maxFunnel) * 100 : 0;
                  return (
                    <div key={step} className="p-4" style={{ background: "#F5F4EF" }}>
                      <p className="text-[10px] tracking-widest uppercase font-medium mb-2" style={{ color: "#566172" }}>
                        {FUNNEL_LABELS[step]}
                      </p>
                      <p className="text-2xl font-semibold mb-2" style={{ color: "#2D2C2C" }}>
                        {count.toLocaleString()}
                      </p>
                      {/* Bar */}
                      <div className="h-1.5 rounded-full mb-2" style={{ background: "rgba(45,44,44,0.1)" }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${barWidth}%`, background: "#6B7A3E" }}
                        />
                      </div>
                      {dropOff !== null && (
                        <p className="text-[10px]" style={{ color: "#C4614A" }}>
                          {dropOff}% drop from previous step
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ── Top Co-Purchased Pairs ── */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Package size={16} style={{ color: "#6B7A3E" }} />
                <h2 className="text-sm font-semibold tracking-wide uppercase" style={{ color: "#2D2C2C" }}>
                  Top Co-Purchased Pairs
                </h2>
              </div>
              {(data?.topPairs ?? []).length === 0 ? (
                <div
                  className="text-center py-12 text-sm"
                  style={{ background: "#F5F4EF", color: "#566172" }}
                >
                  No co-purchase data available yet. Pairs are calculated from completed orders.
                </div>
              ) : (
                <div style={{ border: "1px solid rgba(45,44,44,0.08)" }}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ background: "#F5F4EF", borderBottom: "1px solid rgba(45,44,44,0.08)" }}>
                        <th className="text-left px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>Product Pair</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold tracking-wide uppercase" style={{ color: "#566172" }}>Times Purchased Together</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.topPairs ?? []).map(({ pair, count }, idx) => (
                        <tr
                          key={pair}
                          style={{ borderBottom: "1px solid rgba(45,44,44,0.05)", background: idx % 2 === 0 ? "white" : "#FAFAF7" }}
                        >
                          <td className="px-4 py-3 font-medium" style={{ color: "#2D2C2C" }}>{pair}</td>
                          <td className="px-4 py-3 text-right font-semibold" style={{ color: "#6B7A3E" }}>{count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
