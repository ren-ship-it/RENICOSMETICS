/**
 * Photo Reviews Router
 * Handles photo uploads attached to review submissions.
 * Photos are stored in S3; only the URL is saved to the DB.
 */
import { z } from "zod";
import { router, publicProcedure, customerProcedure, adminProcedure } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import { reviewPhotos, reviews } from "../drizzle/schema";
import { count, eq } from "drizzle-orm";
import { storagePut } from "./storage";
import { safeImageBuffer } from "./content/workspaceRouter";

/** Photos can be attached only while a just-submitted review awaits moderation. */
export const REVIEW_PHOTO_WINDOW_MS = 30 * 60 * 1000;
export const MAX_PHOTOS_PER_REVIEW = 4;



function randomSuffix() {
  return Math.random().toString(36).substring(2, 10);
}

export const photoReviewsRouter = router({
  // Upload a photo for a review (base64 encoded)
  // R4-8: was a public procedure (anonymous writes to object storage). Now signed-in customers only.
  upload: customerProcedure
    .input(z.object({
      reviewId: z.number().int().positive(),
      base64: z.string().max(5_000_000), // ~3.75MB file limit
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    }))
    .mutation(async ({ input }) => {
      // Customer review photos are switched off until consent, ownership and moderation are in place
      // (owner decision C5). The storefront hides the option; the endpoint must refuse too.
      if (process.env.REVIEW_PHOTOS_ENABLED !== "true")
        throw new TRPCError({ code: "FORBIDDEN", message: "Review photos are not accepted at the moment." });
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // R4-8: this is an anonymous upload, so bound it to a review that was just submitted and is still
      // awaiting moderation, cap the count, and store only verified, metadata-stripped image bytes.
      const [review] = await dbConn.select({ status: reviews.status, createdAt: reviews.createdAt }).from(reviews).where(eq(reviews.id, input.reviewId)).limit(1);
      if (!review || review.status !== "pending" || Date.now() - review.createdAt.getTime() > REVIEW_PHOTO_WINDOW_MS)
        throw new TRPCError({ code: "BAD_REQUEST", message: "Photos can only be added straight after submitting a review." });
      const [{ n }] = await dbConn.select({ n: count() }).from(reviewPhotos).where(eq(reviewPhotos.reviewId, input.reviewId));
      if (n >= MAX_PHOTOS_PER_REVIEW) throw new TRPCError({ code: "BAD_REQUEST", message: `A review can include up to ${MAX_PHOTOS_PER_REVIEW} photos.` });
      const ext = input.mimeType === "image/png" ? "png" : input.mimeType === "image/webp" ? "webp" : "jpg";
      const key = `review-photos/${input.reviewId}-${randomSuffix()}.${ext}`;
      const buffer = safeImageBuffer(Buffer.from(input.base64, "base64"), input.mimeType);

      const { url } = await storagePut(key, buffer, input.mimeType);

      await dbConn.insert(reviewPhotos).values({
        reviewId: input.reviewId,
        url,
        s3Key: key,
      });

      return { url };
    }),

  // Get photos for a review
  getByReview: publicProcedure
    .input(z.object({ reviewId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Only photos on a published (approved) review are public.
      const [review] = await dbConn.select({ status: reviews.status }).from(reviews).where(eq(reviews.id, input.reviewId)).limit(1);
      if (review?.status !== "approved") return [];
      return dbConn.select({ id: reviewPhotos.id, url: reviewPhotos.url })
        .from(reviewPhotos)
        .where(eq(reviewPhotos.reviewId, input.reviewId));
    }),

  // Admin: delete a photo
  adminDelete: adminProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const dbConn = await getDb();
      if (!dbConn) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await dbConn.delete(reviewPhotos).where(eq(reviewPhotos.id, input.id));
      return { success: true };
    }),
});
