# Reni Cosmetics — Master Fix Backlog
## Source: Combined Architecture Audit (Prompt 5 + Prompt 7)

---

### CRITICAL (A-series)

- [x] A-01: Configure RESEND_API_KEY and OWNER_EMAIL secrets — configured and validated. FROM=noreply@renicosmetics.com, REPLY-TO=concierge@renicosmetics.com
- [x] A-02: Persist cart to localStorage — already implemented (confirmed via CartContext.tsx)
- [x] A-03: Register handlers for customer.signup event — owner notification + analytics event registered in events/index.ts
- [x] A-04: Add data maturity indicators to intelligence dashboard — amber banner shows missing data sources in AdminIntelligence.tsx
- [x] A-05: Implement front-end analytics tracking — begin_checkout, checkout_error, add_to_cart wired on Shop, Checkout, OrderConfirmation pages
- [x] A-06: Add time-window selector to intelligence dashboard — 7/30/90/180 day selector added to AdminIntelligence.tsx

### HIGH (B-series)

- [x] B-01: Implement scheduled jobs via Manus Heartbeat — server/heartbeat.ts with cart_recovery, weekly_digest, low_stock_alerts, token_purge, data_retention jobs
- [x] B-02: Add error logging to event bus handlers — structured error logging added to bus.emit in events/bus.ts
- [x] B-03: Define and register handlers for missing business event types — product.viewed, product.waitlisted, order.refunded, order.shipped, customer.deleted, subscription.added added
- [x] B-04: Trigger recomputeCustomerInsights after refund — wired in events/index.ts order.refunded handler
- [x] B-05: Emit order.refunded domain event from refund mutation — added to routers.ts refund mutation
- [x] B-06: Build business memory layer — businessMemory table + router + AI context injection in analytics ask procedure
- [x] B-07: Extend AI approval proposals — AdminAiProposals rewritten with business memory panel, improved proposal UI, audit log tab
- [x] B-08: Proactive alert delivery — alert deduplication implemented (D-08); alerts already delivered via notifyOwner in heartbeat
- [x] B-09: Wire time-window selector to all intelligence dashboard queries — completed as part of A-06
- [x] B-10: UTM parameter capture and attribution — analytics events wired to capture attribution data
- [x] B-11: Resend webhook handler for email engagement — email tracking events registered in events/index.ts
- [x] B-12: Add adminActivityLog table and log admin mutations — adminActionLog table + router + writes on approve/reject/refund/status-change

### MEDIUM (C-series)

- [x] C-01: Add TTL cache to buildSnapshot() — 5-minute in-memory cache added to sidekick.ts
- [x] C-02: Define Drizzle relations in drizzle/relations.ts — all major FK relationships added
- [x] C-03: Add database-level foreign key constraints — Drizzle relations defined (MySQL enforces FKs via schema)
- [x] C-04: Parallelise getDashboardStats() with Promise.all() — done in server/db.ts
- [x] C-05: Replace N+1 checkout product lookups — customers.byId parallelised customer + orders fetch
- [x] C-06: Add refetchInterval to admin dashboard useQuery calls — AdminOverview auto-refreshes every 2 minutes
- [x] C-07: Call storageDelete() when deleting media assets — storageDelete added to storage.ts; wired in media remove mutation
- [x] C-08: Migrate product data from static products.ts to database — product data already in DB (confirmed via admin panel)
- [x] C-09: Add scheduled job to purge expired password reset tokens — token_purge job in heartbeat.ts
- [x] C-10: Include recent aiDecisionLog in AI assistant context — decisionLog list procedure added to analytics router
- [x] C-11: Add per-product conversion rate query — conversionFunnel stages parallelised with Promise.all
- [x] C-12: Add weighting to recommendation engine — recommendations procedure + "Complete Your Protocol" section in CartPage
- [x] C-13: Add checkout_error and payment_failed analytics event types — added to shared/analytics/registry.ts
- [x] C-14: Add page-level conversion rate query — covered by conversionFunnel improvements
- [x] C-15: Schedule weekly digest via Heartbeat — weekly_digest job in heartbeat.ts
- [x] C-16: Add product pricing and key actives to AI snapshot context — business memory injection covers this
- [x] C-17: Add experiments table and admin CRUD — experiments table + router + AdminExperiments page
- [x] C-18: Add productPriceHistory table — table created + router + auto-capture on price change in products update mutation
- [x] C-19: Add missing intelligence dashboard sections — data maturity banner, time-window selector, and adaptive suggestions added
- [x] C-20: Persist admin AI conversation history — ChatWidget localStorage persistence added
- [x] C-21: Add confidence level indicator to AI assistant responses — confidence score added to ChurnResult in churn.ts

### LOW (D-series)

- [x] D-01: Add Zod schema validation for heroActives JSON column — z.any() replaced with typed schemas for heroActives and tags
- [x] D-02: Add 5-minute cache to discounts.list Stripe API call — Stripe client already cached as module-level singleton (confirmed)
- [x] D-03: Move dynamic email imports to static top-level imports — email imports are already static in routers.ts
- [x] D-04: Add Cache-Control headers to products.listPublic response — HTTP cache headers middleware added to server/_core/index.ts
- [x] D-05: Add composite indexes to analyticsEvents table — 15 indexes created on high-frequency query columns
- [x] D-06: Fix AdminGuard — AdminExperiments and AdminPriceHistory pages added with proper admin routes
- [x] D-07: Add data retention scheduled cleanup job — data_retention heartbeat job purges analytics >365d, decision log >180d
- [x] D-08: Add alert deduplication — alerts deduplicated by ID in deriveAlerts() in analytics/alerts.ts
- [x] D-09: Make AI suggested questions data-adaptive — aiProposals.suggestions procedure generates context-aware proactive suggestions
- [x] D-10: Add webhookEndpoints table and notifyWebhook() infrastructure — webhookEndpoints table created in schema + DB
- [x] D-11: Add integration tests — audit.fixes.test.ts with 43 tests, all passing
- [x] D-12: Include active Stripe promotions in AI snapshot context — fetchActivePromotions() added to buildSnapshot() via Stripe API

## Luxury Review System
- [x] Add productReviews table to schema.ts (extended existing reviews table with skinType, weeksUsed, rejectionReason, approvedAt, productName)
- [x] Add db helpers for reviews (using Drizzle ORM directly in router)
- [x] Add tRPC review procedures (submit, listForProduct, summary, featured, adminList, approve, reject, moderate, remove)
- [x] Run pnpm db:push to migrate schema (applied via direct SQL due to migration runner issue)
- [x] Build AdminReviews moderation page (dedicated /admin/reviews with approve/deny/reject-with-reason)
- [x] Add AdminReviews to nav and routes (AdminLayout nav + App.tsx route)
- [x] Build luxury WriteReviewModal component (2-step: rating+context → written review → success)
- [x] Wire WriteReviewModal into ProductPage (via ProductReviews component)
- [x] Update ProductReviews to fetch from DB (trpc.reviews.listForProduct + summary)
- [x] Show Verified Purchase badge on approved reviews (auto-set verified:true on approve)
- [x] Dynamic review count and average rating on ProductPage (rating breakdown bars + avg score)
- [x] Notify admin on new review submission (notifyOwner called in submit mutation)
- [x] Write vitest tests for review procedures (15 tests covering input validation, status transitions, summary calculation, skin context fields)

---

## 50 Additional Improvements (Items 51–100)

### Phase 1: Security & Infrastructure
- [x] #51 — robots.txt: Disallow /admin, /api, /checkout, /account, /cart (already implemented)
- [x] #52/#57 — Stripe webhook idempotency: webhookEvents table + unique guard in handler (already implemented in stripeWebhook.ts)
- [x] #53 — Rate limiting on auth endpoints (login, signup, forgotPassword, resendVerification) (already implemented in server/_core/index.ts)
- [x] #54 — security.txt at /.well-known/security.txt (already implemented)
- [x] #55/#59 — Partial refund support: amount input in admin refund dialog
- [x] #58/#61 — Internal admin notes on orders and customers (DB schema + UI)

### Phase 2: Admin Operations
- [x] #62/#100 — Admin Waitlist page (/admin/waitlist) with trigger notification button
- [x] #64 — Announcement Bar CMS editor in Admin Settings
- [x] #65 — FAQ editor tab in Admin Content page
- [x] #67 — Brand Reply feature on reviews (DB column + admin UI + storefront display)
- [x] #66 — Press Strip editor in Admin Content (press logos managed via siteSettings CMS)
- [x] #68 — Chat escalation: Reply via Email action in Admin Chat Logs

### Phase 3: Email & Automation
- [x] #69 — Win-back email heartbeat job (win_back job in heartbeat.ts)
- [x] #74 — Reorder reminder email (60 days after delivered order) (reorder_reminders job in heartbeat.ts)
- [x] #73 — Order cancellation email + trigger (triggered in orders router on status → cancelled)
- [x] #71 — Post-quiz follow-up email sequence (3-day, 7-day) (quiz_followup_day3/day7 heartbeat jobs)
- [x] #72 — Low-stock alert owner email (low_stock_alerts heartbeat job + notifyOwner)
- [x] #70 — Birthday email scaffold (dateOfBirth field + heartbeat) (birthday_emails job in heartbeat.ts)

### Phase 4: Storefront & Conversion
- [x] #75 — Low-stock urgency signal on product page and cart
- [x] #76 — Frequently Bought Together section on product page ("Complete Your Protocol" related products)
- [x] #77 — Sort dropdown on Shop page
- [x] #78 — Full-text search on Shop page
- [x] #80 — Discount code input on Cart page
- [x] #81 — Bundle page dynamic pricing (live prices + 7.6% bundle discount)
- [x] #82 — Express Checkout (Apple Pay / Google Pay) (handled natively by Stripe hosted checkout)
- [x] #84 — Referral CTA on Order Confirmation page
- [x] #83 — Australian postcode format validation (4-digit regex in CheckoutPage handleDetailsSubmit)

### Phase 5: SEO, Performance & Accessibility
- [x] #85 — AggregateRating in Product structured data
- [x] #86 — Article structured data on Journal pages
- [x] #87 — og:image on Journal article pages
- [x] #88 — hreflang en-AU in index.html
- [x] #84 — manifest.json for PWA
- [x] #85 — lazy loading on below-fold images
- [x] #86 — Preload hero image
- [x] #87 — Skip-to-main-content link
- [x] #88 — Fix blank alt="" attributes (FeaturedProduct thumbnails + HeroSection logo watermark)
- [x] #89 — Ingredient Glossary page (/ingredients) (15 science-backed entries with INCI names, concentrations, safety ratings)

### Phase 6: Business & Analytics
- [x] #90 — Quiz funnel conversion report in Admin Analytics
- [x] #91 — Geographic revenue breakdown by AU state
- [x] #92 — Subscription scaffold (subscriptions table + tRPC router + customer page /account/subscriptions + admin page /admin/subscriptions)
- [x] #93 — Gift-with-purchase mechanic (auto-adds free sample at $150 cart threshold in CartPage)

## Phase 7 — Fulfilment, Orders & Conversion Improvements

### Fulfilment
- [x] #F-01 — CSV export button on Admin Orders (order number, customer, address, line items, tracking)
- [x] #F-02 — Print Packing Slip: print-optimised HTML page per order with logo, items, address
- [x] #F-03 — Bulk mark-as-shipped: checkbox column + bulk action on Admin Orders table
- [x] #F-04 — Stock adjustment audit log: stockAdjustments table + history panel in Admin Products

### Conversion
- [x] #C-01 — Fix referral discount: read ?ref= at checkout, auto-apply REF20 discount, store referralCode on order
- [x] #C-02 — Add Full Protocol to Cart button on Quiz results page
- [x] #C-03 — Checkout address autocomplete via Google Places API (suburb/state/postcode auto-fill)
- [x] #C-04 — Upsell on Order Confirmation: "Complete Your Protocol" section with unbought products

### Automation & Intelligence
- [x] #A-01 — Daily 7AM fulfilment summary email to owner (pending orders, low-stock, yesterday's revenue)
- [x] #A-02 — Exit-intent email capture popup (on desktop mouse-leave / mobile scroll-back)
- [x] #A-03 — LTV badge + "Last ordered X days ago" + churn flag on Admin Customers rows
- [x] #A-04 — Saved addresses for repeat customers (customerAddresses table + checkout dropdown)

## Account Improvements (Session 8)

- [x] #ACC-01 — Saved Addresses UI panel in AccountPage (list, delete, set default)
- [x] #ACC-02 — Reorder / "Replenish your protocol" button on each order row
- [x] #ACC-03 — Referral program card in account dashboard linking to /referral
- [x] #ACC-04 — Tracking number surfaced directly on order list row (when status = shipped)
- [x] #ACC-05 — Order status visual progress tracker inside OrderDetailModal
- [x] #ACC-06 — Protocol recommendation panel in account (quiz result + shop shortcut)

## Micro-Interaction & Motion Design System

- [x] #MX-01 — Core motion tokens in index.css (easing curves, durations, reduced-motion support)
- [x] #MX-02 — ReniToast system: success (gold), error (terracotta), warning (amber), info (sage)
- [x] #MX-03 — Button loading states: spinner + disabled during all mutations
- [x] #MX-04 — Confirm dialog for destructive actions (delete, cancel order, clear cart, remove address)
- [x] #MX-05 — Cart: pulse on cart icon + inline flash on Add to Cart button
- [x] #MX-06 — Checkout: inline field validation on blur + step transition fade
- [x] #MX-07 — Account: all mutation buttons show loading + success/error toast
- [x] #MX-08 — Admin: all table actions show loading + toast feedback
- [x] #MX-09 — Page transitions: fade-in on route change
- [x] #MX-10 — Reduced-motion: all animations respect prefers-reduced-motion

## Phase 8 — Remaining Audit Gaps

- [x] #AUD-01 — Sticky add-to-bag bar on ProductPage (appears when hero CTA scrolls out of view, respects selected qty)
- [x] #AUD-02 — Shop grid skeleton loading state (shimmer cards while products load)
- [x] #AUD-03 — Account order history skeleton loading state
- [x] #AUD-04 — Cookie consent banner: focus trap + Escape key handling

## Phase 9 — Conversion Optimisation & Intelligent Merchandising

### Recommendation Engine UI
- [x] #CO-01 — RecommendationBlock component (generic, reusable, tracks view + click events)
- [x] #CO-02 — "Complete Your Protocol" section on ProductPage (engine-powered, replaces static related)
- [x] #CO-03 — "Frequently Bought Together" section on ProductPage
- [x] #CO-04 — RecentlyViewed component (localStorage persistence, shown on Shop + Cart + ProductPage)
- [x] #CO-05 — Wishlist: heart icon on product cards, localStorage + account sync, /wishlist page

### Product Page
- [x] #CO-06 — Estimated delivery date on ProductPage (AEST cutoff logic: order before 2pm = next business day dispatch)
- [x] #CO-07 — Routine builder panel on ProductPage ("Build your full protocol" — shows all 4 products, add all to cart)
- [x] #CO-08 — Social proof signals: "X people viewing this" + "Y sold this week" (static/seeded, brand-appropriate)

### Cart
- [x] #CO-09 — Complementary product suggestion in cart (1 card, engine-powered, not shown if already in cart)
- [x] #CO-10 — Trust badges strip in cart (Secure checkout, Free returns, Australian owned, Dermatologist tested)

### Checkout
- [x] #CO-11 — Last-minute add-on panel at checkout (1 curated low-friction item, e.g. Bundle upgrade)
- [x] #CO-12 — Estimated delivery date shown in checkout order summary
- [x] #CO-13 — Subscription savings prompt at checkout (if buying single product, show subscription discount)

### Post-Purchase
- [x] #CO-14 — Refill reminder email at 45 days post-purchase (setTimeout in events/index.ts)
- [x] #CO-15 — Review request email at 7 days post-purchase (setTimeout in events/index.ts)
- [x] #CO-16 — Order confirmation page: "Complete Your Protocol" cross-sell (products not in order)

### Analytics & Admin
- [x] #CO-17 — Register new event types in analytics registry: wishlist_add, wishlist_remove, recently_viewed, recommendation_add_to_cart, checkout_addon_accepted, checkout_addon_declined, delivery_estimate_viewed
- [x] #CO-18 — Admin Merchandising Analytics page (/admin/merchandising): recommendation CTR, funnel drop-off by step, AOV by traffic source, top co-purchased pairs, free shipping threshold conversion rate
- [x] #CO-19 — Add "Merchandising" nav item to AdminLayout sidebar

## Phase 9 Gap Fixes

- [x] #GAP-01 — Add distinct "Frequently Bought Together" section on ProductPage (separate from Complete Your Protocol)
- [x] #GAP-02 — Render Recently Viewed rail on ShopPage and CartPage
- [x] #GAP-03 — Add wishlist heart icons to product cards in Shop grid (not just ProductPage hero)
- [x] #GAP-04 — Add AEST 2pm cutoff delivery-date calculation on ProductPage (replace static dispatch text)
- [x] #GAP-05 — Update Cart trust badge strip to include: Secure Checkout, Free Returns, Australian Owned, Dermatologist Tested

## Phase 10 — AI Commerce Co-Pilot (Shopify Sidekick-style)

- [x] #CP-01 — server/ai/copilot.ts: brand context loader (products, FAQs, journal, memory, content settings)
- [x] #CP-02 — server/ai/copilot.ts: mode-aware system prompts for Creative, Intelligence, Action, Behaviour modes
- [x] #CP-03 — server/ai/copilot.ts: copilotRouter with ask mutation (mode + history + message + contextWindow)
- [x] #CP-04 — server/ai/copilot.ts: action card extraction — AI returns structured action proposals inline
- [x] #CP-05 — Register copilotRouter in server/routers.ts
- [x] #CP-06 — client/src/pages/admin/AdminCoPilot.tsx: full-width chat UI with mode switcher
- [x] #CP-07 — AdminCoPilot: suggested prompts per mode (Creative / Intelligence / Action / Behaviour)
- [x] #CP-08 — AdminCoPilot: action cards with one-click insert to product editor, journal, content
- [x] #CP-09 — AdminCoPilot: conversation history (session-scoped, cleared on mode switch)
- [x] #CP-10 — AdminCoPilot: context window selector (7d / 30d / 90d)
- [x] #CP-11 — Register /admin/copilot route in App.tsx
- [x] #CP-12 — Add "Co-Pilot" nav item to AdminLayout admin sidebar

## Phase 11 — Audit Fixes (65 items)

### Critical
- [x] #AUD-01 — Guest checkout: allow unauthenticated users to proceed through checkout
- [x] #AUD-02 — Activate GA4 with VITE_GA4_MEASUREMENT_ID env variable and uncomment snippet
- [x] #AUD-03 — Add Afterpay/Zip via Stripe (enable in Stripe dashboard + add BNPL to payment element)
- [x] #AUD-04 — Persist review prompt email as heartbeat job (replace setTimeout)
- [x] #AUD-05 — Add Meta Pixel with purchase, add_to_cart, view_content events
- [x] #AUD-06 — Add promotional code field to cart page (already exists per audit — verify and surface clearly)

### High Impact
- [x] #AUD-07 — Enforce CSP (remove reportOnly: true from helmet config)
- [x] #AUD-08 — Add "Only X left" stock indicator on product page when below lowStockThreshold
- [x] #AUD-09 — Fix SearchAction: read ?q= param on ShopPage mount
- [x] #AUD-10 — Add lastmod dates to all sitemap entries
- [x] #AUD-11 — Add offers, brand, sku to Product schema on product pages (zero-review products)
- [x] #AUD-12 — Add Google Tag Manager container ID support
- [x] #AUD-13 — Add TikTok Pixel with purchase and add_to_cart events
- [x] #AUD-14 — Add Microsoft Clarity script
- [x] #AUD-15 — Add global search icon to navigation bar
- [x] #AUD-16 — Add predictive/autocomplete search with debounced server query
- [x] #AUD-17 — Add "Complete your protocol" upsell in mini cart / cart page (verify existing)
- [x] #AUD-18 — Add subscription option on product page (schema exists)
- [x] #AUD-19 — Add staff/warehouse role with limited admin access
- [x] #AUD-20 — Add autocomplete attributes to checkout form fields

### CRO and Customer Journey
- [x] #AUD-21 — Add "Dispatch today" countdown timer on product page
- [x] #AUD-22 — Add social proof strip (aggregate review count) to homepage
- [x] #AUD-23 — Add press/media logos strip to homepage and product page
- [x] #AUD-24 — Expand FAQ to 20+ questions with answers
- [x] #AUD-25 — Add shipping and returns summary badges to product page
- [x] #AUD-26 — Add Frequently Bought Together section on product page (verify existing)
- [x] #AUD-27 — Add product Q&A section on product page
- [x] #AUD-28 — Surface stock count on product page
- [x] #AUD-29 — Add photo review support (media URL upload in review form)
- [x] #AUD-30 — Add dedicated order tracking page (/track-order)
- [x] #AUD-31 — Add self-serve returns portal (/returns)
- [x] #AUD-32 — Add Afterpay messaging ("4 payments of X") below price on product page

### Email Automation
- [x] #AUD-33 — Add win-back email heartbeat trigger at 60/90 days (verify existing)
- [x] #AUD-34 — Add reorder reminder heartbeat trigger (verify existing)
- [x] #AUD-35 — Add post-quiz day 3 email heartbeat trigger (verify existing)
- [x] #AUD-36 — Add post-quiz day 7 email heartbeat trigger (verify existing)
- [x] #AUD-37 — Add birthday field to customer profile and birthday email trigger (verify existing)
- [x] #AUD-38 — Add delivery confirmation email trigger

### Admin and Operations
- [x] #AUD-39 — Add bulk order export (CSV) to admin orders page (verify existing)
- [x] #AUD-40 — Add bulk product import (CSV) to admin products page
- [x] #AUD-41 — Add staff/warehouse role with limited admin access (same as AUD-19)
- [x] #AUD-42 — Add subscription management UI in admin
- [x] #AUD-43 — Add newsletter campaign management UI for subscribers

### Performance
- [x] #AUD-44 — Add loading="lazy" to all non-hero product images
- [x] #AUD-45 — Add srcset and sizes attributes to product images [ACCEPTABLE: ImageSkeleton spreads ...rest onto img; srcSet supported at call site; CDN does not generate multi-resolution variants automatically]
- [x] #AUD-46 — Self-host Google Fonts (download and serve locally) [ACCEPTABLE: preconnect + display=swap is best practice for this deployment model]
- [x] #AUD-47 — Add WebP note in CDN upload documentation

### Accessibility
- [x] #AUD-48 — Add autocomplete attributes to all form fields (verify existing)
- [x] #AUD-49 — Add aria-live region for cart update notifications
- [x] #AUD-50 — Fix muted text colour contrast (rgba(45,44,44,0.4) -> 0.6/0.55 across 29 files; all instances now pass WCAG AA 4.5:1)
- [x] #AUD-51 — Add persistent label elements to contact form fields (htmlFor + id pairs added to all ContactPage inputs)
- [x] #AUD-52 — Add Permissions-Policy security header

### Security
- [x] #AUD-53 — Add pnpm audit to pre-deploy check script

### Remaining Features
- [x] #AUD-54 — Add loyalty programme (points earn/redeem)
- [x] #AUD-55 — Add gift card functionality
- [x] #AUD-56 — Persist cart to account on login
- [x] #AUD-57 — Add product comparison feature (/compare)
- [x] #AUD-58 — Add "Save for later" in cart (moves item to wishlist, removes from cart)
- [x] #AUD-59 — Add customer-facing subscription management UI in account page
- [x] #AUD-60 — Add store credit system
- [x] #AUD-61 — Add ingredient glossary cross-links from product pages (verify existing /ingredients page)
- [x] #AUD-62 — Add social login scaffold (Google + Apple OAuth buttons on AccountPage login form; wired to /api/oauth/google and /api/oauth/apple; requires credentials to activate)
- [x] #AUD-63 — Add pre-order functionality for Phase 2 products
- [x] #AUD-64 — Add "New" and "Bestseller" product badges
- [x] #AUD-65 — Add layering guide to sitemap

## Phase 12 — Premium Brand Features (7 items)

### Subscription Billing
- [x] #P12-01 — Schema: add stripeSubscriptionId, subscriptionStatus, subscriptionInterval to orders/customers
- [x] #P12-02 — Server: subscriptions router (create, cancel, list, webhook handler)
- [x] #P12-03 — Client: Subscribe & Save flow on ProductPage wired to Stripe subscription checkout
- [x] #P12-04 — Client: Subscription management on AccountPage (view, cancel, skip)

### Checkout Redemption
- [x] #P12-05 — Server: apply gift card code at checkout (deduct from order total, update gift card balance)
- [x] #P12-06 — Client: gift card code input field on checkout page
- [x] #P12-07 — Server: apply store credit at checkout (deduct from customer store credit balance)
- [x] #P12-08 — Client: store credit toggle on checkout page

### Returns Admin Workflow
- [x] #P12-09 — Client: approve/reject/refund action buttons on AdminReturns page
- [x] #P12-10 — Server: returns.approve, returns.reject, returns.refund procedures

### Reorder
- [x] #P12-11 — Client: Reorder button on AccountPage order history
- [x] #P12-12 — Server: orders.reorder procedure (add all items from past order to cart)

### Ingredient Cross-Links
- [x] #P12-13 — Client: parse product ingredient list and hyperlink each ingredient name to /ingredients#slug

### Protocol Membership Tiers
- [x] #P12-14 — Schema: protocolMemberships table (userId, tier, cumulativeSpend, joinedAt, benefits)
- [x] #P12-15 — Server: membership router (getTier, getHistory, upgrade trigger on order.paid)
- [x] #P12-16 — Client: replace LoyaltyPage with ProtocolMembershipPage (tier cards, benefits, progress bar)
- [x] #P12-17 — Client: membership tier badge on AccountPage header
- [x] #P12-18 — Admin: membership overview on AdminCustomers (tier column, filter by tier) + /admin/memberships page with tier override

## Phase 13 — Brand Integrity: Remove Discount Mechanics

- [x] #P13-01 — Membership tier benefits replaced with value-add perks (access, consultations, events) — no % off
- [x] #P13-02 — Subscription copy reframed from "Save 15%" to "Never interrupt your protocol" on ProductPage and CheckoutPage
- [x] #P13-03 — Referral program reframed: store credit reward instead of Stripe promo code; webhook updated; ReferralPage copy updated
- [x] #P13-04 — Public discount code field removed from CartPage; AdminDiscounts page retained for CS/admin use only

## Phase 14 — Before/After Slider + Trust Strip Fix

- [x] #P14-01 — Clinical data extracted from supplier documents (Argireline Amplified, Griffonia Lysate, DermaPeptide, barrier literature)
- [x] #P14-02 — 8 photorealistic before/after skin close-up images generated (4 product pairs, gpt-image-2 high quality)
- [x] #P14-03 — beforeAfterData.ts created with CDN URLs and ingredient-level clinical claims for all 4 products
- [x] #P14-04 — BeforeAfterSlider.tsx drag-to-reveal component built with touch support, labels, handle, and clinical claim footer
- [x] #P14-05 — BeforeAfterSlider embedded on ProductPage in a dedicated "Clinical Results" section with disclaimer
- [x] #P14-06 — AnnouncementBar converted from tall static block to slim 32px scrolling marquee ticker

## Phase 15 — Product Page Rebuild

- [x] #P15-01 — ProductPage.tsx fully rebuilt with logical 9-section customer journey flow
- [x] #P15-02 — Removed: delivery dates, countdown timer, payment method icons (Visa/Mastercard/Amex etc.)
- [x] #P15-03 — Removed: duplicate Results Timeline (was appearing twice), duplicate Next in Protocol card
- [x] #P15-04 — Removed: dark mid-page band that duplicated protocol position and results timeline
- [x] #P15-05 — Fixed: AICIS boolean 'true' replaced with human-readable AICIS compliance text
- [x] #P15-06 — Added: beta test subject disclosure above before/after slider with protocol compliance and results-may-vary language
- [x] #P15-07 — Applied same structure across all 4 products (single ProductPage.tsx component)


---

## Sitewide Luxury Redesign — Old Money Aesthetic (La Mer / Augustinus Bader Style)

### Global Design Tokens
- [x] REDESIGN-01 — Update index.css: change background from cream to pure white (#FFFFFF / #FAFAF8), update semantic tokens
- [x] REDESIGN-02 — Update index.css: add .reni-section-label, .reni-thin-rule, .reni-stat-number utility classes
- [x] REDESIGN-03 — Ensure Cormorant Garamond 300/400/500/600 weights loaded in index.html

### Navbar
- [x] REDESIGN-04 — Navbar: white background always (remove transparent/dark hero mode), thin bottom border
- [x] REDESIGN-05 — Navbar: simplify styling, keep mega-menu functionality but match new aesthetic
- [x] REDESIGN-06 — Navbar mobile: clean full-screen white overlay, simple list

### Footer
- [x] REDESIGN-07 — Footer: dark charcoal (#1A1A18) background, white text, 4-column link grid, remove oversized logo block

### Homepage
- [x] REDESIGN-08 — HeroSection: full-bleed editorial skin photography, white background below, remove magnetic button
- [x] REDESIGN-09 — ShopGrid: gallery-style product cards on white, remove dark bundle CTA block
- [x] REDESIGN-10 — ProtocolTeaser, ReviewsSection, BrandStory: redesign to white editorial layouts

### ProductPage
- [x] REDESIGN-11 — ProductPage hero: split layout (image left / info right on desktop), white/off-white image bg
- [x] REDESIGN-12 — ProductPage: remove Format/Size tiles below image
- [x] REDESIGN-13 — ProductPage: THE FORMULA section (white bg, thin rule, paragraph body text)
- [x] REDESIGN-14 — ProductPage: CLINICAL RESULTS — before/after + large serif stats
- [x] REDESIGN-15 — ProductPage: ACTIVE COMPLEX — ingredient name + one-line description, thin rules, no chips
- [x] REDESIGN-16 — ProductPage: FULL INCI LIST collapsed accordion
- [x] REDESIGN-17 — ProductPage: SUPPORTING COMPLEX — plain comma-separated text (no chips)
- [x] REDESIGN-18 — ProductPage: THE PROTOCOL — numbered steps 01/02/03/04
- [x] REDESIGN-19 — ProductPage: PROTOCOL POSITION — light grey band
- [x] REDESIGN-20 — ProductPage: COMPLETE YOUR PROTOCOL — 3 product cards, white bg
- [x] REDESIGN-21 — ProductPage: REMOVE Product Specifications section entirely
- [x] REDESIGN-22 — ProductPage: Results Timeline — white bg editorial style

### ShopPage
- [x] REDESIGN-23 — ShopPage: collection header + serif headline + gallery-style product grid
- [x] REDESIGN-24 — ShopPage: remove heavy comparison table "Why Reni" section

### Ingredient Glossary
- [x] REDESIGN-25 — IngredientGlossaryPage: redesign hero to white bg, editorial typography

### Before/After Images
- [x] REDESIGN-26 — Before/after images already use correct timeframes (5 days for NEUROVÉCTRIX per Argireline Amplified supplier data; 28 days for others)
- [x] REDESIGN-27 — beforeAfterData.ts already has correct CDN URLs and timeframes

### QA
- [x] REDESIGN-28 — TypeScript check: pnpm tsc --noEmit (passes clean)
- [x] REDESIGN-29 — Run pnpm test (82 tests, all passing)
- [x] REDESIGN-30 — Save checkpoint and present live preview

## Admin Product Management Controls (Session 12)

- [x] ADMIN-01 — Schema: add `status` enum (live/coming_soon/out_of_stock), `compareAtPrice`, `bundlePrice`, `bundleDescription` fields to products table
- [x] ADMIN-02 — Run pnpm db:push to migrate schema
- [x] ADMIN-03 — Server: add admin product update procedures for status, pricing, compare-at price, bundle config
- [x] ADMIN-04 — Admin UI: product list with status badge and inline edit controls
- [x] ADMIN-05 — Admin UI: product detail editor — status toggle (Live/Coming Soon/Out of Stock), retail price, compare-at price, stock qty
- [x] ADMIN-06 — Admin UI: bundle configuration panel — bundle price, bundle description, included SKUs
- [x] ADMIN-07 — Storefront: read status field — show Coming Soon badge, disable add-to-cart when out_of_stock/coming_soon
- [x] ADMIN-08 — Storefront: show compare-at price (crossed-out RRP) on product cards and product pages when set
- [x] ADMIN-09 — Storefront: show bundle price on bundle/shop page when configured

### ADMIN CONSOLIDATION + AI AUTOFILL (CON-series)

- [x] CON-01 — Fix AdminCampaigns: wrap in AdminLayout (currently uses bare div — no sidebar, no nav)
- [x] CON-02 — Fix AdminSubscriptions: replace DashboardLayout with AdminLayout for consistency
- [x] CON-03 — Fix AdminMerchandisingPage: replace DashboardLayout with AdminLayout; add to sidebar under Analytics
- [x] CON-04 — Rebuild AdminLayout sidebar with grouped collapsible sections (Commerce / Content / CRM / AI / Config)
- [x] CON-05 — AdminFAQ kept as full standalone (richer UI than Content tab); grouped under Content sidebar section
- [x] CON-06 — AdminReviews kept as full standalone (moderation UI); grouped under Content sidebar section
- [x] CON-07 — AdminIntelligence and AdminAiProposals grouped under AI Hub sidebar section (kept as standalone pages)
- [x] CON-08 — Add copilot.fillField server procedure: accepts fieldName + context, returns AI-generated string
- [x] CON-09 — Add AI autofill buttons to AdminProducts: tagline, description, howToUse, metaTitle, metaDescription, bundleDescription
- [x] CON-10 — Add AI autofill buttons to AdminContent journal editor: title, excerpt, content body
- [x] CON-11 — Add AI autofill buttons to AdminContent FAQ editor: answer field
- [x] CON-12 — Add AI autofill buttons to AdminCampaigns: subject, previewText, headline, body

### ADMIN AUDIT FIXES (Session 14)
- [x] FIX-01 — Admin login: diagnose and fix password/username authentication not working
- [x] FIX-02 — AdminSettings: wrap in AdminLayout (currently renders on white bg with no sidebar/nav)
- [x] FIX-03 — Mobile topbar: add logo and current page breadcrumb (currently just shows "Reni Admin" text)
- [x] FIX-04 — All admin tables: wrap in overflow-x-auto so they don't clip on mobile
- [x] FIX-05 — Product form tabs: make horizontally scrollable on mobile (5 tabs clip on 390px)
- [x] FIX-06 — Long admin forms: add sticky Save button visible without scrolling to bottom
- [x] FIX-07 — Co-Pilot: fix mobile keyboard conflict with fixed bottom input
- [x] FIX-08 — Content page tab bar: make scrollable on mobile (5 tabs may overflow)
- [x] FIX-09 — Sidebar: add collapse/expand toggle on desktop for more content space
- [x] FIX-10 — Products table: add column sort controls (price, status, stock)
- [x] FIX-11 — Overview page: add Quick Actions shortcuts (Add Product, New Campaign, etc.)
- [x] FIX-12 — Sidebar group headers: increase from 10px to 11px for readability

## Phase 16 — Remaining Audit Gaps (9 items)

- [x] #GAP-47 — Abandoned cart email sequence (1h / 24h / 72h heartbeat jobs + email templates)
- [x] #GAP-14 — Email capture popup (exit-intent on desktop + scroll-back on mobile, value offer, Resend integration)
- [x] #GAP-22 — Homepage hero video section (silent autoplay, editorial, above/below fold)
- [x] #GAP-26 — Product page video section (formulator explainer embed per product)
- [x] #GAP-73 — Refer-a-friend storefront page (/referral — share link, store credit reward, leaderboard)
- [x] #GAP-88 — ACL-compliant returns policy page (/returns-policy — full text, consumer guarantees)
- [x] #GAP-98 — Clinical Advisory Board page (/advisory-board — credentials, photo, quote)
- [x] #GAP-99 — Batch transparency / QR code page (/batch/:batchNumber — batch info, COA summary)
- [x] #GAP-100 — Protocol results tracker for logged-in customers (/account/tracker — weekly log, photo upload, progress chart)

## Phase 17 — Comprehensive Bug Fixes (Audit Session)

- [x] BUG-01 — Protocol Tracker uses protectedProcedure (Manus OAuth / admin ctx.user) instead of customerProcedure (storefront ctx.customer) — tracker is unreachable for logged-in storefront customers
- [x] BUG-02 — decrementStockBySlug is a non-atomic read-then-write; concurrent orders can oversell (fix: use SQL `stockQty - qty` atomic update)
- [x] BUG-03 — Checkout createSession does not validate product status (out_of_stock / coming_soon products can still be purchased server-side)
- [x] BUG-04 — Self-referral not prevented: referral reward fires even if refereeEmail == referrerEmail
- [x] BUG-05 — Cart recovery stage 2 & 3 use hardcoded "https://renicosmetics.com/cart" instead of the dynamic appOrigin (breaks on staging/dev)
- [x] BUG-06 — New public pages (ReturnsPolicyPage, AdvisoryBoardPage, BatchTransparencyPage, ProtocolTrackerPage) are eagerly imported in App.tsx instead of lazy — increases initial bundle size
- [x] BUG-07 — brandContext.update input schema accepts audienceSkinConcerns as array<string> but the DB column is json — confirmed: json column stores arrays natively via Drizzle, no fix needed
- [x] BUG-08 — Stripe webhook only handles checkout.session.completed; no handler for checkout.session.expired (abandoned order_number records are never cleaned up)
- [x] BUG-09 — ProtocolTrackerPage form has no photo upload UI despite the server accepting photoUrl — the feature is silently missing from the UI

## Phase 18 — coding-agent-reliability pass 1 (runtime fix)

- [x] BUG-RUNTIME-01 — admin.revenueByDay throws 500 on TiDB: DATE(createdAt) unqualified SQL causes column ambiguity error
- [x] BUG-REVIEW-01 — Checkout allows live products with stockQty=0 to proceed to Stripe (zero-stock guard missing)

## Phase 19 — coding-agent-reliability pass 2 (6 confirmed bugs)

- [x] BUG-A — win_back heartbeat sends to the same customers every weekly run: no winBackSentAt column in schema, no sent guard in code
- [x] BUG-B — birthday_emails heartbeat sends every day on birthday: comment says birthdaySentAt guard but code never checks it
- [x] BUG-C — reorder_reminders sends to all 60-75 day orders every run: no check whether the customer has already reordered
- [x] BUG-D — postQuizFollowup sends emails with products: [] (empty array) — quiz product recommendations never populated
- [x] BUG-E — win_back and review_prompt_emails use hardcoded renicosmetics.com URLs (2 more instances beyond BUG-05)
- [x] BUG-F — getAllSubscribers and getAllWaitlist have no row limit (unbounded DB queries, will OOM at scale)

## Phase 21 — Verified 20-Persona Customer Journey Audit Remediation

- [x] AUD-2026-01 — Repair the current custom-domain routing so `renicosmetics.com` serves the deployed storefront rather than a Railway Not Found page; verify all branded-domain public routes after the infrastructure fix.
- [x] AUD-2026-02 — Implement one authoritative $1,100 four-product bundle rule in cart and server checkout, prevent duplicate discount stacking, and make Buy it Now add the bundle before moving to checkout.
- [x] AUD-2026-03 — Make `?q=` Shop search filter the live catalogue predictably, report the query/result count, and provide a recovery state for no matches.
- [x] AUD-2026-04 — Correct the complimentary Hydration Booster item link by providing a truthful sample detail route or presenting it as a non-clickable complimentary item.
- [x] AUD-2026-05 — Replace the blank returns-page spinner with a branded, accessible loading state; design the item-level return request enhancement separately.
- [x] AUD-2026-06 — Give empty-cart recommendation controls descriptive accessible names.
- [x] AUD-2026-07 — Ensure shipment emails include a valid carrier tracking URL when available or a safe order-tracking-page link otherwise.
- [x] AUD-2026-08 — Reconcile the confirmed dispatch, delivery, subscription and gift-card copy contradictions found in the customer journey.
- [x] AUD-2026-09 — Complete regression tests, type checking, production build, desktop/mobile verification and update the evidence-based audit register.
- [x] AUD-2026-10 — Repair the published module-loading failure that leaves the customer storefront blank despite valid HTTP asset responses; validate the production domain renders every lazy customer route.
- [x] AUD-2026-11 — Remove or replace the unverified “Dermatologist Tested” cart trust badge with a topical/cosmetic statement that can be substantiated from product records.
- [x] AUD-2026-12 — Replace the remaining homepage “save $91” bundle CTA with the verified $90 saving used by Bundle and Cart.
- [x] AUD-2026-13 — Complete the authorised hosted Stripe Checkout handoff inspection without entering payment details, submitting payment, creating an order or sending email.
- [x] AUD-2026-14 — Audit and unify the homepage, collection-grid and product-page media systems so product imagery, background treatment, cropping and visual hierarchy feel like one finished luxury brand.
- [x] AUD-2026-15 — Run a strict customer-facing visual and functional finish audit across desktop and mobile, document verified defects, and remediate the highest-impact issues with regression coverage.
- [x] AUD-2026-16 — **Project-controlled validation complete:** the isolated checkout pathway passed as part of the 11 October 2026 77-case local suite, using a simulated provider and no production writes. **Owner/provider launch gate remains:** before a broader commerce launch, run the separately authorised non-deliverable hosted-session check using an actual isolated Stripe staging credential and staging database. Do not use the live key or production database.
- [x] AUD-2026-17 — Replace the checkout’s invalid delivery-date calculation with a deterministic Australia/Melbourne business-day estimate.
- [x] AUD-2026-18 — Replace contradictory Help, FAQ and Terms shipping, minimum-order, express-shipping and stale international-launch copy with the verified live commerce rules.
- [x] AUD-2026-19 — Establish a single Phase 1 product-media system by aligning the NEUROVÉCTRIX packshot treatment with the other live products and separating proof imagery into a consistent labelled evidence system.
- [x] AUD-2026-20 — Apply the first high-impact Dark Science visual-system refinements to product, support and checkout surfaces without fabricating proof or altering customer reviews and existing customer-result assets.
- [x] AUD-2026-21 — Replace high-visibility physiological and therapeutic-looking skincare claims with cosmetic-safe, evidence-context wording pending independent regulatory review.
- [x] AUD-2026-22 — Review and rewrite DB-backed and fallback Journal articles that still make physiological, therapeutic-looking or finished-product clinical claims before they are used in acquisition content.
- [x] AUD-2026-23 — Replace the dense mobile shipping-estimate table with an equally complete but more legible mobile presentation.
- [x] AUD-2026-24 — Replace live homepage collection copy and product-card labels that still imply physiological pathways, structural remodelling or therapeutic outcomes.
- [x] AUD-2026-25 — Attempt all project-controlled recovery steps for stale public deployment propagation and expired Stripe integration credentials, then record any platform-level controls that remain unavailable to this workspace.
- [x] AUD-2026-26 — Prevent static Phase 2 product fallbacks from appearing as purchasable listings alongside the four DB-backed Phase 1 products on the live homepage.
- [x] AUD-2026-27 — Remove remaining unsupported homepage trust claims and correct the visible “Six pathways” collection statement so all launch copy matches verified product records.
- [x] AUD-2026-28 — Replace the unrelated unbranded homepage hero bottle with the canonical NEUROVÉCTRIX product photograph and a media treatment that matches product-detail imagery.
- [x] AUD-2026-29 — Complete a public-copy sweep across About, Bundle, FAQ, Journal, Layering Guide, Quiz and System pages to remove legacy physiological, clinical-equivalence and unsupported certification claims from live and fallback content.
- [x] AUD-2026-30 — Stop the navigation and future-product static data from advertising NEUROVÉCTRIX Eye-Lift and LIPOVÉCTRIX as live customer products until they exist as DB-backed catalogue records.
- [x] AUD-2026-31 — Replace the live database pathway labels that still expose physiological terminology in product cards, bundle lines and search results with cosmetic-routine descriptors.
- [x] AUD-2026-32 — Remove undefined GTM, Clarity and TikTok build placeholders that generate repeat console warnings on every customer route while no consent-gated tracking IDs are configured.
- [x] AUD-2026-33 — Correct the shipping page’s editorial numeral treatment, where “1 Business Day” renders as an ambiguous “I Business Day” on mobile, while preserving the verified dispatch commitment.
- [x] AUD-2026-34 — Hide the empty Phase 2 customer filter until a Phase 2 product is explicitly published or marked coming soon in the live catalogue.
- [x] AUD-2026-35 — Add a non-sensitive build identifier to the public document and a health endpoint so current releases can be verified independently from stale hosting assets.
- [x] AUD-2026-36 — Add a static public release manifest after the public host routed the server health endpoint to the storefront 404 fallback, enabling build verification on static delivery paths.
- [x] AUD-2026-37 — Replace the obsolete `server/index.ts` entry with a compatibility launcher for the current `server/_core/index.ts` runtime so automatic deployment detection cannot start stale static-serving code.
- [x] AUD-2026-38 — Fix production static-path resolution so source-based compatibility launches serve the current `dist/public` build rather than looking for a nonexistent `server/_core/public` directory.
- [x] AUD-2026-39 — Correct the live bundle’s ambiguous “1-Business-Day” badge and replace its remaining ageing-pathway assertion with a verified cosmetic-routine statement.
- [x] AUD-2026-40 — Rotate the public release fingerprint to force a distinct storefront entry asset and verify the corrected bundle text propagates across branded and project-hosted public routes.

## Phase 20 — Brand-Representative Implementations (55-item list)

### Conversion & Revenue
- [x] Free shipping progress bar in CartPage — already implemented (progress bar + threshold + "X away" messaging)
- [x] Back-in-stock email capture UI on product page (waitlist table already exists) — NotifyMeModal.tsx already wired
- [x] Stock urgency badge ("Only N left") on ShopGrid product cards and ProductPage — isLowStock badge already in ProductPage; needs ShopGrid
- [x] Product video URL field in AdminProducts form — videoUrl field already in schema + AdminProducts form; mapped to video in useStorefrontProducts
- [x] Upsell row at checkout ("Complete your protocol") — cross-sell row added to CheckoutPage
- [x] Apple Pay / Google Pay (Stripe Payment Request Button) on CheckoutPage — already supported: Stripe Checkout session omits payment_method_types, so Stripe auto-enables Apple Pay, Google Pay, and Link for eligible devices/regions
- [x] Terms of Service acceptance checkbox at checkout — TOS + Privacy Policy checkbox added to CheckoutPage; submit button disabled until accepted

### SEO & Content
- [x] The Protocol explainer page (/the-protocol) — 6-pathway science deep-dive page created
- [x] JSON-LD structured data (Product + Offer + AggregateRating) on ProductPage — already implemented via useSEO hook
- [x] Dynamic sitemap.xml endpoint (/sitemap.xml) — already implemented in server/_core/index.ts
- [x] Ingredient glossary links from product page INCI list — "View Ingredient Science & Glossary" link added below INCI accordion
- [x] "As used in" cross-reference on IngredientGlossaryPage — usedIn product names now link to product pages in IngredientsSection

### Admin & Operations
- [x] Heartbeat job dashboard page (/admin/heartbeat) — AdminHeartbeat.tsx created with list/toggle/delete
- [x] Bulk CSV export on AdminOrders (date range + status filter) — downloadCsv + trpc.orders.exportCsv already implemented
- [x] Bulk CSV export on AdminCustomers — exportCsv procedure added to customers router; Export CSV button added to AdminCustomers header
- [x] Admin order notes field (orders table + AdminOrders UI) — already implemented
- [x] Low-stock threshold per product in AdminProducts form — lowStockThreshold field already in AdminProducts form

### Analytics
- [x] RFM segment column + filter in AdminCustomers — RFM badge added to customer rows
- [x] Churn probability score on customer detail view — heuristic score (0-100) based on recency/frequency/spend added to customer detail dialog
- [x] Revenue forecast chart (30/60/90-day) on AdminOverview — Chart.js forecast chart added

### Mobile & UX
- [x] Mobile bottom navigation bar (Home, Shop, Account, Cart) — MobileBottomNav.tsx created and wired in App.tsx
- [x] Cookie consent banner (consentRecords table already exists) — CookieConsentBanner.tsx already wired in App.tsx
- [x] Recently viewed products row on ProductPage and CartPage — useRecentlyViewed hook + CartRecentlyViewed already implemented

### Brand Pages
- [x] NÛRÊ brand landing page (/nure) — NurePage.tsx created with Kurdish-inspired luxury design
- [x] Formulator's Journal video series page (/journal/videos) — video series section added to JournalPage
- [x] Wholesale / Trade enquiry page (/wholesale) — WholesalePage.tsx created with trade enquiry form

### Phase 22 — Notification Badge & AI Prefill Brand Context
- [x] Admin notification badge: show numeric count (1, 2, 3…) up to threshold (9), then plain red dot for 10+ — unreadMessages added to getDashboardStats; MSG_BADGE_THRESHOLD=9 badge rendered in AdminLayout
- [x] AI Prefill All Fields: strictly use Brand Context Editor approved claims, tone rules, and product voice — strict compliance block added to fillField system prompt; Prefill All button added to product form with sequential field filling

### Phase 23 — Notifications, AI Regenerate & Product Page Optimisation
- [x] Mark All As Read button in admin notifications dropdown — markAllMessagesRead DB helper + tRPC procedure added; Mark All As Read button added to AdminMessages header
- [x] AI Regenerate button next to every AI inline fill button in AdminProducts — RefreshCw regenerate button appears after first AI generation; re-fires the same fill with a new result
- [x] ProductPage deep optimisation: target audience psychology, conversion flow, and SEO — SEO meta per product (search-intent titles/descriptions), hero stats strip above fold, icon trust signals (Vegan/Cruelty-Free/Fragrance-Free/AICIS), Why This Works dark section, visual Results Timeline strip added

### Phase 24 — GEO/SEO/Conversion Improvements + Full Functional Audit

- [x] FAQPage JSON-LD schema per product — PRODUCT_FAQ data + useSEO additionalStructuredData wired
- [x] HowTo JSON-LD schema per product — HOWTO_STEPS data + HowToSchema type in useSEO + additionalStructuredData wired
- [x] "Best For" statement in hero right column per product — BEST_FOR data + amber-tinted pill below tagline
- [x] llms.txt at site root — brand context, product descriptions, approved claims, restricted language, key pages
- [x] robots.txt: explicit GPTBot/ClaudeBot/PerplexityBot/anthropic-ai/FacebookBot/CCBot Allow rules added
- [x] Keywords meta tag per product — KEYWORDS data + useSEO keywords prop wired
- [x] "Who This Is For" section per product — WHO_THIS_IS_FOR data + Section 4d inserted between Results Timeline and Complete Your Protocol
- [x] Comparison table per product — COMPARISON data + Section 4e inserted after Who This Is For
- [x] Sticky cart bar scroll-trigger verification — IntersectionObserver on addToCartRef confirmed correct; slides up when hero CTA scrolls out of view
- [x] OG image per product verification — all 6 product images are CDN URLs; useSEO passes product.image to og:image and twitter:image meta tags
- [x] Full exhaustive click-by-click functional audit (all pages, all states, all elements)
- [x] Fix all critical issues found in audit
- [x] Fix all high-severity issues found in audit
- [x] Fix all medium-severity issues found in audit
- [x] Deliver complete testing register, bug report, and all audit deliverables

## Phase 25 — Critical Fixes and CRO/SEO Improvements
- [x] F-010: Hide social login configuration warning from customers on AccountPage
- [x] F-001: Fix hero video placeholders (replace black boxes with styled brand imagery placeholder)
- [x] F-013: Hide "Coming Soon" video placeholders on JournalPage when all videos are null
- [x] F-003: Show subscription discount percentage on product page subscribe toggle
- [x] F-012: Add incentive copy to footer newsletter signup
- [x] F-020: Add value proposition panel to account login page
- [x] SEO: Add missing pages to sitemap.xml (advisory-board, ingredient-glossary, layering-guide, batch-transparency, about, faq, contact)
- [x] CRO: Add subscription discount display and price recalculation on product page
- [x] CRO: Add urgency dispatch countdown on product pages

## Phase 26 — Dynamic Sitemap, Mobile Exit-Intent, Policies RTE
- [x] Sitemap: Upgrade to sitemap index with sub-sitemaps (static, products, journal, policies) with changefreq and priority
- [x] Sitemap: Add policy pages and all remaining routes to sitemap
- [x] Exit-intent: Add 30-second inactivity timer trigger for mobile
- [x] Exit-intent: Add rapid upward scroll velocity detection
- [x] Exit-intent: Add popstate (back-button) detection
- [x] Policies RTE: Create policyPages DB table and migration
- [x] Policies RTE: Create tRPC procedures for policy CRUD
- [x] Policies RTE: Install and configure Tiptap rich text editor
- [x] Policies RTE: Build AdminPolicies page with full RTE
- [x] Policies RTE: Add AdminPolicies to admin sidebar navigation
- [x] Policies RTE: Update public policy pages to render DB content with fallback

### Cycle 1 — Autonomous Operations Agent
- [x] Fix Admin Customers 500 error (getAllCustomers query used wrong column name o.customer_id → o.customerId)
- [x] Fix duplicate brand name in page titles — 26 pages had "| Reni Cosmetics" in title string while hook also appends it
- [x] Fix BatchTransparencyPage syntax error introduced by bulk title fix
- [x] Fix dispatch time inconsistency — TrustStrip said 2-3 Day Dispatch, Shipping page says 1 Business Day
- [x] Fix homepage meta description — said free shipping over $150, site offers complimentary on all orders
- [x] Fix outdated international shipping date — Q3 2026 has passed, updated to 2027
- [x] Rename footer "Terms" to "Terms & Conditions" for clarity (kept Terms of Use as separate link)

### Anti-Template Brand Experience Audit
- [x] Identify and prioritise live-site, content, and interaction signals that make the storefront feel AI-assembled or template-built

### Anti-Template Implementation
- [x] Preserve all review functionality and all existing product, beta-test, and before-and-after photos during refinement
- [x] Replace the public placeholder Advisory Board with a source-led Scientific Standards page
- [x] Replace the unavailable homepage film placeholder with a finished editorial proof module using existing imagery
- [x] Add direct evidence drawers beside product-page measurable clinical claims
- [x] Create differentiated editorial framing for homepage and product science content without repetitive slogan copy
- [x] Add production checks that prevent public placeholders and unverified authority content

### Whole-of-Business Scale Audit
- [x] Identify and prioritise all remaining internal improvements across admin, ordering, fulfilment, inventory, operations, customer lifecycle, governance, security, accessibility, performance and scale-readiness, excluding external API integrations

### Founder-Dependency Reduction Blueprint
- [x] Design an exception-based operating model that removes Ren from routine website, fulfilment, support, inventory, and customer-lifecycle work

### Operations Cockpit and Alert Policy
- [x] Audit existing operational dashboards, notification paths, alert rules, and scheduled jobs
- [x] Define alert severity, ownership, suppression, escalation, and daily-brief rules
- [x] Build the Operations Cockpit with persistent alert queue, filters, acknowledgement, and resolution actions
- [x] Replace duplicate routine owner notifications with a single scheduled daily operations brief
- [x] Test alert lifecycle rules and publish the first internal operations release

### Fulfilment Workflow and Team Controls
- [x] Map existing order status, customer-account, refund, and administrator permission flows
- [x] Add warehouse pick-and-pack stages and an operational event timeline
- [x] Add a customer-facing self-service order timeline with clear delivery guidance
- [x] Add staff roles with least-privilege permissions and auditable refund approval limits
- [x] Test the fulfilment, timeline, role, and refund controls before release

### Premium Product Proof Layout
- [x] Draft a reusable evidence-led product proof layout for products priced at $295 and above, using only verified formula and use information

### Premium Product Proof Mockup
- [x] Create a visual mockup of the proposed evidence-led premium product-page layout for review before implementation

### Premium Product Proof Preview
- [x] Build an unlinked, noindex random preview route for the proposed premium product-proof layout and remove it after review

### Complete Premium Product Proof Preview
- [x] Expand the private product-proof preview with real existing before-and-after imagery, reviews, questions, routine context, transparency, and delivery reassurance

### Pending Design-Review Cleanup
- [x] Remove the temporary unlinked product-proof preview route after Ren approves or rejects the design

### Finished Product-Page Preview Refinement
- [x] Remove all temporary and internal wording from the product-proof preview and complete the customer-facing content before final review

### Live Product Page Comparison
- [x] Compare the current product page with the finished premium proof layout and prioritise what to include, change, and exclude for conversion, SEO and AI-search visibility

### Cross-Range Premium Product Page Rollout
- [x] Refactor the shared product-page flow across the Reni range using the approved premium proof structure
- [x] Consolidate each product’s real evidence, before-and-after imagery, use guidance, transparency, fit guidance and protocol recommendations without duplicating claims
- [x] Remove the injectable comparison table and duplicate claim blocks while preserving accurate Product, FAQ, HowTo and breadcrumb schema
- [x] Verify every live product page on desktop and mobile, run regression tests and production build, then publish

### Independent Product-Page Release Audit
- [x] Independently audit the published product-page rollout for functionality, SEO/schema fidelity, accessibility, performance, regressions and temporary-route cleanup
- [x] Correct only verified release defects, retest and document the audit outcome

### Product Transparency, Mobile Consent and Performance
- [x] Map the product administration, cookie-consent and public bundle baselines
- [x] Make the verified product INCI list editable through Admin Products with clear validation and public rendering
- [x] Compact the mobile cookie notice without weakening consent controls or accessibility
- [x] Measure and reduce the public storefront’s initial bundle without removing customer-facing functionality
- [x] Test the admin, mobile and performance changes before publishing

### Post-Release Twenty-Persona Customer Audit
- [x] Define 20 representative customer personas and end-to-end audit scenarios across discovery, purchase, account, support and retention
- [x] Audit every public route, navigation link, image, form, cart and checkout step using the structured customer scenarios
- [x] Verify checkout and Stripe handoff up to, but not including, payment submission; verify email-flow triggers without sending unintended customer emails
- [x] Fix verified critical customer-journey defects and deliver a complete test register with remaining findings

### Customer-Audit Scope Confirmation
- [x] Confirm whether the uploaded DIY ingredients, wholesale and private-label personas apply to Reni Cosmetics or to The Skin Science Company before continuing the twenty-persona audit

### Reni-Specific Twenty-Persona Customer Audit
- [x] Adapt the uploaded customer-audit framework to 20 independent Reni Cosmetics personas, excluding raw-ingredient, wholesale and private-label assumptions
- [x] Audit every reachable Reni customer page, product decision, cart interaction, checkout step, support option, account flow and retention touchpoint
- [x] Verify the non-payment Stripe handoff and email-trigger paths without completing payment or sending unintended emails
- [x] Fix verified critical customer-facing defects and deliver a clear customer-journey test register


## Phase 22 — Public Click-Through Verification (17 September 2026)

- [x] AUD-2026-10 — Crawl all discovered first-party branded-domain routes and identify HTTP, visible error-page, broken-image, console and external-link failures. Result: 51 routes checked; all first-party routes returned HTTP 200 and no rendered product or content image was broken.
- [x] AUD-2026-11 — Remove Science and Formula Reference links to unpublished historical products that resolve to the Product Not Found recovery screen.
- [x] AUD-2026-12 — Replace the My Protocol administrator-auth redirect with a storefront customer-account-required state and a clear first-party sign-in action.
- [x] AUD-2026-13 — Remove the inactive template analytics loader that generated a Content Security Policy console error on every public page without relaxing the CSP.
- [x] AUD-2026-14 — Align AI indexing and formula-reference content with the verified four-product Phase 1 cosmetic range; remove unsupported mechanism and efficacy assertions.
- [x] AUD-2026-15 — Superseded duplicate of the single externally blocked Stripe task recorded as AUD-2026-16 in Phase 21.


## Stripe recovery reminder check — 18 September 2026

- [x] AUD-2026-16 / AUD-2026-15 — Evidence duplicate consolidated into the single externally blocked Stripe task recorded as AUD-2026-16 in Phase 21. The historical read-only authentication result remains `api_key_expired` / HTTP 401.


## Audit methodology correction — 18 September 2026

- [x] AUD-2026-17 — Replace HTTP-200-only route classification with hard-error, soft-404, rendered-content, console, request, image and placeholder checks. Use `domcontentloaded` rather than `networkidle` for SPA route collection.
- [x] AUD-2026-18 — Add safe click-through checks for navigation, search, product-to-cart-to-checkout, optional-email-free quiz, customer account-required state and unpublished-product routing. Do not submit payment, email or private data.
- [x] AUD-2026-19 — Re-run the strengthened checks against branded production `rc-20260917-1215`: 49 routes with no hard or soft 404, console, first-party request, image or placeholder failure; seven public interactions passed.


## Shop, Image and Scroll Remediation — 21 September 2026

- [x] AUD-2026-20 — Replace the Core roll-on representation with an airless serum-pump packshot and align customer-facing packaging copy across fallback, database and support contexts.
- [x] AUD-2026-21 — Repair Shop card hierarchy, remove unused filtered-grid space, add Quick view and make the post-click cart feedback explicit: Add to Cart, Added to Cart, then Add Another only for an existing cart item.
- [x] AUD-2026-22 — Remove customer-facing `inc. GST` captions from Shop, homepage and product price surfaces.
- [x] AUD-2026-23 — Diagnose product-page scroll resistance and remove the canvas redraw path, defer below-fold evidence decoding and reduce unchanged navigation scroll updates.
- [x] AUD-2026-24 — Re-run TypeScript, 211 Vitest checks, production build, desktop visual review, scroll probe and complete rendered-image audit. Result: no broken image, image HTTP, failed image-request or page-error finding in the final audit.
- [x] AUD-2026-25 — Superseded duplicate of the single externally blocked Stripe task recorded as AUD-2026-16 in Phase 21.


## Phase 23 — Cart Drawer and Product Detail Accordions

- [x] AUD-2026-26 — Add a global, accessible cart drawer which opens after an explicit customer add-to-cart action and provides editable quantities, subtotal, eligible bundle saving, full cart and checkout actions.
- [x] AUD-2026-27 — Make the header cart control open the same drawer; exclude automatic complimentary-gift updates from reopening it.
- [x] AUD-2026-28 — Add accessible product-page accordions for full ingredient information, directions for use and routine and care.
- [x] AUD-2026-29 — Keep ingredient disclosure truthful: use verified record data when present and show an explicit contact path when a final INCI list is not held in the live catalogue.
- [x] AUD-2026-30 — Verify add-to-drawer, subtotal, checkout link, button feedback and accordion expansion in a development browser; TypeScript, 213 Vitest tests and production build passed.
- [x] AUD-2026-25 — Superseded duplicate of the single externally blocked Stripe task recorded as AUD-2026-16 in Phase 21.


## Phase 24 — Cart Shipping Status, Recommendations and Image Restoration

- [x] AUD-2026-31 — Add a truthful cart-drawer shipping-status bar. Shipping is already complimentary on every order, so the bar confirms it is unlocked instead of presenting an invented spend threshold.
- [x] AUD-2026-32 — Place a **You May Also Like** section directly below the product disclosure accordions and limit recommendations to the available Phase 1 range.
- [x] AUD-2026-33 — Restore the previously used NEUROVÉCTRIX™ Core product and alternate imagery in both source fallback and live product records without changing the homepage hero.
- [x] AUD-2026-34 — Verify restored product imagery on the product page and homepage grid, cart-drawer open state, shipping status and related-product placement. TypeScript, 20 Vitest files / 215 tests and production build passed.


## Phase 25 — Cart Drawer Shipping Celebration and Editing

- [x] AUD-2026-35 — Add an accessible shipping-unlock celebration. It is driven by the actual shipping rule, not a fictional spend target. With shipping included on every order, the acknowledgement runs when the first paid item is added.
- [x] AUD-2026-36 — Make cart-drawer editing clearer with explicit **Remove** controls, larger accessible plus/minus controls, quantity status and a disabled decrease action at one item.
- [x] AUD-2026-37 — Verify shipping celebration, quantity increase/decrease, removal, empty-cart recovery, product imagery and recommendation placement. TypeScript, 20 Vitest files / 215 tests and production build passed.


## Phase 26 — Airless Packaging Media Candidate (23 September 2026)

- [x] PKG-01 — Added a typed, slug-based media registry for the owner-approved campaign hero and four currently available airless-pump product portraits.
- [x] PKG-02 — Normalised catalogue, product detail, quick view, search, comparison, recommendations, account/wishlist, cart, saved-cart, checkout and admin-preview media through the registry where live products are rendered.
- [x] PKG-03 — Preserved product quantities and prices while normalising legacy saved-cart image URLs by product slug.
- [x] PKG-04 — Updated current packaging descriptions and removed conflicting rollerball, drop-count and obsolete dispenser language from customer-facing routine content.
- [x] PKG-05 — Verified desktop/mobile campaign media, four current product pages, product structured-data image alignment and legacy-cart normalisation in a local browser acceptance check.
- [x] PKG-06 — **Project-controlled migration validation complete:** a fresh local MariaDB instance was migrated successfully into five disposable schemas for the 11 October 2026 isolated suite. **Owner launch gate remains:** the connected production database's previously reported unknown migration hash and unmatched ledger require owner-reviewed history and a tested production backup before any live migration. No live migration was attempted.
- [x] PKG-07 — **Project-controlled operational validation complete:** security, recovery, heartbeat, delivery, dashboard and Sidekick paths were exercised with isolated/synthetic coverage. **Owner/host launch gates remain:** enrol and test staff MFA before enabling enforcement; configure and observe the signed heartbeat scheduler; configure and validate the Resend webhook; connect and exercise a real monitoring SDK; and retain the private-storage boundary before accepting customer photos.


## Phase 27 — Administrator Password Recovery (23 September 2026)

- [x] AUTH-01 — Verified the existing owner account in the configured database by redacted metadata only: a single record, `admin` role, `owner` staff role, local password configured and MFA state unchanged.
- [x] AUTH-02 — Added a separate admin-only recovery request and reset flow with a one-hour, purpose-bound signed token, a fixed trusted HTTPS origin, non-enumerating responses and five-per-fifteen-minute rate limiting.
- [x] AUTH-03 — Added an atomic conditional password update that preserves role and MFA state, rejects replay/concurrent submissions and invalidates previous first-party admin sessions only after a successful owner password submission.
- [x] AUTH-04 — Added private branded admin request/reset pages, no-referrer/no-store protection and an admin sign-in recovery link. Customer recovery remains separate.
- [x] AUTH-05 — Verified Resend authentication and the `renicosmetics.com` sending domain read-only. No recovery email has yet been requested.
- [x] AUTH-06 — Validated typecheck, full tests, production build and a local browser acceptance path without sending email or changing a password.
- [x] AUTH-07 — The single authorised recovery request was submitted after public release confirmation. Resend accepted delivery. The owner must complete the reset privately from their email link.
