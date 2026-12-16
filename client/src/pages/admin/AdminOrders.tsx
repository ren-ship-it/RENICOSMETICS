import { csvCell } from "@shared/csv";
import { useLocation, useSearch } from "wouter";
import { useState, useRef, useEffect } from "react";
import AdminLayout from "@/components/AdminLayout";
import AdminContextSetter from "@/components/AdminContextSetter";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { Sparkles } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import {
  Search, ShoppingCart, Package, Truck, CheckCircle2, XCircle, Clock,
  RefreshCw, FileText, Download, Printer, CheckSquare, Square,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending:    { label: "Pending",    color: "bg-amber-500/15 text-amber-700 border-amber-500/20",    icon: Clock },
  processing: { label: "Preparing", color: "bg-blue-500/15 text-blue-700 border-blue-500/20",      icon: RefreshCw },
  ready_to_pick: { label: "Ready to Pick", color: "bg-cyan-500/15 text-cyan-800 border-cyan-500/30", icon: Package },
  picking:    { label: "Picking",    color: "bg-indigo-500/15 text-indigo-700 border-indigo-500/20", icon: Package },
  packed:     { label: "Packed",     color: "bg-teal-500/15 text-teal-800 border-teal-500/30",       icon: CheckCircle2 },
  shipped:    { label: "Shipped",    color: "bg-purple-500/15 text-purple-700 border-purple-500/20", icon: Truck },
  delivered:  { label: "Delivered",  color: "bg-green-500/15 text-green-700 border-green-500/20",   icon: CheckCircle2 },
  cancelled:  { label: "Cancelled",  color: "bg-red-500/15 text-red-700 border-red-500/20",         icon: XCircle },
  refunded:   { label: "Refunded",   color: "bg-gray-500/15 text-gray-600 border-gray-500/20",      icon: RefreshCw },
};

const NEXT_WAREHOUSE_STAGE: Record<string, { status: string; label: string } | undefined> = {
  pending: { status: "ready_to_pick", label: "Release to Pick Queue" },
  processing: { status: "ready_to_pick", label: "Release to Pick Queue" },
  ready_to_pick: { status: "picking", label: "Start Picking" },
  picking: { status: "packed", label: "Mark Packed" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border ${cfg.color}`}>
      <Icon size={9} />
      {cfg.label}
    </span>
  );
}

// ─── Packing Slip (print-only view) ─────────────────────────────────────────
function PackingSlip({ order, items }: { order: any; items: any[] }) {
  const addr = (() => {
    try { return typeof order.shippingAddress === "string" ? JSON.parse(order.shippingAddress) : order.shippingAddress ?? {}; } catch { return {}; }
  })();
  return (
    <div className="reni-packing-slip p-8 bg-white text-[#2D2C2C] font-sans text-sm" style={{ minWidth: 480 }}>
      {/* This local stylesheet travels with innerHTML into the standalone print window. */}
      <style>{`
        .reni-packing-slip { padding:32px; background:#FFFFFF; color:#202426; font-family:Arial,Helvetica,sans-serif; font-size:14px; line-height:1.5; }
        .reni-packing-slip * { color:#202426 !important; }
        .reni-packing-slip .flex { display:flex; }
        .reni-packing-slip .justify-between { justify-content:space-between; }
        .reni-packing-slip .items-start { align-items:flex-start; }
        .reni-packing-slip .grid { display:grid; }
        .reni-packing-slip .grid-cols-2 { grid-template-columns:repeat(2,minmax(0,1fr)); }
        .reni-packing-slip .gap-6 { gap:24px; }
        .reni-packing-slip .mb-8 { margin-bottom:32px; }
        .reni-packing-slip .mb-6 { margin-bottom:24px; }
        .reni-packing-slip .mb-4 { margin-bottom:16px; }
        .reni-packing-slip .mb-1 { margin-bottom:4px; }
        .reni-packing-slip .mt-8 { margin-top:32px; }
        .reni-packing-slip .mt-0\\.5 { margin-top:2px; }
        .reni-packing-slip .text-xs { font-size:12px; }
        .reni-packing-slip .text-xl { font-size:20px; }
        .reni-packing-slip .font-bold { font-weight:700; }
        .reni-packing-slip .font-semibold { font-weight:600; }
        .reni-packing-slip .uppercase { text-transform:uppercase; }
        .reni-packing-slip .tracking-wide { letter-spacing:.025em; }
        .reni-packing-slip .tracking-tight { letter-spacing:-.025em; }
        .reni-packing-slip .italic { font-style:italic; }
        .reni-packing-slip .text-right { text-align:right; }
        .reni-packing-slip .text-left { text-align:left; }
        .reni-packing-slip .text-center { text-align:center; }
        .reni-packing-slip .w-full { width:100%; }
        .reni-packing-slip .w-16 { width:64px; }
        .reni-packing-slip .w-24 { width:96px; }
        .reni-packing-slip table { border-collapse:collapse; }
        .reni-packing-slip .py-2 { padding-top:8px; padding-bottom:8px; }
        .reni-packing-slip .pt-2 { padding-top:8px; }
        .reni-packing-slip .pt-3 { padding-top:12px; }
        .reni-packing-slip .pt-4 { padding-top:16px; }
        .reni-packing-slip .p-3 { padding:12px; }
        .reni-packing-slip .border { border:1px solid #D8DEDE; }
        .reni-packing-slip .border-b { border-bottom:1px solid #D8DEDE; }
        .reni-packing-slip .border-t { border-top:1px solid #D8DEDE; }
        .reni-packing-slip .rounded { border-radius:4px; }
        @media print { .reni-packing-slip { color:#202426; background:#FFFFFF; } }
      `}</style>
      <div className="flex justify-between items-start mb-8">
        <div>
          <div className="text-xl font-bold tracking-tight">RENI COSMETICS</div>
          <div className="text-xs text-gray-600 mt-0.5">Science-Driven Luxury</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-gray-600 uppercase tracking-wide">Packing Slip</div>
          <div className="font-bold">{order.orderNumber}</div>
          <div className="text-xs text-gray-600">{new Date(order.createdAt).toLocaleDateString("en-AU")}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-8">
        <div>
          <div className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Ship To</div>
          <div className="font-semibold">{order.customerName}</div>
          {addr.address && <div>{addr.address}</div>}
          {addr.suburb && <div>{addr.suburb} {addr.state} {addr.postcode}</div>}
          {addr.phone && <div className="text-gray-600">{addr.phone}</div>}
          <div className="text-gray-600">{order.customerEmail}</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Order Details</div>
          <div><span className="text-gray-600">Status:</span> {order.status}</div>
          <div><span className="text-gray-600">Payment:</span> {order.paymentStatus}</div>
          {order.trackingNumber && <div><span className="text-gray-600">Tracking:</span> {order.trackingNumber}</div>}
        </div>
      </div>

      <table className="w-full mb-6 text-sm">
        <thead>
          <tr className="border-b border-gray-200">
            <th className="text-left py-2 font-semibold text-gray-600">Product</th>
            <th className="text-center py-2 font-semibold text-gray-600 w-16">Qty</th>
            <th className="text-right py-2 font-semibold text-gray-600 w-24">Unit</th>
            <th className="text-right py-2 font-semibold text-gray-600 w-24">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item: any) => (
            <tr key={item.id} className="border-b border-gray-100">
              <td className="py-2">{item.productName}</td>
              <td className="py-2 text-center">{item.quantity}</td>
              <td className="py-2 text-right">${Number(item.unitPrice ?? item.lineTotal / item.quantity).toFixed(2)}</td>
              <td className="py-2 text-right">${Number(item.lineTotal).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="pt-3 text-right text-gray-600">Subtotal</td>
            <td className="pt-3 text-right">${Number(order.subtotal ?? order.total).toFixed(2)}</td>
          </tr>
          {Number(order.shipping) > 0 && (
            <tr>
              <td colSpan={3} className="text-right text-gray-600">Shipping</td>
              <td className="text-right">${Number(order.shipping).toFixed(2)}</td>
            </tr>
          )}
          <tr className="font-bold">
            <td colSpan={3} className="pt-2 text-right border-t border-gray-200">Total (AUD)</td>
            <td className="pt-2 text-right border-t border-gray-200">${Number(order.total).toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>

      {order.giftNote && (
        <div className="border border-gray-200 rounded p-3 mb-4">
          <div className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Gift Note</div>
          <div className="italic text-gray-700">{order.giftNote}</div>
        </div>
      )}

      <div className="text-center text-xs text-gray-600 mt-8 pt-4 border-t border-gray-100">
        Thank you for choosing Reni Cosmetics · renicosmetics.com.au
      </div>
    </div>
  );
}

// ─── CSV helpers ─────────────────────────────────────────────────────────────
function downloadCsv(rows: any[]) {
  if (!rows.length) { toast.error("No orders to export"); return; }
  const headers = Object.keys(rows[0]);
  const escape = csvCell;
  const csv = [headers.join(","), ...rows.map(r => headers.map(h => escape(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `reni-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Main component ───────────────────────────────────────────────────────────
/** Maximum orders requested per admin list load; surfaced in the header when reached. */
const ORDER_LIST_LIMIT = 200;

export default function AdminOrders() {
  const searchParams=useSearch();
  const [, navigate] = useLocation();
  const requestedId=Number(new URLSearchParams(searchParams).get("order"));
  const requestedStatus = new URLSearchParams(searchParams).get("status");
  const requested=trpc.orders.byId.useQuery({id:requestedId},{enabled:Number.isInteger(requestedId)&&requestedId>0});
  const openedFromLink=useRef<number|null>(null);
  useEffect(()=>{if(requested.data&&requestedId!==openedFromLink.current){openOrder(requested.data, false);openedFromLink.current=requestedId;}},[requested.data,requestedId]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(() => requestedStatus && STATUS_CONFIG[requestedStatus] ? requestedStatus : "all");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [sidekickOrder, setSidekickOrder] = useState<any>(null);
  const [newStatus, setNewStatus] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [showPartialRefund, setShowPartialRefund] = useState(false);
  const [partialRefundAmount, setPartialRefundAmount] = useState("");

  // Bulk select
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkShip, setShowBulkShip] = useState(false);
  const [bulkTracking, setBulkTracking] = useState("");

  // Packing slip
  const [showPackingSlip, setShowPackingSlip] = useState(false);
  const packingSlipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (requestedStatus && STATUS_CONFIG[requestedStatus] && requestedStatus !== statusFilter) {
      setStatusFilter(requestedStatus);
    }
  }, [requestedStatus, statusFilter]);

  const utils = trpc.useUtils();
  const { data: orders, isLoading, isError: ordersUnavailable, refetch: refetchOrders, isFetching: ordersFetching } = trpc.orders.list.useQuery({
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    limit: ORDER_LIST_LIMIT,
  });

  const { data: orderDetail } = trpc.orders.byId.useQuery(
    { id: selectedOrder?.id ?? 0 },
    { enabled: !!selectedOrder }
  );

  // CSV export query — only fires when triggered
  const [exportEnabled, setExportEnabled] = useState(false);
  const [refundConfirmOpen, setRefundConfirmOpen] = useState(false);
  const { data: csvRows, isFetching: csvLoading, isError: csvError } = trpc.orders.exportCsv.useQuery(
    { status: statusFilter !== "all" ? statusFilter : undefined, search: search || undefined },
    { enabled: exportEnabled } as any
  );
  useEffect(() => {
    if (csvRows && exportEnabled) {
      downloadCsv(csvRows as any[]);
      setExportEnabled(false);
    }
  }, [csvRows, exportEnabled]);
  useEffect(() => {
    if (csvError && exportEnabled) {
      toast.error("Export failed");
      setExportEnabled(false);
    }
  }, [csvError, exportEnabled]);

  const updateStatusMutation = trpc.orders.updateStatus.useMutation({
    onSuccess: (result: any) => {
      if (result?.refundStillRequired) toast.warning("Order cancelled. No money has been returned yet: issue the refund from this order.");
      else toast.success("Order status updated");
      setSelectedOrder(null);
      utils.orders.list.invalidate();
      utils.admin.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const refundAttempt = useRef<{details:string;key:string}|null>(null);
  const refundKey = (details: object) => {
    const serialized=JSON.stringify(details);
    let saved=refundAttempt.current;
    try { saved=JSON.parse(sessionStorage.getItem("reni_refund_attempt") || "null"); } catch {}
    if(saved?.details!==serialized) saved={details:serialized,key:crypto.randomUUID()};
    refundAttempt.current=saved;
    try { sessionStorage.setItem("reni_refund_attempt",JSON.stringify(saved)); } catch {}
    return saved!.key;
  };
  const refundMutation = trpc.orders.refund.useMutation({
    onSuccess: (result: any) => {
      if (result?.pendingSettlement) { toast.info("Refund submitted. Awaiting payment-provider confirmation."); return; }
      if (result?.pendingApproval) {
        toast.success(result.duplicateRequest ? "This refund is already waiting for owner approval" : "Refund request sent to the owner for approval");
        setShowPartialRefund(false);
        setPartialRefundAmount("");
        return;
      }
      refundAttempt.current=null;
      try { sessionStorage.removeItem("reni_refund_attempt"); } catch {}
      toast.success("Refund processed");
      setSelectedOrder(null);
      setShowPartialRefund(false);
      setPartialRefundAmount("");
      utils.orders.list.invalidate();
      utils.admin.stats.invalidate();
    },
    onError: (e) => {
      // A refund the provider declined is final for that request; the next attempt needs a new key.
      if (/provider declined/i.test(e.message)) {
        refundAttempt.current = null;
        try { sessionStorage.removeItem("reni_refund_attempt"); } catch {}
      }
      toast.error(e.message);
    },
  });

  const updateNotesMutation = trpc.orders.updateNotes.useMutation({
    onSuccess: () => {
      toast.success("Notes saved");
      setSelectedOrder((prev: any) => prev ? { ...prev, notes: orderNotes } : prev);
      utils.orders.list.invalidate();
      setEditingNotes(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkShipMutation = trpc.orders.bulkMarkShipped.useMutation({
    onSuccess: ({ succeeded, failed }) => {
      toast.success(`${succeeded} order${succeeded !== 1 ? "s" : ""} marked as shipped${failed ? ` (${failed} failed)` : ""}`);
      setSelectedIds(new Set());
      setShowBulkShip(false);
      setBulkTracking("");
      utils.orders.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const totalRevenue = orders?.reduce((sum, o) => sum + (o.paymentStatus === "paid" ? Number(o.total) : 0), 0) ?? 0;

  function setFilter(next: string) {
    setStatusFilter(next);
    const params = new URLSearchParams(searchParams);
    params.delete("order");
    if (next === "all") params.delete("status");
    else params.set("status", next);
    const query = params.toString();
    navigate(`/admin/orders${query ? `?${query}` : ""}`);
  }

  function openOrder(order: any, syncUrl = true) {
    setSelectedOrder(order);
    setSidekickOrder(order);
    setNewStatus(order.status);
    setTrackingNumber(order.trackingNumber ?? "");
    setTrackingUrl(order.trackingUrl ?? "");
    setOrderNotes(order.notes ?? "");
    setEditingNotes(false);
    setShowPartialRefund(false);
    setPartialRefundAmount("");
    if (syncUrl) {
      const params = new URLSearchParams(searchParams);
      params.set("order", String(order.id));
      navigate(`/admin/orders?${params.toString()}`);
    }
  }

  function toggleSelect(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (!orders) return;
    if (selectedIds.size === orders.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(orders.map(o => o.id)));
    }
  }

  function printPackingSlip() {
    const content = packingSlipRef.current?.innerHTML;
    if (!content) return;
    const w = window.open("", "_blank", "width=700,height=900");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Packing Slip — ${selectedOrder?.orderNumber}</title>
      <style>body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#202426;background:#FFFFFF;}@media print{body{margin:0;}}</style>
    </head><body>${content}</body></html>`);
    w.document.close();
    w.focus();
    w.print();
  }

  const allSelected = !!orders?.length && selectedIds.size === orders.length;
  const someSelected = selectedIds.size > 0;
  const nextWarehouseStage = selectedOrder ? NEXT_WAREHOUSE_STAGE[selectedOrder.status] : undefined;

  return (
    <AdminLayout>
      <AdminContextSetter context={(selectedOrder ?? sidekickOrder)
        ? { kind: "order", recordId: (selectedOrder ?? sidekickOrder).id, label: (selectedOrder ?? sidekickOrder).orderNumber }
        : { kind: "order", label: "Orders queue" }} />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Orders"
          description={
            !orders
              ? (ordersUnavailable ? "Order data unavailable" : "Loading orders…")
              : orders.length >= ORDER_LIST_LIMIT
                ? `Showing the latest ${ORDER_LIST_LIMIT} orders (list limit) · $${totalRevenue.toLocaleString("en-AU", { minimumFractionDigits: 2 })} paid revenue across these orders only`
                : `${orders.length} orders · $${totalRevenue.toLocaleString("en-AU", { minimumFractionDigits: 2 })} paid revenue`
          }
          backHref="/admin"
          backLabel="Back to Dashboard"
          actions={
            <div className="flex items-center gap-2">
            {someSelected && (
              <Button
                size="sm"
                onClick={() => setShowBulkShip(true)}
                className="bg-purple-500/20 hover:bg-purple-500/30 text-purple-700 border border-purple-500/30 text-xs gap-1.5"
                variant="ghost"
              >
                <Truck size={12} />
                Mark {selectedIds.size} Shipped
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setExportEnabled(true)}
              disabled={csvLoading}
              className="text-gray-600 hover:text-[#2D2C2C] border border-[#2D2C2C]/10 text-xs gap-1.5"
            >
              <Download size={12} />
              {csvLoading ? "Exporting..." : "Export CSV"}
            </Button>
          </div>
          }
        />

        {/* Filters */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by order number, name, or email..."
              className="pl-9 bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
            />
          </div>
          <Select value={statusFilter} onValueChange={setFilter}>
            <SelectTrigger className="w-40 bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent className="bg-white border-[#2D2C2C]/10">
              <SelectItem value="all" className="text-[#2D2C2C] text-sm">All statuses</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-[#2D2C2C] text-sm">{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1 flex-wrap">
          {[{ key: "all", label: "All" }, ...Object.entries(STATUS_CONFIG).map(([k, v]) => ({ key: k, label: v.label }))].map(tab => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-colors ${statusFilter === tab.key ? "bg-[#2D2C2C]/20 text-[#586633]" : "text-gray-600 hover:text-gray-700 hover:bg-[#EAEADF]/5"}`}
            >
              {tab.label}
              {tab.key !== "all" && orders && (
                <span className="ml-1.5 text-[10px]">
                  {orders.filter(o => o.status === tab.key).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
        <div className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden" style={{ minWidth: 640 }}>
          {/* Table header with select-all */}
          <div className="grid grid-cols-12 gap-4 px-5 py-3 border-b border-[#2D2C2C]/8 text-[11px] font-semibold text-gray-600 uppercase tracking-wide items-center">
            <div className="col-span-1 flex items-center">
              <button onClick={toggleSelectAll} className="text-gray-600 hover:text-[#2D2C2C] transition-colors">
                {allSelected ? <CheckSquare size={14} className="text-[#586633]" /> : <Square size={14} />}
              </button>
            </div>
            <div className="col-span-3">Order</div>
            <div className="col-span-3">Customer</div>
            <div className="col-span-2">Date</div>
            <div className="col-span-1">Total</div>
            <div className="col-span-2">Status</div>
          </div>

          {ordersUnavailable && orders && (
            <div role="alert" data-admin-state="stale" className="px-5 py-3 text-xs flex items-center justify-between gap-3" style={{ background: "#FFF7E6", color: "#7A4B00" }}>
              <span>Showing the last successfully loaded orders. They may be out of date; the latest request failed.</span>
              <button type="button" onClick={() => void refetchOrders()} disabled={ordersFetching} className="underline font-medium">{ordersFetching ? "Retrying…" : "Retry"}</button>
            </div>
          )}
          {isLoading ? (
            <div className="px-5 py-12 text-center" data-admin-state="loading" role="status" aria-label="Loading orders">
              <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : ordersUnavailable && !orders ? (
            <div className="px-5 py-16 text-center" data-admin-state="unavailable" role="alert">
              <p className="text-sm font-medium text-gray-800">Orders are temporarily unavailable</p>
              <p className="text-xs text-gray-600 mt-1">This is not an empty order list. No order data could be loaded.</p>
              <button type="button" onClick={() => void refetchOrders()} disabled={ordersFetching} className="mt-4 px-4 py-2 text-xs border border-gray-400">{ordersFetching ? "Retrying…" : "Retry"}</button>
            </div>
          ) : !orders || orders.length === 0 ? (
            <div className="px-5 py-16 text-center" data-admin-state="empty">
              <ShoppingCart size={36} className="text-gray-700 mx-auto mb-3" />
              <p className="text-sm text-gray-600">{search || statusFilter !== "all" ? "No orders match these filters" : "No orders yet"}</p>
              <p className="text-xs text-gray-600 mt-1">{search || statusFilter !== "all" ? "Clear the search or status filter to see all orders" : "Orders will appear here once customers purchase"}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {orders.map(order => (
                <div
                  key={order.id}
                  className={`grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-[#EAEADF]/3 transition-colors cursor-pointer ${selectedIds.has(order.id) ? "bg-[#2D2C2C]/5" : ""}`}
                  onClick={() => openOrder(order)}
                >
                  <div className="col-span-1" onClick={e => toggleSelect(order.id, e)}>
                    {selectedIds.has(order.id)
                      ? <CheckSquare size={14} className="text-[#586633]" />
                      : <Square size={14} className="text-gray-600 hover:text-gray-600" />
                    }
                  </div>
                  <div className="col-span-3">
                    <div className="text-sm font-semibold text-[#2D2C2C] flex items-center gap-1.5">
                      {order.orderNumber}
                      {(order as any).notes && <FileText size={11} className="text-[#586633] flex-shrink-0" />}
                    </div>
                    <div className="text-[11px] text-gray-600">{(order as any).items?.length ?? "—"} items</div>
                  </div>
                  <div className="col-span-3 min-w-0">
                    <div className="text-sm text-[#2D2C2C] truncate">{order.customerName ?? "—"}</div>
                    <div className="text-[11px] text-gray-600 truncate">{order.customerEmail}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-xs text-gray-600">{new Date(order.createdAt).toLocaleDateString("en-AU")}</div>
                    <div className="text-[11px] text-gray-600">{new Date(order.createdAt).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}</div>
                  </div>
                  <div className="col-span-1">
                    <div className="text-sm font-semibold text-[#2D2C2C]">${Number(order.total).toFixed(2)}</div>
                    <div className={`text-[10px] font-medium ${order.paymentStatus === "paid" ? "text-green-700" : "text-amber-700"}`}>
                      {order.paymentStatus}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <StatusBadge status={order.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        </div>{/* /overflow-x-auto */}
      </div>

      {/* ── Bulk Ship Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={showBulkShip} onOpenChange={setShowBulkShip}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C] flex items-center gap-2">
              <Truck size={16} className="text-[#586633]" />
              Mark {selectedIds.size} Orders as Shipped
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-gray-600">
              This will update all {selectedIds.size} selected orders to "Shipped" and send shipping confirmation emails to each customer.
            </p>
            <Input
              value={bulkTracking}
              onChange={e => setBulkTracking(e.target.value)}
              placeholder="Tracking number (optional — applied to all)"
              className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setShowBulkShip(false)} className="text-gray-600">Cancel</Button>
            <Button
              onClick={() => bulkShipMutation.mutate({ ids: Array.from(selectedIds), trackingNumber: bulkTracking || undefined })}
              disabled={bulkShipMutation.isPending}
              className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold"
            >
              {bulkShipMutation.isPending ? "Processing..." : `Ship ${selectedIds.size} Orders`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Order Detail Dialog ──────────────────────────────────────────────── */}
      <Dialog open={!!selectedOrder && !showPackingSlip} onOpenChange={open => !open && setSelectedOrder(null)}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C] flex items-center gap-2">
              <Package size={16} className="text-[#586633]" />
              {selectedOrder?.orderNumber}
              <button
                onClick={() => setShowPackingSlip(true)}
                className="ml-auto text-[11px] text-gray-600 hover:text-[#2D2C2C] flex items-center gap-1 font-normal"
              >
                <Printer size={12} />
                Packing Slip
              </button>
            </DialogTitle>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-5">
              {/* Customer */}
              <div className="bg-[#EAEADF]/5 rounded-sm p-4 space-y-1.5">
                <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">Customer</div>
                <div className="text-sm text-[#2D2C2C]">{selectedOrder.customerName}</div>
                <div className="text-xs text-gray-600">{selectedOrder.customerEmail}</div>
                {selectedOrder.customerPhone && <div className="text-xs text-gray-600">{selectedOrder.customerPhone}</div>}
                {selectedOrder.shippingAddress && (
                  <div className="text-xs text-gray-600 mt-1">
                    {(() => {
                      try {
                        const a = typeof selectedOrder.shippingAddress === "string" ? JSON.parse(selectedOrder.shippingAddress) : selectedOrder.shippingAddress;
                        return [a.address, a.suburb, a.state, a.postcode].filter(Boolean).join(", ");
                      } catch { return typeof selectedOrder.shippingAddress === "string" ? selectedOrder.shippingAddress : "Address unavailable"; }
                    })()}
                  </div>
                )}
              </div>

              {/* Order Items */}
              {orderDetail?.items && orderDetail.items.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">Items</div>
                  <div className="space-y-2">
                    {orderDetail.items.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between">
                        <div>
                          <div className="text-sm text-[#2D2C2C]">{item.productName}</div>
                          <div className="text-xs text-gray-600">Qty: {item.quantity}</div>
                        </div>
                        <div className="text-sm font-semibold text-[#2D2C2C]">${Number(item.lineTotal).toFixed(2)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[#2D2C2C]/10 mt-3 pt-3 flex justify-between">
                    <span className="text-sm text-gray-600">Total</span>
                    <span className="text-sm font-bold text-[#2D2C2C]">${Number(selectedOrder.total).toFixed(2)}</span>
                  </div>
                </div>
              )}

              {/* Update Status */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Update Status</div>
                {nextWarehouseStage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateStatusMutation.mutate({ id: selectedOrder.id, status: nextWarehouseStage.status as any })}
                    disabled={updateStatusMutation.isPending}
                    className="w-full border border-[#455327] bg-[#455327] text-white hover:bg-[#35421e] text-xs"
                  >
                    {updateStatusMutation.isPending ? "Updating..." : nextWarehouseStage.label}
                  </Button>
                )}
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-[#2D2C2C]/10">
                    {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k} className="text-[#2D2C2C] text-sm">{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(newStatus === "shipped" || newStatus === "delivered") && (
                  <>
                    <Input
                      value={trackingNumber}
                      onChange={e => setTrackingNumber(e.target.value)}
                      placeholder="Tracking number (optional)"
                      className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
                    />
                    <Input
                      value={trackingUrl}
                      onChange={e => setTrackingUrl(e.target.value)}
                      placeholder="Tracking URL (optional)"
                      className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
                    />
                  </>
                )}
              </div>

              {/* Internal Admin Notes */}
              <div className="bg-[#EAEADF]/5 rounded-sm p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Internal Notes</div>
                  {!editingNotes && (
                    <button
                      onClick={() => { setOrderNotes(selectedOrder.notes ?? ""); setEditingNotes(true); }}
                      className="text-[11px] text-[#586633] hover:opacity-75"
                    >
                      {selectedOrder.notes ? "Edit" : "Add note"}
                    </button>
                  )}
                </div>
                {editingNotes ? (
                  <>
                    <textarea
                      value={orderNotes}
                      onChange={e => setOrderNotes(e.target.value)}
                      rows={3}
                      placeholder="Internal notes (not visible to customer)"
                      className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm p-3 text-sm text-[#2D2C2C] placeholder-gray-600 resize-none focus:outline-none focus:border-[#6B7A3E]/40"
                    />
                    <div className="flex gap-2 mt-2">
                      <Button
                        size="sm"
                        onClick={() => updateNotesMutation.mutate({ id: selectedOrder.id, notes: orderNotes })}
                        disabled={updateNotesMutation.isPending}
                        className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] text-xs"
                      >
                        {updateNotesMutation.isPending ? "Saving..." : "Save"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingNotes(false)} className="text-gray-600 text-xs">
                        Cancel
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-gray-700">
                    {selectedOrder.notes ? selectedOrder.notes : <span className="text-gray-600 italic">No notes</span>}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-between">
            {selectedOrder?.paymentStatus === "paid" ? (
              <div className="flex flex-col gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setRefundConfirmOpen(true)}
                  disabled={refundMutation.isPending}
                  className="text-red-700 hover:text-red-700 hover:bg-red-500/10 text-xs"
                >
                  {refundMutation.isPending ? "Refunding..." : "Full Refund"}
                </Button>
                {!showPartialRefund ? (
                  <button onClick={() => setShowPartialRefund(true)} className="text-[11px] text-amber-700 hover:opacity-75 text-left">
                    Partial refund...
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">$</span>
                    <Input
                      type="number"
                      min="0.01"
                      max={Number(selectedOrder.total)}
                      step="0.01"
                      value={partialRefundAmount}
                      onChange={e => setPartialRefundAmount(e.target.value)}
                      placeholder="Amount"
                      className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-xs w-28 h-8"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const amt = parseFloat(partialRefundAmount);
                        if (!amt || amt <= 0 || amt > Number(selectedOrder.total)) { toast.error("Enter a valid amount"); return; }
                        refundMutation.mutate({ requestKey:refundKey({id:selectedOrder.id,amount:amt,restock:false}), id: selectedOrder.id, restock: false, partialAmount: amt });
                      }}
                      disabled={refundMutation.isPending}
                      className="text-amber-700 hover:text-amber-700 hover:bg-amber-500/10 text-xs h-8"
                    >
                      Refund
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setShowPartialRefund(false)} className="text-gray-600 text-xs h-8">✕</Button>
                  </div>
                )}
              </div>
            ) : <span />}
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setSelectedOrder(null)} className="text-gray-600">Cancel</Button>
              <Button
                onClick={() => selectedOrder && updateStatusMutation.mutate({
                  id: selectedOrder.id,
                  status: newStatus as any,
                  trackingNumber: trackingNumber || undefined,
                  trackingUrl: trackingUrl || undefined,
                })}
                disabled={updateStatusMutation.isPending || newStatus === selectedOrder?.status}
                className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold disabled:bg-[#E7E8EB] disabled:text-[#596273] disabled:opacity-100"
              >
                {updateStatusMutation.isPending ? "Saving..." : "Update Order"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Packing Slip Dialog ──────────────────────────────────────────────── */}
      <Dialog open={showPackingSlip} onOpenChange={open => { if (!open) setShowPackingSlip(false); }}>
        <DialogContent className="bg-white text-[#2D2C2C] max-w-2xl max-h-[90vh] overflow-y-auto p-0">
          <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-gray-50">
            <span className="text-sm font-semibold text-gray-700">Packing Slip — {selectedOrder?.orderNumber}</span>
            <Button
              size="sm"
              onClick={printPackingSlip}
              className="bg-[#20242B] hover:bg-[#343C48] text-white text-xs gap-1.5"
            >
              <Printer size={12} />
              Print
            </Button>
          </div>
          <div ref={packingSlipRef}>
            {selectedOrder && (
              <PackingSlip
                order={selectedOrder}
                items={orderDetail?.items ?? []}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* ── Refund Confirm Dialog ──────────────────────────────────────────── */}
      {/* A Radix AlertDialog layers above the open order Dialog. The previous custom overlay sat
          underneath it (inert, no pointer events), so the confirmation could not be pressed and a
          click passed through to the order dialog's controls. */}
      <AlertDialog open={refundConfirmOpen} onOpenChange={open => { if (!open) setRefundConfirmOpen(false); }}>
        <AlertDialogContent data-admin-refund-confirm>
          <AlertDialogHeader>
            <AlertDialogTitle>Refund Remaining Payment?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedOrder ? `This refunds the remaining refundable Stripe payment for order ${selectedOrder.orderNumber}. Credit-funded value must be returned separately as store credit. Automatic restocking applies only to a fully refunded order paid entirely through Stripe. This action cannot be undone.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-700 text-white hover:bg-red-800"
              disabled={refundMutation.isPending}
              onClick={() => {
                if (selectedOrder) {
                  const restock=Number(selectedOrder.giftCardDiscount||0)+Number(selectedOrder.storeCreditApplied||0)===0;
                  refundMutation.mutate({ requestKey:refundKey({id:selectedOrder.id,restock}), id: selectedOrder.id, restock });
                }
                setRefundConfirmOpen(false);
              }}
            >
              Refund
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
