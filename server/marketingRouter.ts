import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "./_core/trpc";
import {
  emailFromUnsubscribeToken,
  setMarketingPreference,
  unsubscribeUrl,
} from "./marketing";
import { sendEmail } from "./email";
export const marketingRouter = router({
  unsubscribe: publicProcedure
    .input(z.object({ token: z.string().max(2500) }))
    .mutation(async ({ input }) => {
      let email: string;
      try {
        email = await emailFromUnsubscribeToken(input.token);
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "This link is invalid or expired. Request a fresh unsubscribe link.",
        });
      }
      await setMarketingPreference(email, false, "unsubscribe_link");
      return { ok: true };
    }),
  requestLink: publicProcedure
    .input(
      z.object({ email: z.string().trim().toLowerCase().email().max(254) })
    )
    .mutation(async ({ input }) => {
      const url = await unsubscribeUrl(input.email);
      const sent = await sendEmail({
        to: input.email,
        subject: "Your Reni email preference link",
        html: `<p>You requested a link to stop optional Reni emails.</p><p><a href="${url}">Review and unsubscribe</a></p><p>If you did not request this, ignore this email.</p>`,
        text: `Review and unsubscribe: ${url}\nIf you did not request this, ignore this email.`,
      });
      if (!sent)
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "We could not send the link. Please try again or contact our support team.",
        });
      return { ok: true };
    }),
});
