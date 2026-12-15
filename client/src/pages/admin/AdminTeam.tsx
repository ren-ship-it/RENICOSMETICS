import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldCheck, Users, WalletCards, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  operations_manager: "Operations Manager",
  fulfilment: "Fulfilment",
  customer_care: "Customer Care",
  content_editor: "Content Editor",
};

const ROLE_SUMMARIES: Record<string, string> = {
  owner: "Full access, including staff management and all refunds.",
  operations_manager: "Can manage fulfilment and process refunds up to $500.",
  fulfilment: "Can move orders through pick, pack and dispatch only.",
  customer_care: "Can manage customer cases and process refunds up to $100.",
  content_editor: "Content work only. No order, stock or refund access.",
};

export default function AdminTeam() {
  const utils = trpc.useUtils();
  const staff = trpc.staff.list.useQuery();
  const approvals = trpc.staff.refundApprovals.useQuery();
  const updateRole = trpc.staff.updateRole.useMutation({
    onSuccess: () => { toast.success("Staff role updated"); utils.staff.list.invalidate(); },
    onError: error => toast.error(error.message),
  });
  const decide = trpc.staff.decideRefundApproval.useMutation({
    onSuccess: (_, input) => {
      toast.success(input.decision === "approved" ? "Refund request approved" : "Refund request rejected");
      utils.staff.refundApprovals.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <AdminPageHeader
          title="Team Controls"
          description="Set clear responsibilities and make material refunds auditable."
          backHref="/admin"
          backLabel="Back to Dashboard"
        />

        <section className="bg-white border border-[#2D2C2C]/8 rounded-none p-5">
          <div className="flex gap-3">
            <ShieldCheck size={18} className="text-[#586633] mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#2D2C2C]">How permissions work</h2>
              <p className="text-sm text-gray-600 mt-1 leading-relaxed">Each internal account keeps its normal admin sign-in, but can now be limited to the work it actually owns. Refunds above a role limit are recorded here for owner review instead of being processed immediately.</p>
            </div>
          </div>
        </section>

        <section className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden">
          <div className="px-5 py-4 border-b border-[#2D2C2C]/8 flex items-center gap-2">
            <Users size={16} className="text-[#586633]" />
            <h2 className="text-sm font-semibold text-[#2D2C2C]">Internal team</h2>
          </div>
          {staff.isLoading ? <div className="p-8 text-sm text-gray-600">Loading team accounts...</div> : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {staff.data?.map(member => (
                <div key={member.id} className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-4 px-5 py-4 items-center">
                  <div>
                    <p className="text-sm font-medium text-[#2D2C2C]">{member.name || member.email || "Internal user"}</p>
                    <p className="text-xs text-gray-600 mt-0.5">{member.email || "No email on record"} · {member.mfaEnabled ? "MFA enabled" : "MFA not enabled"}</p>
                    <p className="text-xs text-gray-600 mt-2">{ROLE_SUMMARIES[member.staffRole] ?? "Role not configured."}</p>
                  </div>
                  {member.staffRole === "owner" ? (
                    <div className="text-xs text-[#E7CC96] font-semibold">Owner</div>
                  ) : (
                    <Select value={member.staffRole} onValueChange={staffRole => updateRole.mutate({ id: member.id, staffRole: staffRole as "operations_manager" | "fulfilment" | "customer_care" | "content_editor" })}>
                      <SelectTrigger className="bg-[#F4F4F0] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-white border-[#2D2C2C]/10">
                        {Object.entries(ROLE_LABELS).filter(([key]) => key !== "owner").map(([key, label]) => <SelectItem key={key} value={key} className="text-[#2D2C2C]">{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              ))}
              {!staff.data?.length && <div className="p-8 text-sm text-gray-600">No internal staff accounts are available yet.</div>}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden">
          <div className="px-5 py-4 border-b border-[#2D2C2C]/8 flex items-center gap-2">
            <WalletCards size={16} className="text-[#586633]" />
            <div>
              <h2 className="text-sm font-semibold text-[#2D2C2C]">Refund approvals</h2>
              <p className="text-xs text-gray-600 mt-0.5">Authorise or reject a request here. Authorised refunds are then completed deliberately from the original order or return record.</p>
            </div>
          </div>
          {approvals.isLoading ? <div className="p-8 text-sm text-gray-600">Loading refund approvals...</div> : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {approvals.data?.filter(request => request.status === "pending").map(request => (
                <div key={request.id} className="px-5 py-4 flex flex-col md:flex-row md:items-center gap-4 md:justify-between">
                  <div>
                    <p className="text-sm text-[#2D2C2C]">Order #{request.orderId} · ${Number(request.amount).toFixed(2)} {request.refundMethod === "store_credit" ? "store credit" : "refund"}</p>
                    <p className="text-xs text-gray-600 mt-1">Requested by {request.requestedByEmail || "internal staff"} · {new Date(request.createdAt).toLocaleString("en-AU")}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => decide.mutate({ id: request.id, decision: "approved" })} disabled={decide.isPending} className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] gap-1"><CheckCircle2 size={13} /> Authorise</Button>
                    <Button size="sm" variant="ghost" onClick={() => decide.mutate({ id: request.id, decision: "rejected" })} disabled={decide.isPending} className="text-red-700 hover:text-red-200 hover:bg-red-500/10 gap-1"><XCircle size={13} /> Reject</Button>
                  </div>
                </div>
              ))}
              {!approvals.data?.some(request => request.status === "pending") && <div className="p-8 text-sm text-gray-600">No refund approvals are waiting.</div>}
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
