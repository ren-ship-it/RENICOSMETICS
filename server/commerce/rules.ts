import { TRPCError } from "@trpc/server";
export function cents(value: string | number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error("Invalid money amount");
  return Math.round(n * 100);
}
export const money = (value: number) => (value / 100).toFixed(2);
/** MySQL JSON columns are decoded by mysql2; MariaDB may return JSON as text. */
export function storedJson<T>(value: unknown): T {
  return (typeof value === "string" ? JSON.parse(value) : value) as T;
}
export function aggregateItems(
  items: Array<{ productSlug: string; quantity: number }>
) {
  const totals = new Map<string, number>();
  for (const item of items)
    totals.set(
      item.productSlug,
      (totals.get(item.productSlug) ?? 0) + item.quantity
    );
  return Array.from(totals)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slug, quantity]) => {
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Choose between 1 and 10 units of each product.",
        });
      return { slug, quantity };
    });
}
export function requireStock(stock: number, requested: number, name: string) {
  if (requested > stock)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${name} has insufficient available stock.`,
    });
}
export function settledPayment(status: string, amount: number) {
  return (
    status === "paid" || (status === "no_payment_required" && amount === 0)
  );
}
export function refundTotals(total: number, refunded: number, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > total - refunded)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Refund exceeds the remaining refundable amount.",
    });
  return { cumulative: refunded + amount, full: refunded + amount === total };
}
