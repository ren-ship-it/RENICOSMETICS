import { describe, expect, it } from "vitest";
import { classifyCatalogue, purchasable, resolveProduct } from "../client/src/lib/catalogueState";

const rows = [{ slug: "a" }];

describe("catalogue state contract", () => {
  it("distinguishes loading, ready, empty and unavailable", () => {
    expect(classifyCatalogue({ isPending: true, isError: false, rows: undefined }).state).toBe("loading");
    expect(classifyCatalogue({ isPending: false, isError: false, rows }).state).toBe("ready");
    expect(classifyCatalogue({ isPending: false, isError: false, rows: [] }).state).toBe("empty");
    expect(classifyCatalogue({ isPending: false, isError: true, rows: undefined }).state).toBe("unavailable");
  });

  it("only live rows confirm availability; fallback never does", () => {
    expect(classifyCatalogue({ isPending: true, isError: false, rows: undefined }).availabilityConfirmed).toBe(false);
    expect(classifyCatalogue({ isPending: false, isError: true, rows: undefined }).availabilityConfirmed).toBe(false);
    expect(classifyCatalogue({ isPending: false, isError: false, rows: [] }).availabilityConfirmed).toBe(false);
    expect(classifyCatalogue({ isPending: false, isError: false, rows }).availabilityConfirmed).toBe(true);
  });

  it("keeps previously confirmed rows but labels them stale after a failed refresh", () => {
    const s = classifyCatalogue({ isPending: false, isError: true, rows });
    expect(s.state).toBe("ready");
    expect(s.isStale).toBe(true);
    expect(s.isFallback).toBe(false);
    expect(s.availabilityConfirmed).toBe(false);
  });

  it("never reports a missing product while loading or unavailable", () => {
    const loading = classifyCatalogue({ isPending: true, isError: false, rows: undefined });
    const down = classifyCatalogue({ isPending: false, isError: true, rows: undefined });
    expect(resolveProduct(false, loading).kind).toBe("loading");
    expect(resolveProduct(false, down).kind).toBe("unavailable");
  });

  it("reports a confirmed missing product only from an authoritative answer", () => {
    expect(resolveProduct(false, classifyCatalogue({ isPending: false, isError: false, rows })).kind).toBe("missing");
    expect(resolveProduct(false, classifyCatalogue({ isPending: false, isError: false, rows: [] })).kind).toBe("missing");
    expect(resolveProduct(false, classifyCatalogue({ isPending: false, isError: true, rows })).kind).toBe("missing");
  });

  it("found products carry whether availability was actually confirmed", () => {
    const down = classifyCatalogue({ isPending: false, isError: true, rows: undefined });
    expect(resolveProduct(true, down)).toEqual({ kind: "found", availabilityConfirmed: false });
  });

  it("an empty authoritative catalogue is not purchasable; non-live statuses are not purchasable", () => {
    const empty = classifyCatalogue({ isPending: false, isError: false, rows: [] });
    const ready = classifyCatalogue({ isPending: false, isError: false, rows });
    expect(purchasable(empty, "live")).toEqual({ allowed: false, reason: "catalogue_empty" });
    expect(purchasable(ready, "out_of_stock")).toEqual({ allowed: false, reason: "product_status" });
    expect(purchasable(ready, "live").allowed).toBe(true);
  });
});
