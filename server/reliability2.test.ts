/**
 * reliability2.test.ts
 * Second coding-agent-reliability pass — 6 confirmed bugs.
 * Tests are written BEFORE patches so they fail first, then pass after fixes.
 *
 * BUG-A: win_back heartbeat — no sent guard, re-sends every week
 * BUG-B: birthday_emails — no birthdaySentAt guard, sends every day on birthday
 * BUG-C: reorder_reminders — no reorder check, sends to all 60-75 day orders every run
 * BUG-D: postQuizFollowup — products array always empty []
 * BUG-E: hardcoded renicosmetics.com URLs in win_back + review_prompt_emails
 * BUG-F: getAllSubscribers and getAllWaitlist have no row limit
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const heartbeatSrc = fs.readFileSync(
  path.resolve(__dirname, "../server/heartbeat.ts"),
  "utf-8"
);
const dbSrc = fs.readFileSync(
  path.resolve(__dirname, "../server/db.ts"),
  "utf-8"
);
const schemaSrc = fs.readFileSync(
  path.resolve(__dirname, "../drizzle/schema.ts"),
  "utf-8"
);

// ─── BUG-A: win_back sent guard ────────────────────────────────────────────────
describe("BUG-A: win_back heartbeat sent guard", () => {
  it("customers schema must have a winBackSentAt column to prevent duplicate sends", () => {
    // Without this column the heartbeat has no way to record that an email was sent
    expect(schemaSrc).toMatch(/winBackSentAt/);
  });

  it("runWinBack must query winBackSentAt to skip recently-emailed customers", () => {
    // The function must filter by winBackSentAt IS NULL or < 90 days ago
    const winBackFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runWinBack"),
      heartbeatSrc.indexOf("async function runReorderReminders")
    );
    expect(winBackFn).toMatch(/winBackSentAt/);
  });

  it("runWinBack must update winBackSentAt after sending to prevent re-send", () => {
    const winBackFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runWinBack"),
      heartbeatSrc.indexOf("async function runReorderReminders")
    );
    // Must call db.update(customers).set({ winBackSentAt: new Date() }) after successful send
    expect(winBackFn).toMatch(/set\(\s*\{\s*winBackSentAt/);
  });
});

// ─── BUG-B: birthday_emails sent guard ─────────────────────────────────────────
describe("BUG-B: birthday_emails sent guard", () => {
  it("customers schema must have a birthdaySentYear column to prevent same-year duplicate sends", () => {
    // A year-keyed guard prevents re-sending on the same birthday
    expect(schemaSrc).toMatch(/birthdaySentYear/);
  });

  it("runBirthdayEmails must check birthdaySentYear before sending", () => {
    const birthdayFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runBirthdayEmails"),
      heartbeatSrc.indexOf("async function runPostQuizFollowUp")
    );
    expect(birthdayFn).toMatch(/birthdaySentYear/);
  });

  it("runBirthdayEmails must update birthdaySentYear after sending", () => {
    const birthdayFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runBirthdayEmails"),
      heartbeatSrc.indexOf("async function runPostQuizFollowUp")
    );
    // Must call db.update(customers).set({ birthdaySentYear: currentYear }) after successful send
    expect(birthdayFn).toMatch(/set\(\s*\{\s*birthdaySentYear/);
  });
});

// ─── BUG-C: reorder_reminders deduplication ────────────────────────────────────
describe("BUG-C: reorder_reminders deduplication", () => {
  it("runReorderReminders must check if customer has reordered since the original order", () => {
    const reorderFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runReorderReminders"),
      heartbeatSrc.indexOf("async function runBirthdayEmails")
    );
    // Must query orders table to check for a newer order from the same customer
    expect(reorderFn).toMatch(/hasReordered|laterOrders/i);
  });

  it("runReorderReminders must skip if customer already reordered the product", () => {
    const reorderFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runReorderReminders"),
      heartbeatSrc.indexOf("async function runBirthdayEmails")
    );
    // Must have a continue/skip branch when a newer order is found
    expect(reorderFn).toMatch(/hasReordered.*continue|if.*hasReordered/i);
  });
});

// ─── BUG-D: postQuizFollowup products array ────────────────────────────────────
describe("BUG-D: postQuizFollowup products array must not be hardcoded empty", () => {
  it("postQuizDay3Email must be called with a non-empty products array from quizResult", () => {
    const quizFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runPostQuizFollowUp"),
      heartbeatSrc.indexOf("async function runDailyFulfilmentSummary")
    );
    // Must NOT call postQuizDay3Email with products: []
    expect(quizFn).not.toMatch(/postQuizDay3Email\(\{[^}]*products:\s*\[\]/);
  });

  it("postQuizDay7Email must be called with a non-empty products array from quizResult", () => {
    const quizFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runPostQuizFollowUp"),
      heartbeatSrc.indexOf("async function runDailyFulfilmentSummary")
    );
    expect(quizFn).not.toMatch(/postQuizDay7Email\(\{[^}]*products:\s*\[\]/);
  });

  it("postQuizFollowup must read quizResult from the customer record to build products list", () => {
    const quizFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runPostQuizFollowUp"),
      heartbeatSrc.indexOf("async function runDailyFulfilmentSummary")
    );
    expect(quizFn).toMatch(/quizResult/);
  });
});

// ─── BUG-E: hardcoded renicosmetics.com URLs ───────────────────────────────────
describe("BUG-E: heartbeat jobs must use ENV.appUrl, not a bare string literal URL", () => {
  it("runWinBack shopUrl must use ENV.appUrl (not a bare string literal)", () => {
    const winBackFn = heartbeatSrc.slice(
      heartbeatSrc.indexOf("async function runWinBack"),
      heartbeatSrc.indexOf("async function runReorderReminders")
    );
    // Must use ENV.appUrl in a template literal, not a bare string like 'https://renicosmetics.com/shop'
    expect(winBackFn).toMatch(/ENV\.appUrl/);
    // Must NOT use a bare string literal (quoted URL without ENV.appUrl)
    expect(winBackFn).not.toMatch(/shopUrl\s*=\s*["']https:\/\//);
  });

  it("runReviewPromptEmails reviewUrl must use ENV.appUrl (not a bare string literal)", () => {
    const startIdx = heartbeatSrc.indexOf("async function runReviewPromptEmails");
    const endIdx = heartbeatSrc.indexOf("async function runWinBack");
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const reviewFn = heartbeatSrc.slice(startIdx, endIdx);
    // Must use ENV.appUrl in a template literal
    expect(reviewFn).toMatch(/ENV\.appUrl/);
    // Must NOT use a bare string literal URL
    expect(reviewFn).not.toMatch(/reviewUrl\s*=\s*["']https:\/\//);
  });
});

// ─── BUG-F: unbounded DB queries ───────────────────────────────────────────────
describe("BUG-F: getAllSubscribers and getAllWaitlist must have row limits", () => {
  it("getAllSubscribers must include a .limit() call to prevent unbounded queries", () => {
    const fnBody = dbSrc.slice(
      dbSrc.indexOf("export async function getAllSubscribers"),
      dbSrc.indexOf("export async function addToWaitlist")
    );
    expect(fnBody).toMatch(/\.limit\(/);
  });

  it("getAllWaitlist must include a .limit() call to prevent unbounded queries", () => {
    const fnBody = dbSrc.slice(
      dbSrc.indexOf("export async function getAllWaitlist"),
      dbSrc.indexOf("export async function getCustomerAddresses")
    );
    expect(fnBody).toMatch(/\.limit\(/);
  });
});
