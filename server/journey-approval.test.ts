import { orderFlags } from "./ai/orderReview";
import { describe, it, expect, vi } from "vitest";
import {
  summariseSessions,
  sessionTimings,
  sessionObservations,
  journeyPatterns,
  validateStory,
  type JourneyRow,
} from "./analytics/journeyAnalysis";
import { journeyEventSchema } from "./analytics/journeyIngest";
import { journeyPath } from "../shared/analytics/journeys";
import {
  proposalSchema,
  reviewDigest,
  signReview,
  verifyReview,
  highRisk,
} from "./ai/proposals";
import { canStaff } from "./staffPermissions";
vi.hoisted(() => {
  process.env.JWT_SECRET = "isolated-test-secret-at-least-32-characters";
});
const time = new Date("2026-09-22T00:00:00Z");
function row(
  id: number,
  kind: string,
  extra: Record<string, unknown> = {},
  changes: Partial<JourneyRow> = {}
): JourneyRow {
  return {
    id,
    visitorId: "visitor-one",
    sessionId: "session-one",
    eventType: `journey_${kind}`,
    path: "/products/:slug",
    productSlug: "core",
    deviceType: "mobile",
    browser: "Chrome",
    createdAt: time,
    metadata: {
      eventKey: `event-${id}`,
      pageKey: "page-one",
      sequence: id,
      clientAt: +time + id * 1000,
      ...extra,
    },
    ...changes,
  };
}
describe("Evidence accuracy and privacy", () => {
  it("accepts canonical product paths and excludes private pages", () => {
    expect(journeyPath("/products/core?email=x")).toBe("/products/:slug");
    expect(journeyPath("/products/:slug")).toBe("/products/:slug");
    for (const p of [
      "/admin",
      "/account",
      "/quiz",
      "/contact",
      "/reset-password",
    ])
      expect(journeyPath(p)).toBeUndefined();
  });
  it("deduplicates events and takes maximum cumulative snapshots", () => {
    const rows = [
      row(1, "page"),
      row(2, "activity", { visibleMs: 20000, scrollPercent: 40 }),
      row(3, "activity", { visibleMs: 40000, scrollPercent: 80 }),
      row(4, "activity", { eventKey: "event-3", visibleMs: 40000 }),
    ];
    const [s] = summariseSessions(rows, new Date(+time + 5000));
    expect(sessionTimings(s)).toHaveLength(1);
    expect(sessionTimings(s)[0].seconds).toBe(40);
    expect(s.foregroundSeconds).toBe(40);
    expect(s.events).toHaveLength(3);
    expect(s.pages[0].scroll).toBe(80);
    expect(s.inactive).toBe(false);
    expect(s.outcome).toContain("recently active");
  });
  it("does not merge two visitors claiming the same session identifier", () => {
    expect(
      summariseSessions(
        [row(1, "page"), row(2, "page", {}, { visitorId: "other" })],
        time
      )
    ).toHaveLength(2);
  });
  it("requires a verified receipt and treats shipping as association", () => {
    const [s] = summariseSessions(
      [
        row(1, "page"),
        row(2, "add_to_cart"),
        row(3, "shipping_shown", { shippingCents: 1000 }),
        row(4, "purchase", { verified: false }),
      ],
      new Date(+time + 3600000)
    );
    expect(s.purchased).toBe(false);
    expect(
      s.signals.find(a => a.id === "shipping_near_end")?.caution
    ).toContain("unknown");
    expect(s.outcome).toBe("Cart inactive (inferred)");
  });
  it("links returns only to the same pseudonymous browser", () => {
    const later = new Date(+time + 7200000);
    const sessions = summariseSessions(
      [
        row(1, "page"),
        row(
          2,
          "purchase",
          { verified: true },
          { sessionId: "session-two", createdAt: later }
        ),
        row(
          3,
          "page",
          {},
          {
            visitorId: "different",
            sessionId: "session-three",
            createdAt: later,
          }
        ),
      ],
      new Date(+later + 3600000)
    );
    expect(
      sessions.find(s => s.startedAt.startsWith("2026-09-22T00"))
        ?.paidOnLaterVisit
    ).toBe(true);
    expect(
      sessions.find(s => s.visitorId === "different")?.paidOnLaterVisit
    ).toBe(false);
  });
  it("does not expose unsupported small group comparisons", () => {
    const s = summariseSessions([row(1, "page")], time);
    const p = journeyPatterns(s);
    expect(p.devices).toHaveLength(0);
    expect(p.videoComparison).toBeNull();
    expect(p.shippingNearInactivity.percent).toBeNull();
  });
  it("preserves the end of a long session in bounded observations", () => {
    const [s] = summariseSessions(
      Array.from({ length: 220 }, (_, i) => row(i + 1, "click")),
      new Date(+time + 3600000)
    );
    const observations = sessionObservations(s);
    expect(observations).toHaveLength(200);
    expect(observations.at(-1)?.id).toBe("e220");
  });
  it("rejects invented evidence references", () => {
    expect(() =>
      validateStory(
        JSON.stringify({
          interpretation: "Maybe",
          hypotheses: [
            {
              title: "Test",
              evidenceIds: ["invented"],
              explanation: "Unknown",
              test: "Measure",
              metric: "Conversion",
              confidence: "low",
            },
          ],
          unknowns: [],
        }),
        ["e1"]
      )
    ).toThrow("Unsupported");
  });
  it("drops unknown fields and rejects client purchases", () => {
    const e = {
      eventKey: "event-key",
      pageKey: "page-key",
      sessionId: "session-id",
      kind: "page",
      path: "/shop",
      clientAt: +time,
      sequence: 1,
      elapsedMs: 1,
      email: "private@example.test",
      fieldValue: "secret",
    };
    const parsed = journeyEventSchema.parse(e);
    expect(JSON.stringify(parsed)).not.toContain("secret");
    expect(parsed).not.toHaveProperty("email");
    expect(() =>
      journeyEventSchema.parse({ ...e, kind: "purchase" })
    ).toThrow();
  });
});
describe("Exact approval constraints", () => {
  it("binds approval to actor, selected batch and before/after values", async () => {
    process.env.JWT_SECRET ||= "isolated-test-secret-at-least-32-characters";
    const digest = reviewDigest({ before: 10, after: 20 });
    const token = await signReview("1", [4, 5], digest);
    await expect(
      verifyReview(token, "1", [4, 5], digest)
    ).resolves.toBeUndefined();
    for (const args of [
      ["2", [4, 5], digest],
      ["1", [4], digest],
      ["1", [4, 5], reviewDigest({ before: 11, after: 20 })],
    ] as const)
      await expect(
        verifyReview(token, args[0], [...args[1]], args[2])
      ).rejects.toThrow("Approval");
  });
  it("expires approval tokens", async () => {
    vi.useFakeTimers();
    try {
      const token = await signReview("1", [1], "digest");
      vi.advanceTimersByTime(11 * 60 * 1000);
      await expect(verifyReview(token, "1", [1], "digest")).rejects.toThrow(
        "expired"
      );
    } finally {
      vi.useRealTimers();
    }
  });
  it("rejects unsupported operations and unknown fields", () => {
    for (const p of [
      { type: "refund", amount: 50 },
      {
        type: "product_update",
        slug: "core",
        summary: "Change",
        fields: { stockQty: 100 },
      },
      {
        type: "product_update",
        slug: "core",
        summary: "Change",
        fields: { description: "<script>bad</script>" },
      },
    ])
      expect(() => proposalSchema.parse(p)).toThrow();
  });
  it("requires extra confirmation for price, availability and publishing", () => {
    expect(
      highRisk(
        proposalSchema.parse({
          type: "product_update",
          slug: "core",
          summary: "Price",
          fields: { price: 100 },
        })
      )
    ).toBe(true);
    expect(
      highRisk(
        proposalSchema.parse({
          type: "journal_upsert",
          slug: "draft",
          summary: "Draft",
          title: "Draft",
        })
      )
    ).toBe(false);
  });
  it("restricts execution to owners", () => {
    expect(canStaff({ staffRole: "owner" } as any, "approve_ai_changes")).toBe(
      true
    );
    expect(
      canStaff({ staffRole: "operations_manager" } as any, "approve_ai_changes")
    ).toBe(false);
  });
});

describe("Read-only order heuristics", () => {
  const base = {
    id: 1,
    orderNumber: "TEST-1",
    status: "processing",
    paymentStatus: "paid",
    total: "600",
    currency: "AUD",
    customerEmail: "private@example.test",
    shippingAddress: {
      address: "1 Test",
      suburb: "Test",
      state: "VIC",
      postcode: "3000",
    },
    trackingNumber: null,
    createdAt: new Date("2026-09-01"),
  };
  it("flags aged and high-value open orders without exposing contact data", () => {
    const rows = orderFlags([base as any], +new Date("2026-09-10"));
    expect(rows[0].flags).toContain("High-value open order (AUD 500+)");
    expect(JSON.stringify(rows)).not.toContain("private@example.test");
    expect(JSON.stringify(rows)).not.toContain("1 Test");
    expect(base.status).toBe("processing");
  });
  it("does not describe fulfilled orders as delayed and labels duplicates as possible", () => {
    const rows = orderFlags(
      [
        { ...base, status: "delivered" },
        { ...base, id: 2, orderNumber: "TEST-2", status: "delivered" },
      ] as any,
      +new Date("2026-09-10")
    );
    expect(rows[0].flags).toHaveLength(1);
    expect(rows[0].flags[0]).toContain("Possible repeat");
  });
  it("only checks basic missing fields without inventing address validity", () => {
    const rows = orderFlags(
      [{ ...base, total: "100", shippingAddress: { postcode: "300" } }] as any,
      +new Date("2026-09-01")
    );
    expect(rows[0].flags).toContain("Required delivery field missing");
    expect(rows[0].flags.some(f => f.includes("verify country"))).toBe(true);
  });
});
