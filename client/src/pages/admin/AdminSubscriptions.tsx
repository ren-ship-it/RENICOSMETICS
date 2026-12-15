import { useState } from "react";
import { Loader2, RefreshCw, Package } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  active:    { bg: "rgba(107,122,62,0.12)",   text: "#6B7A3E" },
  paused:    { bg: "rgba(184,134,11,0.12)",   text: "#B8860B" },
  cancelled: { bg: "rgba(180,60,40,0.12)",    text: "#B43C28" },
  pending:   { bg: "rgba(45,44,44,0.08)",     text: "#2D2C2C" },
};

const STATUSES = ["all", "active", "paused", "cancelled", "pending"];

export default function AdminSubscriptions() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 25;

  const { data, isLoading, refetch } = trpc.subscriptions.adminList.useQuery({
    status: statusFilter === "all" ? undefined : statusFilter,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <AdminPageHeader title="Subscriptions" description="Manage recurring subscription orders and billing" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-xs mt-0.5 text-gray-600">
              Manage recurring product subscriptions
            </p>
          </div>
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 text-xs px-3 py-2 transition-opacity hover:opacity-70"
            style={{ background: "#ffffff", color: "#2D2C2C", border: "1px solid rgba(45,44,44,0.14)" }}
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {/* Status filter tabs */}
        <div className="flex gap-1 mb-5 flex-wrap">
          {STATUSES.map(s => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(0); }}
              className="text-[10px] font-medium tracking-widest uppercase px-3 py-1.5 transition-all"
              style={{
                background: statusFilter === s ? "rgba(107,122,62,0.12)" : "#ffffff",
                color: statusFilter === s ? "#465123" : "#55584e",
                border: statusFilter === s ? "1px solid rgba(107,122,62,0.35)" : "1px solid rgba(45,44,44,0.12)",
              }}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Summary stat */}
        <div className="mb-4 text-xs text-gray-600">
          {total} subscription{total !== 1 ? "s" : ""} {statusFilter !== "all" ? `(${statusFilter})` : "total"}
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={20} className="animate-spin" style={{ color: "#6B7A3E" }} />
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <Package size={28} className="mx-auto mb-3 text-gray-600" />
            <p className="text-sm text-gray-600">No subscriptions found.</p>
          </div>
        ) : (
          <div className="bg-white" style={{ border: "1px solid rgba(45,44,44,0.12)" }}>
            {/* Table header */}
            <div
              className="grid text-[10px] font-medium tracking-widest uppercase px-4 py-2.5"
              style={{
                gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr 1fr",
                background: "#F4F4F0",
                color: "#55584e",
                borderBottom: "1px solid rgba(45,44,44,0.10)",
              }}
            >
              <span>Customer</span>
              <span>Product</span>
              <span>Price</span>
              <span>Frequency</span>
              <span>Status</span>
              <span>Next Delivery</span>
            </div>

            {/* Rows */}
            {items.map((sub, i) => {
              const sc = STATUS_COLORS[sub.status] ?? STATUS_COLORS.pending;
              return (
                <div
                  key={sub.id}
                  className="grid items-center px-4 py-3 text-xs"
                  style={{
                    gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr 1fr",
                    borderBottom: i < items.length - 1 ? "1px solid rgba(45,44,44,0.08)" : "none",
                    color: "#2D2C2C",
                  }}
                >
                  <div className="min-w-0">
                    <p className="truncate" style={{ color: "#2D2C2C" }}>{sub.customerName ?? "—"}</p>
                    <p className="truncate text-[10px] text-gray-600">{sub.customerEmail}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate">{sub.productName}</p>
                  </div>
                  <div>${(sub.priceAud / 100).toFixed(2)}</div>
                  <div>Every {sub.intervalDays}d</div>
                  <div>
                    <span
                      className="text-[10px] font-semibold tracking-widest uppercase px-2 py-0.5"
                      style={{ background: sc.bg, color: sc.text }}
                    >
                      {sub.status}
                    </span>
                  </div>
                  <div>
                    {sub.nextDeliveryAt
                      ? new Date(sub.nextDeliveryAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })
                      : "—"}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="text-xs px-3 py-1.5 disabled:opacity-30 transition-opacity hover:opacity-70"
              style={{ background: "#ffffff", color: "#2D2C2C", border: "1px solid rgba(45,44,44,0.12)" }}
            >
              ← Previous
            </button>
            <span className="text-xs text-gray-600">
              Page {page + 1} of {totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="text-xs px-3 py-1.5 disabled:opacity-30 transition-opacity hover:opacity-70"
              style={{ background: "#ffffff", color: "#2D2C2C", border: "1px solid rgba(45,44,44,0.12)" }}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
