import { useEffect } from "react";

/** Keeps reset-page URLs out of client-side metadata and referrer headers. */
export function usePrivateResetPage() {
  useEffect(() => {
    let meta = document.querySelector('meta[name="referrer"]') as HTMLMetaElement | null;
    const created = !meta;
    const prior = meta?.getAttribute("content") ?? null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "referrer");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "no-referrer");
    return () => {
      if (created) meta?.remove();
      else if (prior === null) meta?.removeAttribute("content");
      else meta?.setAttribute("content", prior);
    };
  }, []);
}
