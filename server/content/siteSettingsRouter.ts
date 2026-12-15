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
import { readStoredSettings } from "./siteSettingsStore";
import { SITE_SETTINGS, SITE_SETTINGS_BY_KEY, isRegisteredSiteSetting, normaliseSettingValue, publicSettings } from "../../shared/siteSettingsRegistry";

const editableKey=z.string().min(1).max(120)
  .refine(key=>!DELIVERY_CONFIGURATION_KEYS.includes(key as typeof DELIVERY_CONFIGURATION_KEYS[number]),'Use the validated Shipping & Packaging settings controls.')
  .refine(key=>!isReservedContentSettingKey(key),'Reserved content workspace keys cannot be accessed through site settings.')
  .refine(key=>isRegisteredSiteSetting(key),'Unknown setting. Only registered site settings can be saved.');

/** Upsert registered settings in one transaction so a bulk save is all-or-nothing. */
export async function saveSettings(entries:Array<{key:string;value:string}>){
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Settings cannot be saved while the database is unavailable." });
  await db.transaction(async tx=>{
    for (const {key,value} of entries) {
      const def=SITE_SETTINGS_BY_KEY.get(key);
      if(!def) throw new TRPCError({code:"BAD_REQUEST",message:`Unknown setting: ${key}`});
      const v=normaliseSettingValue(def,value);
      await tx.insert(siteSettings).values({key,value:v,label:def.label,group:def.group})
        .onDuplicateKeyUpdate({set:{value:v,label:def.label,group:def.group}});
    }
  });
  return entries.length;
}

export const siteSettingsRouter = router({
  /** Public: registered public settings only (licence numbers only when their public switch is on). */
  getAll: publicProcedure.query(async () => publicSettings(await readStoredSettings())),

  /** Public: read a single public setting by key */
  get: publicProcedure
    .input(z.object({ key: z.string() }))
    .query(async ({ input }) => publicSettings(await readStoredSettings())[input.key] ?? ""),

  /** Admin: every registered setting (stored value or default), with labels, groups and storefront effect. */
  adminList: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Settings are unavailable while the database is unavailable." });
    const stored = await readStoredSettings();
    return SITE_SETTINGS.map(def=>({
      key:def.key,label:def.label,group:def.group,kind:def.kind,public:def.public,help:def.help??null,
      storefrontEffect:def.storefrontEffect,value:stored[def.key] ?? def.defaultValue,saved:def.key in stored,
    }));
  }),

  /** Admin: upsert a registered setting value */
  set: adminProcedure
    .input(z.object({ key: editableKey, value: z.string().max(2048) }))
    .mutation(async ({ input }) => { await saveSettings([input]); return { success: true }; }),

  /** Admin: bulk upsert registered settings atomically */
  setBulk: adminProcedure
    .input(z.array(z.object({ key: editableKey, value: z.string().max(2048) })).max(100))
    .mutation(async ({ input }) => ({ success: true, updated: await saveSettings(input) })),
});
