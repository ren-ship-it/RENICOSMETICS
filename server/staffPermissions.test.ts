import { describe, expect, it } from "vitest";
import { DIRECT_REFUND_LIMIT_AUD, requiresRefundApproval } from "./staffPermissions";

const user = (staffRole: string) => ({ email: "staff@renicosmetics.com", staffRole } as any);

describe("staff refund limits", () => {
  it("allows customer care to process refunds up to $100 and escalates larger amounts", () => {
    expect(requiresRefundApproval(user("customer_care"), 100)).toBe(false);
    expect(requiresRefundApproval(user("customer_care"), 100.01)).toBe(true);
  });

  it("allows operations managers to process refunds up to $500", () => {
    expect(requiresRefundApproval(user("operations_manager"), DIRECT_REFUND_LIMIT_AUD.operations_manager)).toBe(false);
    expect(requiresRefundApproval(user("operations_manager"), 500.01)).toBe(true);
  });

  it("does not let fulfilment staff request a refund", () => {
    expect(() => requiresRefundApproval(user("fulfilment"), 10)).toThrow("does not have permission");
  });
});
