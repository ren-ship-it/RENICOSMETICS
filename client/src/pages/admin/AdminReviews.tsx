import { useState } from "react";
import { Star, Check, X, Trash2, MessageSquare, Clock, CheckCircle2, XCircle, ChevronDown, ChevronUp, Search, ShoppingBag, AlertCircle, Pin, PinOff, MessageCircle } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";

type StatusFilter = "pending" | "approved" | "rejected" | "all";

function StarRow({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} size={size} fill={i <= rating ? "#6B7A3E" : "transparent"} color="#6B7A3E" />
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: "pending" | "approved" | "rejected" }) {
  const map = {
    pending: { bg: "bg-amber-500/15", text: "text-amber-700", label: "Pending" },
    approved: { bg: "bg-emerald-500/15", text: "text-emerald-700", label: "Approved" },
    rejected: { bg: "bg-red-500/15", text: "text-red-700", label: "Rejected" },
  };
  const { bg, text, label } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${bg} ${text}`}>
      {status === "pending" && <Clock size={9} />}
      {status === "approved" && <CheckCircle2 size={9} />}
      {status === "rejected" && <XCircle size={9} />}
      {label}
    </span>
  );
}

function RejectModal({ onConfirm, onCancel, isPending }: { onConfirm: (reason: string) => void; onCancel: () => void; isPending: boolean }) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onCancel}>
      <div className="bg-white border border-[#2D2C2C]/10 rounded-none p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
        <h3 className="text-[#2D2C2C] font-semibold mb-1">Reject Review</h3>
        <p className="text-sm text-gray-600 mb-4">Optionally add an internal note explaining why this review was rejected. This is not shown to the customer.</p>
        <textarea
          className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 resize-none focus:outline-none focus:border-[#6B7A3E]/50"
          rows={3}
          placeholder="e.g. Inappropriate language, not related to product..."
          value={reason}
          onChange={e => setReason(e.target.value)}
        />
        <div className="flex gap-2 mt-4 justify-end">
          <button onClick={onCancel} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C] border border-[#2D2C2C]/10 rounded-sm">Cancel</button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={isPending}
            className="px-4 py-2 text-xs font-semibold bg-red-500/20 text-red-700 hover:bg-red-500/30 border border-red-500/30 rounded-sm disabled:opacity-50"
          >
            {isPending ? "Rejecting..." : "Confirm Reject"}
          </button>
        </div>
      </div>
    </div>
  );
}

function BrandReplyModal({ reviewId, existing, onClose }: { reviewId: number; existing: string | null; onClose: () => void }) {
  const [reply, setReply] = useState(existing ?? "");
  const utils = trpc.useUtils();
  const setBrandReply = trpc.reviews.setBrandReply.useMutation({
    onSuccess: () => { utils.reviews.adminList.invalidate(); onClose(); },
  });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white border border-[#2D2C2C]/10 rounded-none p-6 w-full max-w-lg mx-4" onClick={e => e.stopPropagation()}>
        <h3 className="text-[#2D2C2C] font-semibold mb-1">Brand Reply</h3>
        <p className="text-sm text-gray-600 mb-4">This reply will appear publicly below the customer review on the storefront. Keep it warm, professional, and on-brand.</p>
        <textarea
          className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 resize-none focus:outline-none focus:border-[#6B7A3E]/50"
          rows={4}
          placeholder="Thank you so much for sharing your experience with us..."
          value={reply}
          onChange={e => setReply(e.target.value)}
          maxLength={2000}
        />
        <p className="text-[10px] text-gray-600 mt-1 text-right">{reply.length}/2000</p>
        <div className="flex gap-2 mt-4 justify-between">
          {existing && (
            <button
              onClick={() => setBrandReply.mutate({ id: reviewId, reply: null })}
              disabled={setBrandReply.isPending}
              className="px-3 py-2 text-xs text-red-700 hover:text-red-700 border border-red-500/20 rounded-sm disabled:opacity-50"
            >
              Remove Reply
            </button>
          )}
          <div className="flex gap-2 ml-auto">
            <button onClick={onClose} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C] border border-[#2D2C2C]/10 rounded-sm">Cancel</button>
            <button
              onClick={() => setBrandReply.mutate({ id: reviewId, reply: reply.trim() || null })}
              disabled={setBrandReply.isPending || !reply.trim()}
              className="px-4 py-2 text-xs font-semibold bg-[#2D2C2C]/20 text-[#586633] hover:bg-[#2D2C2C]/30 border border-[#6B7A3E]/30 rounded-sm disabled:opacity-50"
            >
              {setBrandReply.isPending ? "Saving..." : "Save Reply"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function OrderLookupPanel({ reviewId, onVerified }: { reviewId: number; onVerified: () => void }) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState("");

  const lookup = trpc.reviews.lookupOrdersByEmail.useQuery(
    { email: submitted },
    { enabled: submitted.length > 0 }
  );

  const setVerified = trpc.reviews.moderate.useMutation({
    onSuccess: onVerified,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return;
    setSubmitted(trimmed);
  };

  return (
    <div className="mx-4 mb-3 p-3 rounded-sm bg-[#0e0e0e] border border-[#2D2C2C]/8">
      <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-2 font-semibold">Verify from Order</p>
      <form onSubmit={handleSearch} className="flex gap-2 mb-3">
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="customer@email.com"
          className="flex-1 bg-white border border-[#2D2C2C]/10 rounded-sm px-3 py-1.5 text-xs text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/40"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm bg-[#2D2C2C]/15 text-[#586633] hover:bg-[#2D2C2C]/25 border border-[#6B7A3E]/20"
        >
          <Search size={11} /> Search
        </button>
      </form>

      {lookup.isLoading && <p className="text-xs text-gray-600">Searching orders...</p>}

      {lookup.isFetched && !lookup.isLoading && (
        <>
          {(lookup.data?.length ?? 0) === 0 ? (
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <AlertCircle size={12} />
              No orders found for this email address.
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] text-gray-600">{lookup.data!.length} order{lookup.data!.length !== 1 ? "s" : ""} found. Confirm to mark as Verified Purchase and approve.</p>
              {lookup.data!.map(order => (
                <div key={order.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-sm bg-[#EAEADF]/[0.04] border border-[#2D2C2C]/8">
                  <div className="flex items-center gap-2">
                    <ShoppingBag size={11} className="text-[#586633] flex-shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-[#2D2C2C]">{order.orderNumber}</span>
                      <span className="text-[10px] text-gray-600 ml-2">
                        {new Date(order.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                      <span className={`ml-2 text-[9px] px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-wider ${
                        order.status === "shipped" || order.status === "delivered"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-gray-500/15 text-gray-600"
                      }`}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setVerified.mutate({ id: reviewId, status: "approved", verified: true })}
                    disabled={setVerified.isPending}
                    className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-sm bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 border border-emerald-500/20 disabled:opacity-50 flex-shrink-0"
                  >
                    <Check size={10} /> {setVerified.isPending ? "Confirming..." : "Confirm"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

type ReviewRow = {
  id: number;
  productSlug: string;
  productName: string | null;
  customerName: string;
  location: string | null;
  rating: number;
  title: string | null;
  body: string;
  skinType: string | null;
  weeksUsed: number | null;
  verified: boolean;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  approvedAt: Date | null;
  brandReply: string | null;
  brandReplyAt: Date | null;
  featuredAt: Date | null;
  createdAt: Date;
};

function ReviewCard({ r, onApprove, onRejectClick, onDelete, isApproving, isDeleting, onVerified }: {
  r: ReviewRow;
  onApprove: () => void;
  onRejectClick: () => void;
  onDelete: () => void;
  isApproving: boolean;
  isDeleting: boolean;
  onVerified: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showOrderLookup, setShowOrderLookup] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const utils = trpc.useUtils();
  const bodyPreview = r.body.length > 180 ? r.body.slice(0, 180) + "..." : r.body;

  const toggleFeatured = trpc.reviews.toggleFeatured.useMutation({
    onSuccess: () => utils.reviews.adminList.invalidate(),
  });

  return (
    <div className={`bg-white border rounded-none overflow-hidden ${r.featuredAt ? "border-[#6B7A3E]/30" : "border-[#2D2C2C]/10"}`}>
      {r.featuredAt && (
        <div className="flex items-center gap-1.5 px-4 py-1.5 bg-[#2D2C2C]/8 border-b border-[#6B7A3E]/20">
          <Pin size={10} className="text-[#586633]" />
          <span className="text-[10px] text-[#586633] font-semibold uppercase tracking-widest">Featured / Pinned</span>
        </div>
      )}

      {/* Header row */}
      <div className="flex items-start justify-between gap-4 p-4 pb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <StarRow rating={r.rating} />
            <StatusPill status={r.status} />
            {r.verified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#2D2C2C]/15 text-[#586633]">
                <Check size={9} /> Verified Purchase
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-[#2D2C2C]">{r.customerName}</span>
            {r.location && <span className="text-xs text-gray-600">· {r.location}</span>}
            {r.skinType && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EAEADF]/5 text-gray-600">{r.skinType} skin</span>
            )}
            {r.weeksUsed != null && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EAEADF]/5 text-gray-600">{r.weeksUsed}w use</span>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[11px] text-[#586633] font-medium">{r.productName ?? r.productSlug}</p>
          <p className="text-[10px] text-gray-600 mt-0.5">{new Date(r.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}</p>
        </div>
      </div>

      {/* Review body */}
      <div className="px-4 pb-3">
        {r.title && <p className="text-sm font-semibold text-[#2D2C2C] mb-1">{r.title}</p>}
        <p className="text-sm text-gray-700 leading-relaxed">
          {expanded ? r.body : bodyPreview}
        </p>
        {r.body.length > 180 && (
          <button onClick={() => setExpanded(e => !e)} className="flex items-center gap-1 text-[11px] text-gray-600 hover:text-gray-700 mt-1">
            {expanded ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> Read more</>}
          </button>
        )}
        {r.status === "rejected" && r.rejectionReason && (
          <div className="mt-2 px-3 py-2 rounded-sm bg-red-500/8 border border-red-500/15">
            <p className="text-[11px] text-red-700"><span className="font-semibold">Internal note:</span> {r.rejectionReason}</p>
          </div>
        )}
        {r.status === "approved" && r.approvedAt && (
          <p className="text-[10px] text-emerald-500/60 mt-1.5">
            Approved {new Date(r.approvedAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        )}
        {/* Brand reply display */}
        {r.brandReply && (
          <div className="mt-3 px-3 py-2.5 rounded-sm bg-[#2D2C2C]/8 border border-[#6B7A3E]/20">
            <p className="text-[10px] text-[#586633] font-semibold mb-1 flex items-center gap-1">
              <MessageCircle size={10} /> Brand Reply
              {r.brandReplyAt && <span className="text-gray-600 font-normal ml-1">· {new Date(r.brandReplyAt).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</span>}
            </p>
            <p className="text-[11px] text-gray-700 leading-relaxed">{r.brandReply}</p>
          </div>
        )}
      </div>

      {/* Order lookup panel */}
      {showOrderLookup && (
        <OrderLookupPanel
          reviewId={r.id}
          onVerified={() => {
            setShowOrderLookup(false);
            onVerified();
          }}
        />
      )}

      {/* Action bar */}
      <div className="flex items-center gap-1.5 px-4 py-3 border-t border-[#2D2C2C]/5 bg-[#EAEADF]/[0.02] flex-wrap">
        {r.status !== "approved" && (
          <button
            onClick={onApprove}
            disabled={isApproving}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 border border-emerald-500/20 disabled:opacity-50"
          >
            <Check size={12} /> {isApproving ? "Approving..." : "Approve"}
          </button>
        )}
        {r.status !== "rejected" && (
          <button
            onClick={onRejectClick}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm bg-red-500/10 text-red-700 hover:bg-red-500/20 border border-red-500/20"
          >
            <X size={12} /> Reject
          </button>
        )}
        {r.status === "rejected" && (
          <button
            onClick={onApprove}
            disabled={isApproving}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 border border-emerald-500/20 disabled:opacity-50"
          >
            <Check size={12} /> {isApproving ? "Approving..." : "Approve Instead"}
          </button>
        )}

        {/* Verify from Order */}
        {!r.verified && (
          <button
            onClick={() => setShowOrderLookup(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm border transition-colors ${
              showOrderLookup
                ? "bg-[#2D2C2C]/20 text-[#586633] border-[#6B7A3E]/30"
                : "bg-[#2D2C2C]/10 text-[#586633]/70 hover:bg-[#2D2C2C]/20 hover:text-[#586633] border-[#6B7A3E]/15"
            }`}
          >
            <Search size={11} /> {showOrderLookup ? "Close Lookup" : "Verify from Order"}
          </button>
        )}

        {/* Brand Reply button (approved reviews only) */}
        {r.status === "approved" && (
          <button
            onClick={() => setShowReplyModal(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm border transition-colors ${
              r.brandReply
                ? "bg-[#2D2C2C]/15 text-[#586633] border-[#6B7A3E]/25"
                : "bg-[#EAEADF]/5 text-gray-600 hover:text-[#2D2C2C] border-[#2D2C2C]/10 hover:border-[#2D2C2C]/20"
            }`}
          >
            <MessageCircle size={11} /> {r.brandReply ? "Edit Reply" : "Add Reply"}
          </button>
        )}

        {/* Pin / Unpin (approved reviews only) */}
        {r.status === "approved" && (
          <button
            onClick={() => toggleFeatured.mutate({ id: r.id })}
            disabled={toggleFeatured.isPending}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm border transition-colors disabled:opacity-50 ${
              r.featuredAt
                ? "bg-amber-500/15 text-amber-700 border-amber-500/25 hover:bg-amber-500/25"
                : "bg-[#EAEADF]/5 text-gray-600 hover:text-amber-700 border-[#2D2C2C]/10 hover:border-amber-500/20"
            }`}
          >
            {r.featuredAt ? <><PinOff size={11} /> Unpin</> : <><Pin size={11} /> Pin</>}
          </button>
        )}

        <div className="flex-1" />
        <button
          onClick={onDelete}
          disabled={isDeleting}
          className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-gray-600 hover:text-red-700 rounded-sm hover:bg-red-500/10 disabled:opacity-50"
          title="Permanently delete"
        >
          <Trash2 size={12} /> Delete
        </button>
      </div>

      {/* Brand Reply Modal */}
      {showReplyModal && (
        <BrandReplyModal
          reviewId={r.id}
          existing={r.brandReply}
          onClose={() => setShowReplyModal(false)}
        />
      )}
    </div>
  );
}

export default function AdminReviews() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [rejectTarget, setRejectTarget] = useState<number | null>(null);
  const utils = trpc.useUtils();

  const list = trpc.reviews.adminList.useQuery({ status: statusFilter }, { refetchInterval: 30000 });
  const pendingCount = trpc.reviews.adminList.useQuery({ status: "pending" });

  const approve = trpc.reviews.approve.useMutation({
    onSuccess: () => { utils.reviews.adminList.invalidate(); utils.reviews.summary.invalidate(); utils.reviews.listForProduct.invalidate(); },
  });
  const reject = trpc.reviews.reject.useMutation({
    onSuccess: () => { setRejectTarget(null); utils.reviews.adminList.invalidate(); },
  });
  const remove = trpc.reviews.remove.useMutation({
    onSuccess: () => utils.reviews.adminList.invalidate(),
  });

  const tabs: { key: StatusFilter; label: string }[] = [
    { key: "pending", label: "Pending" },
    { key: "approved", label: "Approved" },
    { key: "rejected", label: "Rejected" },
    { key: "all", label: "All" },
  ];

  const pendingNum = pendingCount.data?.length ?? 0;

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <AdminPageHeader title="Review Moderation" description="Approve, pin, and manage customer product reviews" backHref="/admin/content" backLabel="Back to Content" breadcrumbs={[{ label: "Content", href: "/admin/content" }]} />
            {pendingNum > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-700 border border-amber-500/30">
                {pendingNum} pending
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600">
            All reviews require approval before appearing on the storefront. Use <span className="text-[#586633]">Verify from Order</span> to confirm a Verified Purchase, <span className="text-[#586633]">Add Reply</span> to post a public brand response, and <span className="text-[#586633]">Pin</span> to feature a review prominently.
          </p>
        </div>

        <div className="flex gap-1 mb-6 p-1 rounded-none bg-[#EAEADF]/5 w-fit">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setStatusFilter(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm transition-colors ${statusFilter === t.key ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600 hover:text-[#2D2C2C]"}`}
            >
              {t.key === "pending" && <Clock size={11} />}
              {t.key === "approved" && <CheckCircle2 size={11} />}
              {t.key === "rejected" && <XCircle size={11} />}
              {t.key === "all" && <MessageSquare size={11} />}
              {t.label}
              {t.key === "pending" && pendingNum > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/30 text-amber-700">{pendingNum}</span>
              )}
            </button>
          ))}
        </div>

        {list.isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (list.data?.length ?? 0) === 0 ? (
          <div className="text-center py-16 text-gray-600">
            <MessageSquare size={32} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No {statusFilter === "all" ? "" : statusFilter} reviews.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.data!.map(r => (
              <ReviewCard
                key={r.id}
                r={r as ReviewRow}
                onApprove={() => approve.mutate({ id: r.id })}
                onRejectClick={() => setRejectTarget(r.id)}
                onDelete={() => { if (window.confirm("Permanently delete this review? This cannot be undone.")) remove.mutate({ id: r.id }); }}
                isApproving={approve.isPending && approve.variables?.id === r.id}
                isDeleting={remove.isPending && remove.variables?.id === r.id}
                onVerified={() => { utils.reviews.adminList.invalidate(); utils.reviews.summary.invalidate(); utils.reviews.listForProduct.invalidate(); }}
              />
            ))}
          </div>
        )}
      </div>

      {rejectTarget !== null && (
        <RejectModal
          onConfirm={reason => reject.mutate({ id: rejectTarget, reason: reason || undefined })}
          onCancel={() => setRejectTarget(null)}
          isPending={reject.isPending}
        />
      )}
    </AdminLayout>
  );
}
