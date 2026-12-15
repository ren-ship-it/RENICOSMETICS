import { useRef, useState, useCallback, useEffect } from "react";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt?: string;
  afterAlt?: string;
  /** Ingredient-level clinical claim — no trademark product names */
  clinicalClaim?: string;
  /** e.g. "28 days" */
  timeframe?: string;
  className?: string;
  aspectRatio?: "3/4" | "4/3" | "1/1";
}

export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeAlt = "Before",
  afterAlt = "After",
  clinicalClaim,
  timeframe,
  className = "",
  aspectRatio = "3/4",
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50); // 0–100 percent
  const [isDragging, setIsDragging] = useState(false);
  const [imagesLoaded, setImagesLoaded] = useState({ before: false, after: false });

  // Track touch start position to determine intent (horizontal vs vertical)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isHorizontalDragRef = useRef<boolean | null>(null);

  const getPositionFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return 50;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    return Math.min(100, Math.max(0, (x / rect.width) * 100));
  }, []);

  // ── Mouse events (desktop) ──────────────────────────────────────────────────
  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDragging(true);
      setPosition(getPositionFromClientX(e.clientX));
    },
    [getPositionFromClientX]
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      setPosition(getPositionFromClientX(e.clientX));
    };
    const onMouseUp = () => setIsDragging(false);

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDragging, getPositionFromClientX]);

  // ── Touch events (mobile) — direction-aware ─────────────────────────────────
  // We attach these directly to the container element (not via React props) so
  // we can call e.preventDefault() only when we know the gesture is horizontal.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      touchStartRef.current = { x: t.clientX, y: t.clientY };
      isHorizontalDragRef.current = null; // undecided until first move
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchStartRef.current) return;
      const t = e.touches[0];
      const dx = Math.abs(t.clientX - touchStartRef.current.x);
      const dy = Math.abs(t.clientY - touchStartRef.current.y);

      // Decide direction on first significant movement
      if (isHorizontalDragRef.current === null && (dx > 4 || dy > 4)) {
        isHorizontalDragRef.current = dx > dy;
      }

      if (!isHorizontalDragRef.current) {
        // Vertical intent — do nothing, let the browser scroll
        return;
      }

      // Horizontal intent — take over and move the slider
      e.preventDefault();
      setIsDragging(true);
      setPosition(getPositionFromClientX(t.clientX));
    };

    const onTouchEnd = () => {
      setIsDragging(false);
      touchStartRef.current = null;
      isHorizontalDragRef.current = null;
    };

    // passive: false is required so we can call preventDefault on horizontal drags
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [getPositionFromClientX]);

  const bothLoaded = imagesLoaded.before && imagesLoaded.after;

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* Slider container */}
      <div
        ref={containerRef}
        className="relative overflow-hidden select-none rounded-none"
        style={{ aspectRatio, cursor: isDragging ? "grabbing" : "grab" }}
        onMouseDown={onMouseDown}
      >
        {/* Loading state */}
        {!bothLoaded && (
          <div className="absolute inset-0 bg-stone-100 flex items-center justify-center z-10">
            <div className="w-6 h-6 border-2 border-stone-300 border-t-stone-700 rounded-full animate-spin" />
          </div>
        )}

        {/* After image (full width, underneath) */}
        <img
          src={afterSrc}
          alt={afterAlt}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: "translateZ(0)" }}
          draggable={false}
          loading="lazy"
          decoding="async"
          onLoad={() => setImagesLoaded(prev => ({ ...prev, after: true }))}
        />

        {/* Before image (clipped to left of divider) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ width: `${position}%`, willChange: "width", transform: "translateZ(0)" }}
        >
          <img
            src={beforeSrc}
            alt={beforeAlt}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ width: `${100 / (position / 100)}%`, maxWidth: "none", willChange: "width", transform: "translateZ(0)" }}
            draggable={false}
            loading="lazy"
            decoding="async"
            onLoad={() => setImagesLoaded(prev => ({ ...prev, before: true }))}
          />
        </div>

        {/* Divider line */}
        <div
          className="absolute top-0 bottom-0 w-px bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.4)]"
          style={{ left: `${position}%`, transform: "translateX(-50%)" }}
        >
          {/* Handle */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white shadow-lg flex items-center justify-center"
            style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.25)" }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="text-stone-700">
              <path d="M6 4L2 9L6 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M12 4L16 9L12 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>

        {/* Labels */}
        <div className="absolute bottom-3 left-3 px-2 py-0.5 bg-black/50 backdrop-blur-sm text-white text-[10px] tracking-widest uppercase font-light pointer-events-none">
          Before
        </div>
        <div className="absolute bottom-3 right-3 px-2 py-0.5 bg-black/50 backdrop-blur-sm text-white text-[10px] tracking-widest uppercase font-light pointer-events-none">
          After
        </div>

        {timeframe && (
          <div className="absolute top-3 right-3 px-2 py-0.5 bg-black/50 backdrop-blur-sm text-white text-[10px] tracking-widest uppercase font-light pointer-events-none">
            {timeframe}
          </div>
        )}
      </div>

      {/* Clinical claim */}
      {clinicalClaim && (
        <p className="text-[11px] text-stone-400 leading-relaxed tracking-wide font-light italic px-0.5">
          {clinicalClaim}
        </p>
      )}
    </div>
  );
}
