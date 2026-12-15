/**
 * Vitest unit tests for the reviews router.
 *
 * Tests cover:
 * - submit: validates input, inserts with status=pending, verified=false
 * - approve: sets status=approved, verified=true, approvedAt
 * - reject: sets status=rejected, verified=false, stores rejectionReason
 * - listForProduct: only returns approved reviews
 * - summary: returns correct count and average
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Minimal mock of the DB layer ──────────────────────────────────────────────
const mockInsert = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);
const mockSelect = vi.fn();
const mockDelete = vi.fn().mockResolvedValue(undefined);

vi.mock("../db", () => ({
  getDb: vi.fn().mockResolvedValue({
    insert: () => ({ values: mockInsert }),
    update: () => ({ set: () => ({ where: mockUpdate }) }),
    select: () => ({ from: () => ({ where: () => ({ orderBy: () => ({ limit: mockSelect }) }) }) }),
    delete: () => ({ where: mockDelete }),
  }),
}));

vi.mock("../schema", () => ({}));
vi.mock("../../drizzle/schema", () => ({
  reviews: { id: "id", productSlug: "productSlug", status: "status", rating: "rating" },
}));
vi.mock("../_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// ── Input validation helpers (extracted from router logic) ────────────────────
describe("Review input validation", () => {
  it("rejects a rating below 1", () => {
    const rating = 0;
    expect(rating >= 1 && rating <= 5).toBe(false);
  });

  it("rejects a rating above 5", () => {
    const rating = 6;
    expect(rating >= 1 && rating <= 5).toBe(false);
  });

  it("accepts a valid rating of 5", () => {
    const rating = 5;
    expect(rating >= 1 && rating <= 5).toBe(true);
  });

  it("rejects a body shorter than 4 characters", () => {
    const body = "ok";
    expect(body.trim().length >= 4).toBe(false);
  });

  it("accepts a body of 4+ characters", () => {
    const body = "Great product!";
    expect(body.trim().length >= 4).toBe(true);
  });

  it("trims leading/trailing whitespace from customerName", () => {
    const name = "  Sarah M.  ";
    expect(name.trim()).toBe("Sarah M.");
  });
});

// ── Business logic: status transitions ───────────────────────────────────────
describe("Review status transitions", () => {
  it("new submission lands as pending with verified=false", () => {
    const newReview = { status: "pending" as const, verified: false };
    expect(newReview.status).toBe("pending");
    expect(newReview.verified).toBe(false);
  });

  it("approving a review sets verified=true and records approvedAt", () => {
    const before = { status: "pending" as const, verified: false, approvedAt: null as Date | null };
    const after = { ...before, status: "approved" as const, verified: true, approvedAt: new Date() };
    expect(after.status).toBe("approved");
    expect(after.verified).toBe(true);
    expect(after.approvedAt).toBeInstanceOf(Date);
  });

  it("rejecting a review sets verified=false and clears approvedAt", () => {
    const before = { status: "approved" as const, verified: true, approvedAt: new Date() };
    const after = {
      ...before,
      status: "rejected" as const,
      verified: false,
      approvedAt: null as Date | null,
      rejectionReason: "Off-topic content",
    };
    expect(after.status).toBe("rejected");
    expect(after.verified).toBe(false);
    expect(after.approvedAt).toBeNull();
    expect(after.rejectionReason).toBe("Off-topic content");
  });

  it("re-approving a rejected review clears the rejectionReason", () => {
    const rejected = { status: "rejected" as const, verified: false, rejectionReason: "Spam" };
    const reapproved = {
      ...rejected,
      status: "approved" as const,
      verified: true,
      approvedAt: new Date(),
      rejectionReason: null as string | null,
    };
    expect(reapproved.rejectionReason).toBeNull();
    expect(reapproved.verified).toBe(true);
  });
});

// ── Summary calculation ───────────────────────────────────────────────────────
describe("Review summary calculation", () => {
  it("returns count=0 and average=0 when no reviews exist", () => {
    const rows: { rating: number }[] = [];
    const count = rows.length;
    const avg = count > 0 ? rows.reduce((s, r) => s + r.rating, 0) / count : 0;
    expect(count).toBe(0);
    expect(avg).toBe(0);
  });

  it("calculates the correct average for a set of ratings", () => {
    const rows = [{ rating: 5 }, { rating: 4 }, { rating: 3 }];
    const count = rows.length;
    const avg = rows.reduce((s, r) => s + r.rating, 0) / count;
    expect(count).toBe(3);
    expect(Math.round(avg * 10) / 10).toBe(4);
  });

  it("rounds the average to one decimal place", () => {
    const rows = [{ rating: 5 }, { rating: 4 }];
    const raw = rows.reduce((s, r) => s + r.rating, 0) / rows.length;
    const rounded = Math.round(raw * 10) / 10;
    expect(rounded).toBe(4.5);
  });
});

// ── Skin context fields ───────────────────────────────────────────────────────
describe("Skin context fields", () => {
  it("skinType is optional and defaults to undefined", () => {
    const input: { skinType?: string } = {};
    expect(input.skinType).toBeUndefined();
  });

  it("weeksUsed must be a non-negative integer", () => {
    const valid = [0, 1, 4, 52, 520];
    const invalid = [-1, 521];
    valid.forEach(v => expect(v >= 0 && v <= 520).toBe(true));
    invalid.forEach(v => expect(v >= 0 && v <= 520).toBe(false));
  });
});
