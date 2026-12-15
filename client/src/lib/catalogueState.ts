/**
 * Catalogue state contract.
 *
 * The storefront catalogue request can be pending, failed, successful-but-empty
 * or successful with rows. These are different facts and must never collapse to
 * one another: a temporary outage must not look like a missing product, and the
 * static presentation fallback must not be described as confirmed live stock.
 *
 * This module is pure so the contract can be unit-tested without React.
 */

export type CatalogueState =
  /** First request in flight, nothing confirmed yet. */
  | "loading"
  /** Live rows loaded from the authoritative server catalogue. */
  | "ready"
  /** Server answered successfully and reported no public products. */
  | "empty"
  /** Request failed and no earlier successful answer exists. */
  | "unavailable";

export interface CatalogueQuerySnapshot {
  /** True while the first request has no data and has not failed. */
  isPending: boolean;
  /** True when the latest request failed. */
  isError: boolean;
  /** Data from the latest or any earlier successful response. */
  rows: readonly unknown[] | undefined;
}

export interface CatalogueStatus {
  state: CatalogueState;
  /**
   * True when the displayed catalogue is the built-in presentation fallback
   * rather than rows returned by the server.
   */
  isFallback: boolean;
  /**
   * True when a refresh failed after an earlier successful answer. The earlier
   * rows are still shown, but they are labelled as previously confirmed.
   */
  isStale: boolean;
  /** Only live server rows can confirm price, availability and stock. */
  availabilityConfirmed: boolean;
}

export function classifyCatalogue(q: CatalogueQuerySnapshot): CatalogueStatus {
  const rows = q.rows;
  if (rows !== undefined) {
    if (rows.length === 0) {
      return { state: "empty", isFallback: true, isStale: q.isError, availabilityConfirmed: false };
    }
    return { state: "ready", isFallback: false, isStale: q.isError, availabilityConfirmed: !q.isError };
  }
  if (q.isError) {
    return { state: "unavailable", isFallback: true, isStale: false, availabilityConfirmed: false };
  }
  return { state: "loading", isFallback: true, isStale: false, availabilityConfirmed: false };
}

export type ProductResolution =
  | { kind: "found"; availabilityConfirmed: boolean }
  /** The catalogue has not answered yet; do not claim the product is missing. */
  | { kind: "loading" }
  /** The catalogue could not be reached; do not claim the product is missing. */
  | { kind: "unavailable" }
  /** An authoritative response was received and contains no such product. */
  | { kind: "missing" };

/**
 * Decide what a product page may say about a slug.
 * `found` is whether the slug exists in whichever list is currently displayed.
 */
export function resolveProduct(found: boolean, status: CatalogueStatus): ProductResolution {
  if (found) return { kind: "found", availabilityConfirmed: status.availabilityConfirmed };
  switch (status.state) {
    case "loading":
      return { kind: "loading" };
    case "unavailable":
      return { kind: "unavailable" };
    case "ready":
    case "empty":
      // A stale (previously confirmed) answer is still the best authority we
      // have; a failed refresh does not turn a known-absent slug into "unknown".
      return { kind: "missing" };
  }
}

/** Whether the displayed product may be offered for purchase right now. */
export function purchasable(
  status: CatalogueStatus,
  productStatus: "live" | "coming_soon" | "out_of_stock",
): { allowed: boolean; reason?: "catalogue_empty" | "product_status" } {
  if (status.state === "empty") return { allowed: false, reason: "catalogue_empty" };
  if (productStatus !== "live") return { allowed: false, reason: "product_status" };
  return { allowed: true };
}
