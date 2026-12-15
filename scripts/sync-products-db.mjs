#!/usr/bin/env node

/**
 * Retired safety guard.
 *
 * This legacy script embedded obsolete product imagery and outdated claims. It
 * must not be used for the current storefront. Customer-facing presentation is
 * now normalised by client/src/data/productMedia.ts, which deliberately leaves
 * prices, stock, availability and all persisted cart quantities unchanged.
 *
 * If an owner later requires a deliberate database media migration, create a
 * reviewed, backup-verified migration for that precise change. Do not run a
 * broad catalogue overwrite from this file.
 */
console.error(
  "sync-products-db.mjs is retired. It cannot update the live catalogue. " +
    "Use the approved product-media registry and a reviewed database migration instead.",
);
process.exitCode = 1;
