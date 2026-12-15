import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "./email";

const saved = {
  staging: process.env.RENI_STAGING_MODE,
  enabled: process.env.RENI_STAGING_TEST_EMAIL_DELIVERY,
  allowlist: process.env.RENI_STAGING_EMAIL_ALLOWLIST,
};

afterEach(() => {
  for (const [key, value] of Object.entries({
    RENI_STAGING_MODE: saved.staging,
    RENI_STAGING_TEST_EMAIL_DELIVERY: saved.enabled,
    RENI_STAGING_EMAIL_ALLOWLIST: saved.allowlist,
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.restoreAllMocks();
});

describe("staging transactional email containment", () => {
  it("returns false before any provider request for a non-allowlisted staging recipient", async () => {
    process.env.RENI_STAGING_MODE = "true";
    process.env.RENI_STAGING_TEST_EMAIL_DELIVERY = "true";
    process.env.RENI_STAGING_EMAIL_ALLOWLIST = "ren@theskinsciencecompany.com.au";
    const fetch = vi.spyOn(globalThis, "fetch");

    await expect(sendEmail({
      to: "other@example.test",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    })).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("still blocks the allowlisted recipient until staging delivery is explicitly enabled", async () => {
    process.env.RENI_STAGING_MODE = "true";
    delete process.env.RENI_STAGING_TEST_EMAIL_DELIVERY;
    process.env.RENI_STAGING_EMAIL_ALLOWLIST = "ren@theskinsciencecompany.com.au";
    const fetch = vi.spyOn(globalThis, "fetch");

    await expect(sendEmail({
      to: "ren@theskinsciencecompany.com.au",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    })).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
