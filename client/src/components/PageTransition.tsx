/**
 * PageTransition — route-aware fade-in using Reni motion tokens.
 * Respects prefers-reduced-motion via CSS variable --dur-base.
 */

import { ReactNode, useEffect, useState } from "react";
import { useLocation } from "wouter";

interface Props {
  children: ReactNode;
  className?: string;
}

export default function PageTransition({ children, className }: Props) {
  const [location] = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
    const t1 = setTimeout(() => setVisible(true), 60);
    return () => clearTimeout(t1);
  }, [location]);

  // Admin uses fixed navigation; keep it outside any transition wrapper.
  if (location === "/admin" || location.startsWith("/admin/")) return <>{children}</>;

  // Opacity only. A transform (even translateY(0)) makes this wrapper the
  // containing block for every position:fixed descendant, which anchored the
  // phone sticky Add to Cart bar and the mobile menu to the document instead
  // of the screen (Round 4, R4-3). The page subtree is keyed by location so a
  // new route (or product) mounts fresh immediately, instead of being mounted
  // once and then remounted 60 ms later.
  return (
    <div
      key={location}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transition: "opacity var(--dur-slow, 480ms) var(--ease-reni-out, cubic-bezier(0,0,0.2,1))",
      }}
    >
      {children}
    </div>
  );
}
