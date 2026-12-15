/**
 * Site Settings Router
 *
 * Provides admin-controlled key-value site configuration.
 * The frontend reads these via a public procedure so the live site always
 * reflects what the admin has saved without requiring a code deploy.
 *
 * Groups: general | social | contact | business
 */

import { z } from "zod";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { siteSettings } from "../../drizzle/schema";
import { isReservedContentSettingKey } from "./workspaceRouter";
import { DELIVERY_CONFIGURATION_KEYS } from "../../shared/deliveryConfiguration";

const PUBLIC_KEYS=new Set(['press_strip_headline','press_strip_subtext','press_strip_cta_label','press_strip_cta_href','footer_tagline','announcement_bar_text','social_instagram','social_facebook','social_tiktok','social_youtube','contact_email','contact_phone','contact_address','business_name','business_abn','business_address']);
const editableKey=z.string().min(1).max(120)
  .refine(key=>!DELIVERY_CONFIGURATION_KEYS.includes(key as typeof DELIVERY_CONFIGURATION_KEYS[number]),'Use the validated Shipping & Packaging settings controls.')
  .refine(key=>!isReservedContentSettingKey(key),'Reserved content workspace keys cannot be accessed through site settings.');
export const siteSettingsRouter = router({
  /** Public: read all settings as a key-value map */
  getAll: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return {} as Record<string, string>;
    const rows = await db.select().from(siteSettings);
    return Object.fromEntries(rows.filter(r=>PUBLIC_KEYS.has(r.key)).map((r: { key: string; value: string }) => [r.key, r.value])) as Record<string, string>;
  }),

  /** Public: read a single setting by key */
  get: publicProcedure
    .input(z.object({ key: z.string() }))
    .query(async ({ input }) => {
      if(!PUBLIC_KEYS.has(input.key))return "";
      const db = await getDb();
      if (!db) return "";
      const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, input.key));
      return row?.value ?? "";
    }),

  /** Admin: list all settings with labels and groups */
  adminList: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return (await db.select().from(siteSettings).orderBy(siteSettings.group, siteSettings.key))
      .filter(r=>!DELIVERY_CONFIGURATION_KEYS.includes(r.key as typeof DELIVERY_CONFIGURATION_KEYS[number])&&!isReservedContentSettingKey(r.key));
  }),

  /** Admin: upsert a setting value */
  set: adminProcedure
    .input(z.object({ key: editableKey, value: z.string().max(2048) }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db
        .update(siteSettings)
        .set({ value: input.value })
        .where(eq(siteSettings.key, input.key));
      return { success: true };
    }),

  /** Admin: bulk upsert multiple settings at once */
  setBulk: adminProcedure
    .input(z.array(z.object({ key: editableKey, value: z.string().max(2048) })))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      for (const { key, value } of input) {
        await db.update(siteSettings).set({ value }).where(eq(siteSettings.key, key));
      }
      return { success: true, updated: input.length };
    }),
});
