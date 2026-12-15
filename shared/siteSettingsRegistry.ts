/**
 * Registry of the generic admin-editable site settings.
 *
 * Previously the settings table was never seeded and the save procedures only
 * ran UPDATE statements, so on a fresh database every admin save reported
 * success while persisting nothing. The registry lets the admin screen list
 * every supported setting (with its default) and lets the server upsert only
 * known keys, rejecting unknown ones instead of silently ignoring them.
 *
 * `public` settings are returned by the unauthenticated siteSettings.getAll
 * procedure. Private settings (certifications, internal notes) are never
 * returned to the storefront. Licence numbers are private unless the separate
 * `licence_numbers_public` switch is "true".
 */
export type SiteSettingKind = "text" | "textarea" | "email" | "url" | "boolean";

export interface SiteSettingDefinition {
  key: string;
  label: string;
  group: "general" | "homepage" | "social" | "contact" | "business" | "compliance" | "communications";
  kind: SiteSettingKind;
  public: boolean;
  /** Value used when the row does not exist. Storefront components keep their own matching fallbacks. */
  defaultValue: string;
  help?: string;
  /** False when no storefront component currently reads the value (stored only). */
  storefrontEffect: boolean;
}

export const SITE_SETTINGS: readonly SiteSettingDefinition[] = [
  { key: "footer_tagline", label: "Footer tagline", group: "general", kind: "textarea", public: true, defaultValue: "", storefrontEffect: true, help: "Leave blank to use the standard tagline." },
  { key: "announcement_bar_text", label: "Announcement bar", group: "general", kind: "textarea", public: true, defaultValue: "", storefrontEffect: true, help: "Leave blank to show the free-shipping threshold. Shipping promises are always generated from the shipping settings." },
  { key: "press_strip_headline", label: "\"Our Standard\" headline", group: "homepage", kind: "textarea", public: true, defaultValue: "", storefrontEffect: false, help: "Stored only: the \"Our Standard\" section is not currently placed on the homepage." },
  { key: "press_strip_subtext", label: "\"Our Standard\" supporting line", group: "homepage", kind: "textarea", public: true, defaultValue: "", storefrontEffect: false },
  { key: "press_strip_cta_label", label: "\"Our Standard\" button label", group: "homepage", kind: "text", public: true, defaultValue: "", storefrontEffect: false },
  { key: "press_strip_cta_href", label: "\"Our Standard\" button link", group: "homepage", kind: "text", public: true, defaultValue: "", storefrontEffect: false },
  { key: "social_instagram", label: "Instagram URL", group: "social", kind: "url", public: true, defaultValue: "https://instagram.com/renicosmetics", storefrontEffect: true },
  { key: "social_facebook", label: "Facebook URL", group: "social", kind: "url", public: true, defaultValue: "https://facebook.com/renicosmetics", storefrontEffect: true },
  { key: "social_tiktok", label: "TikTok URL", group: "social", kind: "url", public: true, defaultValue: "https://tiktok.com/@renicosmetics", storefrontEffect: true },
  { key: "social_youtube", label: "YouTube URL", group: "social", kind: "url", public: true, defaultValue: "", storefrontEffect: true, help: "Leave blank to hide." },
  { key: "contact_email", label: "Contact email", group: "contact", kind: "email", public: true, defaultValue: "", storefrontEffect: false, help: "Customer support email shown in delivery information is managed in Shipping & Packaging." },
  { key: "contact_phone", label: "Contact phone", group: "contact", kind: "text", public: true, defaultValue: "", storefrontEffect: false },
  { key: "contact_address", label: "Contact address", group: "contact", kind: "textarea", public: true, defaultValue: "", storefrontEffect: false },
  { key: "business_name", label: "Legal business name", group: "business", kind: "text", public: true, defaultValue: "", storefrontEffect: false },
  { key: "business_abn", label: "ABN", group: "business", kind: "text", public: true, defaultValue: "92 692 713 821", storefrontEffect: true, help: "Shown in the footer." },
  { key: "business_address", label: "Business address", group: "business", kind: "textarea", public: true, defaultValue: "", storefrontEffect: false },
  { key: "licence_numbers", label: "Licence numbers", group: "compliance", kind: "textarea", public: false, defaultValue: "", storefrontEffect: true, help: "Private unless \"Show licence numbers publicly\" is on." },
  { key: "licence_numbers_public", label: "Show licence numbers publicly", group: "compliance", kind: "boolean", public: true, defaultValue: "false", storefrontEffect: true, help: "Shows the licence numbers in the footer when on." },
  { key: "certifications_private", label: "Certifications (private record)", group: "compliance", kind: "textarea", public: false, defaultValue: "", storefrontEffect: false, help: "Private record only. Never displayed on the website. Record only certifications held by Reni Cosmetics itself." },
  { key: "enquiry_ack_email_enabled", label: "Send automatic enquiry acknowledgement email", group: "communications", kind: "boolean", public: true, defaultValue: "false", storefrontEffect: true, help: "Off until approved. When on, customers receive an automated email confirming their enquiry was saved, with its reference. It does not say staff have reviewed it." },
] as const;

export const SITE_SETTINGS_BY_KEY: ReadonlyMap<string, SiteSettingDefinition> = new Map(SITE_SETTINGS.map(s => [s.key, s]));

export function isRegisteredSiteSetting(key: string): boolean {
  return SITE_SETTINGS_BY_KEY.has(key);
}

export function normaliseSettingValue(def: SiteSettingDefinition, value: string): string {
  if (def.kind === "boolean") return value === "true" ? "true" : "false";
  return value.trim();
}

/** Public projection: only public keys; licence numbers only behind their visibility switch. */
export function publicSettings(stored: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const def of SITE_SETTINGS) {
    if (!def.public) continue;
    // A stored empty value is meaningful (e.g. a cleared social URL hides the icon);
    // an unset value with an empty default is omitted so storefront fallbacks apply.
    if (def.key in stored) out[def.key] = stored[def.key];
    else if (def.defaultValue !== "") out[def.key] = def.defaultValue;
  }
  if (out.licence_numbers_public === "true" && stored.licence_numbers?.trim()) out.licence_numbers = stored.licence_numbers.trim();
  return out;
}

export function settingEnabled(stored: Record<string, string>, key: string): boolean {
  const def = SITE_SETTINGS_BY_KEY.get(key);
  return (stored[key] ?? def?.defaultValue ?? "false") === "true";
}
