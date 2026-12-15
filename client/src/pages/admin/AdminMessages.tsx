import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { MessageSquare, Mail, Clock, CheckCircle2, Search, CheckCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function AdminMessages() {
  const searchParams = useSearch();
  const [, navigate] = useLocation();
  const unreadOnly = new URLSearchParams(searchParams).get("status") === "unread";
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any>(null);

  const utils = trpc.useUtils();
  const { data: messages, isLoading } = trpc.messages.list.useQuery({ unreadOnly });

  const markReadMutation = trpc.messages.markRead.useMutation({
    onSuccess: () => {
      utils.messages.list.invalidate();
      utils.admin.stats.invalidate();
    },
  });

  const retryNotification = trpc.messages.retryNotification.useMutation({
    onSuccess: r => {
      utils.messages.list.invalidate();
      if (r.notification === "sent") toast.success("Notification sent.");
      else toast.error("Notification still failing. The enquiry itself is saved.");
    },
    onError: () => toast.error("Could not retry the notification. The enquiry itself is saved."),
  });

  const markAllReadMutation = trpc.messages.markAllRead.useMutation({
    onSuccess: () => {
      utils.messages.list.invalidate();
      utils.admin.stats.invalidate();
      toast.success("All messages marked as read.");
    },
    onError: () => toast.error("Could not mark all as read. Please try again."),
  });

  const filtered = messages?.filter(m =>
    !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()) || m.message.toLowerCase().includes(search.toLowerCase())
  );

  const unreadCount = messages?.filter(m => !m.read).length ?? 0;
  const setUnreadOnly = (next: boolean) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("status", "unread"); else params.delete("status");
    navigate(`/admin/messages${params.size ? `?${params.toString()}` : ""}`);
  };

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <AdminPageHeader title="Messages" description="Customer enquiries and support conversations" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-gray-600 mt-1">
              {messages?.length ?? 0} total · {unreadCount} unread
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              className="flex items-center gap-1.5 border-[#2D2C2C]/10 text-gray-700 hover:text-[#2D2C2C] hover:border-[#2D2C2C]/20 text-xs whitespace-nowrap"
            >
              <CheckCheck size={13} />
              {markAllReadMutation.isPending ? "Marking..." : `Mark all as read (${unreadCount})`}
            </Button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search messages..."
              className="pl-9 bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={unreadOnly} onCheckedChange={setUnreadOnly} id="unread" />
            <Label htmlFor="unread" className="text-sm text-gray-600 cursor-pointer whitespace-nowrap">Unread only</Label>
          </div>
        </div>

        {/* Messages List */}
        <div className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden">
          {isLoading ? (
            <div className="px-5 py-12 text-center">
              <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : !filtered || filtered.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <MessageSquare size={36} className="text-gray-700 mx-auto mb-3" />
              <p className="text-sm text-gray-600">{unreadOnly ? "No unread messages" : "No messages yet"}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {filtered.map(msg => (
                <button
                  key={msg.id}
                  onClick={() => {
                    setSelected(msg);
                    if (!msg.read) markReadMutation.mutate({ id: msg.id });
                  }}
                  className={`w-full flex items-start gap-4 px-5 py-4 hover:bg-[#EAEADF]/3 transition-colors text-left ${!msg.read ? "bg-[#2D2C2C]/3" : ""}`}
                >
                  <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${!msg.read ? "bg-[#2D2C2C]" : "bg-transparent"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-sm font-medium ${!msg.read ? "text-[#2D2C2C]" : "text-gray-700"}`}>{msg.name}</span>
                      <span className="text-xs text-gray-600">{msg.email}</span>
                      {msg.subject && <span className="text-xs text-gray-600">· {msg.subject}</span>}
                      {(msg.notificationStatus === "failed" || msg.notificationStatus === "pending") && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-800" title="The enquiry is saved; the owner notification has not been delivered yet">Notification {msg.notificationStatus}</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 truncate">{msg.message}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {msg.read ? (
                      <CheckCircle2 size={13} className="text-gray-600" />
                    ) : (
                      <div className="w-1.5 h-1.5 rounded-full bg-[#2D2C2C]" />
                    )}
                    <span className="text-[11px] text-gray-600">{new Date(msg.createdAt).toLocaleDateString("en-AU")}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Message Detail */}
      <Dialog open={!!selected} onOpenChange={open => !open && setSelected(null)}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C] flex items-center gap-2">
              <Mail size={16} className="text-[#586633]" />
              Message from {selected?.name}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="bg-[#EAEADF]/5 rounded-sm p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-gray-600">From:</span>
                  <span className="text-[#2D2C2C] font-medium">{selected.name}</span>
                  <span className="text-gray-600">&lt;{selected.email}&gt;</span>
                </div>
                {selected.subject && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-gray-600">Subject:</span>
                    <span className="text-[#2D2C2C]">{selected.subject}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <Clock size={12} className="text-gray-600" />
                  <span className="text-gray-600">{new Date(selected.createdAt).toLocaleString("en-AU")}</span>
                </div>
              </div>
              <div className="bg-[#EAEADF]/5 rounded-sm p-4">
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{selected.message}</p>
              </div>
              {selected.notificationStatus !== "sent" && selected.notificationStatus !== "unknown" && (
                <div className="p-3 text-xs bg-amber-50 text-amber-900" role="status" data-notification-status={selected.notificationStatus}>
                  Enquiry saved. Owner notification is <strong>{selected.notificationStatus}</strong> after {selected.notificationAttempts} attempt{selected.notificationAttempts === 1 ? "" : "s"}
                  {selected.notificationError ? ` (${selected.notificationError})` : ""}.{" "}
                  <button type="button" className="underline font-medium" disabled={retryNotification.isPending} onClick={() => retryNotification.mutate({ id: selected.id })}>
                    {retryNotification.isPending ? "Retrying…" : "Retry notification"}
                  </button>
                </div>
              )}
              <a
                href={`mailto:${selected.email}?subject=Re: ${selected.subject ?? "Your enquiry"}`}
                className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold text-sm rounded-sm transition-colors"
              >
                <Mail size={14} />
                Reply via Email
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <div className="max-w-5xl mx-auto mt-8">
        <EmailDeliveryPanel />
      </div>
    </AdminLayout>
  );
}

const KIND_LABEL: Record<string, string> = {
  order_paid: "Order confirmation",
  refund: "Refund confirmation",
  order_shipped: "Dispatch notice",
  order_delivered: "Delivery confirmation",
  order_cancelled: "Cancellation notice",
  enquiry_ack: "Enquiry acknowledgement",
};

/** Customer email queue: what was delivered, what is retrying, and what needs staff attention. */
function EmailDeliveryPanel() {
  const utils = trpc.useUtils();
  const overview = trpc.messages.emailDelivery.useQuery(undefined, { retry: 1 });
  const retry = trpc.messages.retryEmail.useMutation({
    onSuccess: r => { toast.success(r.deliveredNow ? "Email delivered" : "Email returned to the queue"); utils.messages.emailDelivery.invalidate(); },
    onError: e => toast.error(e.message),
  });
  if (overview.isLoading) return <p className="text-sm text-gray-600">Loading email delivery…</p>;
  if (overview.isError || !overview.data)
    return (
      <div className="p-4 border border-amber-300 bg-amber-50 text-sm" data-email-delivery="unavailable">
        Email delivery status is unavailable right now. This is not the same as “no problems”.{" "}
        <button type="button" className="underline" onClick={() => overview.refetch()}>Retry</button>
      </div>
    );
  const { counts, attention, providerConfigured } = overview.data;
  return (
    <section className="bg-[#F4F4F0] border border-[#2D2C2C]/8 p-5" data-email-delivery="ready" aria-labelledby="email-delivery-heading">
      <h2 id="email-delivery-heading" className="text-sm font-semibold text-[#2D2C2C]">Email delivery</h2>
      <p className="text-xs text-gray-600 mt-1">
        Customer emails are queued and retried automatically. A failed email never changes the order or enquiry.
      </p>
      {!providerConfigured && (
        <p className="text-xs text-amber-700 mt-2">The email provider is not configured, so customer emails are waiting in the queue.</p>
      )}
      <p className="text-xs text-[#2D2C2C] mt-3">
        Delivered {counts.delivered ?? 0} · Waiting {counts.pending ?? 0} · Failed {counts.failed ?? 0} · Blocked (bounced/complaint) {counts.suppressed ?? 0}
      </p>
      {attention.length > 0 && (
        <ul className="mt-3 divide-y divide-[#2D2C2C]/8">
          {attention.map(row => (
            <li key={row.id} className="py-2 flex items-center justify-between gap-3 text-xs">
              <span>
                <strong>{KIND_LABEL[row.kind] ?? row.kind}</strong> · {row.id} · {row.status === "failed" ? "Failed" : row.status === "suppressed" ? "Blocked: recipient bounced or complained" : `Retrying (attempt ${row.attempts})`}
                {row.lastError ? <span className="block text-gray-600">{row.lastError}</span> : null}
              </span>
              {row.status === "failed" && (
                <button type="button" className="underline font-medium" disabled={retry.isPending} onClick={() => retry.mutate({ id: row.id })}>
                  Retry
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
