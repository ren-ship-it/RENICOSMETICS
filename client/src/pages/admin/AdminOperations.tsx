import { useMemo, useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, CheckCircle2, Clock3, ExternalLink, ListChecks, RefreshCw, ShieldAlert, Warehouse } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";

type Filter = "all" | "orders" | "inventory" | "support" | "returns";
type AlertItem = {
  id: number;
  category: Exclude<Filter, "all"> | "system";
  severity: "critical" | "high" | "medium" | "low";
  status: "open" | "acknowledged" | "resolved";
  title: string;
  detail: string;
  recommendedAction: string;
  actionHref: string | null;
  acknowledgedAt: Date | null;
  acknowledgedBy: string | null;
  createdAt: Date;
};

const severityStyle = {
  critical: "border-red-500/30 bg-red-500/10 text-red-700",
  high: "border-amber-500/30 bg-amber-500/10 text-amber-700",
  medium: "border-blue-500/30 bg-blue-500/10 text-blue-700",
  low: "border-[#2D2C2C]/10 bg-[#EAEADF]/5 text-gray-700",
};

const categoryLabels: Record<AlertItem["category"], string> = {
  orders: "Orders",
  inventory: "Inventory",
  support: "Customer care",
  returns: "Returns",
  system: "System",
};

export default function AdminOperations() {
  const [filter, setFilter] = useState<Filter>("all");
  const utils = trpc.useUtils();
  const { data, isLoading, isFetching } = trpc.operations.cockpit.useQuery(undefined, { refetchInterval: 60_000 });
  const acknowledge = trpc.operations.acknowledge.useMutation({
    onSuccess: () => {
      void utils.operations.cockpit.invalidate();
      void utils.operations.summary.invalidate();
    },
  });
  const refresh = trpc.operations.refresh.useMutation({
    onSuccess: () => {
      void utils.operations.cockpit.invalidate();
      void utils.operations.summary.invalidate();
    },
  });

  const alerts = (data?.alerts ?? []) as AlertItem[];
  const visibleAlerts = useMemo(
    () => filter === "all" ? alerts : alerts.filter(alert => alert.category === filter),
    [alerts, filter],
  );
  const summary = data?.summary ?? { open: 0, critical: 0, high: 0, acknowledged: 0 };

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <AdminPageHeader title="Operations" description="Only the work that needs a person. Routine success events stay quiet." />
            <p className="text-sm text-gray-600 mt-1">Alerts resolve automatically when the underlying issue clears. Acknowledging an alert simply records that someone owns it.</p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
            className="border-[#2D2C2C]/15 bg-white text-gray-700 hover:bg-[#F4F4F0] hover:text-[#2D2C2C]"
          >
            <RefreshCw size={14} className={`mr-2 ${refresh.isPending || isFetching ? "animate-spin" : ""}`} />
            Refresh checks
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard label="Needs action" value={summary.open} icon={ListChecks} tone="gold" />
          <SummaryCard label="Critical" value={summary.critical} icon={ShieldAlert} tone="red" />
          <SummaryCard label="High priority" value={summary.high} icon={AlertTriangle} tone="amber" />
          <SummaryCard label="Acknowledged" value={summary.acknowledged} icon={CheckCircle2} tone="green" />
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#2D2C2C]/8 pb-4">
          {(["all", "orders", "inventory", "support", "returns"] as Filter[]).map(item => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${filter === item ? "bg-[#2D2C2C] text-[#FAFAF7]" : "bg-[#EAEADF]/5 text-gray-600 hover:bg-[#EAEADF]/10 hover:text-[#2D2C2C]"}`}
            >
              {item === "all" ? "All work" : categoryLabels[item]}
            </button>
          ))}
        </div>

        <section className="space-y-3" aria-live="polite">
          {isLoading ? (
            <div className="rounded-none border border-[#2D2C2C]/8 bg-white px-6 py-16 text-center text-sm text-gray-600">Checking the operation…</div>
          ) : visibleAlerts.length === 0 ? (
            <div className="rounded-none border border-[#2D2C2C]/8 bg-white px-6 py-16 text-center">
              <CheckCircle2 size={32} className="mx-auto mb-3 text-green-700" />
              <h2 className="text-sm font-semibold text-[#2D2C2C]">Nothing needs attention</h2>
              <p className="mt-1 text-xs text-gray-600">The selected queue is clear. Normal activity is deliberately not shown here.</p>
            </div>
          ) : visibleAlerts.map(alert => (
            <article key={alert.id} className={`rounded-none border p-5 ${severityStyle[alert.severity]}`}>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="border border-current/25 bg-transparent text-[10px] uppercase tracking-wider">{alert.severity}</Badge>
                    <span className="text-[11px] font-medium text-current/70">{categoryLabels[alert.category]}</span>
                    {alert.status === "acknowledged" && <span className="inline-flex items-center gap-1 text-[11px] text-green-700"><CheckCircle2 size={12} /> Owned by {alert.acknowledgedBy ?? "the team"}</span>}
                  </div>
                  <h2 className="mt-3 text-base font-semibold text-[#2D2C2C]">{alert.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-gray-700">{alert.detail}</p>
                  <div className="mt-3 flex gap-2 text-xs text-gray-600"><Warehouse size={14} className="mt-0.5 shrink-0" /><span>{alert.recommendedAction}</span></div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {alert.actionHref && (
                    <Link href={alert.actionHref} className="inline-flex h-9 items-center rounded-md bg-[#EAEADF]/10 px-3 text-xs font-medium text-[#2D2C2C] hover:bg-[#EAEADF]/15">
                      Open queue <ExternalLink size={13} className="ml-1.5" />
                    </Link>
                  )}
                  {alert.status === "open" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => acknowledge.mutate({ id: alert.id })}
                      disabled={acknowledge.isPending}
                      className="h-9 border-[#2D2C2C]/15 bg-white text-xs text-gray-700 hover:bg-[#F4F4F0] hover:text-[#2D2C2C]"
                    >
                      <CheckCircle2 size={13} className="mr-1.5" /> I own this
                    </Button>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-1.5 border-t border-[#2D2C2C]/10 pt-3 text-[11px] text-gray-600"><Clock3 size={12} /> First detected {new Date(alert.createdAt).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}</div>
            </article>
          ))}
        </section>
      </div>
    </AdminLayout>
  );
}

function SummaryCard({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof ListChecks; tone: "gold" | "red" | "amber" | "green" }) {
  const color = { gold: "#6B7A3E", red: "#f87171", amber: "#fbbf24", green: "#4ade80" }[tone];
  return (
    <div className="rounded-none border border-[#2D2C2C]/8 bg-white p-5">
      <Icon size={18} style={{ color }} />
      <div className="mt-4 text-2xl font-bold text-[#2D2C2C]">{value}</div>
      <div className="mt-1 text-xs text-gray-600">{label}</div>
    </div>
  );
}
