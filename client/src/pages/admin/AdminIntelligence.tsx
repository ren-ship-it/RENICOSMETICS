import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import {
  Sparkles, AlertTriangle, TrendingUp, Users, Package, Search as SearchIcon,
  ShieldCheck, RefreshCw, Activity, Filter,
} from "lucide-react";
import { Link } from "wouter";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

const SEVERITY_STYLE: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-700",
  high: "border-amber-500/40 bg-amber-500/10 text-amber-700",
  medium: "border-blue-500/40 bg-blue-500/10 text-blue-700",
  low: "border-[#2D2C2C]/10 bg-[#EAEADF]/5 text-gray-700",
};

function Section({ title, icon: Icon, children, action }: { title: string; icon: any; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="bg-white border border-[#2D2C2C]/8 rounded-none p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Icon size={16} className="text-[#586633]" />
          <h2 className="text-sm font-semibold text-[#2D2C2C]">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

const WINDOW_OPTIONS = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
  { label: "180 days", value: 180 },
];

export default function AdminIntelligence() {
  const [windowDays, setWindowDays] = useState(30);
  const snapshot = trpc.analytics.snapshot.useQuery({ windowDays });
  const alerts = trpc.analytics.alerts.useQuery({ windowDays });
  const config = trpc.analytics.config.useQuery();
  const utils = trpc.useUtils();
  const setModule = trpc.analytics.setModuleEnabled.useMutation({
    onSuccess: () => utils.analytics.config.invalidate(),
  });
  const recompute = trpc.analytics.recomputeInsights.useMutation({
    onSuccess: () => { snapshot.refetch(); },
  });
  const s = snapshot.data;
  const funnelData = s?.funnel?.stages.map(st => ({ step: st.step, visitors: st.visitors })) ?? [];

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <AdminPageHeader title="Intelligence" description="AI-powered business insights, alerts, and trend analysis" backHref="/admin/copilot" backLabel="Back to Co-Pilot" breadcrumbs={[{ label: "AI Hub", href: "/admin/copilot" }]} />
            <p className="text-sm text-gray-600 mt-1">
              Private business analyst. Answers are grounded in live data, last {windowDays} days. The AI does not invent figures.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Time-window selector (A-06) */}
            <div className="flex items-center gap-1 bg-[#EAEADF]/5 rounded-sm p-1">
              {WINDOW_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setWindowDays(opt.value)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    windowDays === opt.value
                      ? "bg-[#2D2C2C] text-[#FAFAF7]"
                      : "text-gray-600 hover:text-[#2D2C2C]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Link href="/admin/copilot" className="flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-white hover:bg-[#4A4949] transition-colors">
              <Sparkles size={13} /> Open Sidekick
            </Link>
            <button
              onClick={() => recompute.mutate()}
              disabled={recompute.isPending}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-sm bg-[#EAEADF]/5 text-gray-700 hover:bg-[#EAEADF]/10 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={13} className={recompute.isPending ? "animate-spin" : ""} />
              {recompute.isPending ? "Recomputing..." : "Recompute ML insights"}
            </button>
          </div>
        </div>

        {/* Data maturity banner (A-04) - shown until all key sources are present */}
        {s && !Object.values(s.dataAvailability).every(Boolean) && (
          <div className="flex items-start gap-3 bg-amber-500/8 border border-amber-500/20 rounded-none p-4">
            <AlertTriangle size={16} className="text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-amber-700 mb-1">Intelligence is warming up</p>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                Some data sources are not yet populated. The AI and dashboards below will become more accurate as real orders, sessions, and customer data accumulate.
                Currently available:{" "}
                <span className="text-amber-950 font-medium">
                  {Object.entries(s.dataAvailability).filter(([, v]) => v).map(([k]) => k).join(", ") || "none yet"}
                </span>.
                Missing:{" "}
                <span className="text-amber-800">
                  {Object.entries(s.dataAvailability).filter(([, v]) => !v).map(([k]) => k).join(", ")}
                </span>.
              </p>
            </div>
          </div>
        )}

        {/* Alerts */}
        <Section title="Proactive Alerts" icon={AlertTriangle} action={
          <span className="text-[11px] text-gray-600">{alerts.data?.length ?? 0} active</span>
        }>
          {alerts.isLoading ? (
            <p className="text-xs text-gray-600">Loading alerts…</p>
          ) : (alerts.data?.length ?? 0) === 0 ? (
            <div className="text-center py-6">
              <ShieldCheck size={22} className="text-green-700 mx-auto mb-2" />
              <p className="text-xs text-gray-600">No alerts. Nothing needs attention right now.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {alerts.data!.map(a => (
                <div key={a.id} className={`border rounded-sm p-3 ${SEVERITY_STYLE[a.severity]}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold">{a.title}</span>
                    <span className="text-[10px] uppercase tracking-wider font-bold opacity-70">{a.severity}</span>
                  </div>
                  <p className="text-[11px] opacity-90">{a.whatHappened}</p>
                  <p className="text-[11px] opacity-70 mt-1"><b>Why:</b> {a.whyItMatters}</p>
                  <p className="text-[11px] opacity-70"><b>Evidence:</b> {a.evidence}</p>
                  <p className="text-[11px] opacity-90 mt-1"><b>Do:</b> {a.recommendedAction}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Funnel */}
          <Section title="Conversion Funnel" icon={TrendingUp}>
            {funnelData.length && funnelData.some(d => d.visitors > 0) ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={funnelData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" horizontal={false} />
                    <XAxis type="number" stroke="#666" fontSize={11} />
                    <YAxis type="category" dataKey="step" stroke="#666" fontSize={10} width={90} />
                    <Tooltip contentStyle={{ background: "#111", border: "1px solid #ffffff20", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="visitors" radius={[0, 4, 4, 0]}>
                      {funnelData.map((_, i) => <Cell key={i} fill="#6B7A3E" />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                {s?.funnel && (
                  <p className="text-[11px] text-gray-600 mt-2">
                    Overall view→purchase: <b className="text-gray-700">{s.funnel.rates.overall}%</b> · cart abandonment: <b className="text-gray-700">{s.cart.abandonmentRate}%</b>
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-gray-600 py-6 text-center">No funnel data yet. Funnel populates once visitors browse with analytics consent.</p>
            )}
          </Section>

          {/* Customer segments */}
          <Section title="Customer Segments & Churn" icon={Users}>
            {(s?.segmentation.totalCustomers ?? 0) > 0 ? (
              <>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="bg-green-500/10 border border-green-500/20 rounded-sm p-2.5 text-center">
                    <div className="text-lg font-bold text-green-700">{s!.churn.distribution.low}</div>
                    <div className="text-[10px] text-gray-600">Low risk</div>
                  </div>
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-sm p-2.5 text-center">
                    <div className="text-lg font-bold text-amber-700">{s!.churn.distribution.medium}</div>
                    <div className="text-[10px] text-gray-600">Medium</div>
                  </div>
                  <div className="bg-red-500/10 border border-red-500/20 rounded-sm p-2.5 text-center">
                    <div className="text-lg font-bold text-red-700">{s!.churn.distribution.high}</div>
                    <div className="text-[10px] text-gray-600">High risk</div>
                  </div>
                </div>
                <div className="space-y-1">
                  {s!.segmentation.distribution.slice(0, 6).map(d => (
                    <div key={d.segment} className="flex items-center justify-between text-[11px]">
                      <span className="text-gray-600">{d.segment}</span>
                      <span className="text-gray-700 font-medium">{d.count}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-gray-600 py-6 text-center">No customer order data yet. Segments compute from paid orders.</p>
            )}
          </Section>

          {/* Stock warnings */}
          <Section title="Stock Warnings (Forecast)" icon={Package}>
            {s?.forecast.filter(f => f.reorderSuggested).length ? (
              <div className="space-y-2">
                {s.forecast.filter(f => f.reorderSuggested).slice(0, 6).map(f => (
                  <div key={f.productSlug} className="flex items-center justify-between text-[11px] border-b border-[#2D2C2C]/5 pb-1.5">
                    <span className="text-gray-700">{f.productSlug}</span>
                    <span className="text-gray-600">{f.daysOfCover}d cover · reorder <b className="text-[#586633]">{f.reorderQty}</b></span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-600 py-6 text-center">No reorder warnings. Stock cover looks healthy (or no sales history yet).</p>
            )}
          </Section>

          {/* Search & support */}
          <Section title="Search & Support Trends" icon={SearchIcon}>
            <div className="space-y-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-600 mb-1">Top searches</p>
                {s?.search.top.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {s.search.top.slice(0, 8).map(t => (
                      <span key={t.query} className="text-[10px] px-2 py-0.5 rounded bg-[#EAEADF]/5 text-gray-600">{t.query} ({t.total})</span>
                    ))}
                  </div>
                ) : <p className="text-[11px] text-gray-600">No search data yet.</p>}
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-600 mb-1">Support themes (90d)</p>
                {s?.support.themes.filter(t => t.frequency > 0).length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {s.support.themes.filter(t => t.frequency > 0).slice(0, 8).map(t => (
                      <span key={t.theme} className="text-[10px] px-2 py-0.5 rounded bg-[#EAEADF]/5 text-gray-600">{t.theme} ({t.frequency})</span>
                    ))}
                  </div>
                ) : <p className="text-[11px] text-gray-600">No support data yet.</p>}
              </div>
            </div>
          </Section>
        </div>

        {/* Data collection config */}
        <Section title="Data Collection Modules" icon={Filter} action={
          <span className="text-[11px] text-gray-600">Toggle collection without redeploying</span>
        }>
          <p className="text-[11px] text-gray-600 mb-3">
            Each module is consent-gated and classified. Disabling a module stops collection immediately. This is the configurable, modular core of the analytics layer.
          </p>
          <div className="grid md:grid-cols-2 gap-2">
            {config.data?.modules.map(m => (
              <div key={m.id} className="flex items-start justify-between gap-3 border border-[#2D2C2C]/8 rounded-sm p-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#2D2C2C]">{m.label}</p>
                  <p className="text-[10px] text-gray-600 truncate">{m.description}</p>
                  <div className="flex gap-1.5 mt-1">
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#EAEADF]/5 text-gray-600">{m.classification}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#EAEADF]/5 text-gray-600">consent: {m.consent}</span>
                    {m.automatedDecisioning && <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-700">ADM</span>}
                  </div>
                </div>
                <button
                  onClick={() => setModule.mutate({ moduleId: m.id, enabled: !m.enabled })}
                  className="w-9 h-5 rounded-full flex items-center px-1 transition-colors flex-shrink-0 mt-0.5"
                  style={{ background: m.enabled ? "#6B7A3E" : "rgba(255,255,255,0.15)" }}
                  aria-pressed={m.enabled}
                  aria-label={`Toggle ${m.label}`}
                >
                  <div className="w-3 h-3 rounded-full bg-white transition-all" style={{ marginLeft: m.enabled ? "auto" : "0" }} />
                </button>
              </div>
            ))}
          </div>
        </Section>

        {/* Data availability / honesty footer */}
        {s && (
          <div className="flex items-center gap-2 text-[11px] text-gray-600">
            <Activity size={12} />
            <span>
              Data sources present:{" "}
              {Object.entries(s.dataAvailability).filter(([, v]) => v).map(([k]) => k).join(", ") || "none yet"}.
              Insights are computed from real records only.
            </span>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
