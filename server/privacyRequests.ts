import { z } from "zod";
import { and, eq, inArray, desc, asc, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import {
  privacyRequests,
  customers,
  users,
  adminActionLog,
  customerAddresses,
  wishlistItems,
  protocolResults,
  customerInsights,
  marketingPreferences,
  marketingConsentLog,
  waitlist,
  contactMessages,
  abandonedCarts,
} from "../drizzle/schema";
import { adminProcedure, customerProcedure, router } from "./_core/trpc";
import { requireStaffCapability } from "./staffPermissions";
const ownerProcedure = adminProcedure.use(({ ctx, next }) => {
  requireStaffCapability(ctx.user, "manage_staff");
  return next({ ctx });
});
const systems = [
  "account_and_addresses",
  "commerce_and_legal_retention",
  "marketing_and_support",
  "research_and_photos",
  "processors_and_backups",
] as const;
export async function queueDeletion(
  customerId: number,
  email: string,
  reason?: string
) {
  const db = await getDb();
  if (!db) throw Error("Database unavailable");
  return db.transaction(async tx => {
    await tx
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, customerId))
      .for("update");
    const [existing] = await tx
      .select()
      .from(privacyRequests)
      .where(
        and(
          eq(privacyRequests.customerId, customerId),
          inArray(privacyRequests.status, ["received", "in_progress"])
        )
      )
      .limit(1);
    if (existing) return existing;
    const [owner] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.staffRole, "owner")))
      .orderBy(asc(users.id))
      .limit(1);
    const [insert] = await tx
      .insert(privacyRequests)
      .values({
        customerId,
        email,
        reason,
        assignedTo: owner?.id,
        dueAt: new Date(Date.now() + 30 * 86400000),
      });
    const [record] = await tx
      .select()
      .from(privacyRequests)
      .where(eq(privacyRequests.id, Number(insert.insertId)));
    return record;
  });
}
export async function exportAdditionalData(customerId: number, email: string) {
  const db = await getDb();
  if (!db) throw Error("Database unavailable");
  const [
    addresses,
    wishlist,
    results,
    insights,
    preferences,
    consent,
    notifications,
    messages,
    carts,
  ] = await Promise.all([
    db
      .select()
      .from(customerAddresses)
      .where(eq(customerAddresses.customerId, customerId)),
    db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.customerId, customerId)),
    db
      .select()
      .from(protocolResults)
      .where(eq(protocolResults.userId, String(customerId))),
    db
      .select()
      .from(customerInsights)
      .where(eq(customerInsights.customerId, customerId)),
    db
      .select()
      .from(marketingPreferences)
      .where(eq(marketingPreferences.email, email)),
    db
      .select()
      .from(marketingConsentLog)
      .where(eq(marketingConsentLog.email, email)),
    db.select().from(waitlist).where(eq(waitlist.email, email)),
    db
      .select({
        subject: contactMessages.subject,
        message: contactMessages.message,
        createdAt: contactMessages.createdAt,
      })
      .from(contactMessages)
      .where(eq(contactMessages.email, email)),
    db
      .select({
        items: abandonedCarts.items,
        subtotal: abandonedCarts.subtotal,
        acceptsMarketing: abandonedCarts.acceptsMarketing,
        createdAt: abandonedCarts.createdAt,
      })
      .from(abandonedCarts)
      .where(eq(abandonedCarts.email, email)),
  ]);
  return {
    addresses,
    wishlist,
    results,
    insights,
    marketing: { preferences, consent },
    productNotifications: notifications,
    supportMessages: messages,
    savedCarts: carts,
  };
}
export const privacyRequestsRouter = router({
  mine: customerProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw Error("Database unavailable");
    return db
      .select({
        id: privacyRequests.id,
        status: privacyRequests.status,
        dueAt: privacyRequests.dueAt,
        createdAt: privacyRequests.createdAt,
      })
      .from(privacyRequests)
      .where(eq(privacyRequests.customerId, ctx.customer.id))
      .orderBy(desc(privacyRequests.id));
  }),
  list: ownerProcedure.query(async () => {
    const db = await getDb();
    if (!db) throw Error("Database unavailable");
    return db
      .select()
      .from(privacyRequests)
      .orderBy(
        sql`CASE WHEN ${privacyRequests.status} IN ('received', 'in_progress') THEN 0 ELSE 1 END`,
        asc(privacyRequests.dueAt)
      )
      .limit(200);
  }),
  update: ownerProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        status: z.enum(["in_progress", "completed", "declined"]),
        resolution: z.string().max(4000).default(""),
        reviewedSystems: z.array(z.enum(systems)).default([]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const closing = input.status !== "in_progress";
      if (
        closing &&
        (input.resolution.trim().length < 20 ||
          new Set(input.reviewedSystems).size !== systems.length)
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Document the outcome, retained records and reasons, customer response, and review every system before closing.",
        });
      const db = await getDb();
      if (!db) throw Error("Database unavailable");
      return db.transaction(async tx => {
        const [record] = await tx
          .select()
          .from(privacyRequests)
          .where(eq(privacyRequests.id, input.id))
          .for("update");
        if (!record || ["completed", "declined"].includes(record.status))
          throw new TRPCError({
            code: "CONFLICT",
            message: "This request is unavailable or already closed.",
          });
        await tx
          .update(privacyRequests)
          .set({
            status: input.status,
            assignedTo: ctx.user.id,
            resolution: input.resolution,
            completedAt: closing ? new Date() : null,
          })
          .where(eq(privacyRequests.id, input.id));
        await tx
          .insert(adminActionLog)
          .values({
            adminId: ctx.user.id,
            adminEmail: ctx.user.email,
            action: "privacy.request.update",
            entity: "privacyRequest",
            entityId: String(input.id),
            detail: JSON.stringify({
              before: record.status,
              after: input.status,
              resolution: input.resolution,
              reviewedSystems: input.reviewedSystems,
              manualAttestation: true,
            }),
          });
        return { ok: true };
      });
    }),
});
