import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Package, CheckCircle, Clock, XCircle, ArrowRight, Search } from "lucide-react";

const REASON_LABELS: Record<string, string> = {
  damaged: "Item arrived damaged",
  wrong_item: "Wrong item received",
  not_as_described: "Not as described",
  changed_mind: "Changed my mind",
  allergic_reaction: "Allergic reaction",
  other: "Other reason",
};

const RESOLUTION_LABELS: Record<string, string> = {
  refund: "Full refund",
  exchange: "Exchange for another product",
  store_credit: "Store credit",
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: "Under Review", color: "#B8860B", icon: <Clock size={16} /> },
  approved: { label: "Approved", color: "#2E7D32", icon: <CheckCircle size={16} /> },
  rejected: { label: "Not Approved", color: "#C62828", icon: <XCircle size={16} /> },
  completed: { label: "Completed", color: "#1565C0", icon: <CheckCircle size={16} /> },
};

type SubmitField = "orderNumber" | "customerEmail" | "reason";
type LookupField = "orderNumber" | "email";

const hasValidEmailFormat = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export default function ReturnsPortalPage() {
  useSEO({
    title: "Returns & Refunds",
    description: "Submit a return request or check the status of an existing return.",
    url: "/returns",
  });

  const [mode, setMode] = useState<"menu" | "submit" | "lookup" | "success">("menu");
  const [form, setForm] = useState({
    orderNumber: "",
    customerEmail: "",
    customerName: "",
    reason: "" as any,
    details: "",
    resolution: "refund" as "refund" | "exchange" | "store_credit",
  });
  const [lookupForm, setLookupForm] = useState({ orderNumber: "", email: "" });
  const [lookupEnabled, setLookupEnabled] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [submitErrors, setSubmitErrors] = useState<Partial<Record<SubmitField, string>>>({});
  const [lookupErrors, setLookupErrors] = useState<Partial<Record<LookupField, string>>>({});

  const submitMutation = trpc.returns.submit.useMutation({
    onSuccess: (data) => {
      setSubmittedId(data.id);
      setMode("success");
    },
    onError: (err) => {
      if (err.message.includes("already exists")) {
        toast.error("A return request for this order already exists. Use the lookup tool to check its status.");
      } else {
        toast.error("Failed to submit return request. Please try again.");
      }
    },
  });

  const { data: lookupResult, isLoading: lookupLoading } = trpc.returns.lookup.useQuery(
    { orderNumber: lookupForm.orderNumber.trim(), email: lookupForm.email.trim().toLowerCase() },
    { enabled: lookupEnabled && !!lookupForm.orderNumber && !!lookupForm.email }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<Record<SubmitField, string>> = {};
    if (!form.orderNumber.trim()) errors.orderNumber = "Enter your order number.";
    if (!form.customerEmail.trim()) errors.customerEmail = "Enter the email address used for your order.";
    else if (!hasValidEmailFormat(form.customerEmail.trim())) errors.customerEmail = "Enter a valid email address.";
    if (!form.reason) errors.reason = "Select a reason for your return.";
    setSubmitErrors(errors);
    if (Object.keys(errors).length > 0) return;
    submitMutation.mutate({
      orderNumber: form.orderNumber.trim(),
      customerEmail: form.customerEmail.trim().toLowerCase(),
      customerName: form.customerName.trim() || undefined,
      reason: form.reason,
      details: form.details.trim() || undefined,
      resolution: form.resolution,
    });
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<Record<LookupField, string>> = {};
    if (!lookupForm.orderNumber.trim()) errors.orderNumber = "Enter your order number.";
    if (!lookupForm.email.trim()) errors.email = "Enter the email address used for your order.";
    else if (!hasValidEmailFormat(lookupForm.email.trim())) errors.email = "Enter a valid email address.";
    setLookupErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setLookupEnabled(true);
  };

  const statusCfg = lookupResult ? STATUS_CONFIG[lookupResult.status] ?? STATUS_CONFIG.pending : null;

  return (
    <PageErrorBoundary pageName="ReturnsPortal">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div className="pt-32 pb-24 px-4 atelier-returns-portal atelier-service-form">
          <div className="max-w-2xl mx-auto">
            {/* Header */}
            <div className="mb-12 text-center">
              <p className="text-[10px] tracking-[0.25em] uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                Customer Service
              </p>
              <h1 className="text-3xl font-light tracking-tight mb-4" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>
                Returns & Refunds
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: "rgba(45,44,44,0.6)", maxWidth: "480px", margin: "0 auto" }}>
                Request a change-of-mind return within 30 days of delivery for unopened, unused products with intact seals. Refunds follow inspection. Faulty or misdescribed products are assessed separately under Australian Consumer Law.
              </p>
            </div>

            {/* Menu */}
            {mode === "menu" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  onClick={() => setMode("submit")}
                  className="p-8 text-left border transition-all duration-200 hover:border-[#2D2C2C] group"
                  style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.12)" }}
                >
                  <Package size={24} className="mb-4" style={{ color: "#2D2C2C" }} />
                  <p className="font-medium text-sm mb-1" style={{ color: "#2D2C2C" }}>Start a Return</p>
                  <p className="text-xs" style={{ color: "rgba(45,44,44,0.5)" }}>Submit a new return or refund request</p>
                  <ArrowRight size={16} className="mt-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#2D2C2C" }} />
                </button>
                <button
                  onClick={() => setMode("lookup")}
                  className="p-8 text-left border transition-all duration-200 hover:border-[#2D2C2C] group"
                  style={{ background: "#fff", border: "1px solid rgba(45,44,44,0.12)" }}
                >
                  <Search size={24} className="mb-4" style={{ color: "#2D2C2C" }} />
                  <p className="font-medium text-sm mb-1" style={{ color: "#2D2C2C" }}>Check Return Status</p>
                  <p className="text-xs" style={{ color: "rgba(45,44,44,0.5)" }}>Look up an existing return request</p>
                  <ArrowRight size={16} className="mt-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#2D2C2C" }} />
                </button>
              </div>
            )}

            {/* Submit Form */}
            {mode === "submit" && (
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                <button
                  type="button"
                  onClick={() => setMode("menu")}
                  className="text-xs tracking-widest uppercase mb-6 flex items-center gap-2"
                  style={{ color: "rgba(45,44,44,0.6)" }}
                >
                  ← Back
                </button>

                <h2 className="text-xl font-light" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>Start a Return</h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="return-order-number" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Order Number *</Label>
                    <Input
                      id="return-order-number"
                      required
                      aria-required="true"
                      aria-invalid={!!submitErrors.orderNumber}
                      aria-describedby={submitErrors.orderNumber ? "return-order-number-error" : undefined}
                      placeholder="RC-XXXXXXXX"
                      value={form.orderNumber}
                      onChange={e => { setForm(f => ({ ...f, orderNumber: e.target.value })); setSubmitErrors(errors => ({ ...errors, orderNumber: undefined })); }}
                      className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C]"
                    />
                    {submitErrors.orderNumber && <p id="return-order-number-error" role="alert" className="mt-1 text-xs" style={{ color: "#B3261E" }}>{submitErrors.orderNumber}</p>}
                  </div>
                  <div>
                    <Label htmlFor="return-customer-email" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Email Address *</Label>
                    <Input
                      id="return-customer-email"
                      required
                      aria-required="true"
                      aria-invalid={!!submitErrors.customerEmail}
                      aria-describedby={submitErrors.customerEmail ? "return-customer-email-error" : undefined}
                      type="email"
                      placeholder="your@email.com"
                      value={form.customerEmail}
                      onChange={e => { setForm(f => ({ ...f, customerEmail: e.target.value })); setSubmitErrors(errors => ({ ...errors, customerEmail: undefined })); }}
                      className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C]"
                    />
                    {submitErrors.customerEmail && <p id="return-customer-email-error" role="alert" className="mt-1 text-xs" style={{ color: "#B3261E" }}>{submitErrors.customerEmail}</p>}
                  </div>
                </div>

                <div>
                  <Label htmlFor="return-customer-name" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Your Name</Label>
                  <Input
                    id="return-customer-name"
                    placeholder="Optional"
                    value={form.customerName}
                    onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))}
                    className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C]"
                  />
                </div>

                <div>
                  <Label htmlFor="return-reason" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Reason for Return *</Label>
                  <Select value={form.reason} onValueChange={v => { setForm(f => ({ ...f, reason: v as any })); setSubmitErrors(errors => ({ ...errors, reason: undefined })); }}>
                    <SelectTrigger id="return-reason" aria-required="true" aria-invalid={!!submitErrors.reason} aria-describedby={submitErrors.reason ? "return-reason-error" : undefined} className="mt-1 border-[rgba(45,44,44,0.15)]">
                      <SelectValue placeholder="Select a reason" />
                    </SelectTrigger>
                    <SelectContent className="atelier-service-select-menu">
                      {Object.entries(REASON_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {submitErrors.reason && <p id="return-reason-error" role="alert" className="mt-1 text-xs" style={{ color: "#B3261E" }}>{submitErrors.reason}</p>}
                </div>

                <div>
                  <Label htmlFor="return-resolution" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Preferred Resolution</Label>
                  <Select value={form.resolution} onValueChange={v => setForm(f => ({ ...f, resolution: v as any }))}>
                    <SelectTrigger id="return-resolution" className="mt-1 border-[rgba(45,44,44,0.15)]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="atelier-service-select-menu">
                      {Object.entries(RESOLUTION_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="return-details" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Additional Details</Label>
                  <Textarea
                    id="return-details"
                    placeholder="Please describe the issue in detail..."
                    value={form.details}
                    onChange={e => setForm(f => ({ ...f, details: e.target.value }))}
                    className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C] min-h-[120px]"
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={submitMutation.isPending}
                    className="w-full h-12 text-xs tracking-[0.15em] uppercase atelier-service-primary"
                    style={{ background: "#2D2C2C", color: "#fff" }}
                  >
                    {submitMutation.isPending ? "Submitting..." : "Submit Return Request"}
                  </Button>
                </div>

                <p className="text-xs text-center" style={{ color: "rgba(45,44,44,0.6)" }}>
                  We review all requests within 1–2 business days and will contact you by email.
                </p>
              </form>
            )}

            {/* Lookup Form */}
            {mode === "lookup" && (
              <div>
                <button
                  type="button"
                  onClick={() => { setMode("menu"); setLookupEnabled(false); }}
                  className="text-xs tracking-widest uppercase mb-6 flex items-center gap-2"
                  style={{ color: "rgba(45,44,44,0.6)" }}
                >
                  ← Back
                </button>

                <h2 className="text-xl font-light mb-6" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>Check Return Status</h2>

                <form onSubmit={handleLookup} noValidate className="space-y-4 mb-8">
                  <div>
                    <Label htmlFor="return-lookup-order-number" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Order Number *</Label>
                    <Input
                      id="return-lookup-order-number"
                      required
                      aria-required="true"
                      aria-invalid={!!lookupErrors.orderNumber}
                      aria-describedby={lookupErrors.orderNumber ? "return-lookup-order-number-error" : undefined}
                      placeholder="RC-XXXXXXXX"
                      value={lookupForm.orderNumber}
                      onChange={e => { setLookupForm(f => ({ ...f, orderNumber: e.target.value })); setLookupEnabled(false); setLookupErrors(errors => ({ ...errors, orderNumber: undefined })); }}
                      className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C]"
                    />
                    {lookupErrors.orderNumber && <p id="return-lookup-order-number-error" role="alert" className="mt-1 text-xs" style={{ color: "#B3261E" }}>{lookupErrors.orderNumber}</p>}
                  </div>
                  <div>
                    <Label htmlFor="return-lookup-email" className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Email Address *</Label>
                    <Input
                      id="return-lookup-email"
                      required
                      aria-required="true"
                      aria-invalid={!!lookupErrors.email}
                      aria-describedby={lookupErrors.email ? "return-lookup-email-error" : undefined}
                      type="email"
                      placeholder="your@email.com"
                      value={lookupForm.email}
                      onChange={e => { setLookupForm(f => ({ ...f, email: e.target.value })); setLookupEnabled(false); setLookupErrors(errors => ({ ...errors, email: undefined })); }}
                      className="mt-1 border-[rgba(45,44,44,0.15)] focus:border-[#2D2C2C]"
                    />
                    {lookupErrors.email && <p id="return-lookup-email-error" role="alert" className="mt-1 text-xs" style={{ color: "#B3261E" }}>{lookupErrors.email}</p>}
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-11 text-xs tracking-[0.15em] uppercase atelier-service-primary"
                    style={{ background: "#2D2C2C", color: "#fff" }}
                  >
                    Look Up Return
                  </Button>
                </form>

                {lookupLoading && (
                  <p className="text-sm text-center" style={{ color: "rgba(45,44,44,0.5)" }}>Searching...</p>
                )}

                {lookupEnabled && !lookupLoading && lookupResult === null && (
                  <div className="p-6 text-center border" style={{ border: "1px solid rgba(45,44,44,0.12)", background: "#fff" }}>
                    <p className="text-sm" style={{ color: "rgba(45,44,44,0.6)" }}>No return request found for this order and email combination.</p>
                  </div>
                )}

                {lookupResult && statusCfg && (
                  <div className="p-6 border" style={{ border: "1px solid rgba(45,44,44,0.12)", background: "#fff" }}>
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.6)" }}>Order {lookupResult.orderNumber}</p>
                      <span className="flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full" style={{ background: `${statusCfg.color}15`, color: statusCfg.color }}>
                        {statusCfg.icon}
                        {statusCfg.label}
                      </span>
                    </div>
                    <div className="space-y-2 text-sm" style={{ color: "rgba(45,44,44,0.7)" }}>
                      <p><span className="font-medium" style={{ color: "#2D2C2C" }}>Reason:</span> {REASON_LABELS[lookupResult.reason] ?? lookupResult.reason}</p>
                      <p><span className="font-medium" style={{ color: "#2D2C2C" }}>Requested Resolution:</span> {RESOLUTION_LABELS[lookupResult.resolution] ?? lookupResult.resolution}</p>
                      <p><span className="font-medium" style={{ color: "#2D2C2C" }}>Submitted:</span> {new Date(lookupResult.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}</p>
                      {lookupResult.adminNotes && (
                        <div className="mt-4 p-4" style={{ background: "rgba(45,44,44,0.04)", borderLeft: "2px solid rgba(45,44,44,0.2)" }}>
                          <p className="text-xs tracking-widest uppercase mb-1" style={{ color: "rgba(45,44,44,0.6)" }}>Note from Reni Cosmetics</p>
                          <p>{lookupResult.adminNotes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Success State */}
            {mode === "success" && (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "rgba(45,44,44,0.06)" }}>
                  <CheckCircle size={32} style={{ color: "#2D2C2C" }} />
                </div>
                <h2 className="text-2xl font-light mb-3" style={{ color: "#2D2C2C", fontFamily: "Cormorant Garamond, serif" }}>
                  Return Request Submitted
                </h2>
                <p className="text-sm mb-2" style={{ color: "rgba(45,44,44,0.6)" }}>
                  Your request #{submittedId} has been received.
                </p>
                <p className="text-sm mb-8" style={{ color: "rgba(45,44,44,0.6)" }}>
                  We'll review it within 1–2 business days and contact you by email.
                </p>
                <div className="flex flex-wrap gap-3 justify-center">
                  <Button
                    variant="outline"
                    onClick={() => { setMode("lookup"); setLookupEnabled(false); }}
                    className="text-xs tracking-widest uppercase h-11 px-6 atelier-service-secondary"
                    style={{ border: "1px solid rgba(45,44,44,0.2)", color: "#2D2C2C" }}
                  >
                    Check Status
                  </Button>
                  <Button
                    onClick={() => { setMode("menu"); setForm({ orderNumber: "", customerEmail: "", customerName: "", reason: "", details: "", resolution: "refund" }); }}
                    className="text-xs tracking-widest uppercase h-11 px-6 atelier-service-primary"
                    style={{ background: "#2D2C2C", color: "#fff" }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
