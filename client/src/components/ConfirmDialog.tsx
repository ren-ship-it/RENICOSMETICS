/**
 * ConfirmDialog — brand-appropriate confirmation modal for destructive actions.
 *
 * Improvements (audit):
 * - Added `onOpenChange` prop so callers can use either pattern (onCancel or onOpenChange)
 * - Escape key closes the dialog
 * - Focus is trapped inside the dialog while open
 * - role="dialog" + aria-modal + aria-labelledby for screen readers
 * - Auto-focuses the cancel button on open (safer default for destructive actions)
 */

import React, { useEffect, useRef } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  /** Unified open/close handler — called with false to close */
  onOpenChange?: (open: boolean) => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  onOpenChange,
}: ConfirmDialogProps) {
  const close = () => {
    onOpenChange?.(false);
    onCancel?.();
  };

  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = React.useId();

  // Escape key closes
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  // Focus cancel button on open
  useEffect(() => {
    if (open) {
      setTimeout(() => cancelBtnRef.current?.focus(), 50);
    }
  }, [open]);

  // Focus trap
  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-customer-overlay="confirmation"
      className="reni-confirm-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      aria-hidden="false"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="reni-confirm-panel w-full sm:w-auto sm:min-w-[360px] sm:max-w-[440px]"
        style={{
          background: "#111110",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "2px",
          padding: "28px 28px 24px",
          margin: "0 16px 16px",
        }}
      >
        {/* Title */}
        <p
          id={titleId}
          style={{
            fontFamily: "var(--font-heading, 'Cormorant Garamond', serif)",
            fontSize: "18px",
            fontWeight: 500,
            color: "#FAFAF7",
            marginBottom: description ? "10px" : "20px",
            lineHeight: 1.3,
          }}
        >
          {title}
        </p>

        {/* Description */}
        {description && (
          <p
            style={{
              fontSize: "12px",
              color: "rgba(250,250,247,0.55)",
              lineHeight: 1.6,
              marginBottom: "24px",
              letterSpacing: "0.01em",
            }}
          >
            {description}
          </p>
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
          <button
            ref={cancelBtnRef}
            onClick={close}
            disabled={loading}
            style={{
              padding: "9px 18px",
              fontSize: "10px",
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "rgba(250,250,247,0.55)",
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "1px",
              cursor: "pointer",
              transition: "color 160ms, border-color 160ms",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "#FAFAF7";
              (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(255,255,255,0.3)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "rgba(250,250,247,0.55)";
              (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(255,255,255,0.12)";
            }}
          >
            {cancelLabel}
          </button>

          <button
            onClick={onConfirm}
            disabled={loading}
            style={{
              padding: "9px 18px",
              fontSize: "10px",
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: destructive ? "#e07060" : "#111110",
              background: destructive ? "transparent" : "#C9A96E",
              border: destructive ? "1px solid rgba(224,112,96,0.4)" : "1px solid #C9A96E",
              borderRadius: "1px",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.65 : 1,
              display: "flex",
              alignItems: "center",
              gap: "6px",
              transition: "opacity 160ms, background 160ms",
            }}
          >
            {loading && <span className="reni-spinner" style={{ width: "11px", height: "11px" }} />}
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
