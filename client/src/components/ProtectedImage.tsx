/**
 * ProtectedImage keeps beta imagery visibly attributed while retaining normal
 * browser image decoding and scrolling performance. Canvas rendering was removed
 * because repeated high-resolution redraws blocked the main thread on product pages.
 */
import type { CSSProperties, DragEvent, MouseEvent } from "react";

interface ProtectedImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  /** Optional watermark text. Defaults to "© Reni Cosmetics" */
  watermark?: string;
  /** Whether to show the watermark. Defaults to true */
  showWatermark?: boolean;
}

export default function ProtectedImage({
  src,
  alt,
  className = "",
  style = {},
  watermark = "© Reni Cosmetics · Beta Test Subject",
  showWatermark = true,
}: ProtectedImageProps) {
  const blockImageMenu = (event: MouseEvent<HTMLImageElement> | DragEvent<HTMLImageElement>) => {
    event.preventDefault();
  };

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ ...style, WebkitUserSelect: "none", MozUserSelect: "none", userSelect: "none" }}
    >
      <img
        src={src}
        alt={alt}
        className="block h-full w-full object-cover"
        style={{ pointerEvents: "none" }}
        draggable={false}
        loading="lazy"
        decoding="async"
        onContextMenu={blockImageMenu}
        onDragStart={blockImageMenu}
      />
      {showWatermark && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 select-none text-[9px] tracking-[0.12em]"
          style={{ color: "rgba(255,255,255,0.62)", textShadow: "0 1px 2px rgba(0,0,0,0.55)" }}
        >
          {watermark}
        </span>
      )}
    </div>
  );
}
