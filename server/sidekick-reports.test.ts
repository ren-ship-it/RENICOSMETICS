import { describe, it, expect } from "vitest";
import {
  summariseBusinessReport,
  type ReportEvent,
} from "./analytics/businessReport";
import {
  businessEvidence,
  validateInterpretation,
  redactObviousIdentifiers,
} from "./ai/sidekickReports";
import { safeMetadata } from "../shared/analytics/safeDimensions";
import { ANALYTICS_MODULES } from "../shared/analytics/registry";
import { appRouter } from "./routers";
const now = new Date("2026-09-22T12:00:00Z");
const event = (
  id: number,
  sessionId: string,
  metadata: unknown
): ReportEvent => ({
  id,
  sessionId,
  createdAt: new Date(+now - 60000 + id),
  eventType: "shopping_feedback",
  productSlug: null,
  metadata,
});
const interpretation = {
  headline: "Review the shopping experience",
  summary: "Use the evidence to choose a small test.",
  suggestions: [
    {
      title: "Test clearer delivery information",
      evidenceIds: ["orders"],
      meaning: "A possible opportunity, not proof.",
      nextStep: "Compare a revised page against the current page.",
      measureSuccess: "Compare measured checkout progression.",
      confidence: "limited",
      priority: "medium",
    },
  ],
  unknowns: ["Acquisition spend is unavailable."],
};
describe("private Sidekick evidence and reports", () => {
  it("counts only the latest valid feedback choice per session and suppresses small categories", () => {
    const events = [
      event(1, "one", { feedbackReason: "delivery_details" }),
      event(2, "one", {
        feedbackReason: "price_value",
        offerInterest: "travel_sizes",
      }),
      event(3, "two", { feedbackReason: "delivery_details" }),
      event(4, "anon", { feedbackReason: "price_value" }),
      event(5, "three", { feedbackReason: "customer@example.test" }),
    ];
    const report = summariseBusinessReport(7, now, [], events, []);
    expect(
      report.feedback.find(f => f.reason === "price_value")?.sessions
    ).toBe(1);
    expect(
      report.feedback.find(f => f.reason === "delivery_details")?.sessions
    ).toBe(1);
    expect(
      report.offerInterests.find(o => o.interest === "travel_sizes")?.sessions
    ).toBe(1);
    expect(
      businessEvidence(report).some(e => e.id === "feedback_delivery_details")
    ).toBe(false);
  });
  it("allows sufficiently sized fixed-choice groups while excluding raw input and customer fields", () => {
    const report = summariseBusinessReport(
      7,
      now,
      [],
      Array.from({ length: 5 }, (_, i) =>
        event(i, `session-${i}`, {
          feedbackReason: "product_information",
          offerInterest: "travel_sizes",
          email: "victim@example.test",
          health: "private diagnosis",
        })
      ),
      []
    );
    const facts = businessEvidence({
      ...report,
      customerEmail: "victim@example.test",
    } as any);
    expect(
      facts.find(f => f.id === "feedback_product_information")?.value
    ).toBe("5 sessions");
    expect(facts.find(f => f.id === "offer_travel_sizes")?.value).toBe(
      "5 sessions"
    );
    expect(JSON.stringify(facts)).not.toMatch(/victim|diagnosis|session-0/);
  });
  it("does not pass low-count product or channel activity or arbitrary product names to AI", () => {
    const report = summariseBusinessReport(
      7,
      now,
      [],
      [],
      [
        {
          slug: "core",
          name: "Private person@example.test",
          units: 1,
          views: 1,
          stockQty: 3,
          waiters: 1,
        } as any,
      ]
    );
    expect(
      businessEvidence(report).some(e => e.id.startsWith("product_"))
    ).toBe(false);
    expect(JSON.stringify(businessEvidence(report))).not.toContain(
      "person@example"
    );
  });
  it("requires bounded structured output with valid evidence references", () => {
    const facts = [
      { id: "orders", label: "Paid orders", value: "20", limitation: "" },
    ];
    expect(
      validateInterpretation(JSON.stringify(interpretation), facts).suggestions
    ).toHaveLength(1);
    expect(() =>
      validateInterpretation(
        JSON.stringify({
          ...interpretation,
          suggestions: [
            {
              ...interpretation.suggestions[0],
              evidenceIds: ["invented_profit"],
            },
          ],
        }),
        facts
      )
    ).toThrow();
    expect(() => validateInterpretation("not JSON", facts)).toThrow();
    expect(() =>
      validateInterpretation(
        JSON.stringify({ ...interpretation, suggestions: [] }),
        facts
      )
    ).toThrow();
  });
  it("strips invalid free-text feedback and obvious prompt identifiers", () => {
    expect(
      safeMetadata({
        feedbackReason: "diagnosis",
        offerInterest: "private@example.test",
      })
    ).toEqual({ channel: "unknown" });
    expect(
      redactObviousIdentifiers("Email me@test.com or +61 400 123 456")
    ).not.toMatch(/me@test|400/);
  });
  it("registers each newly collected event once with analytics consent", () => {
    for (const type of [
      "shopping_feedback",
      "recommendation_view",
      "recommendation_click",
      "remove_from_cart",
    ]) {
      const modules = ANALYTICS_MODULES.filter(m =>
        m.eventTypes.includes(type)
      );
      expect(modules).toHaveLength(1);
      expect(modules[0].consent).toBe("analytics");
    }
  });
  it("rejects public, customer and unprivileged staff report and chat requests", async () => {
    for (const user of [
      null,
      { id: 1, role: "user" },
      { id: 1, role: "admin", staffRole: "content_editor" },
      { id: 1, role: "admin", staffRole: "customer_care" },
    ]) {
      const caller = appRouter.createCaller({
        req: { headers: {} },
        res: {},
        user,
        customer: { id: 8 },
      } as any);
      await expect(caller.copilot.briefing({ days: 7 })).rejects.toThrow();
      await expect(caller.copilot.generateBrief({ days: 7 })).rejects.toThrow();
      await expect(
        caller.copilot.ask({
          mode: "intelligence",
          message: "Show revenue",
          windowDays: 7,
        })
      ).rejects.toThrow();
      await expect(
        caller.contextualSidekick.request({
          surface: "overview",
          preset: "explain_priority",
        })
      ).rejects.toThrow();
    }
  });
});
