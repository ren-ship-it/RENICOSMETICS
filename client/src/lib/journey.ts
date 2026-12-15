import { getConsent, consentReady, CONSENT_EVENT } from "./consent";
import { getSessionId, getVisitorId } from "./visitor";
import { trpcVanilla } from "./trpcVanilla";
import { channel } from "./track";
import {
  JOURNEY_SLOTS,
  journeyPath,
  productAt,
  type JourneyKind,
  type JourneySlot,
} from "@shared/analytics/journeys";
export const JOURNEY_SIGNAL = "reni:journey-signal";
export function journeySignal(
  kind: JourneyKind,
  slot: JourneySlot,
  detail: Record<string, number | string> = {}
) {
  if (typeof window !== "undefined" && getConsent().journeys)
    window.dispatchEvent(
      new CustomEvent(JOURNEY_SIGNAL, { detail: { kind, slot, ...detail } })
    );
}
/** Each route gets a new page instance. No DOM text, typed values, selectors or pointer coordinates leave the page. */
export function observeJourney(path: string) {
  if (!getConsent().journeys || !journeyPath(path)) return () => {};
  let session = getSessionId(),
    pageKey = crypto.randomUUID(),
    start = performance.now(),
    sequence = 0,
    lastInput = Date.now(),
    lastTick = performance.now(),
    visibleMs = 0,
    maxScroll = 0,
    reversals = 0,
    lastY = scrollY,
    lastDirection = 0,
    dropped = 0,
    closed = false;
  let queue: any[] = [],
    sending = false;
  const visitor = getVisitorId();
  if (visitor === "anon") return () => {};
  const entryChannel = channel();
  const campaign = new URLSearchParams(location.search).get("utm_campaign");
  const approvedCampaign = ["c_core", "c_sun", "c_protocol"].includes(
    campaign ?? ""
  )
    ? campaign
    : undefined;
  const emit = (
    kind: JourneyKind,
    slot: JourneySlot = "page",
    extra: Record<string, unknown> = {}
  ) => {
    if (closed || !getConsent().journeys) return;
    if (queue.length >= 120) {
      dropped++;
      return;
    }
    queue.push({
      eventKey: crypto.randomUUID(),
      pageKey,
      sessionId: session,
      kind,
      slot,
      path: journeyPath(path),
      productSlug: productAt(path),
      clientAt: Date.now(),
      elapsedMs: Math.round(performance.now() - start),
      sequence: sequence++,
      channel: entryChannel,
      campaign: approvedCampaign,
      dropped,
      ...extra,
    });
    if (queue.length >= 20) void flush(false);
  };
  const flush = async (ending: boolean) => {
    if (!getConsent().journeys) {
      queue = [];
      return;
    }
    if ((sending && !ending) || !queue.length) return;
    const batch = queue.splice(0, 30),
      body = { visitorId: visitor, events: batch };
    if (ending) {
      void fetch("/api/trpc/analytics.recordJourney", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        keepalive: true,
        body: JSON.stringify({ json: body }),
      }).catch(() => {});
      if (queue.length) void flush(true);
      return;
    }
    sending = true;
    try {
      await consentReady();
      if (getConsent().journeys) {
        const r = await trpcVanilla.analytics.recordJourney.mutate(body);
        if (!r.accepted) dropped += batch.length - r.stored;
      }
    } catch {
      dropped += batch.length;
    } finally {
      sending = false;
    }
  };
  const activity = () => {
    const t = performance.now();
    if (
      document.visibilityState === "visible" &&
      Date.now() - lastInput < 60000
    )
      visibleMs += Math.min(t - lastTick, 2000);
    lastTick = t;
  };
  const interact = () => {
    const next = getSessionId();
    if (next !== session) {
      void flush(true);
      session = next;
      pageKey = crypto.randomUUID();
      start = performance.now();
      sequence = 0;
      visibleMs = 0;
      maxScroll = 0;
      reversals = 0;
      lastTick = performance.now();
      lastY = scrollY;
      lastDirection = 0;
      for (const value of Array.from(sections.values())) {
        value.ms = 0;
        value.entries = value.visible ? 1 : 0;
        value.shipping = null;
      }
      formStarted.clear();
      emit("page");
    }
    lastInput = Date.now();
  };
  const slotFor = (target: EventTarget | null) => {
    if (
      !(target instanceof Element) ||
      target.closest(
        '[data-journey-private],input,textarea,[contenteditable="true"]'
      )
    )
      return null;
    const el = target.closest<HTMLElement>("[data-journey]");
    const slot = el?.dataset.journey as JourneySlot;
    return el && JOURNEY_SLOTS.includes(slot) ? { el, slot } : null;
  };
  let clickElement: Element | null = null,
    clicks: number[] = [];
  const click = (e: MouseEvent) => {
    interact();
    const found = slotFor(e.target);
    if (!found) return;
    const { el, slot } = found;
    const now = Date.now();
    clicks = el === clickElement ? clicks.filter(t => now - t < 2000) : [];
    clickElement = el;
    clicks.push(now);
    const interactive = (e.target as Element).closest(
      'button,a,summary,[role="button"],select'
    );
    emit(interactive ? "click" : "noninteractive_click", slot);
    if (clicks.length === 3) {
      emit("repeat_click", slot);
      clicks = [];
    }
    if (interactive?.hasAttribute("aria-expanded"))
      setTimeout(
        () =>
          emit(
            interactive.getAttribute("aria-expanded") === "true"
              ? "expand"
              : "collapse",
            slot
          ),
        0
      );
  };
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  const hover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const found = slotFor(e.target);
    if (!found) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => emit("hover", found.slot), 800);
  };
  const leave = () => clearTimeout(hoverTimer);
  const scroll = () => {
    interact();
    const y = scrollY,
      delta = y - lastY;
    if (Math.abs(delta) > 80) {
      const direction = Math.sign(delta);
      if (lastDirection && direction !== lastDirection) reversals++;
      lastDirection = direction;
      lastY = y;
    }
    const height = document.documentElement.scrollHeight - innerHeight;
    maxScroll = Math.max(
      maxScroll,
      height > 0 ? Math.min(100, Math.round((y / height) * 100)) : 100
    );
  };
  const toggle = (e: Event) => {
    const f = slotFor(e.target);
    if (f && e.target instanceof HTMLDetailsElement)
      emit(e.target.open ? "expand" : "collapse", f.slot);
  };
  const signal = (e: Event) => {
    interact();
    const d = (e as CustomEvent).detail;
    emit(d.kind, d.slot, {
      ...(typeof d.resultCount === "number"
        ? { resultCount: d.resultCount }
        : {}),
      ...(typeof d.shippingCents === "number"
        ? { shippingCents: d.shippingCents }
        : {}),
      ...(typeof d.quantity === "number" ? { quantity: d.quantity } : {}),
      ...(typeof d.productSlug === "string" &&
      /^[a-z0-9-]{1,128}$/.test(d.productSlug)
        ? { productSlug: d.productSlug }
        : {}),
    });
  };
  const formStarted = new Set<string>();
  const focus = (e: FocusEvent) => {
    interact();
    const form = (e.target as Element)?.closest?.("form[data-journey]");
    const slot = form?.getAttribute("data-journey") as JourneySlot;
    if (slot && JOURNEY_SLOTS.includes(slot) && !formStarted.has(slot)) {
      formStarted.add(slot);
      emit("form_start", slot);
    }
  };
  const invalid = (e: Event) => {
    const form = (e.target as Element)?.closest?.("form[data-journey]");
    const slot = form?.getAttribute("data-journey") as JourneySlot;
    if (slot && JOURNEY_SLOTS.includes(slot)) emit("validation_error", slot);
  };
  const sections = new Map<
    Element,
    {
      slot: JourneySlot;
      ms: number;
      visible: boolean;
      entries: number;
      shipping: number | null;
    }
  >();
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        const v = sections.get(entry.target);
        if (v) {
          const visible =
            entry.isIntersecting && entry.intersectionRatio >= 0.25;
          if (visible && !v.visible) v.entries++;
          v.visible = visible;
          const fee = entry.target.getAttribute("data-journey-shipping");
          if (visible && fee !== null && Number(fee) !== v.shipping) {
            v.shipping = Number(fee);
            emit("shipping_shown", "shipping", { shippingCents: v.shipping });
          }
        }
      }
    },
    { threshold: [0, 0.25] }
  );
  const discover = () => {
    for (const el of Array.from(
      document.querySelectorAll("[data-journey-section]")
    )) {
      const slot = el.getAttribute("data-journey-section") as JourneySlot;
      if (!sections.has(el) && JOURNEY_SLOTS.includes(slot)) {
        sections.set(el, {
          slot,
          ms: 0,
          visible: false,
          entries: 0,
          shipping: null,
        });
        observer.observe(el);
      } else {
        const state = sections.get(el),
          fee = el.getAttribute("data-journey-shipping");
        if (state?.visible && fee !== null && Number(fee) !== state.shipping) {
          state.shipping = Number(fee);
          emit("shipping_shown", "shipping", { shippingCents: state.shipping });
        }
      }
    }
  };
  discover();
  const mutations = new MutationObserver(discover);
  mutations.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-journey-shipping"],
  });
  const tick = setInterval(() => {
    activity();
    if (
      document.visibilityState === "visible" &&
      Date.now() - lastInput < 60000
    )
      for (const value of Array.from(sections.values()))
        if (value.visible) value.ms += 1000;
  }, 1000);
  const snapshot = () => {
    emit("activity", "page", {
      visibleMs: Math.round(visibleMs),
      scrollPercent: maxScroll,
      reversals,
    });
    for (const value of Array.from(sections.values()))
      if (value.ms >= 1000)
        emit("section", value.slot, {
          visibleMs: Math.round(value.ms),
          sectionEntries: value.entries,
        });
  };
  const interval = setInterval(() => {
    if (
      document.visibilityState === "visible" &&
      Date.now() - lastInput < 60000
    )
      snapshot();
    void flush(false);
  }, 20000);
  const hidden = () => {
    if (document.visibilityState === "hidden") {
      activity();
      snapshot();
      emit("visibility_end");
      void flush(true);
    } else {
      lastTick = performance.now();
      lastInput = Date.now();
    }
  };
  const pagehide = () => {
    snapshot();
    emit("visibility_end");
    void flush(true);
  };
  const error = () => emit("runtime_error");
  const video = (e: Event) => {
    const f = slotFor(e.target);
    if (f) emit(e.type === "ended" ? "video_complete" : "video_play", f.slot);
  };
  emit("page");
  void flush(false);
  document.addEventListener("click", click, true);
  document.addEventListener("pointerover", hover, true);
  document.addEventListener("pointerout", leave, true);
  document.addEventListener("toggle", toggle, true);
  document.addEventListener("focusin", focus, true);
  document.addEventListener("invalid", invalid, true);
  document.addEventListener("keydown", interact);
  document.addEventListener("visibilitychange", hidden);
  document.addEventListener("play", video, true);
  document.addEventListener("ended", video, true);
  window.addEventListener("scroll", scroll, { passive: true });
  window.addEventListener("pagehide", pagehide);
  window.addEventListener("error", error);
  window.addEventListener(JOURNEY_SIGNAL, signal);
  return () => {
    if (getConsent().journeys) {
      snapshot();
      void flush(true);
    } else queue = [];
    closed = true;
    clearInterval(tick);
    clearInterval(interval);
    clearTimeout(hoverTimer);
    observer.disconnect();
    mutations.disconnect();
    document.removeEventListener("click", click, true);
    document.removeEventListener("pointerover", hover, true);
    document.removeEventListener("pointerout", leave, true);
    document.removeEventListener("toggle", toggle, true);
    document.removeEventListener("focusin", focus, true);
    document.removeEventListener("invalid", invalid, true);
    document.removeEventListener("keydown", interact);
    document.removeEventListener("visibilitychange", hidden);
    document.removeEventListener("play", video, true);
    document.removeEventListener("ended", video, true);
    window.removeEventListener("scroll", scroll);
    window.removeEventListener("pagehide", pagehide);
    window.removeEventListener("error", error);
    window.removeEventListener(JOURNEY_SIGNAL, signal);
  };
}

export async function confirmJourneyPurchase(stripeSessionId: string) {
  if (!getConsent().journeys) return;
  await consentReady();
  if (getConsent().journeys)
    await trpcVanilla.analytics.confirmJourneyPurchase
      .mutate({
        visitorId: getVisitorId(),
        sessionId: getSessionId(),
        stripeSessionId,
      })
      .catch(() => {});
}
