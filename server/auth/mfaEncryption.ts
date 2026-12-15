import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
function key() {
  const encoded = process.env.MFA_ENCRYPTION_KEY ?? "";
  const value = Buffer.from(encoded, "base64");
  if (value.length !== 32 || value.toString("base64") !== encoded)
    throw Error(
      "MFA encryption key must be a separate base64-encoded 32-byte key"
    );
  return value;
}
export function mfaEncryptionConfigured() {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}
export function encryptMfaSecret(secret: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv, { authTagLength: 16 });
  const ciphertext = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  return [
    "enc",
    "v1",
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}
export function decryptMfaSecret(secret: string | null | undefined) {
  if (!secret) return null;
  if (!secret.startsWith("enc:")) return secret;
  const [prefix, version, iv, tag, data, ...extra] = secret.split(":");
  if (prefix !== "enc" || version !== "v1" || extra.length || !data)
    throw Error("Invalid encrypted MFA secret");
  const authTag = Buffer.from(tag, "base64");
  // Reject truncated tags: GCM would otherwise accept a shorter, forgeable tag.
  if (authTag.length !== 16) throw Error("Invalid encrypted MFA secret");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(),
    Buffer.from(iv, "base64"),
    { authTagLength: 16 }
  );
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
