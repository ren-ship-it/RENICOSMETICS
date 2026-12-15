/**
 * Protocol Membership Router
 *
 * Tiers (based on cumulative spend):
 *   Protocol  — $0+    (entry)
 *   Advanced  — $500+
 *   Clinical  — $1,000+
 *
 * Membership records are created/upgraded automatically when an order.paid
 * event fires. This router exposes read + admin procedures only.
 */
import { z } from "zod";
import { router, customerProcedure, protectedProcedure , adminProcedure} from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import {
  protocolMemberships,
  customers,
} from "../drizzle/schema";
import { eq, desc } from "drizzle-orm";



// ── Tier thresholds ──────────────────────────────────────────────────────────
export const TIER_THRESHOLDS = {
  protocol: 0,
  advanced: 500,
  clinical: 1000,
} as const;

export type MembershipTier = keyof typeof TIER_THRESHOLDS;

export function computeTier(cumulativeSpend: number): MembershipTier {
  if (cumulativeSpend >= TIER_THRESHOLDS.clinical) return "clinical";
  if (cumulativeSpend >= TIER_THRESHOLDS.advanced) return "advanced";
  return "protocol";
}

// ── Tier benefits copy ───────────────────────────────────────────────────────
export const TIER_BENEFITS: Record<MembershipTier, string[]> = {
  // Kept identical to the storefront membership page. Only benefits the store
  // actually provides may be listed; no discount or free-shipping benefit is
  // implemented at checkout, so none is advertised.
  protocol: [
    "Early access to new product launches",
    "Member-only updates and content",
    "Birthday message",
  ],
  advanced: [
    "Everything in Protocol",
    "Current delivery terms shown at checkout",
    "Priority support where available",
    "Early information about selected releases",
  ],
  clinical: [
    "Everything in Advanced",
    "Priority updates about selected releases",
    "Access subject to current availability",
    "Membership support through the standard contact channels",
  ],
};

// ── Upsert membership (called from events/index.ts on order.paid) ────────────
export async function upsertMembership(
  email: string,
  orderTotal: number,
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  // Look up the customer record
  const custRows = await db
    .select({ id: customers.id, totalSpent: customers.totalSpent })
    .from(customers)
    .where(eq(customers.email, email.toLowerCase()))
    .limit(1);

  if (custRows.length === 0) return; // customer not yet in DB — skip

  const customer = custRows[0];
  const customerId = customer.id;
  const totalSpend = parseFloat(String(customer.totalSpent ?? "0"));
  const newTier = computeTier(totalSpend);

  // Check for existing membership
  const existing = await db
    .select()
    .from(protocolMemberships)
    .where(eq(protocolMemberships.customerId, customerId))
    .limit(1);

  if (existing.length === 0) {
    // Create new membership
    await db.insert(protocolMemberships).values({
      customerId,
      customerEmail: email.toLowerCase(),
      tier: newTier,
      cumulativeSpend: String(totalSpend.toFixed(2)),
      joinedAt: new Date(),
    });
  } else {
    const current = existing[0];
    const currentTier = current.tier as MembershipTier;
    const isUpgrade =
      TIER_THRESHOLDS[newTier] > TIER_THRESHOLDS[currentTier];

    await db
      .update(protocolMemberships)
      .set({
        tier: newTier,
        cumulativeSpend: String(totalSpend.toFixed(2)),
        ...(isUpgrade ? { upgradedAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(protocolMemberships.customerId, customerId));
  }
}

// ── Router ───────────────────────────────────────────────────────────────────
export const membershipRouter = router({
  // Public: get membership by email
  getByEmail: customerProcedure
    .input(z.object({ email: z.string().email() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await db
        .select()
        .from(protocolMemberships)
        .where(eq(protocolMemberships.customerEmail, ctx.customer.email.toLowerCase()))
        .limit(1);

      if (rows.length === 0) {
        // Return a virtual "protocol" tier for non-members
        return {
          tier: "protocol" as MembershipTier,
          cumulativeSpend: "0",
          joinedAt: null,
          upgradedAt: null,
          benefits: TIER_BENEFITS.protocol,
          nextTier: "advanced" as MembershipTier,
          nextTierThreshold: TIER_THRESHOLDS.advanced,
          spendToNext: TIER_THRESHOLDS.advanced,
          isMember: false,
        };
      }

      const m = rows[0];
      const tier = m.tier as MembershipTier;
      const spend = parseFloat(String(m.cumulativeSpend ?? "0"));
      const nextTier: MembershipTier | null =
        tier === "protocol" ? "advanced" : tier === "advanced" ? "clinical" : null;
      const nextThreshold = nextTier ? TIER_THRESHOLDS[nextTier] : null;

      return {
        ...m,
        tier,
        benefits: TIER_BENEFITS[tier],
        nextTier,
        nextTierThreshold: nextThreshold,
        spendToNext: nextThreshold ? Math.max(0, nextThreshold - spend) : 0,
        isMember: true,
      };
    }),

  // Admin: list all memberships
  adminList: adminProcedure
    .input(
      z.object({
        tier: z.enum(["protocol", "advanced", "clinical", "all"]).default("all"),
        limit: z.number().min(1).max(100).default(50),
        offset: z.number().min(0).default(0),
      }),
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const query = db
        .select()
        .from(protocolMemberships)
        .orderBy(desc(protocolMemberships.cumulativeSpend))
        .limit(input.limit)
        .offset(input.offset);

      const rows =
        input.tier === "all"
          ? await query
          : await db
              .select()
              .from(protocolMemberships)
              .where(
                eq(
                  protocolMemberships.tier,
                  input.tier as "protocol" | "advanced" | "clinical",
                ),
              )
              .orderBy(desc(protocolMemberships.cumulativeSpend))
              .limit(input.limit)
              .offset(input.offset);

      return rows;
    }),

  // Admin: manually set a customer's tier
  adminSetTier: adminProcedure
    .input(
      z.object({
        customerId: z.number().int().positive(),
        tier: z.enum(["protocol", "advanced", "clinical"]),
      }),
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await db
        .update(protocolMemberships)
        .set({ tier: input.tier, upgradedAt: new Date(), updatedAt: new Date() })
        .where(eq(protocolMemberships.customerId, input.customerId));

      return { success: true };
    }),
});
