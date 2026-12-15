# Admin Contrast Remediation

## Scope

This release is limited to the Reni Cosmetics admin interface. It does not change storefront styles, database data, provider settings, credentials, permissions, business rules, or routes.

## What changed

| Area | Before | After |
|---|---|---|
| Wordmark | The supplied transparent wordmark canvas left the visible lettering very small. The dark/light choice also depended on inherited presentation rules. | `AdminBrand` explicitly chooses a cream wordmark for dark navigation and a dark wordmark for light login and recovery screens. CSS crops only the transparent padding at display time. The source assets and proportions remain unchanged. |
| Sidebar and mobile navigation | The mobile native dialog could present a pale surface while inheriting dark-shell navigation and logo rules. | Desktop sidebar and mobile drawer share the graphite surface and semantic ivory/blue navigation tokens. Active state, counts and sign-out control remain readable without relying on colour alone. |
| Operational prose | Secondary text, inputs, placeholders and disabled controls could inherit inconsistent local opacity or utility values. | Admin-scoped semantic foreground, surface, border, focus and disabled values provide readable hierarchy without overriding storefront styles. |
| Sidekick | Generated Markdown and evidence text could inherit context-specific colours. | Sidekick response/evidence prose uses an explicit readable foreground and bounded, labelled status colours. |
| Portalled UI | Tooltips and toasts mount outside the admin shell and could bypass page-specific colour rules. | Tooltip and Sonner toast treatments apply only while an admin shell is present. Toast descriptions are fully opaque so operational feedback stays readable. |

## Measured baseline and final result

The pre-fix fixture sweep covered 44 states and measured 3,859 text runs. It found one direct failure in a delivery-settings toast description (1.35:1). The mobile navigation issue was separately diagnosed from its computed cascade and visual state because it was not included in that first sweep.

The final sweep covered 45 states, including the mobile drawer, and measured **3,982** visible text runs. It recorded **3,982 passes and 0 failures**. The lowest measured normal-text cases were 4.53:1 and the audit threshold is 4.50:1.

Representative semantic ratios applied in this release:

| Surface and text | Ratio |
|---|---:|
| Inactive drawer link `#d9e1ec` on graphite `#20242b` | 11.81:1 |
| Drawer section label `#a9b6c8` on graphite `#20242b` | 7.57:1 |
| Secondary workspace text `#536174` on `#f6f7f9` | 5.88:1 |
| Placeholder `#5e6b7c` on white | 5.43:1 |
| Sidekick prose `#354254` on `#f5f8ff` | 9.60:1 |
| Login helper `#4f5d6d` on `#fbfbfa` | 6.50:1 |

## Coverage and limits

The fixture sweep covered desktop and mobile overview, sidebar/drawer, Products, Orders with dialog, Content rich-text toolbar, AI Settings, Campaigns, full Sidekick generated Markdown, command search, Settings including delivery controls, login/reset, errors, empty states and restricted-staff state.

The computed audit cannot reliably quantify image marks, icon-only controls, native select option menus, focus rings, disabled placeholders, canvas/chart rendering, or text over image/gradient backgrounds. These cases remain listed in `ADMIN_CONTRAST_AUDIT.md` as unmeasured. Visual screenshots were inspected for the wordmark, sidebar/drawer, Sidekick and settings surfaces.

## Validation

- `pnpm check` passed.
- `pnpm build` passed.
- Authenticated synthetic fixture browser acceptance passed **23/23** with zero database writes, authentication submissions or provider requests.
- Login visual audit passed at desktop and mobile.
- Mobile navigation computed-style audit passed.

No production data, customer records, messages, payments or AI provider calls were used for this visual release.
