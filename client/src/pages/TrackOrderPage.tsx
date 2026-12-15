import { useState } from "react";
import { Package, Search, CheckCircle, Truck, Clock, XCircle, MapPin, ClipboardCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";

const STATUS_STEPS = [
  { key: "pending",    label: "Order Placed",   icon: Clock },
  { key: "processing", label: "Preparing",      icon: Package },
  { key: "packed",     label: "Packed",         icon: ClipboardCheck },
  { key: "shipped",    label: "Dispatched",     icon: Truck },
  { key: "delivered",  label: "Delivered",      icon: CheckCircle },
];

const STATUS_ORDER: Record<string, number> = {
  pending: 0,
  processing: 1,
  ready_to_pick: 1,
  picking: 1,
  packed: 2,
  shipped: 3,
  delivered: 4,
};

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    pending:    { label: "Order Placed",  color: "#8B7355" },
    processing: { label: "Preparing",    color: "#6B7A3E" },
    ready_to_pick: { label: "Preparing", color: "#6B7A3E" },
    picking:    { label: "Picking Items", color: "#6B7A3E" },
    packed:     { label: "Packed",       color: "#6B7A3E" },
    shipped:    { label: "Dispatched",   color: "#2D6A8F" },
    delivered:  { label: "Delivered",    color: "#3D7A4E" },
    cancelled:  { label: "Cancelled",    color: "#B43C28" },
    refunded:   { label: "Refunded",     color: "#B43C28" },
  };
  const s = map[status] ?? { label: status, color: "#8B7355" };
  return (
    <span
      className="inline-block px-3 py-1 text-[10px] font-semibold tracking-widest uppercase"
      style={{ background: `${s.color}18`, color: s.color, border: `1px solid ${s.color}30` }}
    >
      {s.label}
    </span>
  );
}

export default function TrackOrderPage() {
  useSEO({
    title: "Track Your Order",
    description: "Track your Reni Cosmetics order status and delivery information.",
    url: "/track-order",
    noindex: true,
  });

  const [orderNumber, setOrderNumber] = useState(() => {
    try { return new URLSearchParams(window.location.search).get("order") ?? ""; }
    catch { return ""; }
  });
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [queryInput, setQueryInput] = useState<{ orderNumber: string; email: string } | null>(null);

  const { data: order, isLoading, error } = trpc.orders.track.useQuery(
    queryInput ?? { orderNumber: "", email: "" },
    { enabled: !!queryInput, retry: false }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !email.trim()) return;
    setQueryInput({ orderNumber: orderNumber.trim(), email: email.trim().toLowerCase() });
    setSubmitted(true);
  };

  const currentStepIndex = order ? (STATUS_ORDER[order.status as string] ?? -1) : -1;
  const isCancelled = Boolean(order?.status === "cancelled" || order?.status === "refunded");

  return (
    <PageErrorBoundary pageName="TrackOrder">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div style={{ paddingTop: "clamp(100px, 14vw, 140px)" }}>
          <div className="container" style={{ maxWidth: 640, paddingBottom: "6rem" }}>

            {/* Header */}
            <div className="mb-10">
              <p className="text-[10px] tracking-[0.25em] uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                Order Status
              </p>
              <h1 className="font-display text-3xl font-light" style={{ color: "#2D2C2C" }}>
                Track Your Order
              </h1>
              <p className="mt-3 text-sm" style={{ color: "rgba(45,44,44,0.55)", lineHeight: 1.7 }}>
                Enter your order number and the email address used at checkout to view your order status and tracking information.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mb-10 atelier-service-form">
              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-[10px] tracking-[0.2em] uppercase mb-2" style={{ color: "rgba(45,44,44,0.5)" }}>
                    Order Number
                  </label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={e => setOrderNumber(e.target.value)}
                    placeholder="RC-1234567890-ABCD"
                    autoComplete="off"
                    className="w-full px-4 py-3 text-sm outline-none"
                    style={{
                      background: "#F5F4EF",
                      border: "1px solid rgba(45,44,44,0.12)",
                      color: "#2D2C2C",
                      fontFamily: "inherit",
                    }}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] tracking-[0.2em] uppercase mb-2" style={{ color: "rgba(45,44,44,0.5)" }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    autoComplete="email"
                    className="w-full px-4 py-3 text-sm outline-none"
                    style={{
                      background: "#F5F4EF",
                      border: "1px solid rgba(45,44,44,0.12)",
                      color: "#2D2C2C",
                      fontFamily: "inherit",
                    }}
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex items-center justify-center gap-2 px-6 py-3 text-[11px] font-semibold tracking-widest uppercase transition-opacity hover:opacity-80 atelier-service-primary"
                  style={{ background: "#2D2C2C", color: "#EAEADF" }}
                >
                  {isLoading ? (
                    <span className="animate-pulse">Searching...</span>
                  ) : (
                    <><Search size={14} /> Track Order</>
                  )}
                </button>
              </div>
            </form>

            {/* Result */}
            {submitted && !isLoading && (
              <>
                {(error || order === null) && (
                  <div
                    className="flex items-start gap-3 px-5 py-4"
                    style={{ background: "#FDF2F0", border: "1px solid rgba(180,60,40,0.15)" }}
                  >
                    <XCircle size={18} style={{ color: "#B43C28", flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <p className="text-sm font-medium" style={{ color: "#B43C28" }}>Order not found</p>
                      <p className="text-xs mt-1" style={{ color: "rgba(45,44,44,0.55)" }}>
                        Please check your order number and email address. Your order number appears in your confirmation email (e.g. RC-1234567890-ABCD).
                      </p>
                    </div>
                  </div>
                )}

                {order && (
                  <div>
                    {/* Order header */}
                    <div
                      className="flex items-start justify-between px-5 py-4 mb-6"
                      style={{ background: "#F5F4EF", border: "1px solid rgba(45,44,44,0.08)" }}
                    >
                      <div>
                        <p className="text-[10px] tracking-[0.2em] uppercase mb-1" style={{ color: "rgba(45,44,44,0.6)" }}>
                          Order
                        </p>
                        <p className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>
                          {order.orderNumber}
                        </p>
                        {order.createdAt && (
                          <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.45)" }}>
                            Placed {new Date(order.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
                          </p>
                        )}
                      </div>
                      <StatusBadge status={order.status as string} />
                    </div>

                    {/* Progress tracker */}
                    {!isCancelled && (
                      <div className="mb-8">
                        <div className="flex items-center justify-between relative">
                          {/* Progress line */}
                          <div
                            className="absolute left-0 right-0 h-px"
                            style={{ top: "20px", background: "rgba(45,44,44,0.1)", zIndex: 0 }}
                          />
                          <div
                            className="absolute left-0 h-px transition-all duration-500"
                            style={{
                              top: "20px",
                              background: "#6B7A3E",
                              width: currentStepIndex >= 0
                                ? `${(currentStepIndex / (STATUS_STEPS.length - 1)) * 100}%`
                                : "0%",
                              zIndex: 1,
                            }}
                          />
                          {STATUS_STEPS.map((step, i) => {
                            const Icon = step.icon;
                            const done = i <= currentStepIndex;
                            const active = i === currentStepIndex;
                            return (
                              <div key={step.key} className="flex flex-col items-center gap-2 relative z-10">
                                <div
                                  className="flex items-center justify-center"
                                  style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: "50%",
                                    background: done ? "#6B7A3E" : "#F5F4EF",
                                    border: `2px solid ${done ? "#6B7A3E" : "rgba(45,44,44,0.15)"}`,
                                    boxShadow: active ? "0 0 0 4px rgba(107,122,62,0.15)" : "none",
                                    transition: "all 0.3s ease",
                                  }}
                                >
                                  <Icon size={16} color={done ? "#FAFAF7" : "rgba(45,44,44,0.3)"} />
                                </div>
                                <span
                                  className="text-[9px] tracking-widest uppercase text-center"
                                  style={{ color: done ? "#2D2C2C" : "rgba(45,44,44,0.55)", fontWeight: active ? 600 : 400 }}
                                >
                                  {step.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Dated, self-service order updates */}
                    <div className="mb-8">
                      <div className="flex items-center justify-between mb-3 gap-3">
                        <p className="text-[10px] tracking-[0.2em] uppercase" style={{ color: "rgba(45,44,44,0.6)" }}>
                          Order Updates
                        </p>
                        <span className="text-[10px] text-right" style={{ color: "rgba(45,44,44,0.45)" }}>Updated as your order moves</span>
                      </div>
                      <div style={{ borderLeft: "1px solid rgba(45,44,44,0.14)", marginLeft: 6 }}>
                        {(order.timeline.length > 0 ? order.timeline : [{ eventType: "order_placed", message: "Order placed. We will begin preparing it shortly.", createdAt: order.createdAt }]).map((event, index) => (
                          <div key={`${event.eventType}-${index}`} className="relative pl-5 pb-4 last:pb-0">
                            <span
                              className="absolute"
                              style={{ left: -5, top: 4, width: 9, height: 9, borderRadius: "50%", background: index === order.timeline.length - 1 ? "#6B7A3E" : "#B8B4A8" }}
                            />
                            <p className="text-sm" style={{ color: "#2D2C2C" }}>{event.message}</p>
                            {event.createdAt && (
                              <p className="text-[11px] mt-1" style={{ color: "rgba(45,44,44,0.5)" }}>
                                {new Date(event.createdAt).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Tracking info */}
                    {order.trackingNumber && (
                      <div
                        className="flex items-start gap-3 px-5 py-4 mb-6"
                        style={{ background: "#F0F4E8", border: "1px solid rgba(107,122,62,0.2)" }}
                      >
                        <Truck size={18} style={{ color: "#6B7A3E", flexShrink: 0, marginTop: 1 }} />
                        <div>
                          <p className="text-[10px] tracking-[0.2em] uppercase mb-1" style={{ color: "rgba(45,44,44,0.5)" }}>
                            Tracking Number
                          </p>
                          <p className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>
                            {order.trackingNumber}
                          </p>
                          {order.trackingUrl && (
                            <a
                              href={order.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs mt-1 inline-block hover:opacity-70 transition-opacity"
                              style={{ color: "#6B7A3E", textDecoration: "underline" }}
                            >
                              Track on carrier website
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Shipping address */}
                    {order.shippingAddress && (() => {
                      const raw = order.shippingAddress;
                      const addr: Record<string, string> = typeof raw === "string"
                        ? JSON.parse(raw)
                        : (raw as Record<string, string>);
                      return (
                        <div className="mb-6">
                          <p className="text-[10px] tracking-[0.2em] uppercase mb-2" style={{ color: "rgba(45,44,44,0.6)" }}>
                            Delivering To
                          </p>
                          <div className="flex items-start gap-2">
                            <MapPin size={14} style={{ color: "rgba(45,44,44,0.55)", marginTop: 2, flexShrink: 0 }} />
                            <p className="text-sm" style={{ color: "rgba(45,44,44,0.65)", lineHeight: 1.6 }}>
                              {[addr.address, addr.suburb, addr.state, addr.postcode].filter(Boolean).join(", ")}
                            </p>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Order items */}
                    {order.items.length > 0 && (
                      <div>
                        <p className="text-[10px] tracking-[0.2em] uppercase mb-3" style={{ color: "rgba(45,44,44,0.6)" }}>
                          Items
                        </p>
                        <div style={{ border: "1px solid rgba(45,44,44,0.08)" }}>
                          {order.items.map((item, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between px-4 py-3"
                              style={{ borderBottom: i < order.items.length - 1 ? "1px solid rgba(45,44,44,0.06)" : "none" }}
                            >
                              <div>
                                <p className="text-xs font-medium" style={{ color: "#2D2C2C" }}>{item.productName}</p>
                                <p className="text-[10px] mt-0.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                                  Qty: {item.quantity}
                                </p>
                              </div>
                              <p className="text-xs font-semibold" style={{ color: "#2D2C2C" }}>
                                ${Number(item.lineTotal).toFixed(2)}
                              </p>
                            </div>
                          ))}
                          <div
                            className="flex items-center justify-between px-4 py-3"
                            style={{ background: "#F5F4EF", borderTop: "1px solid rgba(45,44,44,0.08)" }}
                          >
                            <p className="text-[10px] tracking-widest uppercase font-semibold" style={{ color: "rgba(45,44,44,0.5)" }}>
                              Total
                            </p>
                            <p className="text-sm font-semibold" style={{ color: "#2D2C2C" }}>
                              ${Number(order.total).toFixed(2)} {order.currency}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Help */}
                    <div className="mt-8 pt-6" style={{ borderTop: "1px solid rgba(45,44,44,0.08)" }}>
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.45)" }}>
                        Need help with your order?{" "}
                        <a href="/contact" className="underline hover:opacity-70" style={{ color: "rgba(45,44,44,0.65)" }}>
                          Contact us
                        </a>{" "}
                        or email{" "}
                        <a href="mailto:concierge@renicosmetics.com" className="underline hover:opacity-70" style={{ color: "rgba(45,44,44,0.65)" }}>
                          concierge@renicosmetics.com
                        </a>
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
