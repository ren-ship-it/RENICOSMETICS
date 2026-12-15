import { describe, it, expect } from "vitest";
import { getSessionCookieOptions } from "./_core/cookies";
describe("First-party login cookies", () => {
  it("uses a browser-accepted cookie on local HTTP", () => {
    expect(
      getSessionCookieOptions({ protocol: "http", headers: {} } as any)
    ).toMatchObject({
      sameSite: "lax",
      secure: false,
      httpOnly: true,
      path: "/",
    });
  });
  it("sets Secure on HTTPS behind the deployment proxy", () => {
    expect(
      getSessionCookieOptions({
        protocol: "https",
        headers: { "x-forwarded-proto": "https" },
      } as any)
    ).toMatchObject({
      sameSite: "lax",
      secure: true,
      httpOnly: true,
      path: "/",
    });
  });
  it("ignores an untrusted forwarded protocol header", () => {
    expect(getSessionCookieOptions({ protocol: "http", headers: { "x-forwarded-proto": "https" } } as any).secure).toBe(false);
  });
});
