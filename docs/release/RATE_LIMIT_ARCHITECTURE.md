# Rate-limit architecture (Round 4)

Status: application side complete and tested with synthetic traffic. The production hop count is a **Manus gate** (section 6). All evidence is from loopback or synthetic traffic. No production traffic, logs or configuration were accessed.

## 1. What was wrong

| # | Finding | Evidence | Status |
|---|---|---|---|
| RL-1 | **`TRUST_PROXY_HOPS` defaults to 0.** Behind the Manus edge every request arrives from the proxy's address, so all customers share one global allowance and one sign-in, discount, contact and analytics allowance. With the original 200/15 min cap, the 29th page load **site-wide** in a 15-minute window failed. | `rate-limit-architecture.test.ts`, "behind an untrusted proxy every customer shares one bucket" (10 customers × 3 pages → 2 failed page loads) | Code warns at production start-up when the value is 0. The value itself is a **Manus gate**: the real hop count cannot be known from the repository. |
| RL-2 | A single visitor reached the old 200 cap after 28 full page loads (7 API requests per cold load). | Same test file, "a single visitor is blocked after about 28 page loads" | Round 3 raised the cap to 1500. Kept; not raised again. |
| RL-3 | **Staff and customers shared an allowance.** The owner's admin polling (≈68 requests per 15 min idle on the overview, more while working) counted against the customers on the same office or carrier address, and busy customers could lock the owner out. | Browser: `admin-idle.cjs`, 9 requests in 2 idle minutes | Fixed. A cryptographically valid admin session gets its own allowance (default 3000/15 min, `STAFF_API_RATE_LIMIT_PER_15_MIN`, 500–20000). Forged or tampered cookies fall back to the client-address allowance (tested). |
| RL-4 | **The webhook/OAuth exemption never matched.** The limiter is mounted at `/api`, so `req.path` is `/stripe/webhook`, but the code compared it with `/api/stripe/webhook`. Stripe and Resend webhooks were counted against the global limit. With RL-1 they shared the customers' single allowance, so a busy storefront could cause 429s on Stripe payment confirmations: Stripe retries, but order confirmation is delayed. | Test "provider webhooks are not subject to the global limit" failed before the fix | Fixed (`req.baseUrl + req.path`). |
| RL-5 | **Retry amplification.** React Query retried every failed query 3 times. Once a visitor reached the limit, one product page load produced 32 API requests instead of 10, and the page kept consuming the allowance that it needed to recover. | Browser, every `/api` call returning 429: before 32 requests, after 14 | Fixed. Client errors (4xx including 429) are not retried; network and 5xx errors are retried at most twice (`client/src/lib/requestPolicy.ts`). |
| RL-6 | **Duplicate refetching.** The storefront refetched identical public data on every in-app navigation and on every return to the tab. | Browser synthetic session (cold load, 10 in-app pages, 5 app switches): before 50 requests, after 28 | Fixed. Storefront defaults are `staleTime` 30 s and no refetch on window focus. The cart's own catalogue query keeps its explicit refresh so prices stay current. Admin defaults are unchanged apart from the retry policy. |
| RL-7 | **No explanation on 429.** The visitor saw an unexplained failure. | Browser | Fixed. One notice per minute: "The shop is very busy right now. Please wait a minute and try again. Your cart is saved on this device." Checkout gives a specific message: details and cart are kept, and pressing Pay again resumes the same attempt (idempotent attempt key), so there is no double charge. |
| RL-8 | Analytics IP hashing used the left-most `X-Forwarded-For` value, which the client controls. | Code review | Fixed. Analytics now uses the same `req.ip` as the limiter. |

Not changed:

- **Batching.** The client uses `httpLink`, so each query is one request. `httpBatchLink` would reduce cold-load requests, but the server deliberately rejects batches that contain sensitive procedures. Switching link types would change request behaviour for every page and needs a full end-to-end pass, so it was **not** adopted in this round. It is recorded as an option.
- **Strict limits.** Sign-in 30/15 min, admin recovery 5/15 min, discount codes 10/min, submissions 5/10 min, chat 20/10 min, admin AI 30/10 min and analytics 120/5 min are unchanged. They are keyed by client address only, never by staff session.

## 2. How identity is determined

- Express resolves `req.ip` from `X-Forwarded-For`, counting `TRUST_PROXY_HOPS` entries **from the right**. A reverse proxy appends the address it received the connection from, so the right-most entries are written by trusted infrastructure. Anything a client writes into the header sits to the left of them and is never used.
- Proven with synthetic traffic, `server/rate-limit-architecture.test.ts`:
  - With hops=1, 220 requests carrying 220 different forged values were limited at exactly 200, and another real visitor was unaffected.
  - With hops=0, forged values are ignored entirely.
  - Sign-in stays at 30 with forged headers **and** a valid staff session.
  - Customer sign-in, admin recovery, discount and contact limits hold with forged headers.
  - A sensitive procedure hidden inside a batch is rejected with 400.
- **Misconfiguration (also tested):** if `TRUST_PROXY_HOPS` is larger than the real number of proxies, a client can choose its own address and evade every limit. The value must equal the verified hop count, never "a bit more to be safe".

## 3. Shared mobile addresses

Carrier-grade NAT puts many customers behind one IPv4 address. The 1500 per 15 min allowance gives about 214 cold page loads per 15 minutes per shared address, or roughly 50 in-app pages per visitor for 15 concurrent visitors on one address. IPv6 visitors are grouped per /56 by `ipKeyGenerator`. Strict limits (30 sign-ins per 15 min per address) could affect several customers signing in at once from one carrier address; this is accepted as the brute-force trade-off and documented for the owner.

## 4. Distributed limits

The store is in-memory per process:

- Limits reset when the process restarts.
- With N instances, each limit is effectively N× (and a client is limited per instance).

This is acceptable for a single Manus instance. If Manus runs more than one instance, or autoscales, a shared store (for example Redis via `rate-limit-redis`) is required. That is a **Manus gate**: the instance count is not visible from the repository.

## 5. Evidence summary (synthetic)

| Check | Result | Kind |
|---|---|---|
| Legacy reproduction: one visitor, 200 cap | 429 on page 29 | Automated (HTTP, loopback) |
| Legacy reproduction: shared proxy bucket | 2 of 30 page loads failed | Automated (HTTP, loopback) |
| Per-customer allowance with hops=1 | 0 × 429 for 10 customers × 3 pages under a 200 cap | Automated |
| Forged XFF, hops=1 and hops=0 | Limited at exactly 200 | Automated |
| Staff separate from customers, both directions | Pass | Automated |
| Tampered admin cookie | No staff allowance | Automated |
| Strict limits with forged headers and staff cookie | Unchanged | Automated |
| Webhook and OAuth exemption | Pass (failed before the fix) | Automated |
| Requests in a browsing session | 50 → 28 | Browser (Chromium, synthetic) |
| Requests for one page under 429 | 32 → 14 | Browser, 429 injected by route interception |
| Add to Cart during 429 | Works: the cart is local; 2 lines kept and the notice shown | Browser |
| Product page during 429 | Add to Cart enabled; "We couldn't confirm live availability… confirmed at checkout" | Browser |
| Admin overview idle | 9 requests in 2 minutes; allowance header 3000 | Browser |

Scripts:

- `server/rate-limit-architecture.test.ts`
- `server/request-policy.test.ts`
- Browser scripts `scripts/e2e/rate-limit/{measure,amplify,toast429,admin-idle}.cjs` (argument: base URL)

## 6. Manus verification (required before production)

1. **Find the hop count.**
   - Deploy to staging with `TRUST_PROXY_HOPS=1`.
   - Sign in as owner and open `/api/trpc/system.requestOrigin` in the browser (admin-only; it shows you your own address).
   - `clientAddress` must equal the device's public IPv4/IPv6 address (check it on a "what is my IP" page from the same device and network).
   - Also read `forwardedEntries`:
     - If `clientAddress` is a Manus/CDN address, increase the hop count by 1 and repeat.
     - If `forwardedEntries` is greater than the hop count, check that the extra entries came from you (for example, a corporate proxy) and not from Manus.
2. **Forgery check.** From a terminal, send `curl -H 'X-Forwarded-For: 1.2.3.4' …/api/trpc/system.health?input=…` repeatedly, or use the owner session with the header added. `system.requestOrigin` must still show the real address, never 1.2.3.4.
3. **Two networks.** Repeat from Wi-Fi and from mobile data; the two addresses must differ.
4. **Instance count.** Confirm whether Manus runs one instance. If more than one, adopt a shared store before launch.
5. **Webhooks.** In Stripe test mode, confirm webhook deliveries never receive 429.
6. **Start-up log.** Confirm the `[rate-limit] TRUST_PROXY_HOPS=0` warning is absent.

## 7. Configuration

| Variable | Default | Bounds | Purpose |
|---|---|---|---|
| `TRUST_PROXY_HOPS` | 0 | 0–5 integer | Verified number of reverse proxies |
| `API_RATE_LIMIT_PER_15_MIN` | 1500 | 200–20000 | Per client address |
| `STAFF_API_RATE_LIMIT_PER_15_MIN` | 3000 | 500–20000 | Per signed-in staff member |
