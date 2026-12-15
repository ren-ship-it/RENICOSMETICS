import { useEffect, useState } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { useCustomerAuth } from "@/hooks/useCustomerAuth";
import { trpc } from "@/lib/trpc";
import {
  LogOut, Package, User, Mail, ShieldCheck, Loader2, CheckCircle2,
  Download, Trash2, Lock, ChevronDown, ChevronUp, Eye, EyeOff,
  ShoppingBag, Calendar, Star, AlertTriangle, MapPin, Gift,
  Truck, RotateCcw, CheckCheck, XCircle, ExternalLink, Crown, RefreshCw,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useReniToast } from "@/hooks/useReniToast";

const OBSIDIAN = "#2D2C2C";
const ALABASTER = "#FAFAF7";
const SAGE = "#6B7A3E";
const CREAM_BORDER = "rgba(45,44,44,0.1)";
const MUTED = "#4C575A";
const VERY_MUTED = "#435052";

const inputCls =
  "w-full px-3.5 py-2.5 text-sm bg-white border rounded-md focus:outline-none focus:ring-2 transition-shadow";
const inputStyle = { borderColor: "rgba(45,44,44,0.18)", color: OBSIDIAN } as const;

function Field({ label, children, htmlFor }: { label: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-[11px] font-medium uppercase tracking-wider mb-1.5"
        style={{ color: VERY_MUTED }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function SaveButton({ pending, label = "Save Changes" }: { pending: boolean; label?: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="px-6 py-2.5 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
      style={{ background: OBSIDIAN, color: ALABASTER }}
    >
      {pending ? "Saving..." : label}
    </button>
  );
}

function SavedBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="flex items-center gap-1 text-xs" style={{ color: SAGE }}>
      <CheckCircle2 size={13} /> Saved
    </span>
  );
}

function SectionHeading({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-5">
      <Icon size={15} style={{ color: SAGE }} />
      <h3 className="text-sm font-semibold" style={{ color: OBSIDIAN }}>{title}</h3>
    </div>
  );
}

// ── Auth (signed-out) ───────────────────────────────────────────────────────
type AuthMode = "login" | "signup" | "forgot";

function AuthPanel({ onAuthed, onModeChange }: { onAuthed: () => void; onModeChange: (mode: AuthMode) => void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [acceptsMarketing, setAcceptsMarketing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const login = trpc.customerAuth.login.useMutation();
  const signup = trpc.customerAuth.signup.useMutation();
  const forgot = trpc.customerAuth.requestPasswordReset.useMutation();
  const busy = login.isPending || signup.isPending || forgot.isPending;

  const switchMode = (m: AuthMode) => {
    setMode(m);
    onModeChange(m);
    setError(null);
    setNotice(null);
    setPassword("");
    setShowPassword(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (mode === "login") {
      login.mutate({ email, password }, { onSuccess: onAuthed, onError: err => setError(err.message) });
    } else if (mode === "signup") {
      signup.mutate(
        { email, password, firstName: firstName || undefined, acceptsMarketing },
        { onSuccess: res => { setNotice(res.message); setPassword(""); }, onError: err => setError(err.message) },
      );
    } else {
      forgot.mutate(
        { email },
        {
          onSuccess: res => {
            setNotice("If an account exists for that email, a reset link is on its way.");
            if (import.meta.env.DEV && res.devToken) setNotice(`Reset link (dev): /reset-password?token=${res.devToken}`);
          },
          onError: () => setNotice("If an account exists for that email, a reset link is on its way."),
        },
      );
    }
  };

  return (
    <div className="max-w-md mx-auto">
      {/* Tab switcher */}
      <div className="flex gap-1 mb-8 p-1 rounded-lg" style={{ background: "rgba(45,44,44,0.06)" }}>
        {(["login", "signup"] as const).map(m => (
          <button
            key={m}
            onClick={() => switchMode(m)}
            className="flex-1 py-2 text-[11px] tracking-widest uppercase font-semibold rounded-md transition-all"
            style={{
              background: mode === m ? OBSIDIAN : "transparent",
              color: mode === m ? ALABASTER : MUTED,
            }}
          >
            {m === "login" ? "Sign In" : "Create Account"}
          </button>
        ))}
      </div>

      {mode === "signup" && (
        <p className="text-[11px] mb-5 leading-relaxed" style={{ color: MUTED }}>
          Create an account to track your orders, save your address, and manage your protocol preferences.
        </p>
      )}

      <form onSubmit={submit} className="space-y-4">
        {mode === "signup" && (
          <Field label="First name" htmlFor="firstName">
            <input
              id="firstName"
              className={inputCls}
              style={inputStyle}
              value={firstName}
              onChange={e => setFirstName(e.target.value)}
              autoComplete="given-name"
              placeholder="Optional"
            />
          </Field>
        )}
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            required
            className={inputCls}
            style={inputStyle}
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete="email"
          />
        </Field>
        {mode !== "forgot" && (
          <Field label="Password" htmlFor="password">
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                className={inputCls}
                style={{ ...inputStyle, paddingRight: "2.5rem" }}
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-70"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {mode === "signup" && (
              <p className="text-[10px] mt-1" style={{ color: VERY_MUTED }}>
                At least 8 characters, with a letter and a number.
              </p>
            )}
          </Field>
        )}
        {mode === "signup" && (
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptsMarketing}
              onChange={e => setAcceptsMarketing(e.target.checked)}
              className="mt-0.5"
              style={{ accentColor: SAGE }}
            />
            <span className="text-[11px] leading-relaxed" style={{ color: VERY_MUTED }}>
              Email me skincare guidance and offers. You can unsubscribe anytime.
            </span>
          </label>
        )}

        {error && <p role="alert" className="text-xs" style={{ color: "#b3261e" }}>{error}</p>}
        {notice && <p className="text-xs break-words" style={{ color: SAGE }}>{notice}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full px-5 py-3 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
          style={{ background: OBSIDIAN, color: ALABASTER }}
        >
          {busy && <Loader2 size={13} className="animate-spin" />}
          {mode === "login" ? "Sign In" : mode === "signup" ? "Create Account" : "Send Reset Link"}
        </button>
      </form>

      <div className="mt-5 text-center">
        {mode === "forgot" ? (
          <button
            onClick={() => { switchMode("login"); }}
            className="text-[11px] underline"
            style={{ color: MUTED }}
          >
            Back to sign in
          </button>
        ) : (
          <button
            onClick={() => { switchMode("forgot"); }}
            className="text-[11px] underline"
            style={{ color: MUTED }}
          >
            Forgot your password?
          </button>
        )}
      </div>

      {/* Social login buttons — rendered only when OAuth credentials are configured */}
    </div>
  );
}

// ── Order status badge ──────────────────────────────────────────────────────
const STATUS_COLOR: Record<string, string> = {
  pending: "#b58900",
  processing: "#268bd2",
  ready_to_pick: "#268bd2",
  picking: "#268bd2",
  packed: "#268bd2",
  shipped: "#6c71c4",
  delivered: SAGE,
  cancelled: "#b3261e",
  refunded: "#888",
};

// ── Order status progress tracker ─────────────────────────────────────────
const STATUS_STEPS = [
  { key: "pending", label: "Placed", Icon: ShoppingBag },
  { key: "processing", label: "Preparing", Icon: RotateCcw },
  { key: "packed", label: "Packed", Icon: Package },
  { key: "shipped", label: "Shipped", Icon: Truck },
  { key: "delivered", label: "Delivered", Icon: CheckCheck },
];

function OrderStatusTracker({ status }: { status: string }) {
  if (status === "cancelled" || status === "refunded") {
    return (
      <div className="flex items-center gap-2 py-3 px-1">
        <XCircle size={14} style={{ color: "#b3261e" }} />
        <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "#b3261e" }}>
          {status === "cancelled" ? "Order Cancelled" : "Refunded"}
        </span>
      </div>
    );
  }
  const statusIndex: Record<string, number> = { pending: 0, processing: 1, ready_to_pick: 1, picking: 1, packed: 2, shipped: 3, delivered: 4 };
  const currentIdx = statusIndex[status] ?? 0;
  return (
    <div className="flex items-center gap-0 w-full my-4">
      {STATUS_STEPS.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        return (
          <div key={step.key} className="flex items-center" style={{ flex: i < STATUS_STEPS.length - 1 ? "1" : "none" }}>
            <div className="flex flex-col items-center">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{
                  background: done || active ? OBSIDIAN : "rgba(45,44,44,0.08)",
                  border: `1.5px solid ${done || active ? OBSIDIAN : "rgba(45,44,44,0.15)"}`,
                }}
              >
                <step.Icon size={12} style={{ color: done || active ? ALABASTER : MUTED }} />
              </div>
              <span
                className="text-[9px] mt-1 tracking-wide uppercase text-center"
                style={{ color: active ? OBSIDIAN : done ? SAGE : VERY_MUTED, fontWeight: active ? 600 : 400, whiteSpace: "nowrap" }}
              >
                {step.label}
              </span>
            </div>
            {i < STATUS_STEPS.length - 1 && (
              <div
                className="flex-1 h-px mx-1 mb-4"
                style={{ background: done ? OBSIDIAN : "rgba(45,44,44,0.12)" }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Order detail modal ──────────────────────────────────────────────────────
function OrderDetailModal({ id, onClose }: { id: number; onClose: () => void }) {
  const order = trpc.customerAuth.orderDetail.useQuery({ id });
  const o = order.data;
  const { addItem, isInCart } = useCart();
  const { products } = useStorefrontProducts();

  const handleReorder = () => {
    if (!o) return;
    o.items.forEach(item => {
      const product = products.find(p => p.name === item.productName || p.slug === (item as any).productSlug);
      if (product) {
        // addItem increments qty by 1 each call; call it item.quantity times
        for (let i = 0; i < (item.quantity ?? 1); i++) {
          addItem({
            id: String(product.id),
            slug: product.slug,
            name: product.name,
            price: String(product.priceNum),
            priceNum: product.priceNum,
            image: product.image ?? "",
            size: product.size ?? "",
          });
        }
      }
    });
    onClose();
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(28,28,30,0.6)" }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold" style={{ color: OBSIDIAN }}>
            {o ? o.orderNumber : "Order"}
          </h3>
          <button onClick={onClose} aria-label="Close" className="hover:opacity-70" style={{ color: MUTED }}>
            x
          </button>
        </div>
        {order.isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin" style={{ color: OBSIDIAN }} />
          </div>
        ) : !o ? (
          <p className="text-sm" style={{ color: MUTED }}>Order not found.</p>
        ) : (
          <>
            {/* Status + date row */}
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px]" style={{ color: VERY_MUTED }}>
                {new Date(o.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </div>

            {/* Visual status tracker */}
            <OrderStatusTracker status={o.status} />

            {Array.isArray((o as any).timeline) && (o as any).timeline.length > 0 && (
              <div className="mb-4 pl-3" style={{ borderLeft: `1px solid ${CREAM_BORDER}` }}>
                <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: VERY_MUTED }}>Order updates</p>
                {(o as any).timeline.map((event: any) => (
                  <div key={event.id ?? `${event.eventType}-${event.createdAt}`} className="mb-2 last:mb-0">
                    <p className="text-xs" style={{ color: OBSIDIAN }}>{event.message}</p>
                    {event.createdAt && <p className="text-[10px] mt-0.5" style={{ color: VERY_MUTED }}>{new Date(event.createdAt).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>}
                  </div>
                ))}
              </div>
            )}

            {/* Tracking number (prominent) */}
            {o.trackingNumber && (
              <div
                className="flex items-center gap-2 px-3 py-2.5 rounded-md mb-4"
                style={{ background: "rgba(107,122,62,0.08)", border: "1px solid rgba(107,122,62,0.2)" }}
              >
                <Truck size={12} style={{ color: SAGE }} />
                <span className="text-[11px] font-medium" style={{ color: OBSIDIAN }}>Tracking:</span>
                {o.trackingUrl ? (
                  <a
                    href={o.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] underline flex items-center gap-1"
                    style={{ color: SAGE }}
                  >
                    {o.trackingNumber} <ExternalLink size={10} />
                  </a>
                ) : (
                  <span className="text-[11px]" style={{ color: SAGE }}>{o.trackingNumber}</span>
                )}
              </div>
            )}

            {/* Line items */}
            <div className="space-y-2 mb-4">
              {o.items.map(it => (
                <div key={it.id} className="flex justify-between text-sm">
                  <span style={{ color: "rgba(45,44,44,0.75)" }}>
                    {it.quantity}x {it.productName}
                  </span>
                  <span style={{ color: OBSIDIAN }}>${Number(it.lineTotal).toFixed(2)}</span>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="border-t pt-3 space-y-1 text-sm" style={{ borderColor: CREAM_BORDER }}>
              <div className="flex justify-between" style={{ color: MUTED }}>
                <span>Subtotal</span>
                <span>${Number(o.subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between" style={{ color: MUTED }}>
                <span>Shipping</span>
                <span>{Number(o.shippingCost) === 0 ? "Free" : `$${Number(o.shippingCost).toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between font-semibold" style={{ color: OBSIDIAN }}>
                <span>Total</span>
                <span>${Number(o.total).toFixed(2)} {o.currency}</span>
              </div>
            </div>

            {/* Replenish protocol CTA */}
            {(o.status === "delivered" || o.status === "shipped") && (
              <button
                onClick={handleReorder}
                className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-3 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80"
                style={{ background: OBSIDIAN, color: ALABASTER }}
              >
                <RotateCcw size={12} /> Replenish your protocol
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Change Password section ─────────────────────────────────────────────────
function ChangePasswordSection() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const change = trpc.customerAuth.changePassword.useMutation();

  const reniToast = useReniToast();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next !== confirm) { setError("New passwords do not match."); return; }
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          setDone(true);
          setCurrent(""); setNext(""); setConfirm("");
          reniToast.success("Password updated", { description: "Your new password is active." });
          setTimeout(() => { setDone(false); setOpen(false); }, 2500);
        },
        onError: err => {
          setError(err.message);
          reniToast.error("Password change failed", { description: err.message });
        },
      },
    );
  };

  return (
    <div className="border rounded-lg overflow-hidden" style={{ borderColor: CREAM_BORDER }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between p-4 text-sm font-medium hover:bg-[rgba(45,44,44,0.02)] transition-colors"
        style={{ color: OBSIDIAN }}
      >
        <span>Change Password</span>
        {open ? <ChevronUp size={15} style={{ color: MUTED }} /> : <ChevronDown size={15} style={{ color: MUTED }} />}
      </button>
      {open && (
        <form onSubmit={submit} className="px-4 pb-4 space-y-4 border-t" style={{ borderColor: CREAM_BORDER }}>
          <div className="pt-4">
            <Field label="Current password" htmlFor="cp-current">
              <div className="relative">
                <input
                  id="cp-current"
                  type={showCurrent ? "text" : "password"}
                  required
                  className={inputCls}
                  style={{ ...inputStyle, paddingRight: "2.5rem" }}
                  value={current}
                  onChange={e => setCurrent(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-70"
                  aria-label="Toggle visibility"
                >
                  {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </Field>
          </div>
          <Field label="New password" htmlFor="cp-new">
            <div className="relative">
              <input
                id="cp-new"
                type={showNext ? "text" : "password"}
                required
                minLength={8}
                className={inputCls}
                style={{ ...inputStyle, paddingRight: "2.5rem" }}
                value={next}
                onChange={e => setNext(e.target.value)}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowNext(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-70"
                aria-label="Toggle visibility"
              >
                {showNext ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <p className="text-[10px] mt-1" style={{ color: VERY_MUTED }}>
              At least 8 characters, with a letter and a number.
            </p>
          </Field>
          <Field label="Confirm new password" htmlFor="cp-confirm">
            <input
              id="cp-confirm"
              type="password"
              required
              className={inputCls}
              style={inputStyle}
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          {error && <p className="text-xs" style={{ color: "#b3261e" }}>{error}</p>}
          <div className="flex items-center gap-3">
            <SaveButton pending={change.isPending} label="Update Password" />
            <SavedBadge show={done} />
          </div>
        </form>
      )}
    </div>
  );
}

// ── Security log section ────────────────────────────────────────────────────
const EVENT_LABELS: Record<string, string> = {
  login_success: "Signed in",
  login_fail: "Failed sign-in attempt",
  signup: "Account created",
  logout: "Signed out",
  password_reset_request: "Password reset requested",
  password_reset: "Password reset",
  password_change: "Password changed",
  profile_update: "Profile updated",
  consent_update: "Email preferences updated",
  deletion_request: "Account deletion requested",
};

function SecurityLogSection() {
  const [open, setOpen] = useState(false);
  const log = trpc.customerAuth.securityLog.useQuery(undefined, { enabled: open });

  return (
    <div className="border rounded-lg overflow-hidden" style={{ borderColor: CREAM_BORDER }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between p-4 text-sm font-medium hover:bg-[rgba(45,44,44,0.02)] transition-colors"
        style={{ color: OBSIDIAN }}
      >
        <span>Recent Account Activity</span>
        {open ? <ChevronUp size={15} style={{ color: MUTED }} /> : <ChevronDown size={15} style={{ color: MUTED }} />}
      </button>
      {open && (
        <div className="border-t" style={{ borderColor: CREAM_BORDER }}>
          {log.isLoading ? (
            <div className="flex justify-center py-5">
              <Loader2 size={16} className="animate-spin" style={{ color: OBSIDIAN }} />
            </div>
          ) : !log.data?.length ? (
            <p className="text-sm px-4 py-4" style={{ color: MUTED }}>No recent activity.</p>
          ) : (
            <ul className="divide-y" style={{ borderColor: CREAM_BORDER }}>
              {log.data.map((e, i) => (
                <li key={i} className="flex items-center justify-between px-4 py-3">
                  <span className="text-[12px]" style={{ color: e.success ? "rgba(45,44,44,0.75)" : "#b3261e" }}>
                    {EVENT_LABELS[e.event] ?? e.event}
                    {!e.success && <span className="ml-1 text-[10px] uppercase tracking-wide">(failed)</span>}
                  </span>
                  <span className="text-[10px]" style={{ color: VERY_MUTED }}>
                    {new Date(e.at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ── Member stats bar ────────────────────────────────────────────────────────
function MemberStats({ customer }: { customer: { totalOrders: number; totalSpent: string | null; memberSince: Date } }) {
  const memberSince = new Date(customer.memberSince).toLocaleDateString("en-AU", { month: "short", year: "numeric" });
  const spent = Number(customer.totalSpent ?? 0);
  return (
    <div className="grid grid-cols-3 gap-px rounded-lg overflow-hidden mb-8" style={{ background: CREAM_BORDER }}>
      {[
        { icon: Calendar, label: "Member since", value: memberSince },
        { icon: ShoppingBag, label: "Orders", value: String(customer.totalOrders) },
        { icon: Star, label: "Total spent", value: spent > 0 ? `$${spent.toFixed(0)}` : "-" },
      ].map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex flex-col items-center py-4 px-2" style={{ background: ALABASTER }}>
          <Icon size={13} style={{ color: SAGE }} className="mb-1.5" />
          <span className="text-sm font-semibold" style={{ color: OBSIDIAN }}>{value}</span>
          <span className="text-[10px] mt-0.5 text-center" style={{ color: VERY_MUTED }}>{label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Email verification prompt ────────────────────────────────────────────────────────
function EmailVerifyPrompt({ email }: { email: string }) {
  const utils = trpc.useUtils();
  const verifyToast = useReniToast();
  const resend = trpc.customerAuth.resendVerification.useMutation({
    onSuccess: () => {
      utils.customerAuth.me.invalidate();
      verifyToast.success("Verification email sent", { description: "Check your inbox and click the link to verify your email." });
    },
    onError: (err) => verifyToast.error("Could not send verification email", { description: err.message }),
  });
  return (
    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
      <AlertTriangle size={12} style={{ color: "#b58900" }} />
      <span className="text-[11px]" style={{ color: "#b58900" }}>Email not verified.</span>
      <button
        type="button"
        onClick={() => resend.mutate()}
        disabled={resend.isPending || resend.isSuccess}
        className="text-[11px] underline underline-offset-2 hover:opacity-70 disabled:opacity-50 transition-opacity"
        style={{ color: OBSIDIAN }}
      >
        {resend.isPending ? "Sending..." : resend.isSuccess ? "Sent! Check your inbox." : `Resend verification to ${email}`}
      </button>
    </div>
  );
}


// ── Saved Addresses section ─────────────────────────────────────────────────
function SavedAddressesSection() {
  const utils = trpc.useUtils();
  const toast = useReniToast();
  const addresses = trpc.customerAuth.listAddresses.useQuery();
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);
  const deleteAddr = trpc.customerAuth.deleteAddress.useMutation({
    onSuccess: () => {
      utils.customerAuth.listAddresses.invalidate();
      toast.success("Address removed.");
      setConfirmRemoveId(null);
    },
    onError: () => toast.error("Could not remove address. Please try again."),
  });
  const setDefault = trpc.customerAuth.setDefaultAddress.useMutation({
    onSuccess: () => {
      utils.customerAuth.listAddresses.invalidate();
      toast.success("Default address updated.");
    },
    onError: () => toast.error("Could not update default address."),
  });

  if (addresses.isLoading || !addresses.data?.length) return null;

  return (
    <section>
      <SectionHeading icon={MapPin} title="Saved Addresses" />
      <div className="space-y-2">
        {addresses.data.map(addr => (
          <div
            key={addr.id}
            className="rounded-lg border p-4 flex items-start justify-between gap-3"
            style={{ borderColor: addr.isDefault ? OBSIDIAN : CREAM_BORDER, background: addr.isDefault ? "rgba(45,44,44,0.03)" : "transparent" }}
          >
            <div className="flex-1 min-w-0">
              {addr.label && (
                <p className="text-[10px] uppercase tracking-widest font-semibold mb-1" style={{ color: SAGE }}>{addr.label}</p>
              )}
              <p className="text-[12px]" style={{ color: OBSIDIAN }}>{addr.address}</p>
              <p className="text-[12px]" style={{ color: MUTED }}>{addr.suburb} {addr.state} {addr.postcode}</p>
              {addr.isDefault && (
                <span className="text-[10px] uppercase tracking-widest font-semibold mt-1 inline-block" style={{ color: SAGE }}>Default</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5 flex-shrink-0">
              {!addr.isDefault && (
                <button
                  onClick={() => setDefault.mutate({ id: addr.id })}
                  disabled={setDefault.isPending}
                  className="text-[10px] underline underline-offset-2 hover:opacity-70 transition-opacity disabled:opacity-40"
                  style={{ color: MUTED }}
                >
                  {setDefault.isPending ? "Saving..." : "Set default"}
                </button>
              )}
              <button
                onClick={() => setConfirmRemoveId(addr.id)}
                className="text-[10px] underline underline-offset-2 hover:opacity-70 transition-opacity"
                style={{ color: "#b3261e" }}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={confirmRemoveId !== null}
        title="Remove address?"
        description="This address will be permanently removed from your account."
        confirmLabel="Remove"
        destructive
        loading={deleteAddr.isPending}
        onConfirm={() => { if (confirmRemoveId !== null) deleteAddr.mutate({ id: confirmRemoveId }); }}
        onCancel={() => setConfirmRemoveId(null)}
      />
    </section>
  );
}

// ── Protocol section ────────────────────────────────────────────────────────
function ProtocolSection() {
  const quizResult = trpc.customerAuth.getQuizResult.useQuery();
  if (quizResult.isLoading) return null;
  const result = quizResult.data;
  return (
    <section>
      <SectionHeading icon={Package} title="Your Protocol" />
      {!result ? (
        <div
          className="rounded-lg p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          style={{ background: "rgba(45,44,44,0.04)", border: `1px solid ${CREAM_BORDER}` }}
        >
          <div>
            <p className="text-sm font-medium mb-1" style={{ color: OBSIDIAN }}>Discover your personalised protocol.</p>
            <p className="text-[12px]" style={{ color: MUTED }}>{"Answer 3 questions and we'll identify the exact formulas your skin needs."}</p>
          </div>
          <Link href="/quiz">
            <span
              className="flex-shrink-0 px-5 py-2.5 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80 whitespace-nowrap"
              style={{ background: OBSIDIAN, color: ALABASTER }}
            >
              Take the quiz
            </span>
          </Link>
        </div>
      ) : (
        <div
          className="rounded-lg p-5"
          style={{ background: "rgba(45,44,44,0.04)", border: `1px solid ${CREAM_BORDER}` }}
        >
          <p className="text-[10px] uppercase tracking-widest font-semibold mb-3" style={{ color: SAGE }}>Recommended for you</p>
          <div className="space-y-2 mb-4">
            {((result as any).productSlugs as string[] ?? []).map((slug: string) => (
              <div key={slug} className="flex items-center gap-2">
                <div className="w-1 h-1 rounded-full" style={{ background: SAGE }} />
                <span className="text-[12px] font-medium" style={{ color: OBSIDIAN }}>
                  {slug.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Link href="/quiz">
              <span className="text-[11px] underline underline-offset-2 hover:opacity-70 transition-opacity" style={{ color: MUTED }}>Retake quiz</span>
            </Link>
            <Link href="/shop">
              <span
                className="px-4 py-2 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80"
                style={{ background: OBSIDIAN, color: ALABASTER }}
              >
                Shop your protocol
              </span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

// ── Dashboard (signed-in) ───────────────────────────────────────────────────
function Dashboard({ onSignedOut }: { onSignedOut: () => void }) {
  const { customer } = useCustomerAuth();
  const utils = trpc.useUtils();
  const orders = trpc.customerAuth.myOrders.useQuery();

  // Protocol membership tier
  const { data: membership } = trpc.membership.getByEmail.useQuery(
    { email: customer?.email ?? "" },
    { enabled: !!customer?.email }
  );
  const logout = trpc.customerAuth.logout.useMutation({
    onSuccess: () => { onSignedOut(); },
  });
  const updateProfile = trpc.customerAuth.updateProfile.useMutation({
    onSuccess: () => utils.customerAuth.me.invalidate(),
  });
  const updateConsent = trpc.customerAuth.updateMarketingConsent.useMutation({
    onSuccess: () => utils.customerAuth.me.invalidate(),
  });

  const [firstName, setFirstName] = useState(customer?.firstName ?? "");
  const [lastName, setLastName] = useState(customer?.lastName ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [suburb, setSuburb] = useState(customer?.suburb ?? "");
  const [state, setState] = useState(customer?.state ?? "");
  const [postcode, setPostcode] = useState(customer?.postcode ?? "");
  const [profileSaved, setProfileSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deletionDone, setDeletionDone] = useState(false);
  const [openOrderId, setOpenOrderId] = useState<number | null>(null);
  const [deletionConfirmOpen, setDeletionConfirmOpen] = useState(false);
  const toastAccount = useReniToast();
  const deletion = trpc.customerAuth.requestAccountDeletion.useMutation({
    onSuccess: result => { setDeletionDone(true); toastAccount.info(result.message); },
    onError: () => toastAccount.error("Could not submit deletion request. Please contact us directly."),
  });

  useEffect(() => {
    if (!customer) return;
    setFirstName(customer.firstName ?? "");
    setLastName(customer.lastName ?? "");
    setPhone(customer.phone ?? "");
    setAddress(customer.address ?? "");
    setSuburb(customer.suburb ?? "");
    setState(customer.state ?? "");
    setPostcode(customer.postcode ?? "");
  }, [
    customer?.firstName, customer?.lastName, customer?.phone,
    customer?.address, customer?.suburb, customer?.state, customer?.postcode,
  ]);

  if (!customer) return null;

  const profileToast = useReniToast();

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(false);
    updateProfile.mutate(
      { firstName, lastName, phone, address, suburb, state, postcode },
      {
        onSuccess: () => {
          setProfileSaved(true);
          profileToast.success("Profile saved", { description: "Your details have been updated." });
          setTimeout(() => setProfileSaved(false), 2500);
        },
        onError: (err) => profileToast.error("Could not save profile", { description: err.message }),
      },
    );
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await utils.customerAuth.exportMyData.fetch();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `reni-cosmetics-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const requestDeletion = () => {
    if (deletionDone) return;
    setDeletionConfirmOpen(true);
  };

  const AU_STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"];

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-[11px] tracking-widest uppercase" style={{ color: VERY_MUTED }}>Your account</p>
          <h2 className="font-display text-2xl" style={{ color: OBSIDIAN }}>
            {customer.firstName ? `Hello, ${customer.firstName}.` : customer.email}
          </h2>
          {/* Protocol Membership Tier Badge */}
          {membership && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <Crown size={11} style={{ color: membership.tier === "clinical" ? "#E5E4E2" : membership.tier === "advanced" ? "#C9A96E" : "#CD7F32" }} />
              <span
                className="text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: membership.tier === "clinical" ? "#E5E4E2" : membership.tier === "advanced" ? "#C9A96E" : "#CD7F32" }}
              >
                {membership.tier} Member
              </span>
              {membership.nextTier && membership.spendToNext > 0 && (
                <span className="text-[10px]" style={{ color: VERY_MUTED }}>
                  · ${membership.spendToNext.toFixed(0)} to {membership.nextTier}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          {membership && (
            <a
              href="/membership"
              className="text-[11px] tracking-widest uppercase font-medium hover:opacity-70"
              style={{ color: SAGE }}
            >
              View Benefits
            </a>
          )}
          <button
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="flex items-center gap-2 text-[11px] tracking-widest uppercase font-medium hover:opacity-70 disabled:opacity-50"
            style={{ color: MUTED }}
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </div>

      {/* Member stats */}
      <MemberStats customer={customer} />

      {/* Profile */}
      <section>
        <SectionHeading icon={User} title="Profile" />
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="First name">
              <input className={inputCls} style={inputStyle} value={firstName} onChange={e => setFirstName(e.target.value)} autoComplete="given-name" />
            </Field>
            <Field label="Last name">
              <input className={inputCls} style={inputStyle} value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" />
            </Field>
            <Field label="Phone">
              <input className={inputCls} style={inputStyle} value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" type="tel" />
            </Field>
            <Field label="Email">
              <input
                className={inputCls}
                style={{ ...inputStyle, opacity: 0.6 }}
                value={customer.email}
                disabled
                title="Email cannot be changed here. Contact support if you need to update it."
              />
              {/* Email verification badge */}
              {customer.emailVerified ? (
                <div className="flex items-center gap-1.5 mt-1.5">
                  <ShieldCheck size={12} style={{ color: SAGE }} />
                  <span className="text-[11px]" style={{ color: SAGE }}>Email verified</span>
                </div>
              ) : (
                <EmailVerifyPrompt email={customer.email} />
              )}
            </Field>
          </div>

          {/* Address block */}
          <div className="pt-2">
            <p className="text-[11px] font-medium uppercase tracking-wider mb-3" style={{ color: VERY_MUTED }}>
              Delivery Address
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Field label="Street address">
                  <input className={inputCls} style={inputStyle} value={address} onChange={e => setAddress(e.target.value)} autoComplete="street-address" placeholder="e.g. 12 Collins Street" />
                </Field>
              </div>
              <Field label="Suburb / City">
                <input className={inputCls} style={inputStyle} value={suburb} onChange={e => setSuburb(e.target.value)} autoComplete="address-level2" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="State">
                  <select
                    className={inputCls}
                    style={inputStyle}
                    value={state}
                    onChange={e => setState(e.target.value)}
                    autoComplete="address-level1"
                  >
                    <option value="">Select</option>
                    {AU_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Postcode">
                  <input className={inputCls} style={inputStyle} value={postcode} onChange={e => setPostcode(e.target.value)} autoComplete="postal-code" maxLength={4} />
                </Field>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <SaveButton pending={updateProfile.isPending} />
            <SavedBadge show={profileSaved} />
          </div>
        </form>
      </section>

      {/* Saved Addresses */}
      <SavedAddressesSection />

      {/* Your Protocol */}
      <ProtocolSection />

      {/* Share the Protocol (Referral) */}
      <section>
        <SectionHeading icon={Gift} title="Share the Protocol" />
        <div
          className="rounded-lg p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          style={{ background: "rgba(45,44,44,0.04)", border: `1px solid ${CREAM_BORDER}` }}
        >
          <div>
            <p className="text-sm font-medium mb-1" style={{ color: OBSIDIAN }}>Referral programme update</p>
            <p className="text-[12px]" style={{ color: MUTED }}>New referral links are temporarily unavailable while we update the programme. Questions about an existing referral or reward can be sent to customer support.</p>
          </div>
          <Link href="/referral">
            <span
              className="flex-shrink-0 px-5 py-2.5 text-[11px] tracking-widest uppercase font-semibold transition-opacity hover:opacity-80 whitespace-nowrap"
              style={{ background: OBSIDIAN, color: ALABASTER }}
            >
              Read the update
            </span>
          </Link>
        </div>
      </section>

      {/* Order history */}
      <section>
        <SectionHeading icon={Package} title="Order History" />
        {orders.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-lg border p-4" style={{ borderColor: CREAM_BORDER }}>
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-2">
                    <div className="reni-shimmer" style={{ height: 14, width: 120, background: "rgba(45,44,44,0.07)", borderRadius: 2 }} />
                    <div className="reni-shimmer" style={{ height: 11, width: 80, background: "rgba(45,44,44,0.05)", borderRadius: 2 }} />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="reni-shimmer" style={{ height: 14, width: 60, background: "rgba(45,44,44,0.07)", borderRadius: 2 }} />
                    <div className="reni-shimmer" style={{ height: 18, width: 70, background: "rgba(45,44,44,0.05)", borderRadius: 10 }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : !orders.data?.length ? (
          <div className="text-center py-10 rounded-lg" style={{ background: "rgba(45,44,44,0.04)" }}>
            <p className="text-sm mb-3" style={{ color: MUTED }}>You have no orders yet.</p>
            <Link href="/shop">
              <span className="text-[11px] tracking-widest uppercase font-semibold underline cursor-pointer" style={{ color: OBSIDIAN }}>
                Browse the range
              </span>
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {orders.data.map(o => (
              <div key={o.id} className="rounded-lg border overflow-hidden" style={{ borderColor: CREAM_BORDER }}>
                <button
                  onClick={() => setOpenOrderId(o.id)}
                  className="w-full flex items-center justify-between p-4 text-left transition-colors hover:bg-[rgba(45,44,44,0.03)]"
                >
                  <div>
                    <p className="text-sm font-medium" style={{ color: OBSIDIAN }}>{o.orderNumber}</p>
                    <p className="text-[11px]" style={{ color: VERY_MUTED }}>
                      {new Date(o.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium" style={{ color: OBSIDIAN }}>${Number(o.total).toFixed(2)}</p>
                    <span
                      className="text-[10px] uppercase tracking-wider font-semibold"
                      style={{ color: STATUS_COLOR[o.status] ?? "#888" }}
                    >
                      {o.status}
                    </span>
                  </div>
                </button>
                {/* Tracking row when shipped */}
                {o.status === "shipped" && o.trackingNumber && (
                  <div className="px-4 pb-2.5 pt-2 flex items-center gap-2" style={{ borderTop: `1px solid ${CREAM_BORDER}`, background: "rgba(107,122,62,0.04)" }}>
                    <Truck size={11} style={{ color: SAGE }} />
                    <span className="text-[11px]" style={{ color: MUTED }}>Tracking:</span>
                    {o.trackingUrl ? (
                      <a
                        href={o.trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-semibold underline underline-offset-2 flex items-center gap-1"
                        style={{ color: SAGE }}
                        onClick={e => e.stopPropagation()}
                      >
                        {o.trackingNumber} <ExternalLink size={9} />
                      </a>
                    ) : (
                      <span className="text-[11px] font-semibold" style={{ color: SAGE }}>{o.trackingNumber}</span>
                    )}
                  </div>
                )}
                {/* Reorder button — available for all completed orders */}
                {(o.status === "delivered" || o.status === "shipped" || o.status === "processing") && (
                  <div className="px-4 pb-2.5 pt-2 flex items-center justify-between gap-2" style={{ borderTop: `1px solid ${CREAM_BORDER}`, background: "rgba(45,44,44,0.015)" }}>
                    <span className="text-[11px]" style={{ color: MUTED }}>
                      {o.status === "delivered" ? "Time to replenish?" : "Reorder this?"}
                    </span>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setOpenOrderId(o.id);
                      }}
                      className="text-[11px] uppercase tracking-widest font-semibold underline underline-offset-2 hover:opacity-70 transition-opacity flex items-center gap-1"
                      style={{ color: OBSIDIAN }}
                    >
                      <RefreshCw size={10} /> Reorder
                    </button>
                  </div>
                )}
                {/* Review CTA for delivered/shipped orders */}
                {(o.status === "delivered" || o.status === "shipped") && (
                  <div className="px-4 pb-3 pt-0 flex items-center gap-2" style={{ borderTop: `1px solid ${CREAM_BORDER}`, background: "rgba(45,44,44,0.015)" }}>
                    <Star size={11} style={{ color: SAGE }} />
                    <span className="text-[11px]" style={{ color: MUTED }}>Received your order?</span>
                    <Link
                      href={`/shop#reviews`}
                      onClick={() => {
                        // Store the intent so the product page can auto-scroll to reviews
                        sessionStorage.setItem("openReviewForOrder", o.orderNumber);
                      }}
                      className="text-[11px] font-semibold underline underline-offset-2 hover:opacity-70 transition-opacity"
                      style={{ color: OBSIDIAN }}
                    >
                      Leave a review
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {openOrderId !== null && (
          <OrderDetailModal id={openOrderId} onClose={() => setOpenOrderId(null)} />
        )}
      </section>

      {/* Communication preferences */}
      <section>
        <SectionHeading icon={Mail} title="Communication Preferences" />
        <label
          className="flex items-center justify-between p-4 rounded-lg border cursor-pointer"
          style={{ borderColor: CREAM_BORDER }}
        >
          <span className="text-sm" style={{ color: "rgba(45,44,44,0.7)" }}>
            Receive skincare guidance and offers by email
          </span>
          <input
            type="checkbox"
            checked={!!customer.acceptsMarketing}
            disabled={updateConsent.isPending}
            onChange={e => updateConsent.mutate({ acceptsMarketing: e.target.checked })}
            style={{ accentColor: SAGE, width: 18, height: 18 }}
          />
        </label>
        <p className="text-[10px] mt-2" style={{ color: VERY_MUTED }}>
          We honour your choice in line with the Spam Act 2003. You can change this anytime.
        </p>
      </section>

      {/* Security */}
      <section>
        <SectionHeading icon={Lock} title="Security" />
        <div className="space-y-3">
          <ChangePasswordSection />
          <SecurityLogSection />
        </div>
      </section>

      {/* Data & privacy (DSAR) */}
      <section>
        <SectionHeading icon={ShieldCheck} title="Your Data and Privacy" />
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={exportData}
            disabled={exporting}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-[11px] tracking-widest uppercase font-medium border rounded-md hover:opacity-80 disabled:opacity-50"
            style={{ borderColor: "rgba(45,44,44,0.2)", color: OBSIDIAN }}
          >
            <Download size={13} /> {exporting ? "Preparing..." : "Download my data"}
          </button>
          <button
            onClick={requestDeletion}
            disabled={deletion.isPending || deletionDone}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-[11px] tracking-widest uppercase font-medium border rounded-md hover:opacity-80 disabled:opacity-50"
            style={{ borderColor: "rgba(179,38,30,0.4)", color: "#b3261e" }}
          >
            <Trash2 size={13} /> {deletionDone ? "Request received" : "Request account deletion"}
          </button>
        </div>
        <p className="text-[10px] mt-2" style={{ color: VERY_MUTED }}>
          Access and deletion requests are handled per the{" "}
          <Link href="/privacy">
            <span className="underline cursor-pointer">Privacy Policy</span>
          </Link>{" "}
          (APP 12/13). Order records are retained for 7 years to meet Australian tax law.
        </p>
      </section>

      {/* Account deletion confirmation dialog */}
      <ConfirmDialog
        open={deletionConfirmOpen}
        title="Request account deletion?"
        description="We will record your request for review, with a target response within 30 days. Some records may require justified legal retention. This does not immediately erase your account."
        confirmLabel="Submit request"
        destructive
        loading={deletion.isPending}
        onConfirm={() => { deletion.mutate({}); setDeletionConfirmOpen(false); }}
        onCancel={() => setDeletionConfirmOpen(false)}
      />
    </div>
  );
}

// ── Page shell ──────────────────────────────────────────────────────────────
export default function AccountPage() {
  useSEO({
    title: "My Account",
    description: "Sign in to manage your Reni Cosmetics orders, details and preferences.",
    url: "/account",
  });
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const { isAuthenticated, isLoading } = useCustomerAuth();
  const [authMode, setAuthMode] = useState<AuthMode>("login");

  return (
    <PageErrorBoundary pageName="Account">
      <div className="min-h-screen atelier-account-page" style={{ background: "#F8F9F8" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div className="pt-36 pb-16" style={{ background: OBSIDIAN }}>
          <div className="container max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-px" style={{ background: "rgba(234,234,223,0.25)" }} />
              <span
                className="text-[10px] tracking-[0.22em] uppercase font-medium"
                style={{ color: "rgba(243,245,242,0.76)" }}
              >
                Account
              </span>
            </div>
            <h1
              className="font-display font-light"
              style={{ fontSize: "clamp(2rem, 5vw, 3rem)", color: "#EAEADF" }}
            >
              {isAuthenticated ? "Your Account" : authMode === "signup" ? "Create Account" : authMode === "forgot" ? "Password Recovery" : "Sign In"}
            </h1>
          </div>
        </div>

        <div className="container max-w-3xl py-16">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="animate-spin" style={{ color: OBSIDIAN }} />
            </div>
          ) : isAuthenticated ? (
            <Dashboard onSignedOut={() => window.location.assign("/account")} />
          ) : (
            <AuthPanel onAuthed={() => window.location.assign("/account")} onModeChange={setAuthMode} />
          )}
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
