import {
  int,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  mediumtext,
  timestamp,
  varchar,
  decimal,
  boolean,
  json,
  date,
} from "drizzle-orm/mysql-core";

// ─── Users / Auth ─────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  /** Fine-grained internal access. The owner is resolved from OWNER_EMAIL as a safeguard. */
  staffRole: mysqlEnum("staffRole", ["owner", "operations_manager", "fulfilment", "customer_care", "content_editor"]).default("customer_care").notNull(),
  // First-party admin login (parallel to Manus OAuth). Null for OAuth-only users.
  passwordHash: varchar("passwordHash", { length: 256 }),
  // TOTP multi-factor auth (base32 secret). mfaEnabled gates enforcement at login.
  mfaSecret: varchar("mfaSecret", { length: 255 }),
  mfaPendingSecret: varchar("mfaPendingSecret", { length: 255 }),
  mfaPendingExpiresAt: timestamp("mfaPendingExpiresAt"),
  mfaEnabled: boolean("mfaEnabled").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Products ─────────────────────────────────────────────────────────────────
export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 128 }).notNull().unique(),
  name: varchar("name", { length: 256 }).notNull(),
  tagline: varchar("tagline", { length: 256 }),
  description: text("description"),
  pathway: varchar("pathway", { length: 128 }),
  format: varchar("format", { length: 128 }),
  size: varchar("size", { length: 64 }),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  compareAtPrice: decimal("compareAtPrice", { precision: 10, scale: 2 }),
  phase: int("phase").default(1),
  available: boolean("available").default(true).notNull(),
  status: mysqlEnum("status", ["live", "coming_soon", "out_of_stock"]).default("live").notNull(),
  bundlePrice: decimal("bundlePrice", { precision: 10, scale: 2 }),
  bundleDescription: varchar("bundleDescription", { length: 512 }),
  tags: json("tags"),
  image: text("image"),
  hoverImage: text("hoverImage"),
  badge: varchar("badge", { length: 64 }),
  howToUse: text("howToUse"),
  fullInci: text("fullInci"),
  heroActives: json("heroActives"),
  metaTitle: varchar("metaTitle", { length: 256 }),
  metaDescription: text("metaDescription"),
  stockQty: int("stockQty").default(0).notNull(),
  lowStockThreshold: int("lowStockThreshold").default(10).notNull(),
  sku: varchar("sku", { length: 64 }),
  weight: decimal("weight", { precision: 8, scale: 2 }),
  /** YouTube or Vimeo embed URL for the product formulator video. */
  videoUrl: text("videoUrl"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

// ─── Customers ────────────────────────────────────────────────────────────────
export const customers = mysqlTable("customers", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  firstName: varchar("firstName", { length: 128 }),
  lastName: varchar("lastName", { length: 128 }),
  phone: varchar("phone", { length: 32 }),
  address: text("address"),
  suburb: varchar("suburb", { length: 128 }),
  state: varchar("state", { length: 16 }),
  postcode: varchar("postcode", { length: 8 }),
  country: varchar("country", { length: 64 }).default("Australia"),
  notes: text("notes"),
  tags: json("tags"),
  acceptsMarketing: boolean("acceptsMarketing").default(false),
  totalOrders: int("totalOrders").default(0).notNull(),
  totalSpent: decimal("totalSpent", { precision: 10, scale: 2 }).default("0"),
  // ── Authentication (first-party customer accounts) ──
  // Null for guest checkout records that have never set a password. Stored as a
  // self-describing scrypt hash string; never the raw password.
  passwordHash: varchar("passwordHash", { length: 256 }),
  emailVerified: boolean("emailVerified").default(false).notNull(),
    lastLoginAt: timestamp("lastLoginAt"),
  dateOfBirth: date("dateOfBirth"),
  /** Protocol slugs saved from the skin diagnostic quiz. JSON array e.g. ["neurovectrix-core","dermashield"] */
  quizResult: json("quizResult"),
  /** Timestamp of the last win-back email sent. Used to prevent re-sending within 90 days. */
  winBackSentAt: timestamp("winBackSentAt"),
  /** Calendar year (e.g. 2026) of the last birthday email sent. Prevents duplicate sends within the same year. */
  birthdaySentYear: int("birthdaySentYear"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = typeof customers.$inferInsert;

// ─── Email Verification Tokens ─────────────────────────────────────────────
// One-time tokens for verifying a customer's email address. Only the SHA-256
// hash is stored. Tokens expire in 24 hours and are invalidated on use.
export const emailVerificationTokens = mysqlTable("emailVerificationTokens", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EmailVerificationToken = typeof emailVerificationTokens.$inferSelect;

// ─── Password Reset Tokens ────────────────────────────────────────────────────
// Only the SHA-256 hash of the token is stored, so a database leak cannot be
// used to reset accounts. Tokens are single-use and time-limited.
export const passwordResetTokens = mysqlTable("passwordResetTokens", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

// ─── Auth Audit Log ───────────────────────────────────────────────────────────
// Security audit trail for authentication-sensitive events (logins, signups,
// password resets, preference changes). IP is hashed, never stored raw.
export const authAuditLog = mysqlTable("authAuditLog", {
  id: int("id").autoincrement().primaryKey(),
  actorType: mysqlEnum("actorType", ["customer", "admin", "anonymous"]).default("customer").notNull(),
  actorId: varchar("actorId", { length: 64 }),
  email: varchar("email", { length: 320 }),
  // login_success | login_fail | signup | logout | password_reset_request |
  // password_reset | profile_update | consent_update
  event: varchar("event", { length: 48 }).notNull(),
  success: boolean("success").default(true).notNull(),
  ipHash: varchar("ipHash", { length: 64 }),
  userAgent: varchar("userAgent", { length: 512 }),
  detail: varchar("detail", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AuthAuditLog = typeof authAuditLog.$inferSelect;
export type InsertAuthAuditLog = typeof authAuditLog.$inferInsert;

// ─── Orders ───────────────────────────────────────────────────────────────────
export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  orderNumber: varchar("orderNumber", { length: 32 }).notNull().unique(),
  customerId: int("customerId"),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  customerName: varchar("customerName", { length: 256 }),
  status: mysqlEnum("status", [
    "pending",
    "processing",
    "ready_to_pick",
    "picking",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
    "refunded",
  ]).default("pending").notNull(),
  paymentStatus: mysqlEnum("paymentStatus", [
    "pending",
    "paid",
    "failed",
    "refunded",
  ]).default("pending").notNull(),
  refundedAmount: decimal("refundedAmount", { precision: 10, scale: 2 }).default("0").notNull(),
  restocked: boolean("restocked").default(false).notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  shippingCost: decimal("shippingCost", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 8 }).default("AUD"),
  shippingAddress: json("shippingAddress"),
  giftNote: text("giftNote"),
  trackingNumber: varchar("trackingNumber", { length: 128 }),
  trackingUrl: text("trackingUrl"),
  notes: text("notes"),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 128 }),
  /** Promo/referral code applied at checkout (from Stripe session discounts). */
  discountCode: varchar("discountCode", { length: 64 }),
  /** Gift card code applied at checkout. */
  giftCardCode: varchar("giftCardCode", { length: 32 }),
  /** Amount deducted from order total via gift card (in AUD). */
  giftCardDiscount: decimal("giftCardDiscount", { precision: 10, scale: 2 }).default("0"),
  /** Amount deducted from order total via store credit (in AUD). */
  storeCreditApplied: decimal("storeCreditApplied", { precision: 10, scale: 2 }).default("0"),
  /** Set when the order status transitions to 'shipped'. Used to schedule the 21-day review prompt. */
  dispatchedAt: timestamp("dispatchedAt"),
  /** Warehouse handling timestamps. These support the internal pick-and-pack queue. */
  pickedAt: timestamp("pickedAt"),
  packedAt: timestamp("packedAt"),
  /** Set when the post-purchase review prompt email has been sent, to prevent duplicate sends. */
  reviewPromptSentAt: timestamp("reviewPromptSentAt"),
  // Set once a reorder reminder has been delivered for this order; the daily job never sends a second one.
  reorderReminderSentAt: timestamp("reorderReminderSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;

// ─── Order Items ──────────────────────────────────────────────────────────────
export const orderItems = mysqlTable("orderItems", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  productId: int("productId"),
  productSlug: varchar("productSlug", { length: 128 }),
  productName: varchar("productName", { length: 256 }).notNull(),
  productImage: text("productImage"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  quantity: int("quantity").notNull(),
  lineTotal: decimal("lineTotal", { precision: 10, scale: 2 }).notNull(),
});

export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = typeof orderItems.$inferInsert;

// ─── Order Timeline Events ────────────────────────────────────────────────────
// Immutable operational milestones. Customer-visible rows power both the account
// order detail and the no-login tracking page; internal rows remain available to
// the warehouse team only.
export const orderTimelineEvents = mysqlTable("orderTimelineEvents", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  message: varchar("message", { length: 512 }).notNull(),
  visibleToCustomer: boolean("visibleToCustomer").default(true).notNull(),
  createdBy: varchar("createdBy", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("orderTimelineEvents_order_created_idx").on(table.orderId, table.createdAt),
]);

export type OrderTimelineEvent = typeof orderTimelineEvents.$inferSelect;

// ─── Refund Approval Requests ─────────────────────────────────────────────────
// Refunds above a staff member's direct limit wait here until the owner approves
// or rejects them. The record is intentionally separate from the payment action
// so every material refund has a durable decision trail.
export const refundApprovalRequests = mysqlTable("refundApprovalRequests", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  returnRequestId: int("returnRequestId"),
  requestedById: int("requestedById").notNull(),
  requestedByEmail: varchar("requestedByEmail", { length: 320 }),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  refundMethod: mysqlEnum("refundMethod", ["stripe", "store_credit"]).default("stripe").notNull(),
  restock: boolean("restock").default(false).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "completed"]).default("pending").notNull(),
  decisionNote: text("decisionNote"),
  reviewedById: int("reviewedById"),
  reviewedByEmail: varchar("reviewedByEmail", { length: 320 }),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  index("refundApprovalRequests_status_created_idx").on(table.status, table.createdAt),
  index("refundApprovalRequests_order_idx").on(table.orderId),
]);

export type RefundApprovalRequest = typeof refundApprovalRequests.$inferSelect;

// ─── Newsletter Subscribers ───────────────────────────────────────────────────
export const subscribers = mysqlTable("subscribers", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  source: varchar("source", { length: 64 }).default("footer"),
  active: boolean("active").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Subscriber = typeof subscribers.$inferSelect;

// ─── Waitlist ─────────────────────────────────────────────────────────────────
export const waitlist = mysqlTable("waitlist", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  productSlug: varchar("productSlug", { length: 128 }).notNull(),
  productName: varchar("productName", { length: 256 }),
  notified: boolean("notified").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Waitlist = typeof waitlist.$inferSelect;

// ─── Contact Messages ─────────────────────────────────────────────────────────
export const contactMessages = mysqlTable("contactMessages", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  subject: varchar("subject", { length: 256 }),
  message: text("message").notNull(),
  read: boolean("read").default(false),
  replied: boolean("replied").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  /** Client-generated idempotency key: a retried/lost-response submit returns the same enquiry. */
  requestId: varchar("requestId", { length: 64 }).unique(),
  /** Owner-notification state, independent of the enquiry being saved: pending | sent | failed | unknown (pre-existing rows). */
  notificationStatus: varchar("notificationStatus", { length: 16 }).default("pending").notNull(),
  notificationAttempts: int("notificationAttempts").default(0).notNull(),
  notificationError: varchar("notificationError", { length: 255 }),
  notifiedAt: timestamp("notifiedAt"),
});

export type ContactMessage = typeof contactMessages.$inferSelect;

// ─── Chat Logs ────────────────────────────────────────────────────────────────
export const chatLogs = mysqlTable("chatLogs", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 64 }).notNull(),
  personaName: varchar("personaName", { length: 32 }).notNull(),
  userMessage: text("userMessage").notNull(),
  assistantReply: text("assistantReply").notNull(),
  escalated: boolean("escalated").default(false),
  isBusinessHours: boolean("isBusinessHours").default(true),
  visitorEmail: varchar("visitorEmail", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatLog = typeof chatLogs.$inferSelect;
export type InsertChatLog = typeof chatLogs.$inferInsert;

// ─── Analytics: Pseudonymised Event Store ───────────────────────────────────
// Behavioural events keyed by a rotating, client-generated pseudonymous
// visitorId. No raw IP is stored — only a salted hash (`ipHash`) and coarse geo.
// `customerId` is populated ONLY when the event is part of an identified,
// consented flow (e.g. a logged purchase); it is otherwise null.
export const analyticsEvents = mysqlTable("analyticsEvents", {
  id: int("id").autoincrement().primaryKey(),
  // Pseudonymous identifiers
  visitorId: varchar("visitorId", { length: 64 }).notNull(),
  sessionId: varchar("sessionId", { length: 64 }).notNull(),
  // Classification of THIS event row (mirrors the module's tier)
  classification: mysqlEnum("classification", [
    "identified",
    "pseudonymised",
    "aggregated",
  ]).default("pseudonymised").notNull(),
  // Module + event taxonomy (validated server-side against the registry)
  module: varchar("module", { length: 64 }).notNull(),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  // Common dimensions
  path: varchar("path", { length: 512 }),
  referrer: varchar("referrer", { length: 512 }),
  productSlug: varchar("productSlug", { length: 128 }),
  searchQuery: varchar("searchQuery", { length: 256 }),
  value: decimal("value", { precision: 10, scale: 2 }),
  quantity: int("quantity"),
  durationMs: int("durationMs"),
  // Device / coarse location (device_location module)
  deviceType: varchar("deviceType", { length: 32 }),
  browser: varchar("browser", { length: 64 }),
  os: varchar("os", { length: 64 }),
  country: varchar("country", { length: 64 }),
  region: varchar("region", { length: 64 }),
  ipHash: varchar("ipHash", { length: 64 }),
  // Consent snapshot at time of collection (accountability — APP 1)
  consentJourneys: boolean("consentJourneys").default(false).notNull(),
  consentAnalytics: boolean("consentAnalytics").default(false).notNull(),
  consentMarketing: boolean("consentMarketing").default(false).notNull(),
  consentPersonalisation: boolean("consentPersonalisation").default(false).notNull(),
  // Optional identified linkage (null unless consented + operationally needed)
  customerId: int("customerId"),
  // Arbitrary, non-sensitive structured detail
  metadata: json("metadata"),
  /** Database-enforced idempotency key (e.g. verified purchase receipt). NULL for ordinary events; unique when set. */
  dedupeKey: varchar("dedupeKey", { length: 64 }).unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("analytics_journey_window").on(table.consentJourneys, table.createdAt)]);

export type AnalyticsEvent = typeof analyticsEvents.$inferSelect;
export type InsertAnalyticsEvent = typeof analyticsEvents.$inferInsert;

// ─── Consent Ledger ─────────────────────────────────────────────────────────
// Append-only audit trail of consent choices. Every change writes a new row so
// we can prove what was consented, against which policy version, and when.
export const consentRecords = mysqlTable("consentRecords", {
  id: int("id").autoincrement().primaryKey(),
  visitorId: varchar("visitorId", { length: 64 }).notNull(),
  customerId: int("customerId"),
  journeys: boolean("journeys").default(false).notNull(),
  analytics: boolean("analytics").default(false).notNull(),
  marketing: boolean("marketing").default(false).notNull(),
  personalisation: boolean("personalisation").default(false).notNull(),
  // The policy/registry version the choice was made against
  policyVersion: varchar("policyVersion", { length: 32 }).notNull(),
  // How the choice was captured: banner_accept_all / banner_essential / banner_custom / preferences
  source: varchar("source", { length: 48 }).default("banner").notNull(),
  userAgent: varchar("userAgent", { length: 512 }),
  ipHash: varchar("ipHash", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("consent_visitor_policy_latest").on(table.visitorId, table.policyVersion, table.id)]);

export type ConsentRecord = typeof consentRecords.$inferSelect;
export type InsertConsentRecord = typeof consentRecords.$inferInsert;

// ─── Analytics Module Configuration ─────────────────────────────────────────
// Runtime on/off overrides for registry modules so collection can be tuned
// without a redeploy. Absence of a row means "use the registry default".
export const analyticsConfig = mysqlTable("analyticsConfig", {
  id: int("id").autoincrement().primaryKey(),
  moduleId: varchar("moduleId", { length: 64 }).notNull().unique(),
  enabled: boolean("enabled").notNull(),
  updatedBy: varchar("updatedBy", { length: 64 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AnalyticsConfig = typeof analyticsConfig.$inferSelect;

// ─── Customer Insights (ML / derived) ───────────────────────────────────────
// Per-customer derived scores: RFM segmentation, churn risk, LTV and predicted
// reorder timing. This is IDENTIFIED, AUTOMATED DECISION-MAKING output — it is
// retained with an explanation so it can be disclosed/contested (reform-ready).
export const customerInsights = mysqlTable("customerInsights", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull().unique(),
  email: varchar("email", { length: 320 }),
  // RFM
  recencyDays: int("recencyDays"),
  frequency: int("frequency"),
  monetary: decimal("monetary", { precision: 10, scale: 2 }),
  rScore: int("rScore"),
  fScore: int("fScore"),
  mScore: int("mScore"),
  segment: varchar("segment", { length: 48 }),
  // Predictive
  churnScore: decimal("churnScore", { precision: 5, scale: 4 }),
  churnRisk: mysqlEnum("churnRisk", ["low", "medium", "high"]),
  ltv: decimal("ltv", { precision: 10, scale: 2 }),
  predictedNextOrderDays: int("predictedNextOrderDays"),
  // Explainability for ADM transparency
  factors: json("factors"),
  modelVersion: varchar("modelVersion", { length: 32 }),
  computedAt: timestamp("computedAt").defaultNow().onUpdateNow().notNull(),
});

export type CustomerInsight = typeof customerInsights.$inferSelect;
export type InsertCustomerInsight = typeof customerInsights.$inferInsert;

// ─── AI / Automated Decision Log ────────────────────────────────────────────
// Transparency ledger for AI-generated outputs and automated decisions
// (Sidekick replies, churn scoring, recommendations). Prepares the platform for
// the Privacy Act reform requirements on ADM disclosure & contestability.
export const aiDecisionLog = mysqlTable("aiDecisionLog", {
  id: int("id").autoincrement().primaryKey(),
  // What kind of decision/output: "chat_reply" | "churn_score" | "recommendation" | "segmentation" | "forecast"
  decisionType: varchar("decisionType", { length: 48 }).notNull(),
  // Subject the decision is about, if any
  subjectType: varchar("subjectType", { length: 32 }),
  subjectId: varchar("subjectId", { length: 64 }),
  modelId: varchar("modelId", { length: 64 }),
  modelVersion: varchar("modelVersion", { length: 32 }),
  // Whether the decision was disclosed to the affected person
  disclosed: boolean("disclosed").default(true).notNull(),
  // Whether a human is in the loop before the decision has an effect
  humanReviewable: boolean("humanReviewable").default(true).notNull(),
  inputsSummary: json("inputsSummary"),
  output: json("output"),
  explanation: text("explanation"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AiDecisionLog = typeof aiDecisionLog.$inferSelect;
export type InsertAiDecisionLog = typeof aiDecisionLog.$inferInsert;

// ─── Journal / Blog (admin-managed content) ─────────────────────────────────
export const journalPosts = mysqlTable("journalPosts", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  title: varchar("title", { length: 256 }).notNull(),
  category: varchar("category", { length: 64 }),
  excerpt: text("excerpt"),
  content: text("content"), // paragraphs separated by blank lines
  image: text("image"),
  author: varchar("author", { length: 128 }),
  readTime: varchar("readTime", { length: 32 }),
  relatedProductSlugs: json("relatedProductSlugs"),
  status: mysqlEnum("status", ["draft", "published", "archived"]).default("published").notNull(),
  publishedAt: timestamp("publishedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type JournalPost = typeof journalPosts.$inferSelect;
export type InsertJournalPost = typeof journalPosts.$inferInsert;

// ─── Stockists (admin-managed) ──────────────────────────────────────────────
export const stockists = mysqlTable("stockists", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  type: varchar("type", { length: 128 }),
  region: varchar("region", { length: 128 }),
  location: varchar("location", { length: 256 }),
  url: text("url"),
  online: boolean("online").default(false).notNull(),
  active: boolean("active").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Stockist = typeof stockists.$inferSelect;
export type InsertStockist = typeof stockists.$inferInsert;

// ─── Product Reviews (moderated) ────────────────────────────────────────────
export const reviews = mysqlTable("reviews", {
  id: int("id").autoincrement().primaryKey(),
  productSlug: varchar("productSlug", { length: 128 }).notNull(),
  productName: varchar("productName", { length: 256 }),
  customerName: varchar("customerName", { length: 128 }).notNull(),
  location: varchar("location", { length: 128 }),
  rating: int("rating").notNull(), // 1-5
  title: varchar("title", { length: 200 }),
  body: text("body").notNull(),
  // Contextual fields from the luxury submission form
  skinType: varchar("skinType", { length: 64 }),   // e.g. "Dry", "Oily", "Combination", "Sensitive"
  weeksUsed: int("weeksUsed"),                      // how long they've used the product
  verified: boolean("verified").default(false).notNull(), // set to true when admin approves
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  rejectionReason: varchar("rejectionReason", { length: 512 }), // optional admin note on rejection
  approvedAt: timestamp("approvedAt"),               // when admin approved
  brandReply: text("brandReply"),                     // admin brand reply shown publicly
  brandReplyAt: timestamp("brandReplyAt"),            // when brand reply was posted
  featuredAt: timestamp("featuredAt"),               // if set, this review is pinned/featured
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Review = typeof reviews.$inferSelect;
export type InsertReview = typeof reviews.$inferInsert;

// ─── Media Library (admin uploads) ──────────────────────────────────────────
export const mediaAssets = mysqlTable("mediaAssets", {
  id: int("id").autoincrement().primaryKey(),
  url: text("url").notNull(),
  filename: varchar("filename", { length: 256 }),
  contentType: varchar("contentType", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MediaAsset = typeof mediaAssets.$inferSelect;

// ─── Abandoned Carts (consent-gated recovery) ───────────────────────────────
// Captured when a shopper reaches checkout. A recovery email is only sent when
// the shopper opted into marketing (Spam Act consent) and the cart wasn't
// completed. Marked recovered when a matching paid order arrives.
export const abandonedCarts = mysqlTable("abandonedCarts", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  customerName: varchar("customerName", { length: 256 }),
  items: json("items"),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }),
  acceptsMarketing: boolean("acceptsMarketing").default(false).notNull(),
  visitorId: varchar("visitorId", { length: 64 }),
  recovered: boolean("recovered").default(false).notNull(),
  remindersSent: int("remindersSent").default(0).notNull(),
  lastReminderAt: timestamp("lastReminderAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AbandonedCart = typeof abandonedCarts.$inferSelect;

// ─── AI Edit Proposals (approval queue) ─────────────────────────────────────
// The admin AI proposes structured changes here; an admin reviews and applies
// them. Nothing is changed until explicitly approved (human-in-the-loop).
export const aiProposals = mysqlTable("aiProposals", {
  id: int("id").autoincrement().primaryKey(),
  // "product_update" | "journal_upsert"
  type: varchar("type", { length: 32 }).notNull(),
  summary: varchar("summary", { length: 512 }).notNull(),
  payload: json("payload").notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "applied", "failed"]).default("pending").notNull(),
  createdBy: varchar("createdBy", { length: 64 }),
  instruction: text("instruction"),
  resultNote: varchar("resultNote", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  decidedAt: timestamp("decidedAt"),
});

export type AiProposal = typeof aiProposals.$inferSelect;

// ─── Business Memory (persistent AI context notes) ───────────────────────────
// Stores key facts the admin wants the AI to always remember across sessions.
// Examples: "We are launching a new serum in Q3", "Our main competitor is X".
export const businessMemory = mysqlTable("businessMemory", {
  id: int("id").autoincrement().primaryKey(),
  // Short category label: "strategy" | "product" | "customer" | "operations" | "other"
  category: varchar("category", { length: 32 }).notNull().default("other"),
  content: text("content").notNull(),
  addedBy: varchar("addedBy", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type BusinessMemoryEntry = typeof businessMemory.$inferSelect;
export type InsertBusinessMemoryEntry = typeof businessMemory.$inferInsert;

// ─── Admin Action Log (B-11) ─────────────────────────────────────────────────
// Immutable audit trail of all admin-initiated actions (orders, products, users).
export const adminActionLog = mysqlTable("adminActionLog", {
  id: int("id").autoincrement().primaryKey(),
  adminId: int("adminId"),
  adminEmail: varchar("adminEmail", { length: 254 }),
  action: varchar("action", { length: 64 }).notNull(),
  entity: varchar("entity", { length: 64 }).notNull(),
  entityId: varchar("entityId", { length: 64 }),
  detail: text("detail"),
  ipAddress: varchar("ipAddress", { length: 45 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AdminActionLogEntry = typeof adminActionLog.$inferSelect;
export type InsertAdminActionLogEntry = typeof adminActionLog.$inferInsert;

// ─── Product Price History (C-18) ────────────────────────────────────────────
// Append-only log of every price change so the admin has a full audit trail
// and the AI can reason about pricing strategy over time.
export const productPriceHistory = mysqlTable("productPriceHistory", {
  id: int("id").autoincrement().primaryKey(),
  productSlug: varchar("productSlug", { length: 120 }).notNull(),
  productName: varchar("productName", { length: 200 }),
  oldPrice: varchar("oldPrice", { length: 20 }),
  newPrice: varchar("newPrice", { length: 20 }).notNull(),
  oldCompareAtPrice: varchar("oldCompareAtPrice", { length: 20 }),
  newCompareAtPrice: varchar("newCompareAtPrice", { length: 20 }),
  changedBy: varchar("changedBy", { length: 254 }), // admin email
  reason: varchar("reason", { length: 500 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProductPriceHistoryEntry = typeof productPriceHistory.$inferSelect;
export type InsertProductPriceHistoryEntry = typeof productPriceHistory.$inferInsert;

// ─── Experiments / A-B Tests (C-17) ──────────────────────────────────────────
// Lightweight experiment registry. Each row is a named test with a status,
// variant definitions, and the metric being optimised.
export const experiments = mysqlTable("experiments", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull().unique(),
  description: text("description"),
  status: mysqlEnum("status", ["draft", "running", "paused", "completed"]).default("draft").notNull(),
  variants: json("variants").$type<{ name: string; weight: number; description?: string }[]>().default([]),
  targetMetric: varchar("targetMetric", { length: 120 }),
  startedAt: timestamp("startedAt"),
  endedAt: timestamp("endedAt"),
  winnerVariant: varchar("winnerVariant", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Experiment = typeof experiments.$inferSelect;
export type InsertExperiment = typeof experiments.$inferInsert;

// ─── Webhook Endpoints (D-10) ────────────────────────────────────────────────
// Registry of outbound webhook destinations (e.g. Slack, Discord, Zapier).
// Events are dispatched here when the corresponding domain event fires.
// Credentials are stored encrypted; the url is the only required field.
export const webhookEndpoints = mysqlTable("webhookEndpoints", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  url: varchar("url", { length: 2048 }).notNull(),
  /** Comma-separated list of event types to forward, e.g. "order.paid,customer.signup" */
  events: text("events").notNull().default(""),
  /** Optional HMAC secret for signing payloads */
  secret: varchar("secret", { length: 256 }),
  active: boolean("active").default(true).notNull(),
  /** Last delivery attempt status */
  lastStatus: int("lastStatus"),
  lastDeliveredAt: timestamp("lastDeliveredAt"),
  failureCount: int("failureCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WebhookEndpoint = typeof webhookEndpoints.$inferSelect;
export type InsertWebhookEndpoint = typeof webhookEndpoints.$inferInsert;

// ─── Site Settings (CMS) ─────────────────────────────────────────────────────
// Key-value store for admin-controlled site configuration.
// Each row is a named setting (e.g. "social_instagram", "contact_email").
// The frontend reads these via a public procedure so the live site always
// reflects what the admin has saved without requiring a code deploy.
export const siteSettings = mysqlTable("siteSettings", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 120 }).notNull().unique(),
  value: varchar("value", { length: 2048 }).notNull().default(""),
  label: varchar("label", { length: 256 }).notNull().default(""),
  group: varchar("group", { length: 64 }).notNull().default("general"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SiteSetting = typeof siteSettings.$inferSelect;
export type InsertSiteSetting = typeof siteSettings.$inferInsert;

// ─── Stripe Webhook Events (Idempotency) ─────────────────────────────────────
// Stores processed Stripe event IDs to prevent duplicate processing on retries.
// The handler checks this table before processing and inserts after completion.
export const processedWebhookEvents = mysqlTable("processedWebhookEvents", {
  id: int("id").autoincrement().primaryKey(),
  stripeEventId: varchar("stripeEventId", { length: 128 }).notNull().unique(),
  eventType: varchar("eventType", { length: 128 }).notNull(),
  processedAt: timestamp("processedAt").defaultNow().notNull(),
});
export type ProcessedWebhookEvent = typeof processedWebhookEvents.$inferSelect;

// ─── FAQs (CMS) ──────────────────────────────────────────────────────────────
// Admin-managed FAQ entries displayed on the /faq page.
export const faqs = mysqlTable("faqs", {
  id: int("id").autoincrement().primaryKey(),
  question: varchar("question", { length: 512 }).notNull(),
  answer: text("answer").notNull(),
  category: varchar("category", { length: 128 }).default("General").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Faq = typeof faqs.$inferSelect;
export type InsertFaq = typeof faqs.$inferInsert;

// ─── Subscriptions (Scaffold) ─────────────────────────────────────────────────
// Stores customer subscription records for recurring product deliveries.
// Status lifecycle: pending → active → paused → cancelled
export const subscriptions = mysqlTable("subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  customerEmail: varchar("customerEmail", { length: 255 }).notNull(),
  customerName: varchar("customerName", { length: 255 }),
  productId: varchar("productId", { length: 128 }).notNull(),
  productName: varchar("productName", { length: 255 }).notNull(),
  productSlug: varchar("productSlug", { length: 255 }),
  productImage: varchar("productImage", { length: 512 }),
  priceAud: int("priceAud").notNull(), // price in cents
  intervalDays: int("intervalDays").default(30).notNull(), // delivery frequency
  status: varchar("status", { length: 32 }).default("active").notNull(), // active | paused | cancelled
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 128 }), // for future Stripe Billing integration
  nextDeliveryAt: timestamp("nextDeliveryAt"),
  lastDeliveryAt: timestamp("lastDeliveryAt"),
  pausedAt: timestamp("pausedAt"),
  cancelledAt: timestamp("cancelledAt"),
  cancellationReason: text("cancellationReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = typeof subscriptions.$inferInsert;

// ─── Referral Codes ───────────────────────────────────────────────────────────
// Each customer gets a unique referral code backed by a Stripe promotion code
// ($20 AUD off, single-use). When a referee places an order using the code, the
// referrer receives a separate reward code via email.
export const referralCodes = mysqlTable("referralCodes", {
  id: int("id").autoincrement().primaryKey(),
  referrerEmail: varchar("referrerEmail", { length: 320 }).notNull(),
  referrerName: varchar("referrerName", { length: 256 }),
  code: varchar("code", { length: 40 }).notNull().unique(),
  stripePromoId: varchar("stripePromoId", { length: 128 }),
  refereeEmail: varchar("refereeEmail", { length: 320 }),
  refereeOrderId: int("refereeOrderId"),
  referrerRewardCode: varchar("referrerRewardCode", { length: 40 }),
  referrerRewardStripePromoId: varchar("referrerRewardStripePromoId", { length: 128 }),
  referrerRewardSentAt: timestamp("referrerRewardSentAt"),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ReferralCode = typeof referralCodes.$inferSelect;

// ─── Stock Adjustments (Audit Log) ───────────────────────────────────────────
// Immutable audit trail for every stock quantity change. Reason values:
// "manual" (admin), "order" (webhook deduction), "restock" (admin restock).
export const stockAdjustments = mysqlTable("stockAdjustments", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull(),
  productName: varchar("productName", { length: 256 }),
  productSlug: varchar("productSlug", { length: 128 }),
  delta: int("delta").notNull(),
  qtyBefore: int("qtyBefore").notNull(),
  qtyAfter: int("qtyAfter").notNull(),
  reason: varchar("reason", { length: 64 }).notNull().default("manual"),
  adminEmail: varchar("adminEmail", { length: 320 }),
  orderId: int("orderId"),
  orderNumber: varchar("orderNumber", { length: 32 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type StockAdjustment = typeof stockAdjustments.$inferSelect;

// ─── Customer Saved Addresses ─────────────────────────────────────────────────
// Repeat customers can save addresses for faster checkout. Linked to the
// customers table via customerId. One address can be flagged as default.
export const customerAddresses = mysqlTable("customerAddresses", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  label: varchar("label", { length: 64 }).default("Home"),
  firstName: varchar("firstName", { length: 128 }),
  lastName: varchar("lastName", { length: 128 }),
  address: varchar("address", { length: 256 }).notNull(),
  suburb: varchar("suburb", { length: 128 }).notNull(),
  state: varchar("state", { length: 8 }).notNull(),
  postcode: varchar("postcode", { length: 10 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  isDefault: boolean("isDefault").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CustomerAddress = typeof customerAddresses.$inferSelect;
export type InsertCustomerAddress = typeof customerAddresses.$inferInsert;

// ─── Wishlist ─────────────────────────────────────────────────────────────────
// Stores customer wishlist items. customerId is nullable to support anonymous
// wishlist items that are later merged on account creation/login.
export const wishlistItems = mysqlTable("wishlistItems", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId"),            // null = anonymous (localStorage only)
  sessionId: varchar("sessionId", { length: 128 }), // anonymous session key
  productSlug: varchar("productSlug", { length: 128 }).notNull(),
  productName: varchar("productName", { length: 256 }).notNull(),
  productPrice: decimal("productPrice", { precision: 10, scale: 2 }),
  productImage: text("productImage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type WishlistItem = typeof wishlistItems.$inferSelect;
export type InsertWishlistItem = typeof wishlistItems.$inferInsert;

// ─── Recommendation Events ────────────────────────────────────────────────────
// Tracks recommendation block views and add-to-cart clicks for CTR analytics.
// Separate from the general analyticsEvents table for easier merchandising queries.
export const recommendationEvents = mysqlTable("recommendationEvents", {
  id: int("id").autoincrement().primaryKey(),
  eventType: mysqlEnum("eventType", ["view", "click", "add_to_cart"]).notNull(),
  blockType: varchar("blockType", { length: 64 }).notNull(), // "complete_protocol" | "frequently_bought" | "recently_viewed" | "cart_suggestion"
  sourceProductSlug: varchar("sourceProductSlug", { length: 128 }), // product page the block appeared on
  recommendedProductSlug: varchar("recommendedProductSlug", { length: 128 }).notNull(),
  customerId: int("customerId"),
  sessionId: varchar("sessionId", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type RecommendationEvent = typeof recommendationEvents.$inferSelect;
export type InsertRecommendationEvent = typeof recommendationEvents.$inferInsert;

// ─── Review Photos ─────────────────────────────────────────────────────────────
export const reviewPhotos = mysqlTable("reviewPhotos", {
  id: int("id").autoincrement().primaryKey(),
  reviewId: int("reviewId").notNull(),
  url: text("url").notNull(),
  s3Key: varchar("s3Key", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ReviewPhoto = typeof reviewPhotos.$inferSelect;
export type InsertReviewPhoto = typeof reviewPhotos.$inferInsert;

// ─── Product Q&A ──────────────────────────────────────────────────────────────
export const productQuestions = mysqlTable("productQuestions", {
  id: int("id").autoincrement().primaryKey(),
  productSlug: varchar("productSlug", { length: 128 }).notNull(),
  customerName: varchar("customerName", { length: 128 }).notNull(),
  customerEmail: varchar("customerEmail", { length: 320 }),
  question: text("question").notNull(),
  answer: text("answer"),
  answeredAt: timestamp("answeredAt"),
  answeredBy: varchar("answeredBy", { length: 128 }),
  status: mysqlEnum("status", ["pending", "published", "rejected"]).default("pending").notNull(),
  helpful: int("helpful").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ProductQuestion = typeof productQuestions.$inferSelect;
export type InsertProductQuestion = typeof productQuestions.$inferInsert;

// ─── Return Requests ──────────────────────────────────────────────────────────
export const returnRequests = mysqlTable("returnRequests", {
  id: int("id").autoincrement().primaryKey(),
  orderNumber: varchar("orderNumber", { length: 64 }).notNull(),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  customerName: varchar("customerName", { length: 256 }),
  reason: mysqlEnum("reason", [
    "damaged",
    "wrong_item",
    "not_as_described",
    "changed_mind",
    "allergic_reaction",
    "other",
  ]).notNull(),
  details: text("details"),
  resolution: mysqlEnum("resolution", ["refund", "exchange", "store_credit"]).default("refund").notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "completed"]).default("pending").notNull(),
  adminNotes: text("adminNotes"),
  refundAmount: decimal("refundAmount", { precision: 10, scale: 2 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ReturnRequest = typeof returnRequests.$inferSelect;
export type InsertReturnRequest = typeof returnRequests.$inferInsert;

// ─── Operations Alerts ─────────────────────────────────────────────────────────
// A durable, internal-only queue for issues that require a person to act. Routine
// success events are intentionally not stored here, so the operations team sees
// work to resolve instead of a stream of noise.
export const operationsAlerts = mysqlTable("operationsAlerts", {
  id: int("id").autoincrement().primaryKey(),
  fingerprint: varchar("fingerprint", { length: 128 }).notNull().unique(),
  category: mysqlEnum("category", ["orders", "inventory", "support", "returns", "system"]).notNull(),
  severity: mysqlEnum("severity", ["critical", "high", "medium", "low"]).notNull(),
  status: mysqlEnum("status", ["open", "acknowledged", "resolved"]).default("open").notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  detail: text("detail").notNull(),
  recommendedAction: text("recommendedAction").notNull(),
  actionHref: varchar("actionHref", { length: 256 }),
  acknowledgedAt: timestamp("acknowledgedAt"),
  acknowledgedBy: varchar("acknowledgedBy", { length: 256 }),
  resolvedAt: timestamp("resolvedAt"),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type OperationsAlert = typeof operationsAlerts.$inferSelect;
export type InsertOperationsAlert = typeof operationsAlerts.$inferInsert;

// ─── Loyalty Points ───────────────────────────────────────────────────────────
export const loyaltyTransactions = mysqlTable("loyaltyTransactions", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  type: mysqlEnum("type", [
    "earn_purchase",
    "earn_review",
    "earn_referral",
    "earn_birthday",
    "earn_signup",
    "redeem",
    "expire",
    "admin_adjust",
  ]).notNull(),
  points: int("points").notNull(),
  description: varchar("description", { length: 512 }),
  orderId: int("orderId"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type LoyaltyTransaction = typeof loyaltyTransactions.$inferSelect;
export type InsertLoyaltyTransaction = typeof loyaltyTransactions.$inferInsert;

// ─── Gift Cards ───────────────────────────────────────────────────────────────
export const giftCards = mysqlTable("giftCards", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  initialBalance: decimal("initialBalance", { precision: 10, scale: 2 }).notNull(),
  currentBalance: decimal("currentBalance", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 8 }).default("AUD").notNull(),
  purchasedByCustomerId: int("purchasedByCustomerId"),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  recipientName: varchar("recipientName", { length: 256 }),
  message: text("message"),
  status: mysqlEnum("status", ["active", "redeemed", "expired", "cancelled"]).default("active").notNull(),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  /** purchased (ACCC 3-year minimum applies) | promotional (free/promotional) | unspecified (issued before this field existed). */
  kind: varchar("kind", { length: 16 }).default("unspecified").notNull(),
});
export type GiftCard = typeof giftCards.$inferSelect;
export type InsertGiftCard = typeof giftCards.$inferInsert;

// Persistent commerce state; migrations must be applied before the new server starts.
export const accountClaims = mysqlTable("accountClaims", {
  tokenHash: varchar("tokenHash", { length: 64 }).primaryKey(),
  customerId: int("customerId").notNull(),
  passwordHash: varchar("passwordHash", { length: 256 }).notNull(),
  acceptsMarketing: boolean("acceptsMarketing").default(false).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
});

export const checkoutAttempts = mysqlTable("checkoutAttempts", {
  id: varchar("id", { length: 36 }).primaryKey(),
  requestHash: varchar("requestHash", { length: 64 }).notNull(),
  orderNumber: varchar("orderNumber", { length: 32 }).notNull().unique(),
  sessionId: varchar("sessionId", { length: 128 }).unique(),
  status: mysqlEnum("status", ["reserved", "paid", "released"]).default("reserved").notNull(),
  snapshot: json("snapshot").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const refundOperations = mysqlTable("refundOperations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  requestKey: varchar("requestKey", { length: 128 }).notNull().unique(),
  orderId: int("orderId").notNull(),
  returnId: int("returnId").unique(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  method: mysqlEnum("method", ["stripe", "store_credit"]).notNull(),
  status: mysqlEnum("status", ["pending", "succeeded", "failed"]).default("pending").notNull(),
  stripeRefundId: varchar("stripeRefundId", { length: 128 }),
  restock: boolean("restock").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const commerceOutbox = mysqlTable("commerceOutbox", {
  id: varchar("id", { length: 100 }).primaryKey(),
  kind: varchar("kind", { length: 32 }).notNull(),
  payload: json("payload").notNull(),
  deliveredAt: timestamp("deliveredAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  /** pending | delivered | failed (retries exhausted) | suppressed (recipient bounced/complained). */
  status: varchar("status", { length: 16 }).default("pending").notNull(),
  attempts: int("attempts").default(0).notNull(),
  lastError: varchar("lastError", { length: 255 }),
  nextAttemptAt: timestamp("nextAttemptAt"),
}, t => [index("outbox_due").on(t.status, t.nextAttemptAt)]);

// ─── Store Credit ─────────────────────────────────────────────────────────────
export const storeCredit = mysqlTable("storeCredit", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  reason: varchar("reason", { length: 512 }),
  orderId: int("orderId"),
  returnRequestId: int("returnRequestId"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type StoreCredit = typeof storeCredit.$inferSelect;
export type InsertStoreCredit = typeof storeCredit.$inferInsert;

// ─── Protocol Memberships ─────────────────────────────────────────────────────
// Tracks each customer's Protocol Membership tier based on cumulative spend.
// Tiers: protocol (any spend), advanced ($500+), clinical ($1500+)
// Membership is created on first order and upgraded automatically on order.paid events.
export const protocolMemberships = mysqlTable("protocolMemberships", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull().unique(),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  tier: mysqlEnum("tier", ["protocol", "advanced", "clinical"]).default("protocol").notNull(),
  cumulativeSpend: decimal("cumulativeSpend", { precision: 10, scale: 2 }).default("0").notNull(),
  /** ISO date of first qualifying order */
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
  /** ISO date of most recent tier upgrade */
  upgradedAt: timestamp("upgradedAt"),
  /** Timestamp when the customer was last notified of their tier */
  tierNotifiedAt: timestamp("tierNotifiedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ProtocolMembership = typeof protocolMemberships.$inferSelect;
export type InsertProtocolMembership = typeof protocolMemberships.$inferInsert;

// ─── Shared AI Brand Context ──────────────────────────────────────────────────
// Single source of truth for all AI features across admin and customer-facing
// surfaces. One active row (id=1) is always maintained; updates create a new
// version in contextVersions before overwriting.
export const brandContext = mysqlTable("brandContext", {
  id: int("id").autoincrement().primaryKey(),
  // Brand Identity
  brandName: varchar("brandName", { length: 128 }).default("Reni Cosmetics").notNull(),
  brandTagline: varchar("brandTagline", { length: 256 }),
  brandMission: text("brandMission"),
  // Tone & Language
  toneOfVoice: mysqlEnum("toneOfVoice", ["clinical", "luxury", "approachable", "editorial"]).default("clinical").notNull(),
  brandVoiceNotes: text("brandVoiceNotes"),
  primaryLanguage: varchar("primaryLanguage", { length: 32 }).default("Australian English").notNull(),
  // Audience
  primaryAudience: text("primaryAudience"),
  audienceAgeRange: varchar("audienceAgeRange", { length: 64 }),
  audienceSkinConcerns: json("audienceSkinConcerns"),
  // Products & Policies (JSON snapshots, auto-synced)
  productSnapshot: json("productSnapshot"),
  productSnapshotUpdatedAt: timestamp("productSnapshotUpdatedAt"),
  faqSnapshot: json("faqSnapshot"),
  faqSnapshotUpdatedAt: timestamp("faqSnapshotUpdatedAt"),
  policySnapshot: json("policySnapshot"),
  policySnapshotUpdatedAt: timestamp("policySnapshotUpdatedAt"),
  // Compliance
  approvedClaims: text("approvedClaims"),
  restrictedLanguage: text("restrictedLanguage"),
  keyIngredients: text("keyIngredients"),
  complianceNotes: text("complianceNotes"),
  // Sync metadata
  lastFullSyncAt: timestamp("lastFullSyncAt"),
  syncStatus: mysqlEnum("syncStatus", ["synced", "pending", "error", "partial"]).default("pending").notNull(),
  syncError: text("syncError"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type BrandContext = typeof brandContext.$inferSelect;
export type InsertBrandContext = typeof brandContext.$inferInsert;

// ─── Context Version History ──────────────────────────────────────────────────
// Immutable snapshot of brandContext before each update. Allows rollback and
// shows what changed and when.
export const contextVersions = mysqlTable("contextVersions", {
  id: int("id").autoincrement().primaryKey(),
  brandContextId: int("brandContextId").notNull(),
  // Which fields changed in this version
  changedFields: json("changedFields"),
  // Full snapshot of the brandContext at this point in time
  snapshot: json("snapshot").notNull(),
  // Who triggered the change
  triggeredBy: mysqlEnum("triggeredBy", ["admin", "auto_sync", "product_update", "faq_update", "policy_update"]).default("admin").notNull(),
  adminEmail: varchar("adminEmail", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ContextVersion = typeof contextVersions.$inferSelect;
export type InsertContextVersion = typeof contextVersions.$inferInsert;

// ─── Context Sync Log ─────────────────────────────────────────────────────────
// Audit log for every sync event (auto or manual). Records what was synced,
// what changed, and any errors.
export const contextSyncLog = mysqlTable("contextSyncLog", {
  id: int("id").autoincrement().primaryKey(),
  source: varchar("source", { length: 64 }).notNull(), // "products" | "faqs" | "policies" | "manual" | "full"
  status: mysqlEnum("status", ["success", "partial", "error"]).default("success").notNull(),
  recordsUpdated: int("recordsUpdated").default(0).notNull(),
  conflictsDetected: int("conflictsDetected").default(0).notNull(),
  conflictDetails: json("conflictDetails"),
  errorMessage: text("errorMessage"),
  durationMs: int("durationMs"),
  triggeredBy: mysqlEnum("triggeredBy", ["admin", "auto_sync", "product_update", "faq_update", "policy_update"]).default("auto_sync").notNull(),
  adminEmail: varchar("adminEmail", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ContextSyncLogEntry = typeof contextSyncLog.$inferSelect;
export type InsertContextSyncLogEntry = typeof contextSyncLog.$inferInsert;

// ─── Product Batches (Batch Transparency / QR) ────────────────────────────────
// Each production batch is recorded here. The batch number is printed on
// packaging and links to /batch/:batchNumber for public transparency.
export const productBatches = mysqlTable("productBatches", {
  id: int("id").autoincrement().primaryKey(),
  batchNumber: varchar("batchNumber", { length: 64 }).notNull().unique(),
  productSlug: varchar("productSlug", { length: 128 }).notNull(),
  productName: varchar("productName", { length: 256 }).notNull(),
  manufacturedAt: date("manufacturedAt"),
  expiresAt: date("expiresAt"),
  // COA summary fields (not full document — link to S3 if needed)
  coaUrl: varchar("coaUrl", { length: 512 }),
  ph: varchar("ph", { length: 32 }),
  viscosity: varchar("viscosity", { length: 64 }),
  appearance: varchar("appearance", { length: 128 }),
  microbialStatus: varchar("microbialStatus", { length: 128 }),
  // Status: active (in market), recalled, expired
  status: mysqlEnum("status", ["active", "recalled", "expired"]).default("active").notNull(),
  recallReason: text("recallReason"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductBatch = typeof productBatches.$inferSelect;
export type InsertProductBatch = typeof productBatches.$inferInsert;

// ─── Protocol Results Tracker ─────────────────────────────────────────────────
// Logged-in customers can log weekly check-ins against their active protocol.
// Each entry records skin concerns, ratings, and optional photo URLs.
export const protocolResults = mysqlTable("protocolResults", {
  id: int("id").autoincrement().primaryKey(),
  userId: varchar("userId", { length: 128 }).notNull(), // FK to users.openId
  // Which product/protocol this entry relates to
  productSlug: varchar("productSlug", { length: 128 }).notNull(),
  productName: varchar("productName", { length: 256 }).notNull(),
  // Week number in the protocol (1, 2, 4, 8, 12 etc.)
  weekNumber: int("weekNumber").notNull().default(1),
  // Ratings 1-10 for key concerns
  hydrationRating: int("hydrationRating"),
  firmnessRating: int("firmnessRating"),
  textureRating: int("textureRating"),
  brightnessRating: int("brightnessRating"),
  overallRating: int("overallRating"),
  // Free text notes
  notes: text("notes"),
  // Optional before/after photo URLs (S3)
  photoUrl: varchar("photoUrl", { length: 512 }),
  // Consent: customer explicitly opts in to sharing results
  consentToShare: boolean("consentToShare").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProtocolResult = typeof protocolResults.$inferSelect;
export type InsertProtocolResult = typeof protocolResults.$inferInsert;

// ─── Policy Pages (CMS) ───────────────────────────────────────────────────────
// Admin-managed policy pages with rich text content.
// The `slug` field maps to the public URL (e.g. "privacy" -> /privacy).
// `contentHtml` stores the Tiptap-generated HTML.
// Public policy pages fall back to their hardcoded content if no DB record exists.
export const marketingPreferences = mysqlTable("marketingPreferences", {
  email: varchar("email", { length: 254 }).primaryKey(),
  allowed: boolean("allowed").notNull().default(false),
  source: varchar("source", { length: 64 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export const marketingConsentLog = mysqlTable("marketingConsentLog", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 254 }).notNull(),
  allowed: boolean("allowed").notNull(),
  source: varchar("source", { length: 64 }).notNull(),
  noticeVersion: varchar("noticeVersion", { length: 48 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export const privacyRequests = mysqlTable("privacyRequests", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  reason: text("reason"),
  status: mysqlEnum("status", ["received", "in_progress", "completed", "declined"]).default("received").notNull(),
  assignedTo: int("assignedTo"),
  dueAt: timestamp("dueAt").notNull(),
  resolution: text("resolution"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("privacy_status_due").on(table.status, table.dueAt)]);

export const policyPages = mysqlTable("policyPages", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 256 }).notNull(),
  contentHtml: mediumtext("contentHtml").notNull(),
  metaTitle: varchar("metaTitle", { length: 256 }),
  metaDescription: varchar("metaDescription", { length: 512 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  updatedBy: varchar("updatedBy", { length: 128 }),
});
export type PolicyPage = typeof policyPages.$inferSelect;
export type InsertPolicyPage = typeof policyPages.$inferInsert;

export const emailDeliveryEvents = mysqlTable('emailDeliveryEvents', {
  id:varchar('id',{length:128}).primaryKey(),
  messageId:varchar('messageId',{length:128}).notNull(),
  eventType:varchar('eventType',{length:48}).notNull(),
  recipients:json('recipients').$type<string[]>().notNull(),
  occurredAt:timestamp('occurredAt').notNull(),
  receivedAt:timestamp('receivedAt').defaultNow().notNull(),
},t=>[index('delivery_received').on(t.receivedAt)]);
export const emailSuppressions = mysqlTable('emailSuppressions', {
  email:varchar('email',{length:254}).primaryKey(),
  reason:mysqlEnum('reason',['hard_bounce','complaint']).notNull(),
  createdAt:timestamp('createdAt').defaultNow().notNull(),
});
export const launchEvidence = mysqlTable('launchEvidence',{
  key:varchar('key',{length:64}).primaryKey(),
  note:text('note').notNull(),
  verifiedBy:int('verifiedBy').notNull(),
  verifiedAt:timestamp('verifiedAt').defaultNow().notNull(),
});
