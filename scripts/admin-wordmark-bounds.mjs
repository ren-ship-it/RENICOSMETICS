import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const outputDir = process.env.OUTPUT_DIR ?? '/tmp/reni-wordmark-bounds';
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/admin/login`, { waitUntil: 'networkidle' });
  const logo = page.locator('.admin-login-editorial .admin-brand .atelier-wordmark');
  const bounds = await logo.boundingBox();
  if (!bounds) throw new Error('Login wordmark did not render');
  await page.screenshot({ path: resolve(outputDir, 'admin-login-wordmark-context.png'), fullPage: true });
  await logo.screenshot({ path: resolve(outputDir, 'admin-login-wordmark-element.png') });
  console.log(JSON.stringify({ baseUrl, elementBounds: bounds, screenshots: outputDir }, null, 2));
  await context.close();
} finally { await browser.close(); }
