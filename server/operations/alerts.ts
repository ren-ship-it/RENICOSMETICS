export type OperationsAlertCategory = "orders" | "inventory" | "support" | "returns" | "system";
export type OperationsAlertSeverity = "critical" | "high" | "medium" | "low";

export interface OperationsAlertCandidate {
  fingerprint: string;
  category: OperationsAlertCategory;
  severity: OperationsAlertSeverity;
  title: string;
  detail: string;
  recommendedAction: string;
  actionHref: string;
}

export interface OperationsMetrics {
  paidOrdersAwaitingPick: number;
  overdueProcessingOrders: number;
  shippedWithoutTracking: number;
  outOfStockProducts: number;
  lowStockProducts: number;
  unreadSupportOverdue: number;
  pendingReturnsOverdue: number;
}

/**
 * Converts live operational counts into a deliberately small set of actionable
 * alerts. A count of zero produces no alert: normal operations stay quiet.
 */
export function deriveOperationsAlerts(metrics: OperationsMetrics): OperationsAlertCandidate[] {
  const alerts: OperationsAlertCandidate[] = [];

  if (metrics.outOfStockProducts > 0) {
    alerts.push({
      fingerprint: "inventory-out-of-stock",
      category: "inventory",
      severity: "critical",
      title: `${metrics.outOfStockProducts} product${metrics.outOfStockProducts === 1 ? " is" : "s are"} out of stock`,
      detail: "One or more sellable products have no available stock.",
      recommendedAction: "Review stock, availability and waitlist settings before customers encounter an unavailable product.",
      actionHref: "/admin/products",
    });
  }

  if (metrics.lowStockProducts > 0) {
    alerts.push({
      fingerprint: "inventory-low-stock",
      category: "inventory",
      severity: "high",
      title: `${metrics.lowStockProducts} product${metrics.lowStockProducts === 1 ? " is" : "s are"} below the stock threshold`,
      detail: "Available stock has reached the product-specific reorder threshold.",
      recommendedAction: "Review the product stock level and create a replenishment action before it becomes a stockout.",
      actionHref: "/admin/products",
    });
  }

  if (metrics.overdueProcessingOrders > 0) {
    alerts.push({
      fingerprint: "orders-overdue-processing",
      category: "orders",
      severity: "high",
      title: `${metrics.overdueProcessingOrders} paid order${metrics.overdueProcessingOrders === 1 ? " has" : "s have"} been processing for more than one business day`,
      detail: "These orders may miss the stated dispatch expectation if they are not reviewed.",
      recommendedAction: "Check whether the order is waiting on stock, an address, packing, or a customer decision.",
      actionHref: "/admin/orders",
    });
  }

  if (metrics.paidOrdersAwaitingPick >= 10) {
    alerts.push({
      fingerprint: "orders-pick-queue-heavy",
      category: "orders",
      severity: "medium",
      title: `${metrics.paidOrdersAwaitingPick} paid orders are waiting to be picked`,
      detail: "The ready-to-pick queue is building and should be grouped into the next fulfilment wave.",
      recommendedAction: "Open Orders, prepare the next pick wave, and move any exceptions to their correct queue.",
      actionHref: "/admin/orders",
    });
  }

  if (metrics.shippedWithoutTracking > 0) {
    alerts.push({
      fingerprint: "orders-shipped-without-tracking",
      category: "orders",
      severity: "medium",
      title: `${metrics.shippedWithoutTracking} shipped order${metrics.shippedWithoutTracking === 1 ? " is" : "s are"} missing tracking`,
      detail: "Customers cannot self-serve a delivery update until a tracking number is present.",
      recommendedAction: "Add the tracking details or correct the order status before customer support is needed.",
      actionHref: "/admin/orders",
    });
  }

  if (metrics.unreadSupportOverdue > 0) {
    alerts.push({
      fingerprint: "support-unread-overdue",
      category: "support",
      severity: "high",
      title: `${metrics.unreadSupportOverdue} customer message${metrics.unreadSupportOverdue === 1 ? " is" : "s are"} awaiting review for more than one business day`,
      detail: "A customer has not yet received an acknowledgement or response.",
      recommendedAction: "Assign and respond to the message, or mark it as resolved if no action is required.",
      actionHref: "/admin/messages",
    });
  }

  if (metrics.pendingReturnsOverdue > 0) {
    alerts.push({
      fingerprint: "returns-pending-overdue",
      category: "returns",
      severity: "high",
      title: `${metrics.pendingReturnsOverdue} return request${metrics.pendingReturnsOverdue === 1 ? " is" : "s are"} awaiting review for more than two business days`,
      detail: "Delayed return decisions create avoidable customer effort and may increase follow-up contact.",
      recommendedAction: "Review the return, record the decision, and provide the customer with a clear next step.",
      actionHref: "/admin/returns",
    });
  }

  return alerts;
}
