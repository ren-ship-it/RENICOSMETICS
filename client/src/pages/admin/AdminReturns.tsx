import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Package, CheckCircle, XCircle, CreditCard, Banknote } from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending", variant: "secondary" },
  approved: { label: "Approved", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  completed: { label: "Completed", variant: "outline" },
};

const REASON_LABELS: Record<string, string> = {
  damaged: "Item arrived damaged",
  wrong_item: "Wrong item received",
  not_as_described: "Not as described",
  changed_mind: "Changed my mind",
  allergic_reaction: "Allergic reaction",
  other: "Other",
};

export default function AdminReturns() {
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected" | "completed">("pending");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState<"stripe" | "store_credit">("stripe");

  const utils = trpc.useUtils();

  const { data: returns, isLoading } = trpc.returns.adminList.useQuery({
    status: statusFilter,
    limit: 50,
    offset: 0,
  });

  const approveMutation = trpc.returns.adminApprove.useMutation({
    onSuccess: () => {
      toast.success("Return request approved");
      setSelectedId(null);
      setAdminNotes("");
      setRefundAmount("");
      utils.returns.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message || "Failed to approve return"),
  });

  const rejectMutation = trpc.returns.adminReject.useMutation({
    onSuccess: () => {
      toast.success("Return request rejected");
      setSelectedId(null);
      setAdminNotes("");
      utils.returns.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message || "Failed to reject return"),
  });

  const refundMutation = trpc.returns.adminRefund.useMutation({
    onSuccess: (result: any) => {
      if (result?.pendingSettlement) { toast.info("Refund submitted. Awaiting payment-provider confirmation."); return; }
      if (result?.pendingApproval) {
        toast.success(result.duplicateRequest ? "This refund is already waiting for owner approval" : "Refund request sent to the owner for approval");
        setRefundAmount("");
        return;
      }
      toast.success("Refund processed and return marked completed");
      setSelectedId(null);
      setAdminNotes("");
      setRefundAmount("");
      utils.returns.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message || "Failed to process refund"),
  });

  const selected = returns?.find(r => r.id === selectedId);
  const isPending = approveMutation.isPending || rejectMutation.isPending || refundMutation.isPending;

  const handleApprove = () => {
    if (!selectedId) return;
    approveMutation.mutate({
      id: selectedId,
      adminNotes: adminNotes.trim() || undefined,
      refundAmount: refundAmount.trim() || undefined,
    });
  };

  const handleReject = () => {
    if (!selectedId) return;
    rejectMutation.mutate({
      id: selectedId,
      adminNotes: adminNotes.trim() || undefined,
    });
  };

  const handleRefund = () => {
    if (!selectedId || !refundAmount) {
      toast.error("Please enter a refund amount");
      return;
    }
    const amount = parseFloat(refundAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid refund amount");
      return;
    }
    refundMutation.mutate({
      id: selectedId,
      refundAmount: amount,
      refundMethod,
      adminNotes: adminNotes.trim() || undefined,
    });
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <AdminPageHeader title="Returns & Refunds" description="Process and track customer return requests" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-muted-foreground mt-1">Change of mind: request within 30 days of delivery; inspect for unused contents, original packaging and intact seals before approving an original-payment refund. Record your inspection in the notes. Original shipping is excluded and the customer pays return postage. Consumer guarantee claims must be assessed separately, including opened products and claims outside 30 days.</p>
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Requests</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Request List */}
          <div className="lg:col-span-2 space-y-2">
            {isLoading ? (
              <div className="text-center py-12 text-muted-foreground text-sm">Loading…</div>
            ) : !returns || returns.length === 0 ? (
              <div className="border border-dashed border-border rounded-sm p-8 text-center text-muted-foreground">
                <Package size={24} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No {statusFilter !== "all" ? statusFilter : ""} return requests</p>
              </div>
            ) : (
              returns.map(ret => (
                <div
                  key={ret.id}
                  onClick={() => {
                    setSelectedId(ret.id);
                    setAdminNotes(ret.adminNotes ?? "");
                    setRefundAmount(ret.refundAmount ?? "");
                  }}
                  className={`border rounded-sm p-4 cursor-pointer transition-colors ${selectedId === ret.id ? "border-primary bg-accent/30" : "border-border hover:bg-accent/10"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium text-sm text-foreground truncate">#{ret.orderNumber}</p>
                        <Badge variant={STATUS_CONFIG[ret.status]?.variant ?? "secondary"} className="text-xs shrink-0">
                          {STATUS_CONFIG[ret.status]?.label ?? ret.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{ret.customerEmail}</p>
                      <p className="text-xs text-muted-foreground mt-1">{REASON_LABELS[ret.reason] ?? ret.reason}</p>
                    </div>
                    <p className="text-xs text-muted-foreground shrink-0">
                      {new Date(ret.createdAt).toLocaleDateString("en-AU")}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Detail Panel */}
          <div className="lg:col-span-1">
            {selected ? (
              <div className="border border-border rounded-sm p-5 sticky top-6 space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Order</p>
                  <p className="font-medium text-foreground">#{selected.orderNumber}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Customer</p>
                  <p className="text-sm text-foreground">{selected.customerName ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">{selected.customerEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Reason</p>
                  <p className="text-sm text-foreground">{REASON_LABELS[selected.reason] ?? selected.reason}</p>
                </div>
                {selected.details && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Details</p>
                    <p className="text-sm text-foreground">{selected.details}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Requested Resolution</p>
                  <p className="text-sm text-foreground capitalize">{selected.resolution.replace(/_/g, " ")}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Status</p>
                  <Badge variant={STATUS_CONFIG[selected.status]?.variant ?? "secondary"}>
                    {STATUS_CONFIG[selected.status]?.label ?? selected.status}
                  </Badge>
                </div>

                {/* Refund inputs */}
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Refund Amount (AUD)</p>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={refundAmount}
                    onChange={e => setRefundAmount(e.target.value)}
                    className="text-sm"
                  />
                </div>

                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Refund Method</p>
                  <Select value={refundMethod} onValueChange={(v) => setRefundMethod(v as "stripe" | "store_credit")}>
                    <SelectTrigger className="text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="stripe">
                        <span className="flex items-center gap-2"><Banknote size={13} /> Stripe (Original Payment)</span>
                      </SelectItem>
                      <SelectItem value="store_credit">
                        <span className="flex items-center gap-2"><CreditCard size={13} /> Store Credit</span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Admin Notes</p>
                  <Textarea
                    placeholder="Add a note for the customer..."
                    value={adminNotes}
                    onChange={e => setAdminNotes(e.target.value)}
                    className="text-sm min-h-[80px]"
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-2 pt-2">
                  {/* Approve — for pending requests that need approval before refund */}
                  {selected.status === "pending" && (
                    <Button
                      onClick={handleApprove}
                      disabled={isPending}
                      className="w-full text-xs"
                      size="sm"
                    >
                      <CheckCircle size={14} className="mr-1.5" /> Approve Request
                    </Button>
                  )}

                  {/* Process Refund — available for pending or approved requests */}
                  {(selected.status === "pending" || selected.status === "approved") && (
                    <Button
                      onClick={handleRefund}
                      disabled={isPending || !refundAmount}
                      variant="outline"
                      className="w-full text-xs"
                      size="sm"
                    >
                      {refundMethod === "stripe" ? (
                        <><Banknote size={14} className="mr-1.5" /> Process Stripe Refund</>
                      ) : (
                        <><CreditCard size={14} className="mr-1.5" /> Issue Store Credit</>
                      )}
                    </Button>
                  )}

                  {/* Reject — available for pending or approved requests */}
                  {(selected.status === "pending" || selected.status === "approved") && (
                    <Button
                      onClick={handleReject}
                      disabled={isPending}
                      variant="destructive"
                      className="w-full text-xs"
                      size="sm"
                    >
                      <XCircle size={14} className="mr-1.5" /> Reject Request
                    </Button>
                  )}

                  {/* Completed / Rejected — read-only */}
                  {(selected.status === "completed" || selected.status === "rejected") && (
                    <p className="text-xs text-center text-muted-foreground pt-2">
                      This request has been {selected.status}. No further actions available.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-border rounded-sm p-8 text-center text-muted-foreground">
                <Package size={24} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Select a return request to review</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
