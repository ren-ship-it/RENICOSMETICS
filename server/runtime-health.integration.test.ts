import { describe, expect, it } from "vitest";

const runtimeOrigin = process.env.RENI_RUNTIME_HEALTH_ORIGIN;

describe.skipIf(!runtimeOrigin)("custom runtime secret health check", () => {
  it("serves the non-sensitive health endpoint without disclosing configuration", async () => {
    const response = await fetch(`${runtimeOrigin}/api/health`);
    expect(response.status).toBe(200);

    const payload = (await response.json()) as Record<string, unknown>;
    expect(payload.status).toBe("ok");
    expect(payload).not.toHaveProperty("sessionSecret");
    expect(payload).not.toHaveProperty("stripeSecretKey");
  });
});

export {};
