import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";

export const systemRouter = router({
  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      })
    )
    .query(() => ({
      ok: true,
    })),

  /**
   * Manus verification aid for TRUST_PROXY_HOPS (docs/release/RATE_LIMIT_ARCHITECTURE.md).
   * Shows the signed-in staff member their OWN address as the server sees it,
   * how many forwarding entries arrived, and the allowance applied. Compare the
   * address with the device's public address: they must match.
   */
  requestOrigin: adminProcedure.query(({ ctx }) => {
    const forwarded = ctx.req.headers["x-forwarded-for"];
    const entries = (Array.isArray(forwarded) ? forwarded.join(",") : forwarded ?? "").split(",").filter(v => v.trim()).length;
    const info = (ctx.req as typeof ctx.req & { rateLimit?: { limit: number; remaining: number } }).rateLimit;
    return {
      clientAddress: ctx.req.ip ?? null,
      forwardedEntries: entries,
      trustProxyHops: Number(ctx.req.app?.get?.("trust proxy") ?? 0),
      allowance: info ? { limit: info.limit, remaining: info.remaining } : null,
    };
  }),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),
});
