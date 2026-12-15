import { credentialVersion, adminCredentialVersion } from "../auth/credential";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { parse as parseCookieHeader } from "cookie";
import type { Customer, User } from "../../drizzle/schema";
import { sdk } from "./sdk";
import { CUSTOMER_COOKIE_NAME, verifyCustomerSession } from "../auth/session";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "../auth/adminSession";
import { getCompatibleAdminUserById, getCustomerById } from "../db";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  /** Admin / owner (Manus OAuth). */
  user: User | null;
  /** Authenticated storefront customer (first-party session). */
  customer: Customer | null;
  adminAuthenticatedAt?: number;
};

async function authenticateCustomer(
  req: CreateExpressContextOptions["req"],
): Promise<Customer | null> {
  try {
    const cookies = parseCookieHeader(req.headers.cookie ?? "");
    const token = cookies[CUSTOMER_COOKIE_NAME];
    if (!token) return null;
    const session = await verifyCustomerSession(token);
    if (!session) return null;
    const customer = await getCustomerById(session.customerId);
    return customer?.emailVerified && session.credential === credentialVersion(customer.passwordHash) ? customer : null;
  } catch {
    return null;
  }
}

async function authenticateAdmin(
  req: CreateExpressContextOptions["req"],
): Promise<User | null> {
  try {
    const cookies = parseCookieHeader(req.headers.cookie ?? "");
    const token = cookies[ADMIN_COOKIE_NAME];
    if (!token) return null;
    const session = await verifyAdminSession(token);
    if (!session) return null;
    const user = await getCompatibleAdminUserById(session.userId);
    // Only honour the session if the account is still an admin.
    return user && user.role === "admin" && session.credential === adminCredentialVersion(user) ? user : null;
  } catch {
    return null;
  }
}

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  // Check first-party admin cookie first — it takes priority over Manus OAuth
  // so that the brand-owned email+password login works independently.
  user = await authenticateAdmin(opts.req);
  const firstPartyAuthenticated = !!user;

  // Fall back to Manus OAuth if no admin cookie is present.
  if (!user) {
    try {
      user = await sdk.authenticateRequest(opts.req);
    } catch {
      user = null;
    }
  }

  if(!firstPartyAuthenticated && user?.role === "admin" && process.env.REQUIRE_STAFF_MFA === "true")user=null;
  const customer = await authenticateCustomer(opts.req);
  const adminToken = parseCookieHeader(opts.req.headers.cookie ?? "")[ADMIN_COOKIE_NAME];
  const adminSession = adminToken ? await verifyAdminSession(adminToken) : null;

  return {
    req: opts.req,
    res: opts.res,
    user,
    customer,
    adminAuthenticatedAt: firstPartyAuthenticated && user && adminSession?.userId === user.id ? adminSession.authenticatedAt : undefined,
  };
}
