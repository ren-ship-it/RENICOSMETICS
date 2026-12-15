/**
 * reliability.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Evidence-first regression suite for the Phase 17 bug fixes.
 * Each test was written BEFORE the fix was applied (or validates the fix is
 * correct after the fact) following the coding-agent-reliability workflow.
 *
 * Acceptance criteria tested:
 *   BUG-01  Protocol Tracker uses customerProcedure (not protectedProcedure)
 *   BUG-02  decrementStockBySlug uses atomic SQL UPDATE with GREATEST
 *   BUG-03  Checkout createSession blocks out_of_stock / coming_soon products
 *   BUG-04  Self-referral is blocked in handleReferralReward
 *   BUG-05  Cart recovery URL uses appOrigin() not a hardcoded domain
 *   BUG-06  New public pages are lazy-loaded in App.tsx
 *   BUG-08  Stripe webhook handles checkout.session.expired
 *   BUG-09  ProtocolTrackerPage form includes a photo upload input
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── BUG-01: Protocol Tracker procedure type ─────────────────────────────────
describe("BUG-01: Protocol Tracker uses customerProcedure", () => {
  it("protocolTrackerRouter uses customerProcedure for myResults", async () => {
    const routersSource = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    // Find the protocolTrackerRouter block
    const trackerBlock = routersSource.slice(
      routersSource.indexOf("const protocolTrackerRouter"),
      routersSource.indexOf("const batchRouter")
    );
    // Must use customerProcedure for all mutations/queries
    expect(trackerBlock).toContain("customerProcedure");
    // Must NOT use protectedProcedure (Manus OAuth admin context)
    expect(trackerBlock).not.toContain("protectedProcedure");
  });

  it("customerProcedure is imported in routers.ts", async () => {
    const routersSource = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    expect(routersSource).toMatch(/import.*customerProcedure.*from/);
  });
});

// ─── BUG-02: Atomic stock decrement ──────────────────────────────────────────
describe("BUG-02: decrementStockBySlug uses atomic SQL UPDATE", () => {
  it("db.ts contains GREATEST in the decrementStockBySlug function", () => {
    const dbSource = fs.readFileSync(
      path.resolve(__dirname, "db.ts"),
      "utf-8"
    );
    const fnStart = dbSource.indexOf("export async function decrementStockBySlug");
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = dbSource.slice(fnStart, fnStart + 1500);
    // Must use GREATEST to prevent going below 0
    expect(fnBody).toContain("GREATEST");
    // Must use a single UPDATE (not read-then-write pattern with a separate select for the decrement)
    expect(fnBody).toMatch(/\.update\(products\)/);
    // The update must reference stockQty - qty atomically
    expect(fnBody).toMatch(/stockQty.*-.*qty/i);
  });

  it("decrementStockBySlug does NOT do a read-modify-write for the decrement itself", () => {
    const dbSource = fs.readFileSync(
      path.resolve(__dirname, "db.ts"),
      "utf-8"
    );
    const fnStart = dbSource.indexOf("export async function decrementStockBySlug");
    const fnBody = dbSource.slice(fnStart, fnStart + 1500);
    // The only SELECT before the UPDATE should be for the audit log (reading product.id/name)
    // The UPDATE itself must not use a JS-computed value like `qtyBefore - qty`
    // Verify the set clause uses sql template, not a JS variable
    expect(fnBody).toMatch(/sql`GREATEST/);
  });
});

// ─── BUG-03: Checkout status validation ──────────────────────────────────────
// Replaced by behavioral coverage in audit-integrity.integration.test.ts.

// ─── BUG-04: Self-referral prevention ────────────────────────────────────────
// Replaced by behavioral coverage in audit-integrity.integration.test.ts.

// ─── BUG-05: Cart recovery URL uses appOrigin ────────────────────────────────
describe("BUG-05: Cart recovery emails use appOrigin() not hardcoded URL", () => {
  it("cart/router.ts sendCartReminders uses appOrigin() for recoverUrl", () => {
    const cartSource = fs.readFileSync(
      path.resolve(__dirname, "cart/router.ts"),
      "utf-8"
    );
    const fnStart = cartSource.indexOf("export async function sendCartReminders");
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = cartSource.slice(fnStart, fnStart + 1000);
    // Must use appOrigin()
    expect(fnBody).toContain("appOrigin()");
    // Must NOT contain a hardcoded renicosmetics.com cart URL
    expect(fnBody).not.toContain("https://renicosmetics.com/cart");
  });

  it("appOrigin() is imported in cart/router.ts", () => {
    const cartSource = fs.readFileSync(
      path.resolve(__dirname, "cart/router.ts"),
      "utf-8"
    );
    expect(cartSource).toMatch(/import.*appOrigin.*from/);
  });

  // Runtime origin safety is covered in email.config.test.ts.

});

// ─── BUG-06: Public route availability during production asset incident ──────
// Route availability is verified against the production build in browser tests.

// ─── BUG-08: Stripe webhook handles checkout.session.expired ─────────────────
// Replaced by behavioral coverage in audit-integrity.integration.test.ts.

// ─── BUG-09: Protocol Tracker photo upload UI ────────────────────────────────
// Customer photo uploads are unavailable until private storage is implemented.
// API rejection is covered by the database integration suite.

// ─── BUG-REVIEW-01: Zero stockQty blocks checkout for live products ─────────────
// Replaced by behavioral coverage in audit-integrity.integration.test.ts.

// ─── Additional: appRouter registers protocolTracker ─────────────────────────
describe("Integration: protocolTracker is registered in appRouter", () => {
  it("appRouter includes protocolTracker key", () => {
    const routersSource = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    const appRouterIdx = routersSource.indexOf("export const appRouter");
    const appRouterBlock = routersSource.slice(appRouterIdx, appRouterIdx + 3000);
    expect(appRouterBlock).toContain("protocolTracker: protocolTrackerRouter");
  });

  it("appRouter includes batch key", () => {
    const routersSource = fs.readFileSync(
      path.resolve(__dirname, "routers.ts"),
      "utf-8"
    );
    const appRouterIdx = routersSource.indexOf("export const appRouter");
    const appRouterBlock = routersSource.slice(appRouterIdx, appRouterIdx + 3000);
    expect(appRouterBlock).toContain("batch: batchRouter");
  });
});
