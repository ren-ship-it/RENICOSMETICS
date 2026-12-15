/**
 * C-02: Drizzle ORM relation definitions.
 * These enable type-safe relational queries (db.query.*) and document the
 * intended FK relationships. The underlying MySQL tables use InnoDB so FKs
 * are enforced at the DB level via the schema column definitions.
 */
import { relations } from "drizzle-orm";
import {
  orders,
  orderItems,
  customers,
  users,
  products,
  reviews,
  waitlist,
  abandonedCarts,
  customerInsights,
  aiDecisionLog,
  adminActionLog,
} from "./schema";

// orders → orderItems (one-to-many)
export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productSlug],
    references: [products.slug],
  }),
}));

// products → reviews, waitlist, orderItems (one-to-many)
export const productsRelations = relations(products, ({ many }) => ({
  reviews: many(reviews),
  waitlistEntries: many(waitlist),
  orderItems: many(orderItems),
}));

// reviews → products, customers (many-to-one)
export const reviewsRelations = relations(reviews, ({ one }) => ({
  product: one(products, {
    fields: [reviews.productSlug],
    references: [products.slug],
  }),
}));

// waitlist → products (many-to-one)
export const waitlistRelations = relations(waitlist, ({ one }) => ({
  product: one(products, {
    fields: [waitlist.productSlug],
    references: [products.slug],
  }),
}));

// customers → orders, customerInsights (one-to-many / one-to-one)
export const customersRelations = relations(customers, ({ many, one }) => ({
  orders: many(orders),
  insights: one(customerInsights, {
    fields: [customers.email],
    references: [customerInsights.email],
  }),
  abandonedCarts: many(abandonedCarts),
}));

// customerInsights → customers (many-to-one)
export const customerInsightsRelations = relations(customerInsights, ({ one }) => ({
  customer: one(customers, {
    fields: [customerInsights.email],
    references: [customers.email],
  }),
}));

// abandonedCarts → customers (many-to-one)
export const abandonedCartsRelations = relations(abandonedCarts, ({ one }) => ({
  customer: one(customers, {
    fields: [abandonedCarts.email],
    references: [customers.email],
  }),
}));

// adminActionLog → users (many-to-one, nullable)
export const adminActionLogRelations = relations(adminActionLog, ({ one }) => ({
  admin: one(users, {
    fields: [adminActionLog.adminId],
    references: [users.id],
  }),
}));

// aiDecisionLog has no FK relations (subject IDs are polymorphic strings)
