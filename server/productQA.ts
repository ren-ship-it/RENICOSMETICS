/**
 * Product Q&A Router
 * Public: submit questions, view published Q&A, mark helpful
 * Admin: list pending, answer, publish, reject
 */
import { z } from "zod";
import { router, publicProcedure, protectedProcedure , adminProcedure} from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import { productQuestions } from "../drizzle/schema";
import { eq, desc, and, sql } from "drizzle-orm";



export const productQARouter = router({
  // Public: get published Q&A for a product
  list: publicProcedure
    .input(z.object({
      productSlug: z.string().min(1).max(128),
      limit: z.number().min(1).max(20).default(10),
    }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      return dbConn.select({
        id: productQuestions.id,
        customerName: productQuestions.customerName,
        question: productQuestions.question,
        answer: productQuestions.answer,
        answeredAt: productQuestions.answeredAt,
        answeredBy: productQuestions.answeredBy,
        helpful: productQuestions.helpful,
        createdAt: productQuestions.createdAt,
      }).from(productQuestions)
        .where(and(
          eq(productQuestions.productSlug, input.productSlug),
          eq(productQuestions.status, "published"),
        ))
        .orderBy(desc(productQuestions.helpful), desc(productQuestions.createdAt))
        .limit(input.limit);
    }),

  // Public: submit a question
  submit: publicProcedure
    .input(z.object({
      productSlug: z.string().min(1).max(128),
      customerName: z.string().min(1).max(128).trim(),
      customerEmail: z.string().email().max(320).optional(),
      question: z.string().min(5).max(2000).trim(),
    }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [result] = await dbConn.insert(productQuestions).values({
        productSlug: input.productSlug,
        customerName: input.customerName,
        customerEmail: input.customerEmail ?? null,
        question: input.question,
        status: "pending",
      });

      return { id: (result as any).insertId, success: true };
    }),

  // Public: mark a Q&A as helpful
  markHelpful: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.update(productQuestions)
        .set({ helpful: sql`${productQuestions.helpful} + 1` })
        .where(and(
          eq(productQuestions.id, input.id),
          eq(productQuestions.status, "published"),
        ));

      return { success: true };
    }),

  // Admin: list pending questions
  adminList: adminProcedure
    .input(z.object({
      status: z.enum(["pending", "published", "rejected", "all"]).default("pending"),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      if (input.status === "all") {
        return dbConn.select().from(productQuestions)
          .orderBy(desc(productQuestions.createdAt))
          .limit(input.limit).offset(input.offset);
      }

      return dbConn.select().from(productQuestions)
        .where(eq(productQuestions.status, input.status as "pending" | "published" | "rejected"))
        .orderBy(desc(productQuestions.createdAt))
        .limit(input.limit).offset(input.offset);
    }),

  // Admin: answer and publish a question
  adminAnswer: adminProcedure
    .input(z.object({
      id: z.number().int().positive(),
      answer: z.string().min(1).max(5000).trim(),
      answeredBy: z.string().max(128).optional(),
      publish: z.boolean().default(true),
    }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.update(productQuestions)
        .set({
          answer: input.answer,
          answeredBy: input.answeredBy ?? "Reni Cosmetics",
          answeredAt: new Date(),
          status: input.publish ? "published" : "pending",
        })
        .where(eq(productQuestions.id, input.id));

      return { success: true };
    }),

  // Admin: reject a question
  adminReject: adminProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.update(productQuestions)
        .set({ status: "rejected" })
        .where(eq(productQuestions.id, input.id));

      return { success: true };
    }),
});
