import { describe, expect, it, vi } from "vitest";
// RENI-014/017/022: when the database is unavailable the admin FAQ editors must
// receive an error (so they show "could not be loaded" with a retry) rather than
// an empty list that reads as "no FAQs exist". Public FAQ lists keep falling back.
vi.mock("./db", async importOriginal => ({ ...(await importOriginal<typeof import("./db")>()), getDb: vi.fn().mockResolvedValue(null) }));
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function ctx(role: "admin" | "user"): TrpcContext {
  return {
    user: { id: 1, openId: "fixture", email: "owner.fixture@example.test", name: "Fixture", loginMethod: "password", role, staffRole: "owner", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } as any,
    adminAuthenticatedAt: Date.now(),
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined, cookie: () => undefined } as unknown as TrpcContext["res"],
  } as TrpcContext;
}

describe("admin FAQ lists during a database outage", () => {
  it("faq.adminList rejects with SERVICE_UNAVAILABLE instead of returning []", async () => {
    await expect(appRouter.createCaller(ctx("admin")).faq.adminList()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
  it("content.faqAdminList rejects with SERVICE_UNAVAILABLE instead of returning []", async () => {
    await expect(appRouter.createCaller(ctx("admin")).content.faqAdminList()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
  it("public FAQ lists still fall back to an empty list so the storefront renders its built-in FAQ", async () => {
    const caller = appRouter.createCaller({ ...ctx("user"), user: null } as TrpcContext);
    await expect(caller.faq.list()).resolves.toEqual([]);
  });
});
