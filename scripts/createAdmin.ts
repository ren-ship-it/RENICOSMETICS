/**
 * Create / explicitly reset a first-party admin account (no hardcoded credentials).
 *
 * Usage:
 *   pnpm tsx scripts/createAdmin.ts <email> <password> [name]
 * or via env:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm admin:create
 *
 * Re-running setup preserves the existing password. Use admin:reset-password for an intentional reset.
 */
import "dotenv/config";
import {
  hashPassword,
  validatePasswordStrength,
} from "../server/auth/password";
import { provisionLocalAdmin } from "../server/db";

async function main() {
  const resetPassword = process.argv.includes("--reset-password");
  const args = process.argv.slice(2).filter(arg => arg !== "--reset-password");
  const email = args[0] ?? process.env.ADMIN_EMAIL;
  const password = args[1] ?? process.env.ADMIN_PASSWORD;
  const name = args[2] ?? process.env.ADMIN_NAME;

  if (!email || !password) {
    console.error(
      "Usage: tsx scripts/createAdmin.ts <email> <password> [name]"
    );
    console.error("   or: ADMIN_EMAIL=.. ADMIN_PASSWORD=.. pnpm admin:create");
    process.exit(1);
  }
  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    console.error(`Weak password: ${strengthError}`);
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const hash = await hashPassword(password);
  const result = await provisionLocalAdmin(
    email.trim().toLowerCase(),
    hash,
    name,
    resetPassword
  );
  const admin = result.user;
  if (!admin) {
    console.error("Failed to create admin (no row returned).");
    process.exit(1);
  }
  console.log(
    result.created
      ? "Admin created."
      : result.passwordChanged
        ? "Password explicitly reset; existing sessions are invalidated."
        : "Existing admin preserved. Email, password, role and MFA are unchanged."
  );
  console.log(
    `Admin ready: ${admin.email} (id ${admin.id}, role ${admin.role}). Sign in at /admin/login`
  );
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
