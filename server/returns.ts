import { processRefund } from "./commerce/refunds";
/**
 * Returns Portal Router
 * Public: submit a return request (no auth required)
 * Protected: customer can view their own return requests
 * Admin: list, approve, reject, complete, refund return requests
 */
import { z } from "zod";
import { router, publicProcedure, protectedProcedure , adminProcedure} from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import { returnRequests, orders, customers, storeCredit, refundOperations } from "../drizzle/schema";
import { eq, desc, and, or, like } from "drizzle-orm";
import { getStripe, isStripeConfigured } from "./_core/stripe";
import { emit } from "./events";
import { requiresRefundApproval } from "./staffPermissions";



export const returnsRouter = router({
  // Public: submit a return request
  submit: publicProcedure
    .input(z.object({
      orderNumber: z.string().min(1).max(64).trim(),
      customerEmail: z.string().email().max(320).trim().toLowerCase(),
      customerName: z.string().min(1).max(256).trim().optional(),
      reason: z.enum(["damaged", "wrong_item", "not_as_described", "changed_mind", "allergic_reaction", "other"]),
      details: z.string().max(2000).optional(),
      resolution: z.enum(["refund", "exchange", "store_credit"]).default("refund"),
    }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [order] = await dbConn.select().from(orders).where(and(eq(orders.orderNumber,input.orderNumber),eq(orders.customerEmail,input.customerEmail))).limit(1);
      if (!order || order.paymentStatus !== "paid") throw new TRPCError({code:"NOT_FOUND",message:"Paid order not found for those details."});
      // Check for duplicate return request for same order
      const existing = await dbConn.select({ id: returnRequests.id })
        .from(returnRequests)
        .where(and(
          eq(returnRequests.orderNumber, input.orderNumber),
          eq(returnRequests.customerEmail, input.customerEmail),
        ))
        .limit(1);

      if (existing.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A return request for this order already exists.",
        });
      }

      const [result] = await dbConn.insert(returnRequests).values({
        orderNumber: input.orderNumber,
        customerEmail: input.customerEmail,
        customerName: input.customerName ?? null,
        reason: input.reason,
        details: input.details ?? null,
        resolution: input.resolution,
        status: "pending",
      });

      return { id: (result as any).insertId, success: true };
    }),

  // Public: look up return request status by order number + email
  lookup: publicProcedure
    .input(z.object({
      orderNumber: z.string().min(1).max(64).trim(),
      email: z.string().email().max(320).trim().toLowerCase(),
    }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await dbConn.select().from(returnRequests)
        .where(and(
          eq(returnRequests.orderNumber, input.orderNumber),
          eq(returnRequests.customerEmail, input.email),
        ))
        .limit(1);

      return rows[0] ?? null;
    }),

  // Admin: list all return requests
  adminList: adminProcedure
    .input(z.object({
      status: z.enum(["pending", "approved", "rejected", "completed", "all"]).default("all"),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const query = dbConn.select().from(returnRequests).orderBy(desc(returnRequests.createdAt)).limit(input.limit).offset(input.offset);

      const rows = input.status === "all"
        ? await query
        : await dbConn.select().from(returnRequests)
            .where(eq(returnRequests.status, input.status as "pending" | "approved" | "rejected" | "completed"))
            .orderBy(desc(returnRequests.createdAt))
            .limit(input.limit)
            .offset(input.offset);

      return rows;
    }),

  // Admin: update return request status (generic)
  adminUpdate: adminProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["pending", "approved", "rejected"]),
      adminNotes: z.string().max(2000).optional(),
      refundAmount: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.update(returnRequests)
        .set({
          status: input.status,
          adminNotes: input.adminNotes ?? null,
          refundAmount: input.refundAmount ?? null,
          updatedAt: new Date(),
        })
        .where(eq(returnRequests.id, input.id));

      return { success: true };
    }),

  // Admin: approve a return request
  adminApprove: adminProcedure
    .input(z.object({
      id: z.number().int().positive(),
      adminNotes: z.string().max(2000).optional(),
      refundAmount: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.update(returnRequests)
        .set({
          status: "approved",
          adminNotes: input.adminNotes ?? null,
          refundAmount: input.refundAmount ?? null,
          updatedAt: new Date(),
        })
        .where(eq(returnRequests.id, input.id));

      return { success: true };
    }),

  // Admin: reject a return request
  adminReject: adminProcedure
    .input(z.object({
      id: z.number().int().positive(),
      adminNotes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.update(returnRequests)
        .set({
          status: "rejected",
          adminNotes: input.adminNotes ?? null,
          updatedAt: new Date(),
        })
        .where(eq(returnRequests.id, input.id));

      return { success: true };
    }),

  // Admin: process refund (Stripe payment refund or store credit) and mark completed
  adminRefund: adminProcedure
    .input(z.object({
      id: z.number().int().positive(),
      refundAmount: z.number().positive().max(10000),
      refundMethod: z.enum(["stripe", "store_credit"]),
      adminNotes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ctx,input})=>{
      const db = await getDb(); if(!db)throw new Error("Database unavailable");
      const [ret] = await db.select().from(returnRequests).where(eq(returnRequests.id,input.id));
      if(!ret)throw new TRPCError({code:"NOT_FOUND"});
      const [order] = await db.select().from(orders).where(and(eq(orders.orderNumber,ret.orderNumber),eq(orders.customerEmail,ret.customerEmail)));
      if(!order)throw new TRPCError({code:"NOT_FOUND",message:"Matching order not found."});
      // A declined card refund leaves a failed operation behind; each new attempt for the same
      // return needs its own key, while a pending or completed attempt keeps its key (idempotent).
      // Failed attempts recorded before this change still hold the unique return link: release it.
      await db.update(refundOperations).set({returnId:null}).where(and(eq(refundOperations.returnId,ret.id),eq(refundOperations.status,"failed")));
      const [live] = await db.select({requestKey:refundOperations.requestKey}).from(refundOperations).where(eq(refundOperations.returnId,ret.id)).limit(1);
      const failedAttempts = live ? 0 : (await db.select({id:refundOperations.id}).from(refundOperations).where(and(eq(refundOperations.status,"failed"),or(eq(refundOperations.requestKey,"return:"+ret.id),like(refundOperations.requestKey,`return:${ret.id}:%`))))).length;
      const requestKey = live?.requestKey ?? (failedAttempts ? `return:${ret.id}:${failedAttempts}` : "return:"+ret.id);
      return processRefund({orderId:order.id,returnId:ret.id,amount:input.refundAmount,method:input.refundMethod,restock:false,requestKey},ctx.user);
    }),
});
