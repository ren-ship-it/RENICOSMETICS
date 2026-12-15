import { describe, expect, it } from "vitest";
import { SidekickRequestGate } from "./sidekickRequestGate";

describe("SidekickRequestGate", () => {
  it("rejects a late result after the selected record changes", () => {
    const gate = new SidekickRequestGate();
    const orderRequest = gate.begin();
    gate.invalidate(); // Shopper record changed before the provider returned.
    const productRequest = gate.begin();

    expect(gate.isCurrent(orderRequest)).toBe(false);
    expect(gate.isCurrent(productRequest)).toBe(true);
  });
});
