import { csvCell } from "@shared/csv";
import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import AdminContextSetter from "@/components/AdminContextSetter";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import {
  Search, Users, Phone, MapPin, ChevronRight,
  ShieldCheck, ShieldAlert, Filter, Send, AlertTriangle, Clock, TrendingDown, Crown, Download,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-amber-500/15 text-amber-700",
  processing: "bg-blue-500/15 text-blue-700",
  shipped:    "bg-purple-500/15 text-purple-700",
  delivered:  "bg-green-500/15 text-green-700",
  cancelled:  "bg-red-500/15 text-red-700",
};

type VerifiedFilter = "all" | "verified" | "unverified";

export default function AdminCustomers() {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [verifiedFilter, setVerifiedFilter] = useState<VerifiedFilter>("all");

  const emailVerifiedParam =
    verifiedFilter === "verified" ? true :
    verifiedFilter === "unverified" ? false :
    undefined;

  const { data: customers, isLoading, isError: customersError, isFetching: customersFetching, refetch: refetchCustomers } = trpc.customers.list.useQuery({
    search: search || undefined,
    limit: 100,
    emailVerified: emailVerifiedParam,
  });

  const { data: customerDetail } = trpc.customers.byId.useQuery(
    { id: selectedId ?? 0 },
    { enabled: !!selectedId }
  );

  const totalSpend = (customerDetail?.orders ?? []).reduce(
    (sum: number, o: any) => sum + (o.paymentStatus === "paid" ? Number(o.total) : 0), 0
  );

    const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const updateCustomerNotes = trpc.customers.update.useMutation({
    onSuccess: () => {
      toast.success("Notes saved");
      utils.customers.byId.invalidate({ id: selectedId ?? 0 });
      setEditingNotes(null);
    },
    onError: (e) => toast.error(e.message),
  });
  const [csvEnabled, setCsvEnabled] = useState(false);
  const { data: csvRows, isFetching: csvFetching } = trpc.customers.exportCsv.useQuery(
    { search: search || undefined },
    { enabled: csvEnabled }
  );

  // Trigger CSV download when data arrives
  const handleExportCsv = () => {
    if (csvRows && csvRows.length > 0) {
      const headers = Object.keys(csvRows[0]).join(',');
      const body = csvRows.map(row =>
        Object.values(row).map(csvCell).join(',')
      ).join('\n');
      const blob = new Blob([headers + '\n' + body], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reni-customers-${new Date().toISOString().slice(0,10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setCsvEnabled(false);
    } else {
      setCsvEnabled(true);
    }
  };

  // Auto-download when csvRows arrive after enabling
  if (csvRows && csvRows.length > 0 && csvEnabled) {
    const headers = Object.keys(csvRows[0]).join(',');
    const body = csvRows.map(row =>
      Object.values(row).map(csvCell).join(',')
    ).join('\n');
    const blob = new Blob([headers + '\n' + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reni-customers-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setCsvEnabled(false);
  }

  const bulkSend = trpc.customers.bulkSendVerification.useMutation({
    onSuccess: (data) => {
      toast.success(`Verification reminders sent`, {
        description: `${data.sent} email${data.sent !== 1 ? 's' : ''} sent${data.skipped > 0 ? `, ${data.skipped} skipped` : ''}.`,
      });
      utils.customers.list.invalidate();
      setShowBulkConfirm(false);
    },
    onError: (err) => {
      toast.error("Failed to send reminders", { description: err.message });
      setShowBulkConfirm(false);
    },
  });

  const filterLabels: Record<VerifiedFilter, string> = {
    all: "All Customers",
    verified: "Verified Email",
    unverified: "Unverified Email",
  };

  return (
    <AdminLayout>
      <AdminContextSetter context={selectedId
        ? { kind: "customer", recordId: selectedId, label: "Customer profile" }
        : { kind: "customer", label: "Customers" }} />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <AdminPageHeader title="Customers" description="Manage customer accounts and purchase history" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-gray-600 mt-1">
              {customers?.length ?? 0} customer{customers?.length !== 1 ? "s" : ""}
              {verifiedFilter !== "all" && (
                <span className="ml-1 text-[#586633]">· filtered: {filterLabels[verifiedFilter]}</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={csvFetching}
              className="flex items-center gap-2 border-[#2D2C2C]/10 text-gray-700 hover:bg-[#EAEADF]/5 hover:text-[#2D2C2C] bg-transparent"
            >
              <Download size={13} />
              {csvFetching ? "Exporting..." : "Export CSV"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowBulkConfirm(true)}
              className="flex items-center gap-2 border-amber-500/30 text-amber-700 hover:bg-amber-500/10 hover:text-amber-700 bg-transparent"
            >
              <Send size={13} />
              Send Verification Reminders
            </Button>
          </div>
        </div>

        {/* Search + Filter row */}
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="pl-9 bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
            />
          </div>

          {/* Email verification filter */}
          <div className="flex items-center gap-2 bg-white border border-[#2D2C2C]/10 rounded-sm px-3 py-2">
            <Filter size={13} className="text-gray-600 flex-shrink-0" />
            <span className="text-[11px] text-gray-600 uppercase tracking-wide font-semibold mr-1">Email:</span>
            {(["all", "verified", "unverified"] as VerifiedFilter[]).map(f => (
              <button
                key={f}
                onClick={() => setVerifiedFilter(f)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                  verifiedFilter === f
                    ? "bg-[#2D2C2C]/20 text-[#586633]"
                    : "text-gray-600 hover:text-gray-700"
                }`}
              >
                {f === "all" ? "All" : f === "verified" ? "✓ Verified" : "⚠ Unverified"}
              </button>
            ))}
          </div>
        </div>

        {/* Unverified accounts callout */}
        {verifiedFilter === "unverified" && (customers?.length ?? 0) > 0 && (
          <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 rounded-sm px-4 py-3">
            <ShieldAlert size={16} className="text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-700">
                {customers!.length} account{customers!.length !== 1 ? "s" : ""} with unverified email
              </p>
              <p className="text-xs text-amber-700/70 mt-0.5">
                These customers will not receive review prompt emails or quiz protocol results until they verify. Consider a follow-up campaign.
              </p>
            </div>
          </div>
        )}

        {/* Customers Table */}
        <div className="overflow-x-auto"><div className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden" style={{ minWidth: 600 }}>
          <div className="grid grid-cols-12 gap-4 px-5 py-3 border-b border-[#2D2C2C]/8 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
            <div className="col-span-3">Customer</div>
            <div className="col-span-2">Contact</div>
            <div className="col-span-2">Location</div>
            <div className="col-span-2">Email Status</div>
            <div className="col-span-1">Tier</div>
            <div className="col-span-1">Joined</div>
            <div className="col-span-1"></div>
          </div>

          {isLoading ? (
            <div className="px-5 py-12 text-center">
              <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : customersError ? (
            <div className="px-5 py-12 text-center" role="alert" data-admin-list-unavailable="customers">
              <p className="text-sm font-medium text-red-800">Customers are temporarily unavailable. This is not an empty list.</p>
              <button type="button" onClick={() => refetchCustomers()} disabled={customersFetching} className="mt-4 rounded border border-gray-300 px-3 py-1.5 text-xs">
                {customersFetching ? "Retrying…" : "Retry loading customers"}
              </button>
            </div>
          ) : !customers || customers.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <Users size={36} className="text-gray-700 mx-auto mb-3" />
              <p className="text-sm text-gray-600">
                {verifiedFilter !== "all" ? `No ${verifiedFilter} customers found` : "No customers yet"}
              </p>
              {verifiedFilter !== "all" && (
                <button
                  onClick={() => setVerifiedFilter("all")}
                  className="text-xs text-[#586633] mt-2 hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {customers.map(customer => {
                const spend = Number((customer as any).totalSpend ?? 0);
                const ltv = spend >= 1000 ? { label: 'Platinum', color: '#E5E4E2' } : spend >= 500 ? { label: 'Gold', color: '#6B7A3E' } : spend >= 200 ? { label: 'Silver', color: '#A8A9AD' } : { label: 'Bronze', color: '#CD7F32' };
                const memberTier = spend >= 1000 ? { tier: 'Clinical', color: '#888' } : spend >= 500 ? { tier: 'Advanced', color: '#6B7A3E' } : { tier: 'Protocol', color: '#CD7F32' };
                // RFM segmentation
                const orderCount = Number((customer as any).orderCount ?? 0);
                const lastOrderDate = (customer as any).lastOrderDate;
                const daysSinceLast = lastOrderDate ? Math.floor((Date.now() - new Date(lastOrderDate).getTime()) / 86400000) : 999;
                const rfmSegment = (() => {
                  if (orderCount === 0) return { label: 'New', color: '#6b7280' };
                  if (daysSinceLast <= 30 && orderCount >= 3 && spend >= 600) return { label: 'Champion', color: '#6B7A3E' };
                  if (daysSinceLast <= 60 && orderCount >= 2 && spend >= 300) return { label: 'Loyal', color: '#34d399' };
                  if (daysSinceLast <= 30 && orderCount === 1) return { label: 'New Buyer', color: '#818cf8' };
                  if (daysSinceLast > 90 && orderCount >= 2) return { label: 'At Risk', color: '#f97316' };
                  if (daysSinceLast > 120) return { label: 'Lost', color: '#ef4444' };
                  return { label: 'Potential', color: '#a78bfa' };
                })();
                return (
                <button
                  key={customer.id}
                  onClick={() => setSelectedId(customer.id)}
                  className="w-full grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-[#EAEADF]/3 transition-colors text-left"
                >
                  {/* Name + email */}
                  <div className="col-span-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#2D2C2C]/15 flex items-center justify-center text-[#586633] text-sm font-bold flex-shrink-0">
                      {(customer.firstName?.[0] ?? customer.email[0]).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#2D2C2C] truncate">
                          {customer.firstName && customer.lastName
                            ? `${customer.firstName} ${customer.lastName}`
                            : customer.email}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ color: ltv.color, background: `${ltv.color}18`, border: `1px solid ${ltv.color}30` }}>{ltv.label}</span>
                      </div>
                      <div className="text-[11px] text-gray-600 truncate">{customer.email}</div>
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0 inline-block mt-0.5" style={{ color: rfmSegment.color, background: `${rfmSegment.color}18`, border: `1px solid ${rfmSegment.color}30` }}>{rfmSegment.label}</span>
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="col-span-2">
                    {customer.phone ? (
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <Phone size={10} />
                        {customer.phone}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-600">—</span>
                    )}
                  </div>

                  {/* Location */}
                  <div className="col-span-2">
                    {customer.suburb ? (
                      <div className="flex items-center gap-1 text-xs text-gray-600">
                        <MapPin size={10} />
                        {customer.suburb}, {customer.state}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-600">—</span>
                    )}
                  </div>

                  {/* Email verification status */}
                  <div className="col-span-2">
                    {customer.emailVerified ? (
                      <div className="flex items-center gap-1.5 text-xs text-green-700">
                        <ShieldCheck size={12} />
                        Verified
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-amber-700">
                        <ShieldAlert size={12} />
                        Unverified
                      </div>
                    )}
                  </div>

                  {/* Membership tier */}
                  <div className="col-span-1">
                    <div className="flex items-center gap-1" style={{ color: memberTier.color }}>
                      <Crown size={10} />
                      <span className="text-[10px] font-semibold">{memberTier.tier}</span>
                    </div>
                  </div>

                  {/* Last ordered + churn flag */}
                  <div className="col-span-1">
                    {(() => {
                      const lastOrder = (customer as any).lastOrderDate;
                      if (!lastOrder) return <span className="text-xs text-gray-600">—</span>;
                      const daysSince = Math.floor((Date.now() - new Date(lastOrder).getTime()) / (1000 * 60 * 60 * 24));
                      const isChurn = daysSince >= 90;
                      return (
                        <div className={`flex items-center gap-1 text-xs ${isChurn ? "text-red-700" : "text-gray-600"}`}>
                          {isChurn ? <TrendingDown size={10} /> : <Clock size={10} />}
                          {daysSince === 0 ? "Today" : daysSince === 1 ? "1d ago" : `${daysSince}d ago`}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="col-span-1 flex justify-end">
                    <ChevronRight size={14} className="text-gray-600" />
                  </div>
                </button>
              );})}
            </div>
          )}
        </div>
      </div></div>{/* /overflow-x-auto */}

      {/* Customer Detail Dialog */}
      <Dialog open={!!selectedId} onOpenChange={open => !open && setSelectedId(null)}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C]">Customer Profile</DialogTitle>
          </DialogHeader>

          {customerDetail && (
            <div className="space-y-5">
              {/* Profile */}
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-[#2D2C2C]/15 flex items-center justify-center text-[#586633] text-xl font-bold flex-shrink-0">
                  {(customerDetail.firstName?.[0] ?? customerDetail.email[0]).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-[#2D2C2C]">
                    {customerDetail.firstName && customerDetail.lastName
                      ? `${customerDetail.firstName} ${customerDetail.lastName}`
                      : customerDetail.email}
                  </div>
                  <div className="text-sm text-gray-600 truncate">{customerDetail.email}</div>
                  {customerDetail.phone && (
                    <div className="text-sm text-gray-600">{customerDetail.phone}</div>
                  )}
                  {/* Email verification badge */}
                  <div className="mt-1.5">
                    {customerDetail.emailVerified ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-700 bg-green-500/10 px-2 py-0.5 rounded-full">
                        <ShieldCheck size={10} /> Email verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-full">
                        <ShieldAlert size={10} /> Email not verified
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#EAEADF]/5 rounded-sm p-3 text-center">
                  <div className="text-lg font-bold text-[#2D2C2C]">{customerDetail.orders?.length ?? 0}</div>
                  <div className="text-[10px] text-gray-600">Orders</div>
                </div>
                <div className="bg-[#EAEADF]/5 rounded-sm p-3 text-center">
                  <div className="text-lg font-bold text-[#586633]">${totalSpend.toFixed(0)}</div>
                  <div className="text-[10px] text-gray-600">Total Spent</div>
                </div>
                <div className="bg-[#EAEADF]/5 rounded-sm p-3 text-center">
                  <div className="text-lg font-bold text-[#2D2C2C]">
                    {customerDetail.acceptsMarketing ? "✓" : "✗"}
                  </div>
                  <div className="text-[10px] text-gray-600">Marketing</div>
                </div>
                            </div>
              {/* Churn Probability Score */}
              {(() => {
                const orders = customerDetail.orders ?? [];
                const paidOrders = orders.filter((o: any) => o.paymentStatus === 'paid');
                const lastPaidOrder = paidOrders.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
                const daysSinceLast = lastPaidOrder
                  ? Math.floor((Date.now() - new Date(lastPaidOrder.createdAt).getTime()) / (1000 * 60 * 60 * 24))
                  : null;
                const orderCount = paidOrders.length;
                // Simple heuristic churn score (0-100): higher = more likely to churn
                // Factors: days since last order (max 180d), order frequency, total spend
                let score = 50; // baseline
                if (daysSinceLast === null) {
                  score = 80; // never ordered
                } else {
                  // Recency: 0d=0pts, 90d=40pts, 180d+=60pts
                  score = Math.min(60, Math.round((daysSinceLast / 180) * 60));
                  // Frequency bonus: more orders = lower churn risk
                  if (orderCount >= 3) score -= 20;
                  else if (orderCount >= 2) score -= 10;
                  // Spend bonus: high spenders less likely to churn
                  if (totalSpend >= 600) score -= 15;
                  else if (totalSpend >= 300) score -= 8;
                  score = Math.max(0, Math.min(100, score));
                }
                const riskLabel = score >= 70 ? 'High Risk' : score >= 40 ? 'Medium Risk' : 'Low Risk';
                const riskColor = score >= 70 ? '#f87171' : score >= 40 ? '#fbbf24' : '#4ade80';
                const barColor = score >= 70 ? '#ef4444' : score >= 40 ? '#f59e0b' : '#22c55e';
                return (
                  <div className="bg-[#EAEADF]/5 rounded-sm p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Churn Probability</div>
                      <span className="text-xs font-bold" style={{ color: riskColor }}>{riskLabel}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-[#EAEADF]/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${score}%`, background: barColor }}
                        />
                      </div>
                      <span className="text-sm font-bold text-[#2D2C2C] w-10 text-right">{score}%</span>
                    </div>
                    <p className="text-[10px] text-gray-600 mt-2">
                      Based on recency ({daysSinceLast !== null ? `${daysSinceLast}d since last order` : 'no orders'}), frequency ({orderCount} order{orderCount !== 1 ? 's' : ''}), and lifetime spend (${totalSpend.toFixed(0)}).
                    </p>
                  </div>
                );
              })()}
              {/* Address */}
              {customerDetail.address && (
                <div className="bg-[#EAEADF]/5 rounded-sm p-4">
                  <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">Shipping Address</div>
                  <div className="text-sm text-[#2D2C2C]">{customerDetail.address}</div>
                  <div className="text-sm text-gray-600">
                    {[customerDetail.suburb, customerDetail.state, customerDetail.postcode].filter(Boolean).join(", ")}
                  </div>
                </div>
              )}

              {/* Order History */}
              {customerDetail.orders && customerDetail.orders.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Order History</div>
                  <div className="space-y-2">
                    {customerDetail.orders.map((order: any) => (
                      <div key={order.id} className="flex items-center justify-between bg-[#EAEADF]/5 rounded-sm px-4 py-3">
                        <div>
                          <div className="text-sm font-medium text-[#2D2C2C]">{order.orderNumber}</div>
                          <div className="text-[11px] text-gray-600">
                            {new Date(order.createdAt).toLocaleDateString("en-AU")}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-semibold text-[#2D2C2C]">${Number(order.total).toFixed(2)}</div>
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${STATUS_COLORS[order.status] ?? "text-gray-600"}`}>
                            {order.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Internal Admin Notes (editable) */}
              <div className="bg-[#EAEADF]/5 rounded-sm p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Internal Notes</div>
                  {editingNotes === null && (
                    <button
                      onClick={() => setEditingNotes(customerDetail.notes ?? "")}
                      className="text-[11px] text-[#586633] hover:opacity-75"
                    >
                      {customerDetail.notes ? "Edit" : "Add note"}
                    </button>
                  )}
                </div>
                {editingNotes !== null ? (
                  <>
                    <textarea
                      value={editingNotes}
                      onChange={e => setEditingNotes(e.target.value)}
                      rows={4}
                      placeholder="Internal notes (not visible to customer)"
                      className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm p-3 text-sm text-[#2D2C2C] placeholder-gray-600 resize-none focus:outline-none focus:border-[#6B7A3E]/40"
                    />
                    <div className="flex gap-2 mt-2">
                      <Button
                        size="sm"
                        onClick={() => updateCustomerNotes.mutate({ id: customerDetail.id, notes: editingNotes })}
                        disabled={updateCustomerNotes.isPending}
                        className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] text-xs"
                      >
                        {updateCustomerNotes.isPending ? "Saving..." : "Save"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingNotes(null)}
                        className="text-gray-600 text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-gray-700">
                    {customerDetail.notes ? customerDetail.notes : <span className="text-gray-600 italic">No notes</span>}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Verification Reminder Confirmation Dialog */}
      <Dialog open={showBulkConfirm} onOpenChange={open => !open && !bulkSend.isPending && setShowBulkConfirm(false)}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C] flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-700" />
              Send Verification Reminders
            </DialogTitle>
            <DialogDescription className="text-gray-600 text-sm pt-2">
              This will send a verification email to <strong className="text-[#2D2C2C]">every account with an unverified email address</strong>. Each email contains a unique 24-hour verification link.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-sm px-4 py-3 text-xs text-amber-700">
            Only accounts that have not yet verified their email will receive this. Accounts that are already verified will be skipped automatically.
          </div>
          <DialogFooter className="flex gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowBulkConfirm(false)}
              disabled={bulkSend.isPending}
              className="bg-transparent border-[#2D2C2C]/20 text-gray-600 hover:text-[#2D2C2C]"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => bulkSend.mutate()}
              disabled={bulkSend.isPending}
              className="bg-amber-500/20 text-amber-700 hover:bg-amber-500/30 border border-amber-500/30"
            >
              {bulkSend.isPending ? (
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 border border-amber-400 border-t-transparent rounded-full animate-spin" />
                  Sending...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send size={13} />
                  Confirm & Send
                </span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
