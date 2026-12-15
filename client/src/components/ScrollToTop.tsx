import { useEffect } from "react";
import { useLocation } from "wouter";

/**
 * ScrollToTop — fires window.scrollTo(0, 0) on every route change.
 * Place this once inside the Router tree so it covers all navigation.
 */
export default function ScrollToTop() {
  const [location] = useLocation();

  useEffect(() => {
    // Skip anchor-link navigation (e.g. /ingredients#argireline)
    if (!window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [location]);

  return null;
}
