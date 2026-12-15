/**
 * Tests for the review prompt email template and heartbeat job registration.
 *
 * Verifies:
 *  - reviewPromptEmail() generates well-formed HTML and plain-text output
 *  - The review_prompt_emails job is registered in the heartbeat health check
 */
import { describe, it, expect } from "vitest";
import { reviewPromptEmail } from "./email/templates";

describe("reviewPromptEmail template", () => {
  const base = {
    customerName: "Alex",
    productName: "NEUROVECTRIX Core",
    orderNumber: "RC-00042",
    reviewUrl: "https://renicosmetics.com/products/neurovectrix-core#reviews",
  };

  it("generates a subject line containing the product name", () => {
    const { subject } = reviewPromptEmail(base);
    expect(subject).toContain(base.productName);
  });

  it("includes the customer name in the HTML body", () => {
    const { html } = reviewPromptEmail(base);
    expect(html).toContain(base.customerName);
  });

  it("includes the review URL in the HTML body", () => {
    const { html } = reviewPromptEmail(base);
    expect(html).toContain(base.reviewUrl);
  });

  it("includes the order number in the HTML body", () => {
    const { html } = reviewPromptEmail(base);
    expect(html).toContain(base.orderNumber);
  });

  it("generates a non-empty plain-text fallback", () => {
    const { text } = reviewPromptEmail(base);
    expect(text.length).toBeGreaterThan(20);
    expect(text).toContain(base.reviewUrl);
  });

  it("handles missing customerName gracefully", () => {
    const { html, text } = reviewPromptEmail({ ...base, customerName: undefined });
    // Should not contain a stray comma-space before a name
    expect(html).not.toMatch(/, undefined/);
    expect(text).not.toMatch(/, undefined/);
  });

  it("contains no em dashes or en dashes", () => {
    const { html, text, subject } = reviewPromptEmail(base);
    const combined = html + text + subject;
    expect(combined).not.toMatch(/\u2014|\u2013/);
  });
});

describe("heartbeat job registration", () => {
  it("review_prompt_emails is listed in the health check jobs array", async () => {
    // Import the module to verify the job is registered without starting a server.
    // We check the source rather than spinning up Express to keep the test fast.
    const fs = await import("fs");
    const src = fs.readFileSync(new URL("./heartbeat.ts", import.meta.url), "utf8");
    expect(src).toContain("\"review_prompt_emails\"");
    expect(src).toContain("runReviewPromptEmails");
  });
});
