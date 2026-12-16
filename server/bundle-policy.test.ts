import { describe, expect, it } from "vitest";
import {
  ACTIVE_BUNDLE_POLICY,
  BUNDLE_PRODUCT_SLUGS,
  COMPLIMENTARY_GIFT_SLUG,
  calculateBundleDiscount,
  countCompleteProtocolSets,
  getBundlePricing,
} from "../shared/bundle";

const PRICES: Record<string, number> = { "neurovectrix-core": 295, receptorlift: 320, stressdefense: 310, dermashield: 265 };
const line = (slug: string, quantity = 1, priceNum = PRICES[slug] ?? 100) => ({ slug, priceNum, quantity });
const set = (n = 1) => BUNDLE_PRODUCT_SLUGS.map(slug => line(slug, n));
const gift = { slug: COMPLIMENTARY_GIFT_SLUG, priceNum: 0, quantity: 1 };
const PROPOSED = "per-complete-set" as const;
const RELEASED = "exact-one-set" as const;

describe("protocol bundle policy", () => {
  it("keeps the released exact-one-set rule active until the owner approves the proposed policy", () => {
    expect(ACTIVE_BUNDLE_POLICY).toBe("exact-one-set");
    expect(calculateBundleDiscount(set(1))).toBe(90);
    expect(calculateBundleDiscount([...set(1), line("neurovectrix-core")])).toBe(0);
    expect(calculateBundleDiscount(set(2))).toBe(0);
  });

  describe("proposed per-complete-set policy (not active)", () => {
    it("one complete set receives A$90 off (A$1,190 -> A$1,100)", () => {
      const p = getBundlePricing(set(1), COMPLIMENTARY_GIFT_SLUG, PROPOSED);
      expect(p).toEqual({ eligible: true, merchandiseSubtotal: 1190, bundleDiscount: 90, discountedMerchandiseTotal: 1100 });
    });
    it("one set plus another individual product keeps the A$90 saving", () => {
      expect(calculateBundleDiscount([...set(1), line("neurovectrix-core")], COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(90);
      expect(calculateBundleDiscount([...set(1), line("unrelated-product", 1, 80)], COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(90);
    });
    it("two complete sets receive A$180 off", () => {
      expect(calculateBundleDiscount(set(2), COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(180);
      expect(getBundlePricing(set(2), COMPLIMENTARY_GIFT_SLUG, PROPOSED).discountedMerchandiseTotal).toBe(2380 - 180);
    });
    it("an incomplete second set earns no additional saving", () => {
      const lines = [...set(1), line("neurovectrix-core"), line("receptorlift"), line("stressdefense")];
      expect(countCompleteProtocolSets(lines)).toBe(1);
      expect(calculateBundleDiscount(lines, COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(90);
    });
    it("a partial protocol earns nothing", () => {
      expect(calculateBundleDiscount(set(1).slice(0, 3), COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(0);
    });
    it("a complimentary gift neither invalidates nor creates a qualifying protocol", () => {
      expect(calculateBundleDiscount([...set(1), gift], COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(90);
      expect(calculateBundleDiscount([gift], COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(0);
    });
    it("counts quantities spread across duplicate cart lines", () => {
      const lines = [...set(1), ...set(1)];
      expect(countCompleteProtocolSets(lines)).toBe(2);
    });
    it("never exceeds the merchandise subtotal and ignores non-positive or fractional quantities", () => {
      expect(calculateBundleDiscount([line("neurovectrix-core", 0)], COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(0);
      expect(calculateBundleDiscount(set(1).map(l => ({ ...l, quantity: 1.9 })), COMPLIMENTARY_GIFT_SLUG, PROPOSED)).toBe(90);
    });
  });

  it("released policy is unchanged by the proposal for every previous case", () => {
    expect(calculateBundleDiscount(set(1), COMPLIMENTARY_GIFT_SLUG, RELEASED)).toBe(90);
    expect(calculateBundleDiscount([...set(1), gift], COMPLIMENTARY_GIFT_SLUG, RELEASED)).toBe(90);
    expect(calculateBundleDiscount(set(1).slice(0, 3), COMPLIMENTARY_GIFT_SLUG, RELEASED)).toBe(0);
  });
});

describe("proposed per-complete-set rule with other charges, GST and refunds (arithmetic)", async () => {
  const { getBundlePricing, parseBundlePolicy } = await import("../shared/bundle");
  const { refundTotals } = await import("./commerce/rules");
  const set = (qty: number, extra: Array<{ slug: string; priceAud: number; quantity: number }> = []) => [
    { slug: "neurovectrix-core", priceAud: 295, quantity: qty },
    { slug: "receptorlift", priceAud: 295, quantity: qty },
    { slug: "stressdefense", priceAud: 300, quantity: qty },
    { slug: "dermashield", priceAud: 300, quantity: qty },
    ...extra,
  ];
  it("a removed product removes the saving", () => {
    const lines = set(1).filter(l => l.slug !== "dermashield");
    expect(getBundlePricing(lines, undefined, "per-complete-set").bundleDiscount).toBe(0);
  });
  it("stacks correctly with shipping and gift-card credit; GST is 1/11 of the GST-inclusive total", () => {
    const p = getBundlePricing(set(2, [{ slug: "night-renewal", priceAud: 80, quantity: 1 }]), undefined, "per-complete-set");
    expect(p.bundleDiscount).toBe(180);
    const subtotalC = Math.round(p.discountedMerchandiseTotal * 100);
    expect(subtotalC).toBe((2 * 1190 + 80 - 180) * 100);
    const shippingC = 0; // above the A$250 free-shipping threshold
    const giftC = 5000;
    const chargedC = subtotalC + shippingC - giftC;
    expect(chargedC).toBe(223000);
    expect(Math.round((subtotalC + shippingC) / 11)).toBe(20727); // GST included in the order value
  });
  it("full and partial refunds are bounded by the amount actually charged", () => {
    const charged = 223000;
    expect(refundTotals(charged, 0, charged)).toEqual({ cumulative: charged, full: true });
    const first = refundTotals(charged, 0, 59500);
    expect(first.full).toBe(false);
    expect(refundTotals(charged, first.cumulative, charged - first.cumulative).full).toBe(true);
    expect(() => refundTotals(charged, first.cumulative, charged)).toThrow("exceeds");
  });
  it("an unknown saved value falls back to the released rule", () => {
    expect(parseBundlePolicy("anything")).toBe("exact-one-set");
    expect(parseBundlePolicy(undefined)).toBe("exact-one-set");
  });
});
