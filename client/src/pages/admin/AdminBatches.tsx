/**
 * AdminBatches — Batch transparency management for admins.
 *
 * Allows admins to:
 * - View all production batches
 * - Create new batch records
 * - Update batch status (active / recalled / expired)
 * - Link to the public QR landing page for each batch
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useReniToast } from "@/hooks/useReniToast";
import { Plus, ExternalLink, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";

type BatchStatus = "active" | "recalled" | "expired";

const STATUS_CONFIG: Record<BatchStatus, { label: string; color: string; icon: React.ReactNode }> = {
  active: { label: "Active", color: "#16A34A", icon: <CheckCircle size={13} color="#16A34A" /> },
  recalled: { label: "Recalled", color: "#DC2626", icon: <AlertTriangle size={13} color="#DC2626" /> },
  expired: { label: "Expired", color: "#D97706", icon: <Clock size={13} color="#D97706" /> },
};

const LABEL: React.CSSProperties = {
  fontSize: "9px",
  letterSpacing: "0.2em",
  textTransform: "uppercase" as const,
  color: "#596273",
  fontFamily: "'DM Sans', sans-serif",
  display: "block",
  marginBottom: "4px",
};

const INPUT: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  border: "1px solid rgba(26,26,24,0.15)",
  background: "#FFFFFF",
  fontSize: "0.875rem",
  fontFamily: "'DM Sans', sans-serif",
  color: "#1A1A18",
  outline: "none",
};

export default function AdminBatches() {
  const toast = useReniToast();
  const utils = trpc.useUtils();

  const { data: batches = [], isLoading } = trpc.batch.adminList.useQuery();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    batchNumber: "",
    productSlug: "",
    productName: "",
    manufacturedAt: "",
    expiresAt: "",
    ph: "",
    viscosity: "",
    appearance: "",
    microbialStatus: "",
    coaUrl: "",
    notes: "",
  });

  const createBatch = trpc.batch.adminCreate.useMutation({
    onSuccess: () => {
      toast.success("Batch created successfully.");
      utils.batch.adminList.invalidate();
      setShowCreate(false);
      setForm({
        batchNumber: "", productSlug: "", productName: "",
        manufacturedAt: "", expiresAt: "", ph: "", viscosity: "",
        appearance: "", microbialStatus: "", coaUrl: "", notes: "",
      });
    },
    onError: (err) => toast.error(err.message ?? "Failed to create batch."),
  });

  const updateStatus = trpc.batch.adminUpdateStatus.useMutation({
    onSuccess: () => {
      toast.success("Batch status updated.");
      utils.batch.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to update status."),
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.batchNumber || !form.productSlug || !form.productName) {
      toast.error("Batch number, product slug, and product name are required.");
      return;
    }
    createBatch.mutate({
      batchNumber: form.batchNumber,
      productSlug: form.productSlug,
      productName: form.productName,
      manufacturedAt: form.manufacturedAt || undefined,
      expiresAt: form.expiresAt || undefined,
      ph: form.ph || undefined,
      viscosity: form.viscosity || undefined,
      appearance: form.appearance || undefined,
      microbialStatus: form.microbialStatus || undefined,
      coaUrl: form.coaUrl || undefined,
      notes: form.notes || undefined,
    });
  };

  const handleStatusChange = (id: number, status: BatchStatus, recallReason?: string) => {
    updateStatus.mutate({ id, status, recallReason });
  };

  return (
    <AdminLayout>
      <div className="p-6 md:p-8 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <span style={LABEL}>Transparency</span>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 300, color: "#1A1A18", fontFamily: "'Cormorant Garamond', Georgia, serif", letterSpacing: "-0.01em" }}>
              Batch Records
            </h1>
          </div>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-2 py-2.5 px-5 text-[11px] font-medium tracking-widest uppercase"
            style={{ background: "#1A1A18", color: "#FAFAF8", fontFamily: "'DM Sans', sans-serif", cursor: "pointer" }}
          >
            <Plus size={13} />
            New Batch
          </button>
        </div>

        {/* Create form */}
        {showCreate && (
          <form onSubmit={handleCreate} className="mb-8 p-6" style={{ background: "#F2F2EE", border: "1px solid rgba(26,26,24,0.08)" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 500, color: "#1A1A18", fontFamily: "'DM Sans', sans-serif", marginBottom: "20px" }}>
              New Batch Record
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label style={LABEL}>Batch Number *</label>
                <input style={INPUT} value={form.batchNumber} onChange={e => setForm(f => ({ ...f, batchNumber: e.target.value }))} placeholder="e.g. RC-2026-001" required />
              </div>
              <div>
                <label style={LABEL}>Product Slug *</label>
                <input style={INPUT} value={form.productSlug} onChange={e => setForm(f => ({ ...f, productSlug: e.target.value }))} placeholder="e.g. neurofix" required />
              </div>
              <div>
                <label style={LABEL}>Product Name *</label>
                <input style={INPUT} value={form.productName} onChange={e => setForm(f => ({ ...f, productName: e.target.value }))} placeholder="e.g. NEUROFIX Peptide Serum" required />
              </div>
              <div>
                <label style={LABEL}>Manufactured Date</label>
                <input type="date" style={INPUT} value={form.manufacturedAt} onChange={e => setForm(f => ({ ...f, manufacturedAt: e.target.value }))} />
              </div>
              <div>
                <label style={LABEL}>Expiry Date</label>
                <input type="date" style={INPUT} value={form.expiresAt} onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))} />
              </div>
              <div>
                <label style={LABEL}>pH</label>
                <input style={INPUT} value={form.ph} onChange={e => setForm(f => ({ ...f, ph: e.target.value }))} placeholder="e.g. 5.5–6.0" />
              </div>
              <div>
                <label style={LABEL}>Viscosity</label>
                <input style={INPUT} value={form.viscosity} onChange={e => setForm(f => ({ ...f, viscosity: e.target.value }))} placeholder="e.g. 3,200 cPs" />
              </div>
              <div>
                <label style={LABEL}>Appearance</label>
                <input style={INPUT} value={form.appearance} onChange={e => setForm(f => ({ ...f, appearance: e.target.value }))} placeholder="e.g. Clear, colourless gel" />
              </div>
              <div>
                <label style={LABEL}>Microbial Status</label>
                <input style={INPUT} value={form.microbialStatus} onChange={e => setForm(f => ({ ...f, microbialStatus: e.target.value }))} placeholder="e.g. Passes USP 51" />
              </div>
              <div className="md:col-span-2">
                <label style={LABEL}>COA URL (optional)</label>
                <input style={INPUT} value={form.coaUrl} onChange={e => setForm(f => ({ ...f, coaUrl: e.target.value }))} placeholder="https://cdn.renicosmetics.com/coa/..." />
              </div>
            </div>
            <div className="mb-4">
              <label style={LABEL}>Notes</label>
              <textarea
                style={{ ...INPUT, height: 72, resize: "vertical" }}
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Any additional notes for this batch…"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={createBatch.isPending}
                className="py-2.5 px-6 text-[11px] font-medium tracking-widest uppercase"
                style={{ background: "#1A1A18", color: "#FAFAF8", fontFamily: "'DM Sans', sans-serif", cursor: "pointer", opacity: createBatch.isPending ? 0.6 : 1 }}
              >
                {createBatch.isPending ? "Saving…" : "Save Batch"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="py-2.5 px-6 text-[11px] font-medium tracking-widest uppercase"
                style={{ border: "1px solid rgba(26,26,24,0.2)", color: "#1A1A18", fontFamily: "'DM Sans', sans-serif", cursor: "pointer", background: "transparent" }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Batches table */}
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin" style={{ width: 28, height: 28, border: "2px solid rgba(26,26,24,0.1)", borderTopColor: "#1A1A18", borderRadius: "50%" }} />
          </div>
        ) : batches.length === 0 ? (
          <div className="py-16 text-center">
            <p style={{ fontSize: "0.875rem", color: "#596273", fontFamily: "'DM Sans', sans-serif" }}>
              No batch records yet. Click "New Batch" to add the first one.
            </p>
          </div>
        ) : (
          <div style={{ border: "1px solid rgba(26,26,24,0.08)" }}>
            {/* Table header */}
            <div
              className="grid grid-cols-12 gap-4 px-5 py-3"
              style={{ background: "#F2F2EE", borderBottom: "1px solid rgba(26,26,24,0.08)" }}
            >
              {["Batch #", "Product", "Manufactured", "Expires", "Status", "Actions"].map((h, i) => (
                <div
                  key={h}
                  style={{ ...LABEL, marginBottom: 0, gridColumn: i === 1 ? "span 3" : i === 5 ? "span 2" : "span 1" }}
                >
                  {h}
                </div>
              ))}
            </div>

            {batches.map((b) => {
              const cfg = STATUS_CONFIG[b.status as BatchStatus];
              return (
                <div
                  key={b.id}
                  className="grid grid-cols-12 gap-4 px-5 py-4 items-center"
                  style={{ borderBottom: "1px solid rgba(26,26,24,0.06)", background: "#FFFFFF" }}
                >
                  {/* Batch # */}
                  <div style={{ gridColumn: "span 1" }}>
                    <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#1A1A18", fontFamily: "'DM Sans', sans-serif" }}>
                      {b.batchNumber}
                    </span>
                  </div>
                  {/* Product */}
                  <div style={{ gridColumn: "span 3" }}>
                    <p style={{ fontSize: "0.8125rem", color: "#1A1A18", fontFamily: "'DM Sans', sans-serif" }}>{b.productName}</p>
                    <p style={{ fontSize: "11px", color: "#596273", fontFamily: "'DM Sans', sans-serif" }}>{b.productSlug}</p>
                  </div>
                  {/* Manufactured */}
                  <div style={{ gridColumn: "span 1" }}>
                    <p style={{ fontSize: "0.8125rem", color: "rgba(26,26,24,0.6)", fontFamily: "'DM Sans', sans-serif" }}>
                      {b.manufacturedAt ? new Date(b.manufacturedAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                    </p>
                  </div>
                  {/* Expires */}
                  <div style={{ gridColumn: "span 1" }}>
                    <p style={{ fontSize: "0.8125rem", color: "rgba(26,26,24,0.6)", fontFamily: "'DM Sans', sans-serif" }}>
                      {b.expiresAt ? new Date(b.expiresAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                    </p>
                  </div>
                  {/* Status */}
                  <div style={{ gridColumn: "span 1" }}>
                    <div className="flex items-center gap-1.5">
                      {cfg.icon}
                      <span style={{ fontSize: "11px", color: cfg.color, fontFamily: "'DM Sans', sans-serif", fontWeight: 500 }}>
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                  {/* Actions */}
                  <div style={{ gridColumn: "span 4" }} className="flex items-center gap-3 flex-wrap">
                    {/* Public page link */}
                    <a
                      href={`/batch/${b.batchNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1"
                      style={{ fontSize: "11px", color: "rgba(26,26,24,0.5)", fontFamily: "'DM Sans', sans-serif", textDecoration: "none" }}
                    >
                      <ExternalLink size={11} />
                      View
                    </a>
                    {/* Status change buttons */}
                    {b.status !== "recalled" && (
                      <button
                        onClick={() => {
                          const reason = window.prompt("Enter recall reason:");
                          if (reason !== null) handleStatusChange(b.id, "recalled", reason);
                        }}
                        style={{ fontSize: "11px", color: "#DC2626", fontFamily: "'DM Sans', sans-serif", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                      >
                        Recall
                      </button>
                    )}
                    {b.status !== "active" && (
                      <button
                        onClick={() => handleStatusChange(b.id, "active")}
                        style={{ fontSize: "11px", color: "#16A34A", fontFamily: "'DM Sans', sans-serif", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                      >
                        Reinstate
                      </button>
                    )}
                    {b.status !== "expired" && (
                      <button
                        onClick={() => handleStatusChange(b.id, "expired")}
                        style={{ fontSize: "11px", color: "#D97706", fontFamily: "'DM Sans', sans-serif", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                      >
                        Mark Expired
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
