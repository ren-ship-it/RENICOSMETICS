import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminActionLog, siteSettings } from "../../drizzle/schema";
import { getDb } from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { requireStaffCapability } from "../staffPermissions";
import { ACTIVE_BUNDLE_POLICY, BUNDLE_POLICIES, parseBundlePolicy, type BundlePolicy } from "../../shared/bundle";

/** Not part of the generic settings registry: only this owner-only procedure may change it. */
export const BUNDLE_POLICY_KEY = "bundle_policy";

/** Server-authoritative bundle rule. A missing or unreadable value means the released default. */
export async function getActiveBundlePolicy(): Promise<BundlePolicy> {
  const db = await getDb();
  if (!db) return ACTIVE_BUNDLE_POLICY;
  const [row] = await db.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, BUNDLE_POLICY_KEY)).limit(1);
  return row ? parseBundlePolicy(row.value) : ACTIVE_BUNDLE_POLICY;
}

export async function setBundlePolicy(policy: BundlePolicy, actor: { id: number; email?: string | null }) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "The bundle rule cannot be changed while the database is unavailable." });
  const previous = await getActiveBundlePolicy();
  await db.transaction(async tx => {
    await tx.insert(siteSettings).values({ key: BUNDLE_POLICY_KEY, value: policy, label: "Protocol bundle rule", group: "commerce_pricing" })
      .onDuplicateKeyUpdate({ set: { value: policy } });
    await tx.insert(adminActionLog).values({
      adminId: actor.id,
      adminEmail: actor.email ?? null,
      action: "pricing.bundle_policy_changed",
      entity: "bundle_policy",
      entityId: BUNDLE_POLICY_KEY,
      detail: JSON.stringify({ from: previous, to: policy }),
    });
  });
  return { previous, current: policy };
}

export const bundlePolicyRouter = router({
  /** Public: the cart mirrors the server rule so the displayed saving matches the charged total. */
  get: publicProcedure.query(async () => ({ policy: await getActiveBundlePolicy().catch(() => ACTIVE_BUNDLE_POLICY) })),
  /** Owner only. Changing the live rule is a commercial decision and is audit-logged. */
  set: adminProcedure
    .input(z.object({ policy: z.enum(BUNDLE_POLICIES as [BundlePolicy, ...BundlePolicy[]]), confirm: z.literal(true) }))
    .mutation(async ({ ctx, input }) => {
      requireStaffCapability(ctx.user, "issue_value");
      return setBundlePolicy(input.policy, ctx.user);
    }),
});
