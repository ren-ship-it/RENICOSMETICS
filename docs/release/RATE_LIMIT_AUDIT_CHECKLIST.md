# Reusable rate-limit audit checklist (Reni Brands applications)

Use this on any Reni Brands app (Express or another Node framework behind Manus or a CDN). It is written from the Reni Cosmetics Round 4 findings. **Audit only:** this document does not change any other application.

Record each item as PASS / FAIL / NOT VERIFIED, with evidence (test name, log line, screenshot). Use synthetic traffic only.

## A. Client identity and proxies

- [ ] A1. Where does the limiter get the client address? (`req.ip`, a header, socket?) Any direct read of `X-Forwarded-For` / `X-Real-IP` / `CF-Connecting-IP` in application code is a FAIL unless that header is set only by trusted infrastructure.
- [ ] A2. Is the trusted proxy count explicit (`trust proxy` = N)? `true` trusts every hop and is a FAIL. 0 behind a proxy means every visitor shares one allowance (FAIL in production).
- [ ] A3. Has the real hop count been verified on staging by comparing the server-seen address with the device's public address on two networks?
- [ ] A4. Forgery test: with a forged left-most `X-Forwarded-For`, repeated requests still reach the limit and the server-seen address does not change.
- [ ] A5. Over-trust test: document what happens if the hop count is set too high (expect bypass). Confirm the configured value is not higher than the verified count.
- [ ] A6. Analytics and audit logs use the same resolved address as the limiter (not the left-most header value).

## B. Allowance design

- [ ] B1. Measure requests per cold page load and per in-app navigation (browser, synthetic). Compare the global cap with realistic sessions: 30+ pages, plus shared mobile addresses (carrier NAT).
- [ ] B2. Are staff/admin sessions separated from customers? Is the staff key derived only from a cryptographically verified session, never from a header or an unverified cookie?
- [ ] B3. Are sensitive operations on their own strict limiter keyed by client address (sign-in, MFA, password recovery, discount or code validation, contact and newsletter forms, paid AI calls)? Can they be bypassed by batching, path variations or case?
- [ ] B4. Are provider webhooks (Stripe, email provider) and OAuth callbacks exempt from the global limiter? **Test with a real request:** a path comparison inside a mounted router (`app.use("/api", …)`) sees a relative `req.path`.
- [ ] B5. Store: in-memory (per instance, resets on restart) or shared? How many instances does the host run? With more than one instance, a shared store is required.
- [ ] B6. Limits are configurable, with lower and upper bounds, and the defaults are documented.

## C. Client behaviour

- [ ] C1. Polling inventory: list every `refetchInterval` or timer with its period. Compute requests per 15 minutes for an idle admin tab and an idle storefront tab.
- [ ] C2. Duplicate queries: identical data fetched by several components or on every navigation. Check `staleTime` and refetch on focus/mount.
- [ ] C3. Retry policy: 4xx/429 must not be retried automatically. Count requests for one page load when every API call returns 429 (amplification factor).
- [ ] C4. A 429 is explained to the visitor once, calmly, and says what is preserved (cart, form input).
- [ ] C5. Cart: can the visitor add to cart and keep the cart during a 429? Is the cart local or server-side?
- [ ] C6. Checkout: after a 429, can the visitor retry safely (idempotent attempt or session key, no duplicate charge)?
- [ ] C7. Account recovery and sign-in show the strict-limit message and the wait time.

## D. Evidence to keep

- [ ] D1. Automated tests: per-client allowance, forgery (hops = 0 and 1), staff separation (both directions), tampered session, each strict limit with forged headers, batch bypass, webhook exemption.
- [ ] D2. Browser measurements before and after any change, with the same synthetic script.
- [ ] D3. Staging verification record from A3, with date, the two networks used and the screenshot.
- [ ] D4. Production configuration values recorded: hop count, caps and instance count.

## E. Reni Cosmetics reference values (December 2026 candidate)

- Global cap: 1500 per 15 minutes per client address.
- Staff cap: 3000 per 15 minutes per staff member.
- Strict caps:
  - sign-in: 30 per 15 minutes
  - admin recovery: 5 per 15 minutes
  - discount codes: 10 per minute
  - submissions: 5 per 10 minutes
  - chat: 20 per 10 minutes
  - admin AI: 30 per 10 minutes
  - analytics: 120 per 5 minutes
- Storefront: about 5 requests per cold load and 2–3 per in-app page. Idle admin overview: about 68 requests per 15 minutes.
- Implementation: `server/_core/rateLimits.ts`, `client/src/lib/requestPolicy.ts`. Tests: `server/rate-limit-architecture.test.ts`.
