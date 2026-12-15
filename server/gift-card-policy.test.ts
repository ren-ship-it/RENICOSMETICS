import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PURCHASED_GIFT_CARD_MIN_DAYS, validateGiftCardExpiry } from "../shared/giftCardPolicy";

describe("gift card validity (ACCC 3-year minimum for purchased cards)", () => {
  it("rejects a purchased card shorter than three years", () => {
    expect(validateGiftCardExpiry("purchased", 365)).toMatch(/at least 3 years/);
    expect(validateGiftCardExpiry("purchased", PURCHASED_GIFT_CARD_MIN_DAYS - 1)).toMatch(/at least 3 years/);
  });
  it("accepts three years or longer, and no expiry", () => {
    expect(PURCHASED_GIFT_CARD_MIN_DAYS).toBeGreaterThanOrEqual(3 * 365 + 1);
    expect(validateGiftCardExpiry("purchased", PURCHASED_GIFT_CARD_MIN_DAYS)).toBeNull();
    expect(validateGiftCardExpiry("purchased", 3650)).toBeNull();
    expect(validateGiftCardExpiry("purchased", undefined)).toBeNull();
  });
  it("promotional cards may carry a shorter expiry", () => {
    expect(validateGiftCardExpiry("promotional", 30)).toBeNull();
  });
  it("the server issue procedure enforces the rule and requires a card type", () => {
    const src = readFileSync("server/loyalty.ts", "utf8");
    expect(src).toContain("kind: z.enum(GIFT_CARD_KINDS)");
    expect(src).toContain("validateGiftCardExpiry(input.kind, input.expiresInDays)");
  });
  it("existing cards are not altered by the migration (new column only)", () => {
    const sql = readFileSync("drizzle/0035_gift_card_kind.sql", "utf8");
    expect(sql).not.toMatch(/UPDATE/i);
    expect(sql).toMatch(/DEFAULT 'unspecified'/);
  });
});

describe("customer-facing rewards copy matches what the store actually provides", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  it("does not advertise unimplemented points earning or redemption", () => {
    const page = read("client/src/pages/LoyaltyPage.tsx");
    expect(page).not.toMatch(/1 point per \$1|\$5 off your next order|Earn points on every/);
  });
  it("does not advertise referral rewards while the programme is paused", () => {
    expect(read("client/src/pages/OrderConfirmationPage.tsx")).not.toMatch(/Give \$20, Get \$20|you both receive/);
    expect(read("client/src/pages/AccountPage.tsx")).not.toMatch(/they receive a welcome discount/);
    expect(read("client/src/pages/CheckoutPage.tsx")).not.toMatch(/will be auto-applied/);
  });
  it("membership benefits do not promise discounts or free shipping that checkout does not apply", () => {
    for (const p of ["server/membership.ts", "client/src/pages/ProtocolMembershipPage.tsx"]) {
      expect(read(p)).not.toMatch(/loyalty discount|Free standard shipping on every order|Dedicated account manager/);
    }
  });
});
