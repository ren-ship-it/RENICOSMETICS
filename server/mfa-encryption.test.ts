import { beforeAll, describe, expect, it } from "vitest";

describe("MFA secret encryption (AES-256-GCM)", () => {
  let enc: typeof import("./auth/mfaEncryption");
  beforeAll(async () => {
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
    enc = await import("./auth/mfaEncryption");
  });
  it("round-trips and uses a 16-byte tag", () => {
    const e = enc.encryptMfaSecret("JBSWY3DPEHPK3PXP");
    expect(e.startsWith("enc:v1:")).toBe(true);
    expect(Buffer.from(e.split(":")[3], "base64")).toHaveLength(16);
    expect(enc.decryptMfaSecret(e)).toBe("JBSWY3DPEHPK3PXP");
  });
  it("rejects a truncated authentication tag and tampered ciphertext", () => {
    const parts = enc.encryptMfaSecret("JBSWY3DPEHPK3PXP").split(":");
    const truncated = [...parts]; truncated[3] = Buffer.from(parts[3], "base64").subarray(0, 4).toString("base64");
    expect(() => enc.decryptMfaSecret(truncated.join(":"))).toThrow();
    const tampered = [...parts]; tampered[4] = Buffer.from("AAAAAAAAAAAAAAAA").toString("base64");
    expect(() => enc.decryptMfaSecret(tampered.join(":"))).toThrow();
  });
});
