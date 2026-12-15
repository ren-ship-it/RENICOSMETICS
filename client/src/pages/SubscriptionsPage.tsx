import { useState } from "react";
import { Loader2, Package, Pause, Play, X, AlertCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";
import { useReniToast } from "@/hooks/useReniToast";

export default function SubscriptionsPage() {
  const toast = useReniToast();
  useSEO({
    title: "My Subscriptions",
    description: "Manage your Reni Cosmetics recurring product subscriptions.",
    url: "/account/subscriptions",
    noindex: true,
  });

  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const { data: subscriptions, isLoading, refetch } = trpc.subscriptions.listByEmail.useQuery(
    { email: submittedEmail },
    { enabled: !!submittedEmail }
  );

  const pauseMutation = trpc.subscriptions.pause.useMutation({
    onSuccess: () => { toast.success("Subscription paused."); refetch(); },
    onError: () => toast.error("Could not pause subscription. Please try again."),
  });

  const resumeMutation = trpc.subscriptions.resume.useMutation({
    onSuccess: () => { toast.success("Subscription resumed."); refetch(); },
    onError: () => toast.error("Could not resume subscription. Please try again."),
  });

  const cancelMutation = trpc.subscriptions.cancel.useMutation({
    onSuccess: () => {
      toast.success("Subscription cancelled.");
      setCancelId(null);
      setCancelReason("");
      refetch();
    },
    onError: () => toast.error("Could not cancel subscription. Please try again."),
  });

  function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (email.trim()) setSubmittedEmail(email.trim().toLowerCase());
  }

  const statusColor: Record<string, string> = {
    active: "#6B7A3E",
    paused: "#B8860B",
    cancelled: "#B43C28",
    pending: "#2D2C2C",
  };

  return (
    <PageErrorBoundary pageName="Subscriptions">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div className="container pt-28 pb-24 max-w-2xl mx-auto">
          <div className="pt-8 pb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="reni-divider" />
              <span className="reni-tag">Account</span>
            </div>
            <h1 className="font-display text-3xl font-light" style={{ color: "#2D2C2C" }}>
              My Subscriptions
            </h1>
            <p className="text-sm mt-2" style={{ color: "rgba(45,44,44,0.5)" }}>
              Enter the email address used when you subscribed to view and manage your recurring orders.
            </p>
          </div>

          {/* Email lookup */}
          <form onSubmit={handleLookup} className="flex gap-3 mb-8">
            <input
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="flex-1 text-sm p-3"
              style={{ background: "#FFFFFF", border: "1px solid rgba(45,44,44,0.18)", color: "#2D2C2C", fontFamily: "inherit", outline: "none" }}
            />
            <button
              type="submit"
              className="px-5 py-3 text-xs font-medium tracking-widest uppercase transition-opacity hover:opacity-80"
              style={{ background: "#2D2C2C", color: "#EAEADF" }}
            >
              Look Up
            </button>
          </form>

          {/* Results */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={20} className="animate-spin" style={{ color: "#2D2C2C" }} />
            </div>
          )}

          {submittedEmail && !isLoading && subscriptions && subscriptions.length === 0 && (
            <div className="py-12 text-center">
              <Package size={32} className="mx-auto mb-3" style={{ color: "rgba(45,44,44,0.25)" }} />
              <p className="text-sm" style={{ color: "rgba(45,44,44,0.5)" }}>
                No subscriptions found for <strong>{submittedEmail}</strong>.
              </p>
              <p className="text-xs mt-2" style={{ color: "rgba(45,44,44,0.55)" }}>
                If you believe this is an error, contact us at hello@renicosmetics.com
              </p>
            </div>
          )}

          {subscriptions && subscriptions.length > 0 && (
            <div className="space-y-4">
              {subscriptions.map(sub => (
                <div
                  key={sub.id}
                  className="p-5"
                  style={{ background: "#FFFFFF", border: "1px solid rgba(45,44,44,0.1)" }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="text-[10px] font-semibold tracking-widest uppercase px-2 py-0.5"
                          style={{ background: `${statusColor[sub.status] ?? "#2D2C2C"}18`, color: statusColor[sub.status] ?? "#2D2C2C" }}
                        >
                          {sub.status}
                        </span>
                        <span className="text-[10px]" style={{ color: "rgba(45,44,44,0.6)" }}>
                          Every {sub.intervalDays} days
                        </span>
                      </div>
                      <p className="font-display text-sm font-medium" style={{ color: "#2D2C2C" }}>{sub.productName}</p>
                      <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.5)" }}>
                        ${(sub.priceAud / 100).toFixed(2)} AUD per delivery
                      </p>
                      {sub.nextDeliveryAt && sub.status === "active" && (
                        <p className="text-xs mt-1" style={{ color: "rgba(45,44,44,0.6)" }}>
                          Next delivery: {new Date(sub.nextDeliveryAt).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
                        </p>
                      )}
                      {sub.status === "paused" && sub.pausedAt && (
                        <p className="text-xs mt-1" style={{ color: "#B8860B" }}>
                          Paused on {new Date(sub.pausedAt).toLocaleDateString("en-AU")}
                        </p>
                      )}
                      {sub.status === "cancelled" && sub.cancelledAt && (
                        <p className="text-xs mt-1" style={{ color: "#B43C28" }}>
                          Cancelled on {new Date(sub.cancelledAt).toLocaleDateString("en-AU")}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    {sub.status === "active" && (
                      <div className="flex flex-col gap-2 flex-shrink-0">
                        <button
                          onClick={() => pauseMutation.mutate({ id: sub.id, email: submittedEmail })}
                          disabled={pauseMutation.isPending}
                          className="flex items-center gap-1.5 text-[10px] font-medium tracking-widest uppercase px-3 py-2 transition-opacity hover:opacity-70"
                          style={{ background: "rgba(45,44,44,0.06)", color: "#2D2C2C", border: "1px solid rgba(45,44,44,0.12)" }}
                        >
                          <Pause size={10} /> Pause
                        </button>
                        <button
                          onClick={() => setCancelId(sub.id)}
                          className="flex items-center gap-1.5 text-[10px] font-medium tracking-widest uppercase px-3 py-2 transition-opacity hover:opacity-70"
                          style={{ background: "rgba(180,60,40,0.06)", color: "#B43C28", border: "1px solid rgba(180,60,40,0.18)" }}
                        >
                          <X size={10} /> Cancel
                        </button>
                      </div>
                    )}
                    {sub.status === "paused" && (
                      <button
                        onClick={() => resumeMutation.mutate({ id: sub.id, email: submittedEmail })}
                        disabled={resumeMutation.isPending}
                        className="flex items-center gap-1.5 text-[10px] font-medium tracking-widest uppercase px-3 py-2 flex-shrink-0 transition-opacity hover:opacity-70"
                        style={{ background: "#6B7A3E", color: "#FAFAF7" }}
                      >
                        <Play size={10} /> Resume
                      </button>
                    )}
                  </div>

                  {/* Cancel confirmation inline */}
                  {cancelId === sub.id && (
                    <div className="mt-4 pt-4" style={{ borderTop: "1px solid rgba(45,44,44,0.08)" }}>
                      <div className="flex items-start gap-2 mb-3">
                        <AlertCircle size={14} style={{ color: "#B43C28", flexShrink: 0, marginTop: 1 }} />
                        <p className="text-xs" style={{ color: "#B43C28" }}>
                          Are you sure you want to cancel this subscription? This action cannot be undone.
                        </p>
                      </div>
                      <textarea
                        placeholder="Reason for cancelling (optional)"
                        value={cancelReason}
                        onChange={e => setCancelReason(e.target.value)}
                        rows={2}
                        className="w-full text-xs p-2.5 mb-3 resize-none"
                        style={{ background: "rgba(45,44,44,0.04)", border: "1px solid rgba(45,44,44,0.12)", color: "#2D2C2C", fontFamily: "inherit", outline: "none" }}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => cancelMutation.mutate({ id: sub.id, email: submittedEmail, reason: cancelReason || undefined })}
                          disabled={cancelMutation.isPending}
                          className="flex items-center gap-1.5 text-[10px] font-medium tracking-widest uppercase px-4 py-2 transition-opacity hover:opacity-80"
                          style={{ background: "#B43C28", color: "#FAFAF7" }}
                        >
                          {cancelMutation.isPending ? <Loader2 size={10} className="animate-spin" /> : null}
                          Confirm Cancel
                        </button>
                        <button
                          onClick={() => { setCancelId(null); setCancelReason(""); }}
                          className="text-[10px] font-medium tracking-widest uppercase px-4 py-2 transition-opacity hover:opacity-70"
                          style={{ background: "rgba(45,44,44,0.06)", color: "#2D2C2C" }}
                        >
                          Keep Subscription
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-10 pt-6" style={{ borderTop: "1px solid rgba(45,44,44,0.08)" }}>
            <p className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>
              Need help with your subscription? Contact us at{" "}
              <a href="mailto:hello@renicosmetics.com" style={{ color: "#2D2C2C", textDecoration: "underline" }}>
                hello@renicosmetics.com
              </a>
            </p>
          </div>
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
