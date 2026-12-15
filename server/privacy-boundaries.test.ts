import { describe, it, expect, vi, beforeEach } from "vitest";
vi.hoisted(() => {
  process.env.JWT_SECRET = "local-test-only-analytics-32-character-key";
});
import {
  signConsent,
  verifyConsentCookie,
  CONSENT_COOKIE,
} from "./analytics/consentGate";
import { signAdminSession, verifyAdminSession } from "./auth/adminSession";
import { signCustomerSession, verifyCustomerSession } from "./auth/session";
import { canStaff } from "./staffPermissions";
import { appRouter } from "./routers";
describe("identity boundaries and consent signatures", () => {
  it("does not accept a customer token as an admin token or vice versa", async () => {
    const a = await signAdminSession(1, "fixture");
    const c = await signCustomerSession({
      customerId: 1,
      email: "fixture@example.test",
      credential: "fixture",
    });
    expect(await verifyAdminSession(c)).toBeNull();
    expect(await verifyCustomerSession(a)).toBeNull();
  });
  it("binds consent to visitor and rejects missing or tampered cookies", async () => {
    const token = await signConsent("visitor-one");
    expect(
      await verifyConsentCookie(
        { headers: { cookie: `${CONSENT_COOKIE}=${token}` } } as any,
        "visitor-one"
      )
    ).toBe(true);
    expect(
      await verifyConsentCookie(
        { headers: { cookie: `${CONSENT_COOKIE}=${token}` } } as any,
        "visitor-two"
      )
    ).toBe(false);
    expect(
      await verifyConsentCookie(
        { headers: { cookie: `${CONSENT_COOKIE}=${token}x` } } as any,
        "visitor-one"
      )
    ).toBe(false);
    expect(
      await verifyConsentCookie({ headers: {} } as any, "visitor-one")
    ).toBe(false);
  });
  it("denies customer-only sessions access to admin reports and staff-only sessions access to customer exports", async () => {
    const base = {
      req: { headers: {} },
      res: { cookie: vi.fn() },
      user: null,
      customer: { id: 1, emailVerified: true },
    };
    await expect(
      appRouter.createCaller(base as any).analytics.businessReport({ days: 7 })
    ).rejects.toThrow();
    await expect(
      appRouter
        .createCaller({
          ...base,
          customer: null,
          user: { id: 1, role: "admin", staffRole: "owner" },
        } as any)
        .customerAuth.exportMyData()
    ).rejects.toThrow();
  });
  it("restricts customer exports and insights to appropriate staff roles", () => {
    expect(
      canStaff({ staffRole: "content_editor" } as any, "view_customers")
    ).toBe(false);
    expect(
      canStaff({ staffRole: "customer_care" } as any, "export_customers")
    ).toBe(false);
    expect(canStaff({ staffRole: "fulfilment" } as any, "view_insights")).toBe(
      false
    );
    expect(canStaff({ staffRole: "owner" } as any, "view_insights")).toBe(true);
  });
});
