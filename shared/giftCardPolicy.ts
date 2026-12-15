/**
 * Gift card validity rules.
 *
 * ACCC (Australian Consumer Law, from 1 November 2019): most gift cards sold to
 * consumers must be redeemable for at least 3 years from the date of supply.
 * Exemptions include cards supplied free as part of a promotion and loyalty
 * rewards. Source: https://www.accc.gov.au/business/advertising-and-promotions/gift-cards-and-discount-vouchers
 * (checked 2026-12-16). This module enforces only the legal floor for newly
 * issued PURCHASED cards; it never shortens an existing card's validity.
 */
export const GIFT_CARD_KINDS = ["purchased", "promotional"] as const;
export type GiftCardKind = (typeof GIFT_CARD_KINDS)[number];
/** Three years from supply, counted generously (3 × 365 + 1 leap day). */
export const PURCHASED_GIFT_CARD_MIN_DAYS = 1096;

export function validateGiftCardExpiry(kind: GiftCardKind, expiresInDays: number | undefined): string | null {
  if (expiresInDays === undefined) return null; // no expiry: always permitted
  if (!Number.isInteger(expiresInDays) || expiresInDays < 1) return "Expiry must be a whole number of days.";
  if (kind === "purchased" && expiresInDays < PURCHASED_GIFT_CARD_MIN_DAYS)
    return `Purchased gift cards must be valid for at least 3 years (${PURCHASED_GIFT_CARD_MIN_DAYS} days) under Australian Consumer Law. Leave expiry blank for no expiry.`;
  return null;
}
