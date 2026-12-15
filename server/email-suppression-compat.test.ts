import { describe, expect, it } from "vitest";
import { isMissingEmailSuppressionsTableError } from "./email/webhook";

describe("email suppression compatibility", () => {
  it("permits only the documented missing suppression-table condition", () => {
    expect(isMissingEmailSuppressionsTableError({ code: "ER_NO_SUCH_TABLE" })).toBe(true);
    expect(isMissingEmailSuppressionsTableError({ errno: 1146 })).toBe(true);
    expect(isMissingEmailSuppressionsTableError({ sqlState: "42S02" })).toBe(true);
    expect(isMissingEmailSuppressionsTableError({ message: "Table 'db.emailSuppressions' doesn't exist" })).toBe(true);
    expect(isMissingEmailSuppressionsTableError({ cause: { code: "ER_NO_SUCH_TABLE" } })).toBe(true);
  });

  it("keeps all other suppression-store errors fail-closed", () => {
    expect(isMissingEmailSuppressionsTableError(new Error("Connection timed out"))).toBe(false);
    expect(isMissingEmailSuppressionsTableError({ code: "ER_ACCESS_DENIED_ERROR" })).toBe(false);
    expect(isMissingEmailSuppressionsTableError(null)).toBe(false);
  });
});
