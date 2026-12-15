# Admin Consolidation Navigation Map

## Intent

The administration workspace has moved from a long, mixed-purpose collection of destinations to six role-aware groups. **No legacy URL has been removed or redirected in this release.** Existing bookmarks, deep links, access controls, drafts, and route-level permission checks remain intact. The change is the persistent navigation placement, its labels, active state, command-search aliases, and the removal of the duplicate persistent Sidekick panel from the full Sidekick workspace.

| Previous destination or overlapping area | Consolidated navigation home | Retained route | Notes |
|---|---|---|---|
| Dashboard and operations summary | **Operations → Home** | `/admin` | Entry point with operational priorities and persistent contextual Sidekick. |
| Operations cockpit | **Operations → Operations** | `/admin/operations` | Kept as a specialised workflow. |
| Orders, fulfilment and packing slips | **Operations → Orders** | `/admin/orders` | Contextual Sidekick links preserve order selection and filters. |
| Product catalogue and low stock | **Operations → Products** | `/admin/products` | Command-search aliases include catalogue and inventory. |
| Product production batches | **Operations → Batches** | `/admin/batches` | Kept separate because batch traceability is a different operational workflow. |
| Customers | **Operations → Customers** | `/admin/customers` | Customer record workflow is unchanged. |
| Returns | **Operations → Returns** | `/admin/returns` | Fulfilment-adjacent workflow remains distinct. |
| Content editing, policies and landing copy | **Store controls → Content** | `/admin/content` | Connected Content Workspace is the primary drafting, review and publication surface. |
| FAQ editor | **Store controls → FAQ** | `/admin/faq` | Retained because it has richer dedicated controls. |
| Review moderation | **Store controls → Reviews** | `/admin/reviews` | Retained as a dedicated moderation workflow. |
| Media library | **Store controls → Media** | `/admin/media` | Existing media workflow and permissions remain unchanged. |
| Product Q&A and merchandising | **Store controls → Q&A / Merchandising** | `/admin/qa`, `/admin/merchandising` | Grouped by customer-facing store operations. |
| Messages and subscribers | **Customer growth → Messages / Subscribers** | `/admin/messages`, `/admin/subscribers` | Sidekick shortcuts retain URL-backed filters. |
| Campaigns, subscriptions, memberships, gift cards, discounts and waitlist | **Customer growth** | Existing respective routes | These revenue and retention controls are grouped without combining their underlying actions. |
| Sales reporting and price history | **Analytics → Analytics / Price History** | `/admin/analytics`, `/admin/price-history` | Reporting remains separate from operational actions. |
| Full AI chat, intelligence and AI proposal review | **Sidekick & insights** | `/admin/copilot`, `/admin/intelligence`, `/admin/ai-proposals` | The full Sidekick page intentionally has no duplicate context panel. |
| Store, team and security controls | **System & AI** | `/admin/settings`, `/admin/team`, `/admin/security`, `/admin/launch` | Existing security boundaries are unchanged. |
| Brand context and AI settings | **System & AI → Brand context / AI configuration** | `/admin/brand-context`, `/admin/ai-settings` | Adjacent, labelled destinations retain their separate durable settings and permissions. |
| Chat logs | **System & AI → Chat logs** | `/admin/chat-logs` | Kept as an audit/support surface. |

## Command Search and Role Boundaries

The top-bar command search accepts the retained labels plus supported aliases, including **overview**, **dashboard**, **catalogue**, **inventory**, **AI**, **assistant**, **copilot**, **AI proposals**, **approvals**, **brand context**, **voice**, and **claims**. It filters strictly to `allowedAdminPages`; it does not expose unavailable pages as shortcuts. The same rule governs grouped navigation and Sidekick links.

## Sidekick Placement

The contextual Sidekick is persistent beside supported admin work areas. Its data context is server-resolved from recognised page and selected-record identifiers; it does not accept arbitrary client fields or customer PII. The dedicated `/admin/copilot` workspace uses the same protected assistance system without rendering the second contextual panel, preventing duplicate controls and conflicting context.
