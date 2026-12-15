import { afterEach, describe, expect, it, vi } from "vitest";
import { notifyOwner } from "./_core/notification";

const original = process.env.RENI_STAGING_MODE;

afterEach(() => {
  if (original === undefined) delete process.env.RENI_STAGING_MODE;
  else process.env.RENI_STAGING_MODE = original;
  vi.restoreAllMocks();
});

describe("staging owner-notification containment", () => {
  it("does not call the provider when staging mode is enabled", async () => {
    process.env.RENI_STAGING_MODE = "true";
    const fetch = vi.spyOn(globalThis, "fetch");
    await expect(notifyOwner({ title: "Staging test", content: "Synthetic checkout only" })).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
