/**
 * useRecentlyViewed
 *
 * Persists the last 10 viewed product slugs to localStorage.
 * Exposes the list so components can render a "Recently Viewed" rail.
 * Call `track(slug)` on every product page mount.
 */
import { useState, useCallback, useEffect } from "react";

import { getConsent, CONSENT_EVENT } from "@/lib/consent";

const KEY = "reni_recently_viewed";
const MAX = 10;

export function useRecentlyViewed() {
  const [slugs, setSlugs] = useState<string[]>(() => {
    if (!getConsent().personalisation) return [];
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(()=>{const changed=()=>{if(!getConsent().personalisation){setSlugs([]);try{localStorage.removeItem(KEY);}catch{}}};changed();window.addEventListener(CONSENT_EVENT,changed);return()=>window.removeEventListener(CONSENT_EVENT,changed);},[]);

  const track = useCallback((slug: string) => {
    if (!getConsent().personalisation) return;
    setSlugs(prev => {
      const next = [slug, ...prev.filter(s => s !== slug)].slice(0, MAX);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* quota */ }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setSlugs([]);
    try { localStorage.removeItem(KEY); } catch { /* noop */ }
  }, []);

  return { slugs, track, clear };
}
