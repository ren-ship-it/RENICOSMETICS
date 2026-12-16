import { and, desc, eq, getTableColumns, gte, isNull, like, lte, lt, sql, count, sum, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2";
import {
  InsertUser, users, products, customers, orders, orderItems, orderTimelineEvents, refundApprovalRequests,
  subscribers, waitlist, contactMessages, chatLogs,
  InsertProduct, InsertCustomer, InsertOrder, InsertOrderItem,
  stockAdjustments, referralCodes, customerAddresses, InsertCustomerAddress,
  journalPosts,
  policyPages, returnRequests, operationsAlerts, type PolicyPage, type InsertPolicyPage,
} from "../drizzle/schema";
import { createHash } from "node:crypto";
import { ENV } from "./_core/env";
import { deriveOperationsAlerts, type OperationsAlertCandidate } from "./operations/alerts";
import { adminCredentialVersion } from "./auth/credential";
import { normaliseProductHowToUseForPublic } from "../shared/productContentSafety";

let _db: ReturnType<typeof drizzle> | null = null;
type DashboardOrderCompatibility = {
  /** True only when cumulative partial-refund accounting is available. */
  hasRefundedAmount: boolean;
  checkedAt: number;
};
let dashboardOrderCompatibility: DashboardOrderCompatibility | null = null;

/**
 * The production database may legitimately be behind the source migration ledger.
 * Dashboard reads must not turn that state into zero sales or an empty order queue.
 * This check is read-only and deliberately scoped to the one optional aggregate
 * column used by the dashboard and Sidekick report.
 */
export async function getDashboardOrderCompatibility() {
  const db = await getDb();
  if (!db) throw new Error("Dashboard data is unavailable. Check the database connection.");
  if (dashboardOrderCompatibility && Date.now() - dashboardOrderCompatibility.checkedAt < 60_000) {
    return dashboardOrderCompatibility;
  }
  const result = await db.execute(sql`
    SELECT 1 AS present
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'orders'
      AND column_name = 'refundedAmount'
    LIMIT 1
  `);
  const rows = ((result as unknown as [Array<{ present?: unknown }>])[0] ?? []);
  dashboardOrderCompatibility = { hasRefundedAmount: rows.length > 0, checkedAt: Date.now() };
  return dashboardOrderCompatibility;
}

/**
 * Source schema uses cumulative refundedAmount. Legacy schemas only have a final
 * payment status, so a refunded row is conservatively treated as fully refunded.
 * This never fabricates partial-refund precision that the legacy schema cannot hold.
 */
export function dashboardNetSalesExpression(hasRefundedAmount: boolean) {
  const gross = sql`${orders.total} + COALESCE(${orders.giftCardDiscount}, 0) + COALESCE(${orders.storeCreditApplied}, 0)`;
  const refunds = hasRefundedAmount
    ? sql`COALESCE(${orders.refundedAmount}, 0)`
    : sql`CASE WHEN ${orders.paymentStatus} = 'refunded' THEN ${gross} ELSE 0 END`;
  return sql<string>`GREATEST(0, ${gross} - ${refunds})`;
}

/** Stable projection for legacy production orders that omit later refund fields. */
const compatibleDashboardOrderColumns = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  customerEmail: orders.customerEmail,
  customerName: orders.customerName,
  status: orders.status,
  paymentStatus: orders.paymentStatus,
  subtotal: orders.subtotal,
  shippingCost: orders.shippingCost,
  total: orders.total,
  currency: orders.currency,
  trackingNumber: orders.trackingNumber,
  trackingUrl: orders.trackingUrl,
  createdAt: orders.createdAt,
  updatedAt: orders.updatedAt,
  dispatchedAt: orders.dispatchedAt,
  pickedAt: orders.pickedAt,
  packedAt: orders.packedAt,
};

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const pool=createPool({uri:process.env.DATABASE_URL,timezone:"Z"});
      // Drizzle serialises timestamp fields as UTC; defaults and reads must use the same zone.
      pool.on("connection", connection=>{
        connection.query("SET time_zone = '+00:00'", error=>{if(error)connection.destroy();});
        // Money and stock transactions lock a parent row (SELECT ... FOR UPDATE) and then read its child rows.
        // Under REPEATABLE READ, TiDB (the production engine) serves those later reads from the snapshot taken
        // at BEGIN, so a concurrent refund or reservation committed while waiting for the lock is invisible and
        // value can be issued twice. READ COMMITTED gives each statement a fresh snapshot on TiDB, MySQL and
        // MariaDB alike. See docs/release/DATABASE_ENGINE_COMPATIBILITY.md.
        connection.query("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED", error=>{if(error)connection.destroy();});
      });
      _db = drizzle(pool);
    }
    catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

// ─── Users ────────────────────────────────────────────────────────────────────
// The production database has not yet received the pending MFA-enrolment
// migration. First-party admin login and recovery only need the stable account
// columns below, so select them explicitly rather than making every auth request
// depend on unrelated pending-enrolment fields.
const compatibleAdminUserColumns = {
  id: users.id,
  openId: users.openId,
  name: users.name,
  email: users.email,
  loginMethod: users.loginMethod,
  role: users.role,
  staffRole: users.staffRole,
  passwordHash: users.passwordHash,
  mfaSecret: users.mfaSecret,
  mfaEnabled: users.mfaEnabled,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
  lastSignedIn: users.lastSignedIn,
};

type CompatibleAdminUserRow = Pick<
  typeof users.$inferSelect,
  keyof typeof compatibleAdminUserColumns
>;

function toCompatibleAdminUser(row: CompatibleAdminUserRow) {
  return {
    ...row,
    mfaPendingSecret: null,
    mfaPendingExpiresAt: null,
  } as typeof users.$inferSelect;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user"); return; }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized; updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) { console.error("[Database] Failed to upsert user:", error); throw error; }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function setUserMfa(id: number, mfaSecret: string | null, mfaEnabled: boolean) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ mfaSecret, mfaEnabled, mfaPendingSecret: null, mfaPendingExpiresAt: null }).where(eq(users.id, id));
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0];
}

/**
 * A compatible account lookup for first-party admin sessions. It deliberately
 * avoids pending MFA-enrolment columns until the existing database migration
 * ledger is reconciled.
 */
export async function getCompatibleAdminUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select(compatibleAdminUserColumns)
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return row ? toCompatibleAdminUser(row) : undefined;
}

/** Resolve the password account deterministically when OAuth also knows this email. */
export async function getPasswordAdminByEmail(email: string) {
  const db=await getDb();if(!db)return undefined;
  const matches=await db.select(compatibleAdminUserColumns).from(users).where(and(eq(users.email,email.trim().toLowerCase()),eq(users.role,"admin"),sql`${users.passwordHash} IS NOT NULL`)).orderBy(users.id);
  const user = matches.find(candidate=>candidate.openId.startsWith("local:")) ?? matches[0];
  return user ? toCompatibleAdminUser(user) : undefined;
}

/**
 * Atomically consumes an admin password-reset credential version. The token
 * itself is stateless, so this conditional update is the one-time-use guard:
 * concurrent submissions share the old credential and only the first can
 * replace its password hash. MFA and role are checked but never altered.
 */
export async function consumeAdminPasswordReset(
  userId: number,
  expectedCredential: string,
  nextPasswordHash: string,
): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const user = await getCompatibleAdminUserById(userId);
  if (
    !user ||
    user.role !== "admin" ||
    !user.passwordHash ||
    adminCredentialVersion(user) !== expectedCredential
  ) {
    return false;
  }

  const mfaSecretConstraint = user.mfaSecret === null
    ? isNull(users.mfaSecret)
    : eq(users.mfaSecret, user.mfaSecret);
  const [result] = await db
    .update(users)
    .set({ passwordHash: nextPasswordHash, loginMethod: "password" })
    .where(and(
      eq(users.id, user.id),
      eq(users.role, "admin"),
      eq(users.passwordHash, user.passwordHash),
      eq(users.mfaEnabled, user.mfaEnabled),
      mfaSecretConstraint,
    ));

  return result.affectedRows === 1;
}

/** Setup is create-only. Password replacement is a separate, explicit operation. */
export async function provisionLocalAdmin(email: string,passwordHash: string,name?: string,resetPassword=false) {
  const db=await getDb();if(!db)throw new Error("Database not available");
  email=email.trim().toLowerCase();
  const openId="local:"+createHash("sha256").update(email).digest("hex").slice(0,58);
  return db.transaction(async tx=>{
    const matches=await tx.select().from(users).where(eq(users.email,email)).orderBy(users.id).for("update");
    const existing=matches.find(u=>u.openId.startsWith("local:"))??matches.find(u=>u.role==="admin")??matches[0];
    if(existing){
      if(existing.role!=="admin")throw new Error("This email belongs to a non-admin account; use team management to review its role.");
      if(!resetPassword)return {user:existing,created:false,passwordChanged:false};
      await tx.update(users).set({passwordHash,loginMethod:"password"}).where(eq(users.id,existing.id));
      return {user:{...existing,passwordHash},created:false,passwordChanged:true};
    }
    if(resetPassword)throw new Error("No admin account exists for this email. Run admin:create first.");
    const admins=await tx.select({id:users.id}).from(users).where(eq(users.role,"admin"));
    await tx.insert(users).values({openId,email,name:name??email,loginMethod:"password",role:"admin",staffRole:admins.length?"customer_care":"owner",passwordHash}).onDuplicateKeyUpdate({set:{openId}});
    const [user]=await tx.select().from(users).where(eq(users.openId,openId));
    return {user,created:user.passwordHash===passwordHash,passwordChanged:false};
  });
}

export async function getAdminStaff() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: users.id, name: users.name, email: users.email, staffRole: users.staffRole, lastSignedIn: users.lastSignedIn, mfaEnabled: users.mfaEnabled })
    .from(users)
    .where(eq(users.role, "admin"))
    .orderBy(users.email);
}

export async function updateAdminStaffRole(id: number, staffRole: "owner" | "operations_manager" | "fulfilment" | "customer_care" | "content_editor") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ staffRole }).where(and(eq(users.id, id), eq(users.role, "admin")));
}

export async function createRefundApprovalRequest(input: {
  orderId: number;
  returnRequestId?: number | null;
  requestedById: number;
  requestedByEmail?: string | null;
  amount: number;
  refundMethod?: "stripe" | "store_credit";
  restock?: boolean;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db.select({ id: refundApprovalRequests.id }).from(refundApprovalRequests)
    .where(and(eq(refundApprovalRequests.orderId, input.orderId), eq(refundApprovalRequests.status, "pending"))).limit(1);
  if (existing[0]) return { id: existing[0].id, duplicate: true };
  const result = await db.insert(refundApprovalRequests).values({
    orderId: input.orderId,
    returnRequestId: input.returnRequestId ?? null,
    requestedById: input.requestedById,
    requestedByEmail: input.requestedByEmail ?? null,
    amount: input.amount.toFixed(2),
    refundMethod: input.refundMethod ?? "stripe",
    restock: input.restock ?? false,
  });
  return { id: Number((result as any)[0]?.insertId ?? 0), duplicate: false };
}

export async function getRefundApprovalRequests() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(refundApprovalRequests).orderBy(desc(refundApprovalRequests.createdAt)).limit(100);
}

export async function decideRefundApprovalRequest(
  id: number,
  decision: "approved" | "rejected",
  reviewer: { id: number; email?: string | null },
  decisionNote?: string,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(refundApprovalRequests).set({
    status: decision,
    decisionNote: decisionNote ?? null,
    reviewedById: reviewer.id,
    reviewedByEmail: reviewer.email ?? null,
    reviewedAt: new Date(),
  }).where(and(eq(refundApprovalRequests.id, id), eq(refundApprovalRequests.status, "pending")));
}

// ─── Products ─────────────────────────────────────────────────────────────────
export async function getAllProducts(opts?: { search?: string; available?: boolean }) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select().from(products).$dynamic();
  // `.where()` replaces earlier conditions, so combine them explicitly.
  const productConditions = [];
  if (opts?.search) productConditions.push(like(products.name, `%${opts.search}%`));
  if (opts?.available !== undefined) productConditions.push(eq(products.available, opts.available));
  if (productConditions.length) query = query.where(and(...productConditions));
  return query.orderBy(desc(products.createdAt));
}

/**
 * Customer-facing lookup. Only the verified Phase 1 range is public: Phase 2
 * rows (NEUROVÉCTRIX Eye-Lift, LIPOVÉCTRIX) hold unapproved claims and must not
 * be returned by any public route, email or recommendation (Round 4, R4-4).
 */
export async function getPublicProductBySlug(slug: string) {
  const product = await getProductBySlug(slug);
  return product && product.phase === 1 ? product : undefined;
}

export async function getProductBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  return result[0];
}

/** Returns slugs of all published journal posts, used by the sitemap generator. */
export async function getPublishedJournalSlugs(): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({ slug: journalPosts.slug }).from(journalPosts).where(eq(journalPosts.status, "published"));
  return rows.map(r => r.slug);
}

/** Public catalogue. Returns all products so the storefront can show sold-out
 *  states; the client decides availability from `available` + `stockQty`. */
export async function getPublicProducts() {
  const db = await getDb();
  if (!db) return [];
  // Only the verified Phase 1 launch range is customer-facing. Future products
  // can remain in the admin catalogue without appearing in public storefront data.
  const rows = await db.select().from(products).where(eq(products.phase, 1)).orderBy(products.id);
  return rows.map(row => ({ ...row, howToUse: normaliseProductHowToUseForPublic(row.slug, row.howToUse) }));
}

export async function getProductById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(products).where(eq(products.id, id)).limit(1);
  return result[0];
}

export async function createProduct(data: InsertProduct) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(products).values(data);
}

export async function updateProduct(id: number, data: Partial<InsertProduct>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(products).set(data).where(eq(products.id, id));
}

export async function deleteProduct(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(products).where(eq(products.id, id));
}

export async function getLowStockProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(products).where(sql`${products.stockQty} <= ${products.lowStockThreshold}`).orderBy(products.stockQty);
}

// ─── Customers ────────────────────────────────────────────────────────────────
export async function getAllCustomers(opts?: { search?: string; limit?: number; offset?: number; emailVerified?: boolean }) {
  const db = await getDb();
  if (!db) return [];
  const {passwordHash: _credential, ...publicColumns} = getTableColumns(customers);
  let query = db.select({
    ...publicColumns,
    totalSpend: sql<number>`COALESCE((SELECT SUM(o.total) FROM orders o WHERE o.customerId = ${customers.id} AND o.paymentStatus = 'paid'), 0)`,
    orderCount: sql<number>`COALESCE((SELECT COUNT(*) FROM orders o WHERE o.customerId = ${customers.id}), 0)`,
    lastOrderDate: sql<string | null>`(SELECT MAX(o.createdAt) FROM orders o WHERE o.customerId = ${customers.id} AND o.paymentStatus = 'paid')`,
  }).from(customers).$dynamic();
  const conditions: ReturnType<typeof sql>[] = [];
  if (opts?.search) {
    conditions.push(sql`(${customers.email} LIKE ${`%${opts.search}%`} OR ${customers.firstName} LIKE ${`%${opts.search}%`} OR ${customers.lastName} LIKE ${`%${opts.search}%`})`);
  }
  if (opts?.emailVerified !== undefined) {
    conditions.push(sql`${customers.emailVerified} = ${opts.emailVerified ? 1 : 0}`);
  }
  // `.join()` on SQL fragments produced "[object Object] AND [object Object]";
  // combine with drizzle's `and()` instead.
  if (conditions.length) query = query.where(and(...conditions));
  query = query.orderBy(desc(customers.createdAt));
  if (opts?.limit) query = query.limit(opts.limit);
  if (opts?.offset) query = query.offset(opts.offset);
  return query;
}

export async function getCustomerById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return result[0];
}

export async function getCustomerByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(customers).where(eq(customers.email, email)).limit(1);
  return result[0];
}

export async function upsertCustomer(data: InsertCustomer) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(customers).values(data).onDuplicateKeyUpdate({
    set: { firstName: data.firstName, lastName: data.lastName, phone: data.phone, address: data.address, suburb: data.suburb, state: data.state, postcode: data.postcode, updatedAt: new Date() },
  });
}

export async function updateCustomer(id: number, data: Partial<InsertCustomer>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(customers).set(data).where(eq(customers.id, id));
}

export async function getCustomerCount() {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ count: count() }).from(customers);
  return result[0]?.count ?? 0;
}

// ─── Orders ───────────────────────────────────────────────────────────────────
export async function getAllOrders(opts?: { search?: string; status?: string; limit?: number; offset?: number; dateFrom?: Date; dateTo?: Date }) {
  const db = await getDb();
  if (!db) return [];
  // Drizzle's `.where()` REPLACES any earlier condition, so every filter is
  // collected and combined with AND (previously the last filter silently won).
  const conditions = [];
  if (opts?.status) conditions.push(eq(orders.status, opts.status as any));
  if (opts?.dateFrom) conditions.push(gte(orders.createdAt, opts.dateFrom));
  if (opts?.dateTo) conditions.push(lte(orders.createdAt, opts.dateTo));
  if (opts?.search) {
    const needle = `%${opts.search}%`;
    conditions.push(sql`(${orders.orderNumber} LIKE ${needle} OR ${orders.customerEmail} LIKE ${needle} OR ${orders.customerName} LIKE ${needle})`);
  }
  let query = db.select().from(orders).$dynamic();
  if (conditions.length) query = query.where(and(...conditions));
  query = query.orderBy(desc(orders.createdAt));
  if (opts?.limit) query = query.limit(opts.limit);
  if (opts?.offset) query = query.offset(opts.offset);
  return query;
}

export async function getOrderById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  return result[0];
}

export async function getOrderWithItems(orderId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const order = await getOrderById(orderId);
  if (!order) return undefined;
  const [items, timeline] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
    getOrderTimeline(orderId),
  ]);
  return { ...order, items, timeline };
}

export async function getOrderTimeline(orderId: number, includeInternal = false) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderTimelineEvents)
    .where(includeInternal
      ? eq(orderTimelineEvents.orderId, orderId)
      : and(eq(orderTimelineEvents.orderId, orderId), eq(orderTimelineEvents.visibleToCustomer, true)))
    .orderBy(orderTimelineEvents.createdAt);
}

export async function recordOrderTimelineEvent(
  orderId: number,
  eventType: string,
  message: string,
  options?: { visibleToCustomer?: boolean; createdBy?: string | null },
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(orderTimelineEvents).values({
    orderId,
    eventType,
    message,
    visibleToCustomer: options?.visibleToCustomer ?? true,
    createdBy: options?.createdBy ?? null,
  });
}

export async function createOrder(orderData: InsertOrder, items: InsertOrderItem[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async tx => {
  await tx.insert(orders).values(orderData);
  const created = await tx.select().from(orders).where(eq(orders.orderNumber, orderData.orderNumber)).limit(1);
  const newOrder = created[0];
  if (newOrder && items.length > 0) {
    await tx.insert(orderItems).values(items.map(i => ({ ...i, orderId: newOrder.id })));
  }
  if (newOrder) {
    await tx.insert(orderTimelineEvents).values({orderId:newOrder.id,eventType:"order_placed",message:"Order placed. We will begin preparing it shortly."});
  }
  return newOrder;
  });
}

const ORDER_STATUS_MESSAGES: Record<string, string> = {
  pending: "Order received. Our team will review it shortly.",
  processing: "Your order is being prepared.",
  ready_to_pick: "Your order is ready for our warehouse team.",
  picking: "Your items are being carefully picked.",
  packed: "Your order has been packed and is ready to dispatch.",
  shipped: "Your order has been dispatched.",
  delivered: "Your order has been marked as delivered.",
  cancelled: "This order has been cancelled.",
  refunded: "Your refund has been processed.",
};

export async function updateOrderStatus(
  id: number,
  status: string,
  trackingNumber?: string,
  trackingUrl?: string,
  actorEmail?: string | null,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Record dispatchedAt the first time an order transitions to 'shipped'.
  // This timestamp is used by the review_prompt_emails heartbeat job to
  // determine when to send the 21-day post-dispatch review invitation.
  const now = new Date();
  const dispatchPatch = status === "shipped" ? { dispatchedAt: now } : {};
  const warehousePatch = status === "picking" ? { pickedAt: now }
    : status === "packed" ? { packedAt: now }
    : {};
  await db.update(orders).set({
    status: status as any,
    ...(trackingNumber ? { trackingNumber } : {}),
    ...(trackingUrl ? { trackingUrl } : {}),
    ...dispatchPatch,
    ...warehousePatch,
    updatedAt: now,
  }).where(eq(orders.id, id));
  await recordOrderTimelineEvent(id, `status_${status}`, ORDER_STATUS_MESSAGES[status] ?? `Order status updated to ${status}.`, {
    createdBy: actorEmail,
  });
}

/** Mark an order refunded (status + paymentStatus). */
export async function markOrderRefunded(id: number, actorEmail?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(orders).set({ status: "refunded", paymentStatus: "refunded", updatedAt: new Date() }).where(eq(orders.id, id));
  await recordOrderTimelineEvent(id, "status_refunded", ORDER_STATUS_MESSAGES.refunded, { createdBy: actorEmail });
}

/** Return stock to inventory (e.g. on refund/cancellation). */
export async function incrementStockBySlug(slug: string, qty: number) {
  const db = await getDb();
  if (!db || qty <= 0 || !slug) return;
  await db
    .update(products)
    .set({ stockQty: sql`${products.stockQty} + ${qty}`, updatedAt: new Date() })
    .where(eq(products.slug, slug));
}

export async function getOrdersByCustomer(customerEmail: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orders).where(eq(orders.customerEmail, customerEmail)).orderBy(desc(orders.createdAt));
}

/** Look up an order by its public order number (used for webhook idempotency). */
export async function getOrderByNumber(orderNumber: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  return result[0];
}

/** Decrement stock for a product by slug, never below zero. Writes an audit log entry.
 * Uses an atomic SQL UPDATE with GREATEST to prevent race conditions under concurrent orders.
 */
export async function decrementStockBySlug(slug: string, qty: number, opts?: { orderId?: number; orderNumber?: string }) {
  const db = await getDb();
  if (!db || qty <= 0) return;
  // Read current qty BEFORE the atomic decrement for the audit log
  const before = await db.select({ id: products.id, name: products.name, stockQty: products.stockQty })
    .from(products).where(eq(products.slug, slug)).limit(1);
  const product = before[0];
  if (!product) return;
  const qtyBefore = product.stockQty ?? 0;
  // Atomic update: GREATEST prevents going below 0 even under concurrent requests
  await db
    .update(products)
    .set({
      stockQty: sql`GREATEST(0, ${products.stockQty} - ${qty})`,
      updatedAt: new Date(),
    })
    .where(eq(products.slug, slug));
  // Re-read the actual qtyAfter from DB for accurate audit log
  const after = await db.select({ stockQty: products.stockQty })
    .from(products).where(eq(products.slug, slug)).limit(1);
  const qtyAfter = after[0]?.stockQty ?? 0;
  // Write immutable audit log entry (non-blocking)
  db.insert(stockAdjustments).values({
    productId: product.id,
    productName: product.name,
    productSlug: slug,
    delta: -qty,
    qtyBefore,
    qtyAfter,
    reason: 'order',
    orderId: opts?.orderId,
    orderNumber: opts?.orderNumber,
  }).catch(() => {});
}

/** Write a stock adjustment audit log entry for a manual admin adjustment. */
export async function logStockAdjustment(opts: {
  productId: number;
  productName?: string | null;
  productSlug?: string | null;
  delta: number;
  qtyBefore: number;
  qtyAfter: number;
  reason?: string;
  adminEmail?: string | null;
}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(stockAdjustments).values({
    productId: opts.productId,
    productName: opts.productName ?? undefined,
    productSlug: opts.productSlug ?? undefined,
    delta: opts.delta,
    qtyBefore: opts.qtyBefore,
    qtyAfter: opts.qtyAfter,
    reason: opts.reason ?? 'manual',
    adminEmail: opts.adminEmail ?? undefined,
  }).catch(() => {});
}

/** Get stock adjustment history for a product. */
export async function getStockAdjustments(productId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(stockAdjustments)
    .where(eq(stockAdjustments.productId, productId))
    .orderBy(desc(stockAdjustments.createdAt))
    .limit(limit);
}

// ─── Referral Codes ───────────────────────────────────────────────────────────
export async function getReferralCodeByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(referralCodes)
    .where(eq(referralCodes.referrerEmail, email))
    .orderBy(desc(referralCodes.createdAt)).limit(1);
  return result[0];
}

export async function getReferralCodeByCode(code: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(referralCodes)
    .where(eq(referralCodes.code, code)).limit(1);
  return result[0];
}

export async function createReferralCode(data: {
  referrerEmail: string;
  referrerName?: string | null;
  code: string;
  stripePromoId?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  await db.insert(referralCodes).values(data);
  return getReferralCodeByCode(data.code);
}

export async function markReferralCodeUsed(code: string, refereeEmail: string, refereeOrderId?: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(referralCodes).set({
    refereeEmail,
    refereeOrderId: refereeOrderId ?? null,
    usedAt: new Date(),
  }).where(eq(referralCodes.code, code));
}

export async function setReferralRewardCode(code: string, rewardCode: string, stripePromoId?: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(referralCodes).set({
    referrerRewardCode: rewardCode,
    referrerRewardStripePromoId: stripePromoId ?? null,
    referrerRewardSentAt: new Date(),
  }).where(eq(referralCodes.code, code));
}

/**
 * Upsert a customer from an order and bump their lifetime totals. Keyed by the
 * unique email. Used by the Stripe webhook so the customer record and the
 * repeat-purchase / segmentation signals stay accurate after every sale.
 */
export async function applyOrderToCustomer(data: {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  address?: string | null;
  suburb?: string | null;
  state?: string | null;
  postcode?: string | null;
  orderTotal: number;
  acceptsMarketing?: boolean;
}) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(customers)
    .values({
      email: data.email,
      firstName: data.firstName ?? undefined,
      lastName: data.lastName ?? undefined,
      phone: data.phone ?? undefined,
      address: data.address ?? undefined,
      suburb: data.suburb ?? undefined,
      state: data.state ?? undefined,
      postcode: data.postcode ?? undefined,
      acceptsMarketing: data.acceptsMarketing ?? false,
      totalOrders: 1,
      totalSpent: String(data.orderTotal.toFixed(2)),
    })
    .onDuplicateKeyUpdate({
      set: {
        // Keep contact details fresh, and increment lifetime aggregates.
        firstName: data.firstName ?? undefined,
        lastName: data.lastName ?? undefined,
        phone: data.phone ?? undefined,
        address: data.address ?? undefined,
        suburb: data.suburb ?? undefined,
        state: data.state ?? undefined,
        postcode: data.postcode ?? undefined,
        // Opt-in is sticky: a new opt-in grants consent, but NOT opting in on a
        // later order never silently revokes existing consent.
        ...(data.acceptsMarketing ? { acceptsMarketing: true } : {}),
        totalOrders: sql`${customers.totalOrders} + 1`,
        totalSpent: sql`${customers.totalSpent} + ${data.orderTotal}`,
        updatedAt: new Date(),
      },
    });
}

// ─── Analytics ────────────────────────────────────────────────────────────────
export async function getDashboardStats() {
  const db = await getDb();
  if (!db) throw new Error("Dashboard data is unavailable. Check the database connection.");
  const compatibility = await getDashboardOrderCompatibility();
  const netSales = dashboardNetSalesExpression(compatibility.hasRefundedAmount);
  // C-04: Run all 6 queries in parallel instead of sequentially.
  const [
    [revenueResult],
    [orderCount],
    [customerCount],
    [productCount],
    [pendingCount],
    lowStock,
    [unreadMsgCount],
  ] = await Promise.all([
    db.select({ total: sql<string>`COALESCE(SUM(${netSales}),0)` }).from(orders).where(inArray(orders.paymentStatus,["paid","refunded"])),
    db.select({ count: count() }).from(orders),
    db.select({ count: count() }).from(customers),
    db.select({ count: count() }).from(products),
    db.select({ count: count() }).from(orders).where(and(eq(orders.paymentStatus,"paid"),inArray(orders.status,["pending","processing","ready_to_pick","picking","packed"]))),
    getLowStockProducts(),
    db.select({ count: count() }).from(contactMessages).where(eq(contactMessages.read, false)),
  ]);
  return {
    totalRevenue: Number(revenueResult?.total ?? 0), totalOrders: orderCount?.count ?? 0,
    totalCustomers: customerCount?.count ?? 0, totalProducts: productCount?.count ?? 0,
    pendingOrders: pendingCount?.count ?? 0, lowStockCount: lowStock.length,
    unreadMessages: unreadMsgCount?.count ?? 0,
    refundAccounting: compatibility.hasRefundedAmount ? "recorded" as const : "legacy_final_status" as const,
  };
}

export async function getRevenueByDay(days = 30) {
  const db=await getDb();if(!db)throw new Error("Revenue data is unavailable.");
  const compatibility = await getDashboardOrderCompatibility();
  const since=new Date();since.setUTCHours(0,0,0,0);since.setUTCDate(since.getUTCDate()-days+1);
  // Aggregate the source timestamp before formatting it. This is accepted by
  // strict ONLY_FULL_GROUP_BY servers that reject a function of a grouped
  // timestamp in the SELECT list.
  const day=sql<string>`DATE_FORMAT(MIN(${orders.createdAt}), '%Y-%m-%d')`;
  const netSales = dashboardNetSalesExpression(compatibility.hasRefundedAmount);
  const rows=await db.select({date:day,revenue:sql<string>`SUM(${netSales})`,orderCount:count()}).from(orders).where(and(gte(orders.createdAt,since),inArray(orders.paymentStatus,["paid","refunded"]))).groupBy(sql`YEAR(${orders.createdAt})`, sql`MONTH(${orders.createdAt})`, sql`DAY(${orders.createdAt})`).orderBy(sql`MIN(${orders.createdAt})`);
  const byDate=new Map(rows.map(row=>[String(row.date).slice(0,10),row]));
  return Array.from({length:days},(_,i)=>{const date=new Date(since);date.setUTCDate(date.getUTCDate()+i);const key=date.toISOString().slice(0,10);return byDate.get(key)??{date:key,revenue:"0",orderCount:0};});
}

export async function getTopProducts(limit = 5) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ productName: orderItems.productName, productSlug: orderItems.productSlug, totalQty: sum(orderItems.quantity), totalRevenue: sum(orderItems.lineTotal) })
    .from(orderItems).innerJoin(orders,eq(orderItems.orderId,orders.id)).where(eq(orders.paymentStatus,"paid")).groupBy(orderItems.productSlug, orderItems.productName).orderBy(desc(sum(orderItems.quantity))).limit(limit);
}

export async function getRecentOrders(limit = 10) {
  const db = await getDb();
  if (!db) return [];
  return db.select(compatibleDashboardOrderColumns).from(orders).orderBy(desc(orders.createdAt)).limit(limit);
}

// ─── Operations Cockpit ────────────────────────────────────────────────────────
async function getOperationsMetrics() {
  const db = await getDb();
  if (!db) {
    return {
      paidOrdersAwaitingPick: 0, overdueProcessingOrders: 0, shippedWithoutTracking: 0,
      outOfStockProducts: 0, lowStockProducts: 0, unreadSupportOverdue: 0, pendingReturnsOverdue: 0,
    };
  }

  const oneBusinessDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const twoBusinessDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const [
    [paidOrdersAwaitingPick],
    [overdueProcessingOrders],
    [shippedWithoutTracking],
    lowStockRows,
    [unreadSupportOverdue],
    [pendingReturnsOverdue],
  ] = await Promise.all([
    db.select({ count: count() }).from(orders).where(and(eq(orders.paymentStatus, "paid"), eq(orders.status, "pending"))),
    db.select({ count: count() }).from(orders).where(and(eq(orders.paymentStatus, "paid"), eq(orders.status, "processing"), lt(orders.updatedAt, oneBusinessDayAgo))),
    db.select({ count: count() }).from(orders).where(and(eq(orders.status, "shipped"), sql`(${orders.trackingNumber} IS NULL OR ${orders.trackingNumber} = '')`)),
    getLowStockProducts(),
    db.select({ count: count() }).from(contactMessages).where(and(eq(contactMessages.read, false), lt(contactMessages.createdAt, oneBusinessDayAgo))),
    db.select({ count: count() }).from(returnRequests).where(and(eq(returnRequests.status, "pending"), lt(returnRequests.createdAt, twoBusinessDaysAgo))),
  ]);

  return {
    paidOrdersAwaitingPick: paidOrdersAwaitingPick?.count ?? 0,
    overdueProcessingOrders: overdueProcessingOrders?.count ?? 0,
    shippedWithoutTracking: shippedWithoutTracking?.count ?? 0,
    outOfStockProducts: lowStockRows.filter(product => product.stockQty === 0).length,
    lowStockProducts: lowStockRows.filter(product => product.stockQty > 0).length,
    unreadSupportOverdue: unreadSupportOverdue?.count ?? 0,
    pendingReturnsOverdue: pendingReturnsOverdue?.count ?? 0,
  };
}

async function upsertOperationsAlert(candidate: OperationsAlertCandidate, now: Date) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(operationsAlerts).where(eq(operationsAlerts.fingerprint, candidate.fingerprint)).limit(1);
  const alert = existing[0];
  if (!alert) {
    await db.insert(operationsAlerts).values({ ...candidate, status: "open", lastSeenAt: now });
    return;
  }
  await db.update(operationsAlerts).set({
    category: candidate.category,
    severity: candidate.severity,
    title: candidate.title,
    detail: candidate.detail,
    recommendedAction: candidate.recommendedAction,
    actionHref: candidate.actionHref,
    status: alert.status === "resolved" ? "open" : alert.status,
    resolvedAt: alert.status === "resolved" ? null : alert.resolvedAt,
    lastSeenAt: now,
  }).where(eq(operationsAlerts.id, alert.id));
}

/** Refreshes derived alerts. Acknowledgements stay acknowledged until the underlying issue clears. */
export async function syncOperationsAlerts() {
  const db = await getDb();
  if (!db) return [];
  const metrics = await getOperationsMetrics();
  const candidates = deriveOperationsAlerts(metrics);
  const now = new Date();
  await Promise.all(candidates.map(candidate => upsertOperationsAlert(candidate, now)));

  const active = await db.select().from(operationsAlerts).where(inArray(operationsAlerts.status, ["open", "acknowledged"]));
  const currentFingerprints = new Set(candidates.map(candidate => candidate.fingerprint));
  await Promise.all(active
    // System alerts are managed by the job runner, not by the live operational
    // metrics. A successful retry clears them explicitly.
    .filter(alert => alert.category !== "system" && !currentFingerprints.has(alert.fingerprint))
    .map(alert => db.update(operationsAlerts).set({ status: "resolved", resolvedAt: now }).where(eq(operationsAlerts.id, alert.id))));
  return candidates;
}

export async function getOperationsCockpit() {
  const db = await getDb();
  if (!db) return { alerts: [], summary: { open: 0, critical: 0, high: 0, acknowledged: 0 } };
  await syncOperationsAlerts();
  const alerts = await db.select().from(operationsAlerts)
    .where(inArray(operationsAlerts.status, ["open", "acknowledged"]))
    .orderBy(sql`FIELD(${operationsAlerts.severity}, 'critical', 'high', 'medium', 'low')`, desc(operationsAlerts.createdAt));
  return {
    alerts,
    summary: {
      open: alerts.filter(alert => alert.status === "open").length,
      critical: alerts.filter(alert => alert.severity === "critical" && alert.status === "open").length,
      high: alerts.filter(alert => alert.severity === "high" && alert.status === "open").length,
      acknowledged: alerts.filter(alert => alert.status === "acknowledged").length,
    },
  };
}

export async function getOperationsSummary() {
  const cockpit = await getOperationsCockpit();
  return cockpit.summary;
}

export async function acknowledgeOperationsAlert(id: number, acknowledgedBy: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(operationsAlerts).set({
    status: "acknowledged",
    acknowledgedAt: new Date(),
    acknowledgedBy,
  }).where(and(eq(operationsAlerts.id, id), eq(operationsAlerts.status, "open")));
}

/** Record only a failed background job. Normal successful runs stay silent. */
export async function recordOperationsJobFailure(jobName: string) {
  const db = await getDb();
  if (!db) return;
  const fingerprint = `system-job-${jobName}`;
  const now = new Date();
  const title = `Scheduled job failed: ${jobName.replace(/_/g, " ")}`;
  const detail = "The scheduled task did not complete. Customer-facing work may be delayed until the job is retried successfully.";
  const recommendedAction = "Check the scheduled job dashboard and retry the task after confirming the underlying cause.";
  const existing = await db.select().from(operationsAlerts).where(eq(operationsAlerts.fingerprint, fingerprint)).limit(1);
  if (existing[0]) {
    await db.update(operationsAlerts).set({
      category: "system", severity: "high", status: "open", title, detail, recommendedAction,
      actionHref: "/admin/heartbeat", acknowledgedAt: null, acknowledgedBy: null, resolvedAt: null, lastSeenAt: now,
    }).where(eq(operationsAlerts.id, existing[0].id));
    return;
  }
  await db.insert(operationsAlerts).values({
    fingerprint, category: "system", severity: "high", status: "open", title, detail, recommendedAction,
    actionHref: "/admin/heartbeat", lastSeenAt: now,
  });
}

/** A job alert closes itself only after that same job completes successfully. */
export async function resolveOperationsJobFailure(jobName: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(operationsAlerts).set({ status: "resolved", resolvedAt: new Date() })
    .where(and(eq(operationsAlerts.fingerprint, `system-job-${jobName}`), inArray(operationsAlerts.status, ["open", "acknowledged"])));
}

// ─── Subscribers & Waitlist ───────────────────────────────────────────────────
export async function addSubscriber(email: string, source = "footer") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(subscribers).values({ email, source }).onDuplicateKeyUpdate({ set: { active: true } });
}

export async function getAllSubscribers() {
  const db = await getDb();
  if (!db) return [];
  // BUG-F fix: limit to 1000 rows to prevent unbounded queries; callers that need pagination should pass an offset
  return db.select().from(subscribers).where(eq(subscribers.active, true)).orderBy(desc(subscribers.createdAt)).limit(1000);
}

export async function addToWaitlist(email: string, productSlug: string, productName?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(waitlist).values({ email, productSlug, productName });
}

export async function getWaitlistByProduct(productSlug: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(waitlist).where(eq(waitlist.productSlug, productSlug)).orderBy(desc(waitlist.createdAt));
}

/** Waitlist entries for a product that haven't been notified yet. */
export async function getUnnotifiedWaitlist(productSlug: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(waitlist)
    .where(and(eq(waitlist.productSlug, productSlug), eq(waitlist.notified, false)));
}

export async function markWaitlistNotified(ids: number[]) {
  const db = await getDb();
  if (!db || ids.length === 0) return;
  await db.update(waitlist).set({ notified: true }).where(inArray(waitlist.id, ids));
}

// ─── Contact Messages ─────────────────────────────────────────────────────────
export async function saveContactMessage(data: { name: string; email: string; subject?: string; message: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(contactMessages).values(data);
}

export async function getAllContactMessages(unreadOnly = false) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select().from(contactMessages).$dynamic();
  if (unreadOnly) query = query.where(eq(contactMessages.read, false));
  return query.orderBy(desc(contactMessages.createdAt));
}

export async function markMessageRead(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(contactMessages).set({ read: true }).where(eq(contactMessages.id, id));
}

export async function markAllMessagesRead() {
  const db = await getDb();
  if (!db) return;
  await db.update(contactMessages).set({ read: true }).where(eq(contactMessages.read, false));
}

export async function generateOrderNumber(): Promise<string> {
  const db = await getDb();
  if (!db) return `RC-${Date.now()}`;
  const [result] = await db.select({ count: count() }).from(orders);
  const num = (result?.count ?? 0) + 1001;
  return `RC-${num}`;
}

// ─── Chat Logs ────────────────────────────────────────────────────────────────
export async function saveChatLog(data: {
  sessionId: string;
  personaName: string;
  userMessage: string;
  assistantReply: string;
  escalated: boolean;
  isBusinessHours: boolean;
  visitorEmail?: string;
}) {
  const db = await getDb();
  if (!db) return; // non-blocking - don't throw if DB unavailable
  try {
    await db.insert(chatLogs).values(data);
  } catch (e) {
    console.warn("[Database] Failed to save chat log:", e);
  }
}

export async function getAllChatLogs(escalatedOnly = false, limit = 200) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select().from(chatLogs).$dynamic();
  if (escalatedOnly) query = query.where(eq(chatLogs.escalated, true));
  return query.orderBy(desc(chatLogs.createdAt)).limit(limit);
}

export async function getChatLogsBySession(sessionId: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatLogs)
    .where(eq(chatLogs.sessionId, sessionId))
    .orderBy(chatLogs.createdAt);
}

export async function getAllWaitlist() {
  const db = await getDb();
  if (!db) return [];
  // BUG-F fix: limit to 1000 rows to prevent unbounded queries
  return db.select().from(waitlist).orderBy(desc(waitlist.createdAt)).limit(1000);
}

// ─── Customer Saved Addresses ─────────────────────────────────────────────────
export async function getCustomerAddresses(customerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(customerAddresses)
    .where(eq(customerAddresses.customerId, customerId))
    .orderBy(desc(customerAddresses.isDefault), desc(customerAddresses.createdAt));
}

export async function saveCustomerAddress(data: InsertCustomerAddress) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // If this is set as default, clear existing defaults first
  if (data.isDefault) {
    await db.update(customerAddresses)
      .set({ isDefault: false })
      .where(eq(customerAddresses.customerId, data.customerId));
  }
  await db.insert(customerAddresses).values(data);
  const saved = await db.select().from(customerAddresses)
    .where(eq(customerAddresses.customerId, data.customerId))
    .orderBy(desc(customerAddresses.createdAt))
    .limit(1);
  return saved[0];
}

export async function deleteCustomerAddress(id: number, customerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(customerAddresses)
    .where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, customerId)));
}

export async function setDefaultCustomerAddress(id: number, customerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(customerAddresses)
    .set({ isDefault: false })
    .where(eq(customerAddresses.customerId, customerId));
  await db.update(customerAddresses)
    .set({ isDefault: true })
    .where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, customerId)));
}

// ─── Policy Pages ─────────────────────────────────────────────────────────────
export async function getAllPolicyPages(): Promise<PolicyPage[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(policyPages).orderBy(policyPages.slug);
}

export async function getPolicyPageBySlug(slug: string): Promise<PolicyPage | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(policyPages).where(eq(policyPages.slug, slug)).limit(1);
  return result[0];
}

export async function upsertPolicyPage(data: InsertPolicyPage): Promise<PolicyPage> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(policyPages).values(data).onDuplicateKeyUpdate({
    set: {
      title: data.title,
      contentHtml: data.contentHtml,
      metaTitle: data.metaTitle ?? null,
      metaDescription: data.metaDescription ?? null,
      updatedBy: data.updatedBy ?? null,
      updatedAt: new Date(),
    },
  });
  const saved = await db.select().from(policyPages).where(eq(policyPages.slug, data.slug)).limit(1);
  return saved[0];
}
