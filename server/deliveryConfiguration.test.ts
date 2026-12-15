import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPLIMENTARY_GIFT_POLICY,
  DEFAULT_PACKAGING_POLICY,
  EXPRESS_UNAVAILABLE_CUSTOMER_COPY,
  expressDeliveryCustomerCopy,
  qualifiesForComplimentaryGift,
  planPackaging,
  reconcileComplimentaryGiftLines,
} from "../shared/deliveryConfiguration";
import { COUNTRY_CODES, COUNTRY_OPTIONS, DEFAULT_SHIPPING_POLICY } from "../shared/shippingPolicy";
import { requireRecentStaffAuth } from "./staffPolicy";

describe("canonical delivery configuration rules", () => {
  it("keeps ISO values authoritative while presenting country labels alphabetically", () => {
    expect(COUNTRY_OPTIONS.map(option => option.code).sort()).toEqual([...COUNTRY_CODES].sort());
    expect(COUNTRY_OPTIONS.map(option => option.label)).toEqual(
      [...COUNTRY_OPTIONS.map(option => option.label)].sort((left, right) => left.localeCompare(right, "en", { sensitivity: "base" })),
    );
  });

  it("keeps express diagnostics out of customer copy while preserving the available-state explanation", () => {
    expect(expressDeliveryCustomerCopy("unconfigured")).toBe(EXPRESS_UNAVAILABLE_CUSTOMER_COPY);
    expect(expressDeliveryCustomerCopy("unconfigured")).not.toContain("carrier quote connection");
    expect(expressDeliveryCustomerCopy("available")).toContain("verified carrier quote");
  });

  it("uses exact discounted-subtotal boundaries for the complimentary gift", () => {
    const policy = { ...DEFAULT_COMPLIMENTARY_GIFT_POLICY, thresholdCents: 25_000 };
    expect(qualifiesForComplimentaryGift(policy, 24_999)).toBe(false);
    expect(qualifiesForComplimentaryGift(policy, 25_000)).toBe(true);
    expect(qualifiesForComplimentaryGift(policy, 25_001)).toBe(true);
    expect(qualifiesForComplimentaryGift({ ...policy, enabled: false }, 25_000)).toBe(false);
  });

  it("removes a persisted complimentary gift when the current server policy no longer qualifies the cart", () => {
    const paidLine = { slug: "neurovectrix-core", priceNum: 295, quantity: 1 };
    const giftLine = { slug: DEFAULT_COMPLIMENTARY_GIFT_POLICY.productSlug, priceNum: 0, quantity: 1 };
    const belowThreshold = reconcileComplimentaryGiftLines(
      [paidLine, giftLine],
      { ...DEFAULT_COMPLIMENTARY_GIFT_POLICY, thresholdCents: 30_000 },
    );
    expect(belowThreshold).toEqual([paidLine]);
    expect(
      reconcileComplimentaryGiftLines([paidLine, giftLine], DEFAULT_COMPLIMENTARY_GIFT_POLICY),
    ).toEqual([paidLine, giftLine]);
  });

  it("caps an eligible configured gift to one line and removes duplicate local gift lines", () => {
    const paidLine = { slug: "neurovectrix-core", priceNum: 295, quantity: 1 };
    const overQuantityGift = { slug: DEFAULT_COMPLIMENTARY_GIFT_POLICY.productSlug, priceNum: 0, quantity: 4 };
    const duplicateGift = { slug: DEFAULT_COMPLIMENTARY_GIFT_POLICY.productSlug, priceNum: 0, quantity: 1 };
    expect(reconcileComplimentaryGiftLines([paidLine, overQuantityGift, duplicateGift], DEFAULT_COMPLIMENTARY_GIFT_POLICY))
      .toEqual([paidLine, { ...overQuantityGift, quantity: 1 }]);
  });

  it("adds the box tare once per parcel and does not assume an over-capacity single parcel", () => {
    const policy = {
      ...DEFAULT_PACKAGING_POLICY,
      productWeights: [{ productSlug: "neurovectrix-core", grams: 45, status: "estimated" as const }],
    };
    expect(planPackaging(policy, [{ productSlug: "neurovectrix-core", quantity: 4 }])).toMatchObject({ available: true, parcels: 1, totalGrams: 309, estimatedWeight: true });
    expect(planPackaging(policy, [{ productSlug: "neurovectrix-core", quantity: 5 }])).toMatchObject({ available: false, message: expect.stringContaining("multi-parcel") });
    expect(planPackaging({ ...policy, overCapacityHandling: "multiple_parcels" }, [{ productSlug: "neurovectrix-core", quantity: 5 }])).toMatchObject({ available: true, parcels: 2, totalGrams: 483 });
  });

  it("keeps the approved default shipping rates", () => {
    expect(DEFAULT_SHIPPING_POLICY).toMatchObject({ domesticFeeCents: 995, internationalFeeCents: 1995, freeDomesticThresholdCents: 25_000, thresholdInclusive: true });
  });

  it("requires recent admin authentication before delivery policy changes", () => {
    expect(() => requireRecentStaffAuth("deliveryConfiguration.update", undefined, 1_000)).toThrow(/verify your password/i);
    expect(() => requireRecentStaffAuth("deliveryConfiguration.update", 1_000, 1_001)).not.toThrow();
  });
});
