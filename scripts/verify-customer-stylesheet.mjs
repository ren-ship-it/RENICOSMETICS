#!/usr/bin/env node
/**
 * Guards against accidental replacement of the complete Tailwind/Atelier stylesheet
 * with a small appended CSS fragment. This check is intentionally source-only and
 * safe to run in CI or before a visual release audit.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const stylesheet = await readFile(resolve(root, "client/src/index.css"), "utf8");
const adminStylesheet = await readFile(resolve(root, "client/src/admin.css"), "utf8");

const requiredStorefrontMarkers = [
  '@import "tailwindcss"',
  '@custom-variant dark',
  "--atelier-graphite",
  "Modern Atelier storefront system",
  ".atelier-hero",
  ".atelier-bundle-hero",
  "Completion pass: remaining customer routes",
  ".reni-customer-legacy-page",
];

for (const marker of requiredStorefrontMarkers) {
  assert.ok(stylesheet.includes(marker), `Missing required customer stylesheet marker: ${marker}`);
}
assert.ok(stylesheet.length > 75_000, `Customer stylesheet is unexpectedly small (${stylesheet.length} bytes)`);
assert.ok(adminStylesheet.includes("admin-shell"), "Missing existing admin stylesheet shell marker");
assert.ok(adminStylesheet.length > 10_000, `Admin stylesheet is unexpectedly small (${adminStylesheet.length} bytes)`);

console.log(JSON.stringify({
  status: "ok",
  customerStylesheetBytes: stylesheet.length,
  adminStylesheetBytes: adminStylesheet.length,
  checkedMarkers: requiredStorefrontMarkers.length,
}));
