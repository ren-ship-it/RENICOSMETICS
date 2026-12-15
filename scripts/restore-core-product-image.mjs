#!/usr/bin/env node

/**
 * Retired safety guard.
 *
 * The prior script restored a discontinued Core packshot and hover image directly
 * into the production catalogue. The current storefront resolves approved public
 * product media in client/src/data/productMedia.ts, without changing catalogue
 * prices, stock, availability or customer cart quantities.
 */
console.error(
  "restore-core-product-image.mjs is retired. It cannot write product media. " +
    "Use the approved product-media registry and a reviewed migration if a database update is genuinely required.",
);
process.exitCode = 1;
