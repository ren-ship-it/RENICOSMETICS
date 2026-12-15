import { describe, it, expect, vi, afterEach } from "vitest";
import { scryptSync } from "node:crypto";
import {
  hashPassword,
  verifyPassword,
  passwordNeedsRehash,
} from "./auth/password";
import {
  encryptMfaSecret,
  decryptMfaSecret,
  mfaEncryptionConfigured,
} from "./auth/mfaEncryption";
import { ENV } from "./_core/env";
import { appOrigin } from "./email";
import {
  abandonedCartEmail,
  orderConfirmationEmail,
  passwordResetEmail,
} from "./email/templates";
const oldKey = process.env.MFA_ENCRYPTION_KEY;
const oldOrigin = ENV.appUrl,
  oldProduction = ENV.isProduction;
afterEach(() => {
  if (oldKey === undefined) delete process.env.MFA_ENCRYPTION_KEY;
  else process.env.MFA_ENCRYPTION_KEY = oldKey;
  ENV.appUrl = oldOrigin;
  ENV.isProduction = oldProduction;
});
describe("Launch security regressions", () => {
  it("verifies existing scrypt hashes without changing passwords", async () => {
    const salt = Buffer.alloc(16, 3),
      hash = scryptSync("ExistingPass123", salt, 64, {
        N: 16384,
        r: 8,
        p: 1,
      }).toString("hex");
    const stored = `scrypt$16384$${salt.toString("hex")}$${hash}`;
    expect(passwordNeedsRehash(stored)).toBe(true);
    expect(await verifyPassword("ExistingPass123", stored)).toBe(true);
    expect(await verifyPassword("WrongPass123", stored)).toBe(false);
  });
  it("writes the stronger cost and rejects malformed or excessive parameters", async () => {
    const hash = await hashPassword("NewPassword123");
    expect(hash.startsWith("scrypt$131072$")).toBe(true);
    expect(passwordNeedsRehash(hash)).toBe(false);
    expect(
      await verifyPassword(
        "NewPassword123",
        hash.replace("131072", "1073741824")
      )
    ).toBe(false);
  });
  it("encrypts MFA secrets with authenticated encryption and random nonces", () => {
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
      a = encryptMfaSecret(secret),
      b = encryptMfaSecret(secret);
    expect(a).not.toContain(secret);
    expect(a).not.toBe(b);
    expect(decryptMfaSecret(a)).toBe(secret);
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64");
    expect(() => decryptMfaSecret(a)).toThrow();
  });
  it("refuses new encryption without a separate key while reading legacy factors", () => {
    delete process.env.MFA_ENCRYPTION_KEY;
    expect(mfaEncryptionConfigured()).toBe(false);
    expect(() => encryptMfaSecret("SECRET")).toThrow();
    expect(decryptMfaSecret("LEGACY")).toBe("LEGACY");
  });
  it("does not trust request hosts for production email links", () => {
    ENV.isProduction = true;
    ENV.appUrl = "";
    expect(() => appOrigin("attacker.example")).toThrow("APP_URL");
    ENV.appUrl = "https://shop.example/";
    expect(appOrigin("attacker.example")).toBe("https://shop.example");
  });
  it("escapes customer-provided email HTML and rejects executable links", () => {
    const injection = '<img src="https://attacker.test/pixel">';
    const cart = abandonedCartEmail({
      customerName: injection,
      items: [{ name: injection, qty: 1 }],
      recoverUrl: "https://shop.example/cart",
    });
    expect(cart.html).not.toContain(injection);
    expect(cart.html).toContain("&lt;img");
    const order = orderConfirmationEmail({
      orderNumber: "TEST",
      customerName: injection,
      items: [{ name: injection, quantity: 1, lineTotal: 1 }],
      subtotal: 1,
      shippingCost: 0,
      total: 1,
      currency: "AUD",
    });
    expect(order.html).not.toContain(injection);
    expect(() => passwordResetEmail("javascript:alert(1)")).toThrow(
      "Unsupported email link"
    );
  });
});
