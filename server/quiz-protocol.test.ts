import { describe, it, expect } from "vitest";
import { quizProtocolEmail } from "./email/templates";

describe("quizProtocolEmail template", () => {
  const sampleProducts = [
    {
      name: "NEUROVECTRIX Core",
      slug: "neurovectrix-core",
      reason: "Addresses expression lines at the neuromuscular level.",
    },
    {
      name: "DERMASHIELD",
      slug: "dermashield",
      reason: "The protocol's final layer. Barrier renewal for all skin types.",
    },
  ];

  it("generates subject 'Your Reni Protocol'", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.subject).toBe("Your Reni Protocol");
  });

  it("includes each product name in the HTML", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.html).toContain("NEUROVECTRIX Core");
    expect(result.html).toContain("DERMASHIELD");
  });

  it("includes correct product links using the provided origin", () => {
    const result = quizProtocolEmail({
      products: sampleProducts,
      origin: "https://renicosmetics.com",
    });
    expect(result.html).toContain("https://renicosmetics.com/products/neurovectrix-core");
    expect(result.html).toContain("https://renicosmetics.com/products/dermashield");
  });

  it("falls back to renicosmetics.com when no origin is provided", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.html).toContain("https://renicosmetics.com/products/neurovectrix-core");
  });

  it("includes step numbers in the HTML", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.html).toContain("Step 1");
    expect(result.html).toContain("Step 2");
  });

  it("includes product reasons in the HTML", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.html).toContain("Addresses expression lines at the neuromuscular level.");
  });

  it("includes all product names in the plain text", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.text).toContain("NEUROVECTRIX Core");
    expect(result.text).toContain("DERMASHIELD");
  });

  it("does not contain em dashes in subject, html, or text", () => {
    const result = quizProtocolEmail({ products: sampleProducts });
    expect(result.subject).not.toMatch(/\u2014|\u2013/);
    expect(result.html).not.toMatch(/\u2014|\u2013/);
    expect(result.text).not.toMatch(/\u2014|\u2013/);
  });
});
