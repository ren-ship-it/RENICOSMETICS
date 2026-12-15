import { observeJourney } from "@/lib/journey";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { analytics } from "@/lib/track";
import { CONSENT_EVENT, getConsent } from "@/lib/consent";
import { safePath } from "@shared/analytics/safeDimensions";
/** Mounted only in the storefront. Account, admin, reset and verification pages are excluded. */
export default function StorefrontAnalytics() {
  const [location] = useLocation();
  useEffect(()=>{let stop=observeJourney(location);const renew=()=>{stop();stop=observeJourney(location)};window.addEventListener(CONSENT_EVENT,renew);return()=>{stop();window.removeEventListener(CONSENT_EVENT,renew)}},[location]);
  useEffect(() => {
    const record = () => {
      if (getConsent().analytics && safePath(location))
        analytics.pageView(location);
    };
    record();
    window.addEventListener(CONSENT_EVENT, record);
    return () => window.removeEventListener(CONSENT_EVENT, record);
  }, [location]);
  return null;
}
