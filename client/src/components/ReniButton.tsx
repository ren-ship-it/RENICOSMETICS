/**
 * ReniButton — brand-appropriate button with built-in loading state.
 *
 * Variants:
 *   primary  — gold fill (#C9A96E bg, obsidian text) — main CTAs
 *   ghost    — transparent, gold border — secondary actions
 *   danger   — terracotta border, transparent — destructive actions
 *
 * Loading state: spinner replaces icon, label changes to loadingLabel,
 * button is disabled and pointer-events: none.
 *
 * Usage:
 *   <ReniButton
 *     variant="primary"
 *     loading={mutation.isPending}
 *     loadingLabel="Saving..."
 *     onClick={handleSave}
 *   >
 *     Save Changes
 *   </ReniButton>
 */

import React from "react";

type Variant = "primary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg";

interface ReniButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  loadingLabel?: string;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<Variant, React.CSSProperties> = {
  primary: {
    background: "#C9A96E",
    color: "#111110",
    border: "1px solid #C9A96E",
  },
  ghost: {
    background: "transparent",
    color: "#C9A96E",
    border: "1px solid rgba(201,169,110,0.35)",
  },
  outline: {
    background: "transparent",
    color: "#FAFAF7",
    border: "1px solid rgba(255,255,255,0.2)",
  },
  danger: {
    background: "transparent",
    color: "#e07060",
    border: "1px solid rgba(224,112,96,0.35)",
  },
};

const sizeStyles: Record<Size, React.CSSProperties> = {
  sm: { padding: "7px 14px", fontSize: "9px", letterSpacing: "0.09em" },
  md: { padding: "10px 20px", fontSize: "10px", letterSpacing: "0.08em" },
  lg: { padding: "13px 28px", fontSize: "11px", letterSpacing: "0.07em" },
};

export function ReniButton({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel,
  icon,
  fullWidth = false,
  children,
  disabled,
  style,
  ...props
}: ReniButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      {...props}
      disabled={isDisabled}
      style={{
        ...variantStyles[variant],
        ...sizeStyles[size],
        fontWeight: 600,
        textTransform: "uppercase",
        borderRadius: "1px",
        cursor: isDisabled ? "not-allowed" : "pointer",
        opacity: isDisabled ? 0.65 : 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        width: fullWidth ? "100%" : undefined,
        transition: "opacity 160ms, background 160ms, color 160ms",
        fontFamily: "inherit",
        ...style,
      }}
    >
      {loading ? (
        <>
          <span className="reni-spinner" />
          {loadingLabel ?? children}
        </>
      ) : (
        <>
          {icon && <span style={{ display: "flex", alignItems: "center" }}>{icon}</span>}
          {children}
        </>
      )}
    </button>
  );
}
