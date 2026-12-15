import { requireStaffCapability } from "./staffPermissions";
/**
 * AUD-43: Newsletter campaign management.
 * Allows admin to compose and send one-off email broadcasts to all active subscribers.
 * Campaigns are logged to the aiDecisionLog for audit trail.
 */
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { getDb } from "./db";
import { subscribers, aiDecisionLog } from "../drizzle/schema";
import { sendEmail } from "./email/index";
import { campaignEmail } from "./email/templates";

export const campaignsRouter = router({
  // List recent campaigns from audit log
  list: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const rows = await db
      .select()
      .from(aiDecisionLog)
      .where(eq(aiDecisionLog.decisionType, "campaign_send"))
      .orderBy(desc(aiDecisionLog.createdAt))
      .limit(50);
    return rows;
  }),

  // Send a campaign to all active subscribers
  send: adminProcedure
    .input(
      z.object({
        subject: z.string().min(3).max(200).trim(),
        previewText: z.string().max(200).trim().optional(),
        headline: z.string().min(3).max(200).trim(),
        body: z.string().min(10).max(10000).trim(),
        ctaLabel: z.string().max(80).trim().optional(),
        ctaUrl: z.string().url().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requireStaffCapability(ctx.user,"manage_marketing");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      // Fetch all active subscribers (subscribers table has no firstName column)
      const subs = await db
        .select({ email: subscribers.email })
        .from(subscribers)
        .where(eq(subscribers.active, true));

      const activeSubs = subs.filter(s => s.email);
      if (activeSubs.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No active subscribers found." });
      }

      // Send emails in batches of 10 to avoid rate limits
      let sent = 0;
      let failed = 0;
      const batchSize = 10;
      for (let i = 0; i < activeSubs.length; i += batchSize) {
        const batch = activeSubs.slice(i, i + batchSize);
        await Promise.allSettled(
          batch.map(async sub => {
            try {
              const delivered = await sendEmail({
                purpose: "marketing",
                to: sub.email,
                subject: input.subject,
                html: campaignEmail({
                  previewText: input.previewText ?? input.subject,
                  headline: input.headline,
                  body: input.body,
                  ctaLabel: input.ctaLabel,
                  ctaUrl: input.ctaUrl,
                }),
                text: `${input.headline}\n\n${input.body}${input.ctaLabel && input.ctaUrl ? `\n\n${input.ctaLabel}: ${input.ctaUrl}` : ""}`,
              });
              if(delivered)sent++;else failed++;
            } catch {
              failed++;
            }
          })
        );
      }

      // Log to audit trail
      await db.insert(aiDecisionLog).values({
        decisionType: "campaign_send",
        subjectType: "campaign",
        subjectId: String(ctx.user.id),
        disclosed: true,
        humanReviewable: false,
        inputsSummary: { subject: input.subject, headline: input.headline },
        output: { recipientCount: activeSubs.length, sent, failed },
        explanation: `Campaign sent by admin ${ctx.user.id}: "${input.subject}"`,
      });

      return { sent, failed, total: activeSubs.length };
    }),
});
