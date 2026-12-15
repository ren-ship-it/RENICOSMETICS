import { TRPCError } from "@trpc/server";
import type { User } from "../drizzle/schema";
import { ENV } from "./_core/env";

export type StaffRole = "owner" | "operations_manager" | "fulfilment" | "customer_care" | "content_editor";
export type StaffCapability = "manage_marketing" | "approve_ai_changes" | "manage_fulfilment" | "request_refund" | "manage_staff" | "review_refund_approval" | "issue_value" | "view_customers" | "export_customers" | "view_insights";

const CAPABILITIES: Record<StaffRole, StaffCapability[]> = {
  owner: ["manage_marketing","approve_ai_changes", "manage_fulfilment", "request_refund", "manage_staff", "review_refund_approval", "issue_value", "view_customers", "export_customers", "view_insights"],
  operations_manager: ["manage_marketing","manage_fulfilment", "request_refund", "view_customers", "export_customers", "view_insights"],
  fulfilment: ["manage_fulfilment"],
  customer_care: ["request_refund", "view_customers"],
  content_editor: [],
};

/** Amount that can be refunded without the owner's approval. */
export const DIRECT_REFUND_LIMIT_AUD: Record<StaffRole, number> = {
  owner: Number.POSITIVE_INFINITY,
  operations_manager: 500,
  fulfilment: 0,
  customer_care: 100,
  content_editor: 0,
};

export function getEffectiveStaffRole(user: User): StaffRole {
  if (user.email && ENV.ownerEmail && user.email.toLowerCase() === ENV.ownerEmail.toLowerCase()) return "owner";
  return user.staffRole as StaffRole;
}

export function canStaff(user: User, capability: StaffCapability) {
  return CAPABILITIES[getEffectiveStaffRole(user)]?.includes(capability) ?? false;
}

export function requireStaffCapability(user: User, capability: StaffCapability) {
  if (!canStaff(user, capability)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Your staff role does not have permission for this action." });
  }
}

export function requiresRefundApproval(user: User, amount: number) {
  requireStaffCapability(user, "request_refund");
  return amount > DIRECT_REFUND_LIMIT_AUD[getEffectiveStaffRole(user)];
}
