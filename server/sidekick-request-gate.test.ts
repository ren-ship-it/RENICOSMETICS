import { describe, expect, it } from "vitest";
import { SidekickRequestGate } from "../client/src/components/sidekickRequestGate";

describe("contextual Sidekick response freshness", () => {
  it("discards an older response after the selected record changes", () => {
    const gate = new SidekickRequestGate();
    const olderOrderRequest = gate.begin();
    gate.invalidate();
    const currentProductRequest = gate.begin();

    expect(gate.isCurrent(olderOrderRequest)).toBe(false);
    expect(gate.isCurrent(currentProductRequest)).toBe(true);
  });
});
