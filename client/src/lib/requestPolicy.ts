import { TRPCClientError } from "@trpc/client";

/** HTTP status behind a tRPC client error, including non-tRPC bodies such as the rate limiter's 429. */
export function httpStatusOf(error: unknown): number | null {
  if (!(error instanceof TRPCClientError)) return null;
  const data = error.data as { httpStatus?: number } | undefined;
  if (typeof data?.httpStatus === "number") return data.httpStatus;
  const meta = error.meta as { response?: { status?: number } } | undefined;
  return typeof meta?.response?.status === "number" ? meta.response.status : null;
}

export const isRateLimited = (error: unknown) => httpStatusOf(error) === 429;

/**
 * Query retry policy. React Query's default (3 retries) turned one 429 into
 * four requests per query, i.e. about 28 extra requests per page load once a
 * visitor reached the limit. Client errors (4xx, including 429) are never
 * retried automatically; network failures and 5xx are retried at most twice.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const status = httpStatusOf(error);
  if (status !== null && status >= 400 && status < 500) return false;
  return failureCount < 2;
}

/** Storefront defaults: avoid refetching identical public data on every navigation and app switch. */
export const STOREFRONT_QUERY_DEFAULTS = { staleTime: 30_000, refetchOnWindowFocus: false, retry: shouldRetryQuery } as const;
export const ADMIN_QUERY_DEFAULTS = { retry: shouldRetryQuery } as const;

const NOTICE_INTERVAL_MS = 60_000;
let lastNotice = 0;
/** Returns true at most once a minute, so a burst of 429s produces one notice. */
export function shouldShowRateLimitNotice(now = Date.now()): boolean {
  if (now - lastNotice < NOTICE_INTERVAL_MS) return false;
  lastNotice = now;
  return true;
}
