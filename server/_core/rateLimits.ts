/** Requests allowed per client IP per 15 minutes across /api. Configurable; never below 200 or above 20,000. */
export function globalApiRateLimit(configured: string | undefined): number {
  const value = Number(configured);
  if (!configured || !Number.isFinite(value)) return 1500;
  return Math.min(20_000, Math.max(200, Math.floor(value)));
}
