import { siteSettings } from "../../drizzle/schema";
import { getDb } from "../db";
import { settingEnabled } from "../../shared/siteSettingsRegistry";

/** Raw stored settings (private and public). Server-side use only. */
export async function readStoredSettings(): Promise<Record<string, string>> {
  const db = await getDb();
  if (!db) return {};
  const rows = await db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings);
  return Object.fromEntries(rows.map(r => [r.key, r.value]));
}

/** Boolean switch; unavailable storage reads as the registered default (all switches default off). */
export async function isSettingEnabled(key: string): Promise<boolean> {
  return settingEnabled(await readStoredSettings().catch(() => ({})), key);
}
