import { requireStaffCapability } from "./staffPermissions";
import { randomInt } from "crypto";
/**
 * Loyalty, Gift Cards, and Store Credit Router
 */
import { z } from "zod";
import { GIFT_CARD_KINDS, validateGiftCardExpiry } from "../shared/giftCardPolicy";
import { router, publicProcedure, protectedProcedure, customerProcedure , adminProcedure} from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import { loyaltyTransactions, giftCards, storeCredit, customers } from "../drizzle/schema";
import { eq, desc, sum, and, gt, or, isNull } from "drizzle-orm";



// ── Loyalty Points ──────────────────────────────────────────────────────────

export const loyaltyRouter = router({
  // Get the verified session holder's loyalty balance. Never accept an email
  // selector here: customer-owned financial entitlements must be session-bound.
  getBalance: customerProcedure
    .query(async ({ ctx }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const custRows = await dbConn.select({ id: customers.id })
        .from(customers)
        .where(eq(customers.email, ctx.customer.email.toLowerCase()))
        .limit(1);

      if (custRows.length === 0) return { balance: 0, transactions: [] };

      const customerId = custRows[0].id;
      const rows = await dbConn.select().from(loyaltyTransactions)
        .where(eq(loyaltyTransactions.customerId, customerId))
        .orderBy(desc(loyaltyTransactions.createdAt))
        .limit(20);

      const [aggregate] = await dbConn.select({ balance: sum(loyaltyTransactions.points) }).from(loyaltyTransactions).where(eq(loyaltyTransactions.customerId, customerId));
      const balance = Number(aggregate?.balance ?? 0);
      return { balance, transactions: rows };
    }),

  // Admin: award or adjust points
  adminAdjust: adminProcedure
    .input(z.object({
      customerId: z.number().int().positive(),
      points: z.number().int(),
      description: z.string().max(512).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireStaffCapability(ctx.user, "issue_value");
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.insert(loyaltyTransactions).values({
        customerId: input.customerId,
        type: "admin_adjust",
        points: input.points,
        description: input.description ?? "Admin adjustment",
      });

      return { success: true };
    }),
});

// ── Gift Cards ──────────────────────────────────────────────────────────────

function generateGiftCardCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 16; i++) {
    if (i > 0 && i % 4 === 0) code += "-";
    code += chars[randomInt(chars.length)];
  }
  return code;
}

export const giftCardsRouter = router({
  // Public: validate a gift card code (returns balance + validity for checkout UI)
  validate: publicProcedure
    .input(z.object({ code: z.string().min(1).max(32).trim().toUpperCase() }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) return { valid: false, balance: 0, message: "Service unavailable" };

      const rows = await dbConn.select({
        code: giftCards.code,
        currentBalance: giftCards.currentBalance,
        status: giftCards.status,
        expiresAt: giftCards.expiresAt,
      }).from(giftCards)
        .where(eq(giftCards.code, input.code))
        .limit(1);

      if (rows.length === 0) return { valid: false, balance: 0, message: "Gift card not found" };

      const gc = rows[0];
      const balance = parseFloat(String(gc.currentBalance ?? "0"));
      const now = new Date();
      const isExpired = gc.expiresAt && gc.expiresAt < now;

      if (gc.status !== "active" || balance <= 0 || isExpired) {
        return { valid: false, balance: 0, message: isExpired ? "Gift card has expired" : "Gift card is not active or has no balance" };
      }

      return { valid: true, balance, message: null };
    }),

  // Public: check gift card balance by code
  check: publicProcedure
    .input(z.object({ code: z.string().min(1).max(32).trim().toUpperCase() }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await dbConn.select({
        code: giftCards.code,
        currentBalance: giftCards.currentBalance,
        currency: giftCards.currency,
        status: giftCards.status,
        expiresAt: giftCards.expiresAt,
      }).from(giftCards)
        .where(eq(giftCards.code, input.code))
        .limit(1);

      if (rows.length === 0) return null;
      return rows[0];
    }),

  // Admin: issue a gift card
  adminIssue: adminProcedure
    .input(z.object({
      amount: z.number().positive().max(10000),
      recipientEmail: z.string().email().optional(),
      recipientName: z.string().max(256).optional(),
      message: z.string().max(2000).optional(),
      expiresInDays: z.number().int().min(1).max(3650).optional(),
      kind: z.enum(GIFT_CARD_KINDS),
    }))
    .mutation(async ({ ctx, input }) => {
      requireStaffCapability(ctx.user, "issue_value");
      const expiryProblem = validateGiftCardExpiry(input.kind, input.expiresInDays);
      if (expiryProblem) throw new TRPCError({ code: "BAD_REQUEST", message: expiryProblem });
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const code = generateGiftCardCode();
      const expiresAt = input.expiresInDays
        ? new Date(Date.now() + input.expiresInDays * 86400 * 1000)
        : null;

      await dbConn.insert(giftCards).values({
        code,
        initialBalance: String(input.amount),
        currentBalance: String(input.amount),
        currency: "AUD",
        recipientEmail: input.recipientEmail ?? null,
        recipientName: input.recipientName ?? null,
        message: input.message ?? null,
        status: "active",
        expiresAt,
        kind: input.kind,
      });

      return { code, amount: input.amount, expiresAt };
    }),

  // Admin: list all gift cards
  adminList: adminProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      return dbConn.select().from(giftCards)
        .orderBy(desc(giftCards.createdAt))
        .limit(input.limit)
        .offset(input.offset);
    }),
});

// ── Store Credit ────────────────────────────────────────────────────────────

export const storeCreditRouter = router({
  // Get the verified session holder's store-credit balance. This intentionally
  // has no customer identifier input, preventing cross-customer lookup attempts.
  getBalance: customerProcedure
    .query(async ({ ctx }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const custRows = await dbConn.select({ id: customers.id })
        .from(customers)
        .where(eq(customers.email, ctx.customer.email.toLowerCase()))
        .limit(1);

      if (custRows.length === 0) return { balance: 0 };

      const customerId = custRows[0].id;
      const rows = await dbConn.select({ amount: storeCredit.amount })
        .from(storeCredit)
        .where(and(
          eq(storeCredit.customerId, customerId),
          or(isNull(storeCredit.expiresAt),gt(storeCredit.expiresAt,new Date())),
        ));

      const balance = rows.reduce((acc, r) => acc + parseFloat(r.amount ?? "0"), 0);
      return { balance: Math.max(0, balance) };
    }),

  // Admin: issue store credit
  adminIssue: adminProcedure
    .input(z.object({
      customerId: z.number().int().positive(),
      amount: z.number().positive().max(10000),
      reason: z.string().max(512).optional(),
      orderId: z.number().int().positive().optional(),
      returnRequestId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireStaffCapability(ctx.user, "issue_value");
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.insert(storeCredit).values({
        customerId: input.customerId,
        amount: String(input.amount),
        reason: input.reason ?? "Store credit issued",
        orderId: input.orderId ?? null,
        returnRequestId: input.returnRequestId ?? null,
      });

      return { success: true };
    }),
});
