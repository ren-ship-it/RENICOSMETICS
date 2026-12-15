import { describe, expect, it } from "vitest";
import { matchesSessionFilter, SESSION_LIST_LIMIT } from "./analytics/journeyAnalysis";

const mk = (over: Partial<{ intent: string; inactive: boolean; purchased: boolean; signals: unknown[] }> = {}) =>
  ({ intent: "low", inactive: false, purchased: false, signals: [], ...over });

describe("session filters apply to every session, not a capped list", () => {
  it("each filter selects the documented sessions", () => {
    expect(matchesSessionFilter(mk(), "all")).toBe(true);
    expect(matchesSessionFilter(mk({ intent: "high", inactive: true }), "priority")).toBe(true);
    expect(matchesSessionFilter(mk({ intent: "high", inactive: true, purchased: true }), "priority")).toBe(false);
    expect(matchesSessionFilter(mk({ signals: ["x"] }), "friction")).toBe(true);
    expect(matchesSessionFilter(mk(), "friction")).toBe(false);
    expect(matchesSessionFilter(mk({ purchased: true }), "paid")).toBe(true);
    expect(matchesSessionFilter(mk(), "paid")).toBe(false);
  });
  it("a paid session beyond the first list-limit rows is still found by the filter", () => {
    const sessions = [
      ...Array.from({ length: SESSION_LIST_LIMIT + 50 }, () => mk({ signals: ["f"] })),
      mk({ purchased: true }), // would have been dropped by a pre-filter cap
    ];
    const matched = sessions.filter(s => matchesSessionFilter(s, "paid"));
    expect(matched).toHaveLength(1);
  });
});
