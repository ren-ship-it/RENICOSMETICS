# Admin Contrast Audit

**Method.** Playwright inspected computed foreground and composited ancestor backgrounds in deterministic authenticated fixture states. Normal text uses WCAG AA 4.50:1; large text uses 3.00:1. This report measures rendered CSS text, not source tokens or image/logo marks.

## Summary

| Metric | Result |
|---|---:|
| States audited | 45 |
| Measured visible text runs | 3982 |
| Passing runs | 3982 |
| Failing runs | 0 |
| Unmeasured cases | 142 |

## Failures

| Route | State | Text | Foreground | Background | Ratio | Required |
|---|---|---|---|---|---:|---:|
| None | - | - | - | - | - | - |

## Lowest measured ratios

| Route | State | Text | Foreground | Background | Ratio | Required | Result |
|---|---|---|---|---|---:|---:|---|
| /admin/ai-settings | AI settings controls | Elevated, aspirational, premium positioning | #68707d | #f4f4f0 | 4.53:1 | 4.50:1 | Pass |
| /admin/ai-settings | AI settings controls | Warm, accessible, conversational | #68707d | #f4f4f0 | 4.53:1 | 4.50:1 | Pass |
| /admin/ai-settings | AI settings controls | Magazine-style, narrative-driven, sophisticated | #68707d | #f4f4f0 | 4.53:1 | 4.50:1 | Pass |
| /admin/ai-settings | permitted-route sweep | Elevated, aspirational, premium positioning | #68707d | #f4f4f0 | 4.53:1 | 4.50:1 | Pass |
| /admin/ai-settings | permitted-route sweep | Warm, accessible, conversational | #68707d | #f4f4f0 | 4.53:1 | 4.50:1 | Pass |
| /admin/ai-settings | permitted-route sweep | Magazine-style, narrative-driven, sophisticated | #68707d | #f4f4f0 | 4.53:1 | 4.50:1 | Pass |
| /admin/products | selected product with generated Sidekick draft | Dashboard | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/products | selected product with generated Sidekick draft | Manage your product catalogue, pricing, and availability | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/products | selected product with generated Sidekick draft | 2 product s in your store | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Dashboard | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Manage journal posts, stockists, reviews, FAQs, press, and policies | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Draft, review and publish connected storefront content. Legacy editors remain available below. | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Journal | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Stockists | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Reviews | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | FAQs | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Press Strip | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/content | rich text editor and toolbar | Policies | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Dashboard | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Private, staff-reviewed assistance for the work in front of you | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Sidekick uses the selected mode and approved evidence. It never sends customer communications or changes a record from a response. | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | 7d | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | 90d | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Clear | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Creative | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Action | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Behaviour | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | What products are performing best this month? | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Where are customers dropping off in the funnel? | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Explain our measured checkout journey and what we … | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/copilot | full Sidekick generated markdown | Shift+Enter for new line | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Dashboard | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 2 orders · $615.00 revenue | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Export CSV | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | All | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Pending | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 0 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Preparing | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 0 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Picking | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 1 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Packed | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 0 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Shipped | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 0 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Delivered | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 0 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Cancelled | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | 0 | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |
| /admin/orders | order details dialog | Refunded | #68707d | #f6f7f9 | 4.66:1 | 4.50:1 | Pass |

## Unmeasured cases

| Route | State | Reason | Text |
|---|---|---|---|
| /admin | overview with persistent Sidekick | non-RGB computed foreground | $0 |
| /admin | command search dialog | non-RGB computed foreground | $0 |
| /admin/products | selected product with generated Sidekick draft | non-RGB computed foreground | Products |
| /admin/products | selected product with generated Sidekick draft | non-RGB computed foreground | 4 |
| /admin/products | selected product with generated Sidekick draft | non-RGB computed foreground | Live |
| /admin/products | selected product with generated Sidekick draft | non-RGB computed foreground | Live |
| /admin/products | selected product with generated Sidekick draft | non-RGB computed foreground | $0 |
| /admin/content | rich text editor and toolbar | non-RGB computed foreground | Content |
| /admin/copilot | full Sidekick generated markdown | non-RGB computed foreground | AI Hub |
| /admin/copilot | full Sidekick generated markdown | non-RGB computed foreground | Sidekick workspace |
| /admin/orders | order details dialog | non-RGB computed foreground | Orders |
| /admin/orders | order details dialog | non-RGB computed foreground | paid |
| /admin/orders | order details dialog | non-RGB computed foreground | Ready to Pick |
| /admin/orders | order details dialog | non-RGB computed foreground | paid |
| /admin/orders | order details dialog | non-RGB computed foreground | Picking |
| /admin/orders | order details dialog | non-RGB computed foreground | Packing Slip |
| /admin/orders | order details dialog | non-RGB computed foreground | Customer |
| /admin/orders | order details dialog | non-RGB computed foreground | fixture-a@example.test |
| /admin/orders | order details dialog | non-RGB computed foreground | Items |
| /admin/orders | order details dialog | non-RGB computed foreground | Qty: 1 |
| /admin/orders | order details dialog | non-RGB computed foreground | Total |
| /admin/orders | order details dialog | non-RGB computed foreground | Update Status |
| /admin/orders | order details dialog | non-RGB computed foreground | Internal Notes |
| /admin/orders | order details dialog | non-RGB computed foreground | No notes |
| /admin/orders | order details dialog | non-RGB computed foreground | Full Refund |
| /admin/orders | order details dialog | non-RGB computed foreground | Partial refund... |
| /admin/orders | order details dialog | non-RGB computed foreground | Cancel |
| /admin/orders?status=ready_to_pick | orders with generated Sidekick draft | non-RGB computed foreground | Orders |
| /admin/orders?status=ready_to_pick | orders with generated Sidekick draft | non-RGB computed foreground | paid |
| /admin/orders?status=ready_to_pick | orders with generated Sidekick draft | non-RGB computed foreground | Ready to Pick |
| /admin/orders?status=ready_to_pick | orders with generated Sidekick draft | non-RGB computed foreground | paid |
| /admin/orders?status=ready_to_pick | orders with generated Sidekick draft | non-RGB computed foreground | Picking |
| /admin/ai-settings | AI settings controls | non-RGB computed foreground | AI Settings |
| /admin/ai-settings | AI settings controls | non-RGB computed foreground | Test AI Preview |
| /admin/ai-settings | AI settings controls | non-RGB computed foreground | 25–40 Prevention |
| /admin/ai-settings | AI settings controls | non-RGB computed foreground | Sensitive Skin |
| /admin/ai-settings | AI settings controls | non-RGB computed foreground | Professional / Skincare Enthusiast |
| /admin/ai-settings | AI settings controls | non-RGB computed foreground | Compliance |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | Campaigns |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | Subject line * |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | Preview text |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | Headline * |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | Body * |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | CTA label |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | CTA URL |
| /admin/campaigns | campaign compose form | non-RGB computed foreground | Review campaign delivery |
| /admin | permitted-route sweep | non-RGB computed foreground | $0 |
| /admin/operations | permitted-route sweep | non-RGB computed foreground | Operations |
| /admin/operations | permitted-route sweep | non-RGB computed foreground | Refresh checks |
| /admin/products | permitted-route sweep | non-RGB computed foreground | Products |
| /admin/products | permitted-route sweep | non-RGB computed foreground | 4 |
| /admin/products | permitted-route sweep | non-RGB computed foreground | Live |
| /admin/products | permitted-route sweep | non-RGB computed foreground | Live |
| /admin/orders | permitted-route sweep | non-RGB computed foreground | Orders |
| /admin/orders | permitted-route sweep | non-RGB computed foreground | paid |
| /admin/orders | permitted-route sweep | non-RGB computed foreground | Ready to Pick |
| /admin/orders | permitted-route sweep | non-RGB computed foreground | paid |
| /admin/orders | permitted-route sweep | non-RGB computed foreground | Picking |
| /admin/customers | permitted-route sweep | non-RGB computed foreground | Customers |
| /admin/customers | permitted-route sweep | non-RGB computed foreground | Export CSV |
| /admin/customers | permitted-route sweep | non-RGB computed foreground | Send Verification Reminders |
| /admin/messages | permitted-route sweep | non-RGB computed foreground | Messages |
| /admin/copilot | permitted-route sweep | non-RGB computed foreground | AI Hub |
| /admin/copilot | permitted-route sweep | non-RGB computed foreground | Sidekick workspace |
| /admin/copilot | permitted-route sweep | non-RGB computed foreground | What products are performing best this month? |
| /admin/copilot | permitted-route sweep | non-RGB computed foreground | Where are customers dropping off in the funnel? |
| /admin/copilot | permitted-route sweep | non-RGB computed foreground | Explain our measured checkout journey and what we cannot infer from it. |
| /admin/copilot | permitted-route sweep | non-RGB computed foreground | What does our repeat-order share mean, and what could we test? |
| /admin/analytics | permitted-route sweep | non-RGB computed foreground | An unexpected error occurred. |
| /admin/analytics | permitted-route sweep | non-RGB computed foreground | Reload Page |
| /admin/intelligence | permitted-route sweep | non-RGB computed foreground | An unexpected error occurred. |
| /admin/intelligence | permitted-route sweep | non-RGB computed foreground | Reload Page |
| /admin/content | permitted-route sweep | non-RGB computed foreground | Content |
| /admin/faq | permitted-route sweep | non-RGB computed foreground | FAQ Editor |
| /admin/faq | permitted-route sweep | non-RGB computed foreground | Click "Add FAQ" to create the first entry. |
| /admin/media | permitted-route sweep | non-RGB computed foreground | Media Library |
| /admin/returns | permitted-route sweep | non-RGB computed foreground | Returns & Refunds |
| /admin/returns | permitted-route sweep | non-RGB computed foreground | No pending return requests |
| /admin/returns | permitted-route sweep | non-RGB computed foreground | Select a return request to review |
| /admin/team | permitted-route sweep | non-RGB computed foreground | Team Controls |
| /admin/security | permitted-route sweep | non-RGB computed foreground | Security |
| /admin/launch | permitted-route sweep | non-RGB computed foreground | An unexpected error occurred. |
| /admin/launch | permitted-route sweep | non-RGB computed foreground | Reload Page |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | Campaigns |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | Subject line * |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | Preview text |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | Headline * |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | Body * |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | CTA label |
| /admin/campaigns | permitted-route sweep | non-RGB computed foreground | CTA URL |
| /admin/reviews | permitted-route sweep | non-RGB computed foreground | Review Moderation |
| /admin/ai-proposals | permitted-route sweep | non-RGB computed foreground | AI Proposals |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | AI Hub |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Brand Context |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Brand Context |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Brand Identity |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Tone & Language |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Audience |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Products & Policies |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Compliance |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Sync Status |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Version History |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Core brand identity fields. These are injected into every AI system prompt. |
| /admin/brand-context | permitted-route sweep | non-RGB computed foreground | Used in journal articles, About page copy, and long-form campaign content. |
| /admin/ai-settings | permitted-route sweep | non-RGB computed foreground | AI Settings |
| /admin/ai-settings | permitted-route sweep | non-RGB computed foreground | Test AI Preview |
| /admin/ai-settings | permitted-route sweep | non-RGB computed foreground | 25–40 Prevention |
| /admin/ai-settings | permitted-route sweep | non-RGB computed foreground | Sensitive Skin |
| /admin/ai-settings | permitted-route sweep | non-RGB computed foreground | Professional / Skincare Enthusiast |
| /admin/ai-settings | permitted-route sweep | non-RGB computed foreground | Compliance |
| /admin/subscriptions | permitted-route sweep | non-RGB computed foreground | Subscriptions |
| /admin/memberships | permitted-route sweep | non-RGB computed foreground | Protocol Memberships |
| /admin/gift-cards | permitted-route sweep | non-RGB computed foreground | Gift Cards |
| /admin/gift-cards | permitted-route sweep | non-RGB computed foreground | Issue and manage gift cards |
| /admin/gift-cards | permitted-route sweep | non-RGB computed foreground | Issue Gift Card |
| /admin/gift-cards | permitted-route sweep | non-RGB computed foreground | No gift cards issued yet |
| /admin/discounts | permitted-route sweep | non-RGB computed foreground | Discount Codes |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | Waitlist |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | Customers waiting for back-in-stock notifications |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | 0 |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | Total |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | 0 |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | Pending |
| /admin/waitlist | permitted-route sweep | non-RGB computed foreground | No waitlist entries found. |
| /admin/price-history | permitted-route sweep | non-RGB computed foreground | 0 entries |
| /admin/price-history | permitted-route sweep | non-RGB computed foreground | Every price change is logged automatically when an admin updates a product price. |
| /admin/price-history | permitted-route sweep | non-RGB computed foreground | No price changes recorded yet. |
| /admin/price-history | permitted-route sweep | non-RGB computed foreground | Changes are captured automatically when you update a product's price. |
| /admin/qa | permitted-route sweep | non-RGB computed foreground | Product Q&A |
| /admin/qa | permitted-route sweep | non-RGB computed foreground | Answer customer questions about your products |
| /admin/qa | permitted-route sweep | non-RGB computed foreground | No pending questions |
| /admin/qa | permitted-route sweep | non-RGB computed foreground | Select a question to answer |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | Chat Conversations |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | All visitor conversations with the Reni assistant |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | Total Sessions |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | 0 |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | Escalations |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | 0 |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | Out of Hours |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | 0 |
| /admin/chat-logs | permitted-route sweep | non-RGB computed foreground | No conversations yet |
| /admin | mobile dark navigation drawer | non-RGB computed foreground | $0 |

## Scope and limits

- Audited: overview with contextual Sidekick, product list with Sidekick response, Orders with dialog, Content Workspace rich-text toolbar, AI Settings, Campaigns, full Sidekick generated response, command dialog, admin login, reset screen, and the dark mobile navigation drawer at desktop plus selected mobile states.
- Image marks, icon-only controls, native select option menus, focus rings, disabled placeholders and text over images/gradients are reported as unmeasured because they do not provide a stable computed text/background pair in this audit.
- Browser fixture data is synthetic and did not write production data, send customer communications, or invoke an AI provider.
