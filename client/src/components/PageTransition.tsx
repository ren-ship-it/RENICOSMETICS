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
  const [key, setKey] = useState(location);

  useEffect(() => {
    setVisible(false);
    const t1 = setTimeout(() => {
      setKey(location);
      setVisible(true);
    }, 60);
    return () => clearTimeout(t1);
  }, [location]);

  useEffect(() => {
    setVisible(true);
  }, []);

  // Admin uses fixed navigation; a transformed ancestor would anchor it to the page instead of the viewport.
  if (location === "/admin" || location.startsWith("/admin/")) return <>{children}</>;

  return (
    <div
      key={key}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(8px)",
        transition: "opacity var(--dur-slow, 480ms) var(--ease-reni-out, cubic-bezier(0,0,0.2,1)), transform var(--dur-slow, 480ms) var(--ease-reni-out, cubic-bezier(0,0,0.2,1))",
      }}
    >
      {children}
    </div>
  );
}
