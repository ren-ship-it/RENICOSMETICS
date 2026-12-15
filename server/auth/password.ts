/**
 * Password hashing using Node's built-in scrypt (no external dependency).
 *
 * Format stored in the DB: `scrypt$N$saltHex$hashHex`. Verification is
 * constant-time. scrypt is memory-hard and a sound choice for password storage.
 */
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scrypt = promisify(_scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>;
const N = 131072,
  KEYLEN = 64,
  SALT_BYTES = 16;
// Bound concurrent memory-hard operations to protect the server under load.
let active = 0;
const waiting: Array<() => void> = [];
async function derive(password: string, salt: Buffer, cost: number) {
  if (waiting.length >= 32) throw Error("Authentication capacity reached");
  if (active >= 2) await new Promise<void>(resolve => waiting.push(resolve));
  else active++;
  try {
    return await scrypt(password, salt, KEYLEN, {
      N: cost,
      r: 8,
      p: 1,
      maxmem: 192 * 1024 * 1024,
    });
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}
export function passwordNeedsRehash(stored: string | null | undefined) {
  return !!stored && stored.startsWith("scrypt$16384$");
}
export async function hashPassword(password: string) {
  const salt = randomBytes(SALT_BYTES);
  const hash = await derive(password, salt, N);
  return `scrypt$${N}$${salt.toString("hex")}$${hash.toString("hex")}`;
}
export async function verifyPassword(
  password: string,
  stored: string | null | undefined
) {
  if (!stored) return false;
  const parts = stored.split("$");
  if (
    parts.length !== 4 ||
    parts[0] !== "scrypt" ||
    !["16384", "131072"].includes(parts[1]) ||
    !/^[0-9a-f]{32}$/i.test(parts[2]) ||
    !/^[0-9a-f]{128}$/i.test(parts[3])
  )
    return false;
  try {
    const derived = await derive(
      password,
      Buffer.from(parts[2], "hex"),
      Number(parts[1])
    );
    return timingSafeEqual(derived, Buffer.from(parts[3], "hex"));
  } catch {
    return false;
  }
}

/** Minimum-strength check. Kept simple and explicit; the UI mirrors this. */
export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 200) return "Password is too long.";
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}
