import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, ZoomIn } from "lucide-react";

interface Props {
  src: string;
  alt: string;
  isOpen: boolean;
  onClose: () => void;
}

function LightboxOverlay({ src, alt, onClose }: Omit<Props, "isOpen">) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Keep the image overlay self-contained without changing its portal or visual treatment.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const activeElement = document.activeElement;
    returnFocusRef.current = activeElement instanceof HTMLElement ? activeElement : null;
    const focusableSelector = [
      'a[href]', 'button:not([disabled])', 'input:not([disabled])',
      'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])',
    ].join(",");

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      window.setTimeout(() => {
        if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
      }, 0);
    };
  }, []);

  return (
    <div
      ref={dialogRef}
      data-customer-overlay="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Product image preview"
      className="fixed inset-0 flex items-center justify-center"
      style={{
        zIndex: 99999,
        background: "rgba(18,18,16,0.94)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
      }}
      onClick={onClose}
    >
      {/* Close button */}
      <button
        ref={closeButtonRef}
        type="button"
        className="absolute top-5 right-5 flex items-center justify-center w-10 h-10 transition-opacity hover:opacity-70"
        style={{ background: "rgba(234,234,223,0.10)", border: "1px solid rgba(234,234,223,0.15)", borderRadius: 0 }}
        onClick={(e) => { e.stopPropagation(); onCloseRef.current(); }}
        aria-label="Close"
      >
        <X size={18} color="#EAEADF" />
      </button>

      {/* Image — stop propagation so clicking the image doesn't close */}
      <div
        className="relative flex items-center justify-center"
        style={{ maxWidth: "90vw", maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={alt}
          className="object-contain"
          style={{ maxWidth: "80vw", maxHeight: "85vh", display: "block" }}
          draggable={false}
        />
      </div>

      {/* Hint */}
      <p
        className="absolute bottom-6 left-1/2 text-[10px] tracking-widest uppercase"
        style={{ transform: "translateX(-50%)", color: "#D7E0DF" }}
      >
        Click anywhere to close · Esc
      </p>
    </div>
  );
}

export default function ImageLightbox({ src, alt, isOpen, onClose }: Props) {
  if (!isOpen) return null;
  // Portal to document.body — escapes any transform/stacking context from parent wrappers
  return createPortal(
    <LightboxOverlay src={src} alt={alt} onClose={onClose} />,
    document.body
  );
}

// Trigger button to wrap around the product image
export function ZoomTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      aria-label="Zoom image"
      className="absolute bottom-3 right-3 flex items-center justify-center w-8 h-8 transition-opacity hover:opacity-80"
      style={{ background: "rgba(45,44,44,0.55)", zIndex: 10 }}
    >
      <ZoomIn size={14} color="#EAEADF" />
    </button>
  );
}
