import { describe, expect, it } from "vitest";
import { DEFAULT_SHIPPING_POLICY, PROPOSED_CARRIER_RESTRICTIONS, shippingPolicySchema, shippingQuote } from "../shared/shippingPolicy";

const sudan = PROPOSED_CARRIER_RESTRICTIONS.find(r => r.country === "SD")!;

describe("temporary carrier restrictions", () => {
  it("active defaults are unchanged: no exclusions and no restrictions", () => {
    expect(DEFAULT_SHIPPING_POLICY.excludedCountries).toEqual([]);
    expect(DEFAULT_SHIPPING_POLICY.carrierRestrictions).toEqual([]);
  });
  it("the prepared Sudan record is inactive and carries carrier, source and verification date", () => {
    expect(sudan).toMatchObject({ carrier: "Australia Post", active: false, verifiedOn: "2026-12-16" });
    expect(sudan.sourceUrl).toBe("https://auspost.com.au/disruptions-and-updates/international-service-updates");
    expect(() => shippingPolicySchema.parse({ ...DEFAULT_SHIPPING_POLICY, carrierRestrictions: [sudan] })).not.toThrow();
  });
  it("Sudan is already refused today by the Standard Parcel coverage list (independent of the record)", () => {
    expect(shippingQuote(DEFAULT_SHIPPING_POLICY, 10000, "SD").available).toBe(false);
  });
  it("an inactive record changes nothing; an active record blocks a destination that would otherwise ship", () => {
    const nz = { ...sudan, country: "NZ", reason: "Synthetic test restriction" };
    expect(shippingQuote({ ...DEFAULT_SHIPPING_POLICY, carrierRestrictions: [nz] }, 10000, "NZ")).toMatchObject({ available: true, cents: 1995 });
    const blocked = shippingQuote({ ...DEFAULT_SHIPPING_POLICY, carrierRestrictions: [{ ...nz, active: true }] }, 10000, "NZ");
    expect(blocked.available).toBe(false);
    expect(blocked.message).toContain("temporarily suspended");
    expect(shippingQuote({ ...DEFAULT_SHIPPING_POLICY, carrierRestrictions: [{ ...nz, active: true }] }, 10000, "AU").available).toBe(true);
  });
  it("older saved policies without the new field still parse (backward compatible)", () => {
    const legacy = { domesticFeeCents: 995, internationalFeeCents: 1995, freeDomesticThresholdCents: 25000, thresholdInclusive: true, excludedCountries: ["RU"] };
    expect(shippingPolicySchema.parse(legacy).carrierRestrictions).toEqual([]);
  });
  it("rejects incomplete evidence", () => {
    expect(() => shippingPolicySchema.parse({ ...DEFAULT_SHIPPING_POLICY, carrierRestrictions: [{ ...sudan, sourceUrl: "not a url" }] })).toThrow();
    expect(() => shippingPolicySchema.parse({ ...DEFAULT_SHIPPING_POLICY, carrierRestrictions: [{ ...sudan, verifiedOn: "16/12/2026" }] })).toThrow();
  });
});
