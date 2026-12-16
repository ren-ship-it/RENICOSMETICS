# Reni Cosmetics: requirement reconciliation (draft)

Prepared 16 Dec 2026, read-only. Candidate: `dev/` branch `baseline`, HEAD `91d9434`. Handover snapshot: `92546f2`. No repository file was modified. The only repository command with a possible side effect was `git apply --check`, which is a dry run.

**Concurrent writer observed:** around 01:15 UTC on 16 Dec, while this reconciliation was running, another writer modified the working tree. I made none of these edits. The uncommitted changes are in `drizzle/0005,0006,0010*.sql`, `scripts/migrate-dev-dbs.sh`, `scripts/verify-all.sh`, `server/audit-integrity.integration.test.ts`, `server/dashboard-schema-compat.integration.test.ts` and `server/db.ts` (a READ COMMITTED isolation change for TiDB). All file:line references below are against committed HEAD `91d9434`. `server/db.ts` lines after line 87 are now about 8 lines lower in the working tree.

NÛRÊ is excluded by owner instruction. Its page (`client/src/pages/NurePage.tsx`) is untouched and must stay that way. B08-NURE is listed only for completeness.

## Method and evidence base

- **Sources reconciled:**
  - `FINDINGS_REGISTER.json` (31 entries).
  - `ALL_RESULTS_AND_FINDINGS.txt` and `CLAUDE_CODE_START_HERE.md`.
  - The briefs:
    - `pasted_content_4/5/6.txt` are identical and carry B01–B08.
    - `pasted_content.txt` and `pasted_content_2.txt` are identical. They give marketing positioning, not code requirements.
    - `pasted_content_3.txt` is empty.
    - `Pasted_content_100.txt` is a Manus operating-process brief (3-hour cycles, model restriction, audit scope A–N). It is a process brief, not a product specification. Its scope items are used only where they name a feature.
  - Historical FAQ artifacts:
    - `evidence/historical/reni-017-review/held-faq-admin.patch`
    - `evidence/december/reni-dec09-review/held-recovery-scratch/{recovery-matrix.md, preservation/…}`
  - Candidate docs:
    - `dev/docs/*.md`, including MASTER_ECOMMERCE_AUDIT_STATUS, OWNER_DECISIONS, RC010/012/013/021/022 and `compliance/CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md`.
    - `scratchpad/CHECKPOINT_REPORT.md`. It was written after Round 1. Rounds 2–3 (`8d243d9`…`91d9434`) closed several of its "Not done" items.
- **Tests run for this reconciliation:** the full Vitest suite in the synthetic `testenv.sh` environment with no database URL. Result: **56 files passed, 10 skipped (DB-backed); 408 tests passed, 115 skipped, 0 failed.** The log is in `reconciliation/vitest-verbose.log`.
  - The DB-backed suites skipped: `audit-integrity`, `financial-report`, `customer-communications`, `contact-enquiries`, `admin-orders-filters`, `content-workspace`, `dashboard-schema-compat`, `deliveryConfiguration`, `admin-password-recovery` and `runtime-health` (`*.integration.test.ts`).
  - Commit messages record them as passing via `scripts/verify-all.sh` on 15 Dec. I did **not** re-run them.
- **Status notation:**
  - `CLOSED-VERIFIED†` means the test exists and is DB-backed. It was skipped in this run and was last recorded passing on 15 Dec.
  - A **source-guard** test (it reads source text with `readFileSync`) is accepted as proof only for copy, markup or wiring requirements. It is never accepted as proof of runtime behaviour.
- **Name collision:** **RC-014 / RC-017** in `MASTER_ECOMMERCE_AUDIT_STATUS_2026-10-13.md` (layering-guide FAQ JSON-LD; sitemap) are **not** RENI-014 / RENI-017 (FAQ/help CMS mapping and FAQ-editor repair). Both pairs are listed below.

---

## 1. RENI-014 and RENI-017: CMS / FAQ (detailed)

### 1.1 What the historical artifacts require

- **RENI-014 ("FAQ/help CMS mapping")** survives only as a register entry and as references in `ALL_RESULTS_AND_FINDINGS.txt`. No standalone RENI-014 document exists in the archive; I searched for "RENI-014", "014" and "faq" across `evidence/`, `ARCHIVE_MANIFEST.json` and the briefs. Its scope, reconstructed from the register and the RENI-017 patch, is to map every FAQ and help content surface (public sources, admin editors, endpoints) so that repairs target the right editor.
- **RENI-017** is `held-faq-admin.patch`. The original is ANSI-coloured. The ANSI-stripped copy is `preservation/extracted-evidence/admin-no-colour.patch`, with recorded SHA-256 `2faba1d4…`. The patch touches two files only:
  - `client/src/pages/admin/AdminContent.tsx` → `FaqManager` (the "FAQ" tab under Admin → Content). It uses `trpc.content.faqAdminList / faqSave / faqDelete`.
  - `client/src/pages/admin/AdminFAQ.tsx` → `/admin/faq`, which is the one linked from the AdminLayout nav. It uses `trpc.faq.adminList / create / update / remove`.
- **What the patch does in both editors:**
  1. It derives `listAvailable = !isLoading && !isError && Array.isArray(data)`.
  2. It replaces the "No FAQs yet" empty state with an error state ("FAQ records could not be loaded", role=alert) and a **Retry** button (`list.refetch()`) when the list is unavailable.
  3. It adds an `onError` notice to every mutation: "This FAQ change could not be confirmed. Refresh the FAQ list before trying again."
  4. It disables New/Add/Edit/Delete/Save/visibility-toggle while the list is unavailable.
  5. **Draft preservation** in AdminFAQ: `FaqForm` becomes controlled (`value`/`onChange`). Add and edit drafts live in the parent (`addDraft`, `editing.draft`), so a failed save or list error keeps the typed text. The edit form is still rendered under the error panel.
  6. In AdminFAQ the counts show "FAQ counts are unavailable." when the list is unavailable.
- **December treatment:** the patch was **preserved, not reinstalled** (recovery-matrix.md; dec09 candidate `historical_exclusions: ["ContactPage","QuizPage","AdminContent","AdminFAQ"]`).

### 1.2 Does the historical patch still apply? Is it superseded?

- **It applies cleanly.** `git apply --check` succeeds on HEAD `91d9434` for the extracted combined patch and for both per-file safe patches (dry run only).
  - The current files are byte-identical to the October base. `AdminFAQ.tsx` is `c299fad9…` and `AdminContent.tsx` is `d818e57f…`, matching the recovery matrix "Current Git base" hashes.
  - `git log` shows no commit after `92546f2` touching `AdminFAQ.tsx`, `AdminContent.tsx` or `FAQPage.tsx`.
  - `FAQPage.tsx` and `AdminFAQ.tsx` are identical to the Dec-10 `december-source` copies.
- **It is not superseded.** No newer work changed FAQ editors or FAQ copy. The patch touches only admin editor state and UI, not public FAQ content, so it cannot overwrite newer content.
  - Round 1 RENI-022 work (`01424c5`) added `requireAdminData()` to admin orders, products, customers and messages, but **not** to FAQ lists.
  - Round 2 (`8d243d9`) made the Contact page's "no automated replies" copy conditional, but **not** the FAQ page's.
- **It is not sufficient on its own:**
  - (a) Both admin list endpoints return `[]` when there is no DB handle (`server/routers.ts:466-469`, `server/content/router.ts:146-150`). The patch's `listAvailable` therefore still reads an outage as "No FAQs yet". This is the same defect class as RENI-022.
  - (b) It ships no test.
  - (c) Two editors on one table remain (see F-08).

### 1.3 Current FAQ surface map (the RENI-014 deliverable, as found)

| Surface | Read path | Write path | Notes |
|---|---|---|---|
| Public `/faq` (`client/src/pages/FAQPage.tsx`) | `trpc.faq.list` (`routers.ts:457-463`, returns `[]` with no DB). If any active row has a non-blank answer, **DB rows replace the hard-coded `FAQ_CATEGORIES` entirely** (`FAQPage.tsx:165-178`). Otherwise the hard-coded set is used. Any category matching `/shipping\|delivery/` is replaced by `deliveryFaqs`, which is built from the delivery configuration (`FAQPage.tsx:157-162`). | — | FAQPage JSON-LD is emitted client-side only (`useSEO`). `content.faqList` (`content/router.ts:135`) has no client consumer. |
| Admin `/admin/faq` (`AdminFAQ.tsx`) | `faq.adminList` (`routers.ts:464-470`) | `faq.create/update/remove` (`routers.ts:471-500`): answer ≤5000, trimmed, `create` forces `active:true` | Nav entry (`AdminLayout.tsx:81`) |
| Admin → Content → FAQ tab (`AdminContent.tsx:293-350`) | `content.faqAdminList` | `content.faqSave/faqDelete` (`content/router.ts:153-180`): answer ≤**4096**, untrimmed, `active` settable | Same `faqs` table (`drizzle/schema.ts:729-738`, `answer TEXT`) |
| Product FAQs (product pages) | Content Workspace publish → `normaliseProductFaqsForPublic` (`workspaceRouter.ts:231`) | Workspace product surface, baselines in `shared/productEditorialBaselines.ts` | Separate, review-gated, safety-normalised path |
| Workspace `help` surface | `CONTENT_SURFACES` includes `"help"` (`workspaceRouter.ts:29`) | Not offered in the UI (`ContentWorkspace.tsx:44-49`) | Not connected to `/faq` or `/help` |
| AI brand context | `syncFaqSnapshot` (`ai/brandContext.ts:394`) | Manual "Sync FAQs" only (`routers.ts:622`) | `AdminBrandContext.tsx:385,538` claims auto-sync on every FAQ mutation, which is **not true**: no FAQ mutation calls it |
| Policy pages | `shared/policyContentBaselines.ts`, `content.policyBySlug` | Workspace policy surface | The FAQ's "2 hours modify/cancel" promise appears in no policy or Terms baseline |

### 1.4 Register

| ID | Source | Requirement (one line) | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| F-01 RENI-014 | Register; ALL_RESULTS | Map all FAQ/help content sources and editors so fixes target the right surface | PARTIAL | Map in §1.3 (this document). No prior mapping document survives. | Adopt §1.3 into `docs/CONTENT_WORKSPACE_COVERAGE.md` (row "Journal, stockists, FAQs…" currently says "Existing connected editor" for one FAQ editor only). |
| F-02 RENI-017 | `held-faq-admin.patch` | FaqManager (AdminContent) shows loading, error and Retry instead of "No FAQs yet" on failure | OPEN | `AdminContent.tsx:309` renders the empty state whenever `data` is empty or undefined. No `isError` branch. | Apply patch hunk 1 (`AdminContent.tsx`) plus F-07. |
| F-03 RENI-017 | patch | AdminFAQ shows error and Retry; counts read "unavailable" | OPEN | `AdminFAQ.tsx:146-149, 166-190`: no `isError` handling. Counts show `0 active · 0 hidden` on failure. | Apply patch `AdminFAQ.tsx` hunks plus F-07. |
| F-04 RENI-017 | patch | Mutation failure shows "change could not be confirmed" feedback | OPEN | `AdminFAQ.tsx:147-149`, `AdminContent.tsx:296-297`: `onSuccess` only. A failed save silently stays open. | Patch `onError` handlers. |
| F-05 RENI-017 | patch | Draft text preserved across failed save or list error | OPEN | `AdminFAQ.tsx:17-30`: uncontrolled local state inside `FaqForm`. The editing form disappears when the list errors. | Patch controlled `FaqForm` (`value`/`onChange`, `addDraft`, `editing.draft`). |
| F-06 RENI-017 | patch | No writes while the list state is unknown | OPEN | Buttons are always enabled. | Patch `disabled={!listAvailable}` guards. |
| F-07 (prerequisite, RENI-022 class) | Derived | Admin FAQ lists report unavailable, not `[]`, when the DB is unavailable | OPEN | `routers.ts:466-467` `if (!dbConn) return []`; `content/router.ts:147-148` same. `requireAdminData()` (`routers.ts:402-406`) is not applied to FAQ. | `routers.ts` `faq.adminList`: replace `return []` with `await requireAdminData("FAQ records")`. `content/router.ts` `faqAdminList`: throw `TRPCError({code:"SERVICE_UNAVAILABLE"})`. Leave public `faq.list` and `content.faqList` returning `[]` (intentional storefront fallback). |
| F-08 | Derived | One FAQ table should have one editor contract | OWNER-DECISION | Two editors with divergent validation: answer max 5000 vs 4096 (an AdminFAQ answer of 4,097–5,000 chars cannot be re-saved from the Content tab); trim vs no trim; `create` forces visible. | Decide the canonical editor. Recommended: `/admin/faq`, since the nav points there; make the Content→FAQ tab link to it, or align both zod schemas. |
| F-09 | Derived; claims register §2 | Public `/faq` shows only reviewed, cosmetic-safe answers | MANUS-GATE | Any active DB row replaces the compliance-edited hard-coded set wholesale (`FAQPage.tsx:165-178`). The claims scan (claims register line 75) saw the rendered page in isolation, where the DB was presumably empty, so it saw the fallback. Production `faqs` rows were never inspected. | Owner or Manus read-only export of production `faqs` rows. Compare them with `FAQ_CATEGORIES` and the claims register. Retire or edit legacy rows. |
| F-10 | RC-002/Shipping rules | Shipping FAQ answers follow the server-owned delivery configuration | IMPLEMENTED-UNTESTED | `FAQPage.tsx:157-162, 176, 178` | Add a test that FAQ shipping copy renders from configuration (threshold, fees, express status). |
| F-11 | Round 2 `8d243d9` | Copy must not claim "no automated replies" when the enquiry acknowledgement is on | PARTIAL | `ContactPage.tsx:121,188` is conditional on `enquiry_ack_email_enabled`. `FAQPage.tsx:242` is unconditional ("We do not use automated replies."). This is true today only because the switch defaults off. | Mirror `ContactPage.tsx:49` (`siteSettings.enquiry_ack_email_enabled`) in the FAQ CTA. |
| F-12 | RC-005, RC-013, RC-014 layering | FAQ start-product answer matches the Routine Finder policy and the layering guide | OPEN | `FAQPage.tsx:85` says "Core (AM) and DERMASHIELD (PM) as your foundation protocol… Protocol Recommender quiz for a **personalised** recommendation". RC-013 makes the primary-concern product the starting card, avoids "personalised", and the layering guide puts DERMASHIELD in AM and PM. "Protocol Recommender" is used nowhere else ("Routine Finder" appears in 4 client files). | Owner-approved rewording in `FAQ_CATEGORIES` (fallback) and in any matching DB row. |
| F-13 | FAQ copy | "Orders can be modified or cancelled within 2 hours" | OWNER-DECISION | `FAQPage.tsx:51`. Not in Terms or policy baselines (`TermsPage.tsx`, `shared/policyContentBaselines.ts`). No admin mechanism enforces it. | Owner confirms the policy, then aligns Terms and FAQ, or removes it. |
| F-14 | SEO-SHELL | FAQ page metadata/JSON-LD visible to crawlers | OPEN | Server route metadata exists only for `/products/:slug` (`server/seo/productRoute.ts`). `/faq` initial HTML is the shared shell. | Extend `routeMeta` to `/faq` (title, description, FAQPage JSON-LD from the same source), or accept client-only. |
| F-15 | Derived | FAQ changes audit-logged and reflected in the AI context as the UI claims | OPEN | No `adminActionLog` insert in either FAQ write path. No `syncFaqSnapshot` call from FAQ mutations, contradicting `AdminBrandContext.tsx:385,538`. | Call `syncFaqSnapshot("faq_update", …)` after FAQ writes (or correct the UI text). Add an audit-log row. |
| F-16 | Claims register; PDP-SEO-001 | Global FAQ answers pass the same public-claims guard as product FAQs | OPEN | Product FAQs go through `normaliseProductFaqsForPublic` (`workspaceRouter.ts:231`). Global `faqs` writes have no claim check. | Optional: apply `shared/productContentSafety.ts` checks at `faq.create/update` and `content.faqSave`. Owner decision on strictness. |
| F-17 | CONTENT_WORKSPACE_COVERAGE | Product FAQs editable, versioned, published via workspace | CLOSED-VERIFIED† | `content-workspace.integration.test.ts` › "persists and reloads a full product edit, then publishes only approved public evidence"; `productContentSafety.test.ts` | — |
| F-18 RC-014 (Oct, not RENI-014) | MASTER audit | Layering guide and its FAQ JSON-LD show Core → RECEPTORLIFT → DERMASHIELD → SPF | IMPLEMENTED-UNTESTED | `LayeringGuidePage.tsx:116` | Add a source guard if wanted. |

### 1.5 Concrete changes to close RENI-014/017 (without overwriting newer content)

1. **Apply the held RENI-017 patch** to `client/src/pages/admin/AdminFAQ.tsx` and `client/src/pages/admin/AdminContent.tsx`:
   - Use `preservation/extracted-evidence/admin-no-colour.patch` (ANSI-free). Never use the coloured original.
   - `git apply --check` passes today. Both targets are byte-identical to the patch base.
   - No newer edits exist in these files.
2. **`server/routers.ts` `faq.adminList`** (≈line 464):
   - Replace `if (!dbConn) return [];` with `await requireAdminData("FAQ records");`. This helper is already defined at :402, so the admin outage becomes a thrown `SERVICE_UNAVAILABLE`.
   - Do not change the public `faq.list`.
3. **`server/content/router.ts` `faqAdminList`** (line 146): make the same change by throwing `TRPCError({ code: "SERVICE_UNAVAILABLE", message: "FAQ records are temporarily unavailable…" })`. Keep the public `faqList` as is.
4. **Add tests:**
   - A unit or integration test that asserts both admin lists reject with `SERVICE_UNAVAILABLE` and the public lists return `[]` when `getDb()` is null. Follow the `required-jobs.test.ts` `vi.mocked(getDb)` pattern.
   - A Playwright script `scripts/e2e/faq-admin.cjs`, modelled on `catalogue-states.cjs`, for the error panel and Retry, "could not be confirmed" after an aborted save, the draft surviving, and buttons disabled while unavailable.
5. **`client/src/pages/FAQPage.tsx`** (copy only, owner-approved):
   - Line 242: make it conditional on `enquiry_ack_email_enabled`, as in ContactPage.
   - Line 85: use "Routine Finder", drop "personalised" and the AM/PM foundation pairing.
   - Line 51: confirm or remove the 2-hour promise (F-13).
   - Do the same review on any production `faqs` rows (F-09). DB rows override these strings.
6. **`client/src/pages/admin/AdminBrandContext.tsx:385,538`**: either wire `syncFaqSnapshot` into the FAQ mutations or correct the "auto-sync" text (F-15).
7. **Decide the canonical editor (F-08)** and align the answer max-length (4096 vs 5000).
8. **Record the §1.3 map** in `docs/CONTENT_WORKSPACE_COVERAGE.md` (F-01).

---

## 2. Routine Finder (RC-013, QuizPage, `shared/routineFinder.ts`)

| ID | Source | Requirement (one line) | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| R-01 RENI-011-QUIZ | Register; dec09 | Routine Finder has an H1 | IMPLEMENTED-UNTESTED | `QuizPage.tsx:240, 319, 387` (one per view) | `scripts/atelier-route-acceptance.mjs` exists, but no December run is recorded. Add an H1 assertion or run it. |
| R-02 | RC013 decision/impl | Minimal/building: one primary-concern product; different secondary optional | CLOSED-VERIFIED | `routineFinder.test.ts` › "starts a minimal preference with one product for the primary cosmetic concern" | — |
| R-03 | RC013 decision ("primary selected cosmetic concern is always the first card") | Primary concern first in every preference | OPEN (defect) | `shared/routineFinder.ts:53` `ordered([primary, ...optional])` re-sorts into fixed protocol order. For concern=stress plus secondary=expression, "Start here" is NEUROVÉCTRIX Core. The test **encodes the defect**: `routineFinder.test.ts:12-16` is titled "concern-first" but expects `["neurovectrix-core","stressdefense"]`. The rationale text (`routineFinder.ts:57`, "Your primary cosmetic concern is shown first") is then false. | Use `[primary, ...optional]` without re-ordering. Fix the test expectation. Re-check `QuizPage.tsx:405-416` "Start here". |
| R-04 | RC013 | Full: four current products, no optional section | CLOSED-VERIFIED | `routineFinder.test.ts` › "shows all current products only when the shopper chooses a full routine" | — |
| R-05 | RC013 | Age and sensitivity never add a product; removed from the flow | CLOSED-VERIFIED | `routineFinder.test.ts` › "does not turn an age or sensitivity value into a product recommendation"; `QuizPage.tsx:14-48` has 3 questions | — |
| R-06 SEC-002 | MASTER audit | Answers stay out of analytics/AI; the email gate is not a marketing subscription | CLOSED-VERIFIED | `customer-audit-regression.test.ts` › "keeps Routine Finder answers out of analytics and email capture separate from marketing" (source guard); `audit-integrity` › "emails only canonical quiz products without subscribing the recipient"† | — |
| R-07 | RC013 | No email without an explicit submit; Skip path kept | IMPLEMENTED-UNTESTED | `QuizPage.tsx:115-118, 290` | Covered only by the atelier script (not run). |
| R-08 | RC013 | Signed-in customers store only the recommended slugs after their own selection | IMPLEMENTED-UNTESTED | `QuizPage.tsx:121-125` → `customerAuth.saveQuizResult` | Add a test. |
| R-09 | Round 1 hardening | Protocol email lists only canonical live products, server-derived | CLOSED-VERIFIED† | `routers.ts:1476-1477`; `audit-integrity` test above | — |
| R-10 | Truthfulness (Pasted_content_100 §H/K "never present as accurate…") | The customer is told the email was sent only when it was | OPEN (defect) | Server returns `{success:true, sent}` with `sent` possibly `false` (`routers.ts:1479-1484`). The client ignores `sent` and toasts "Your personalised Reni protocol has been emailed to you" (`QuizPage.tsx:146-156`). | Branch on `sent`: "We could not send the email; your routine is shown below". Drop "personalised". |
| R-11 | RC013 ("match complexity to lifestyle") | Preference labels match the output | OPEN (copy) | `QuizPage.tsx:43-44`: "Moderate – 3 to 4 steps" yields 2 products; "Full protocol – 5 or more steps" yields 4. | Owner-approved label wording. |
| R-12 | Catalogue contract (c8dc591) | Quiz add-to-cart respects confirmed availability | PARTIAL | `QuizPage.tsx:168-169, 193-197` use `p.available` only. Fallback rows are `available` with `availabilityConfirmed:false` (`useStorefrontProducts.ts:207-219`). Checkout re-validates server-side (`audit-integrity` › "rejects unknown and unpublished products"†), so there is no financial risk. | Gate the quiz add buttons on `availabilityConfirmed` as ProductPage does. |
| R-13 RC-005 | MASTER audit | Cosmetic-guide framing, no "skin assessment", "diagnostic" or "personalised" | PARTIAL | Source guards pass (`customer-audit-regression` › "frames the quiz as a cosmetic-routine guide…", "does not frame the public routine quiz as a clinical diagnostic"). Residual copy: toast "personalised" (`QuizPage.tsx:154`); post-quiz email "Recommended by your skin quiz" (`heartbeat.ts:506`); FAQ (F-12). | Copy edits. |
| R-14 | RC013 test plan | Desktop/mobile result-card browser check with no submission | IMPLEMENTED-UNTESTED | `scripts/atelier-route-acceptance.mjs` (minimal and full only) | Run it locally. It also needs a moderate case (R-03). |
| R-15 | Retention | Post-quiz day-3/day-7 follow-up | OPEN | See FR-22 | — |

---

## 3. Financial and retention requirements

Classification used: **server-implemented** (S), **copy-only** (C), **disabled or inert** (D).

| ID | Source | Requirement (one line) | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| FR-01 (S) | Round 3 `8711cc5`; brief §K "revenue accuracy" | Financial summary from authoritative order and refund rows with stated definitions | CLOSED-VERIFIED† | `server/analytics/financialReport.ts`; `financial-report.integration.test.ts` (6 tests incl. "matches the independent calculation: full quarter", "integrity checks surface a duplicated payment…"); UI `FinancialSummaryPanel` in `AdminAnalytics.tsx:30` | Panel not browser-tested. |
| FR-02 (S) | Brief §K | All revenue figures agree, or are labelled with their definition | PARTIAL | Different definitions: dashboard `netSales` over paid+refunded (`db.ts:816-819`); `geoRevenue` card total, `paid` only (`analytics/queries.ts:312-319`); daily owner summary card total, `paid` only, excludes credit-funded and refunded (`heartbeat.ts:586-588`); sidekick "Revenue (paid, all-time)". Only FR-01 is independently verified. | Label each figure's definition, or route through `financialReport`. Add a cross-surface consistency test. |
| FR-03 | FR-01 notes | GST treatment and gift-card liability | OWNER-DECISION | `financialReport.ts:71-72`: GST is an estimate; liability is "not calculated" | Accountant decision. Then a liability query (sum of active `giftCards.currentBalance` plus store credit). |
| FR-04 | Brief §I "exports" | Export of the financial summary | OPEN | No export in `FinancialSummaryPanel.tsx` | Low priority. CSV via `shared/csv.ts`. |
| FR-05 (S) | Oct audit; brief §J | Refunds partial, idempotent, capped, mixed-tender-safe, owner-bound | CLOSED-VERIFIED† | `audit-integrity` › "keeps partial refunds partial and idempotent…", "caps concurrent refund intents…", "returns mixed-tender value without exceeding the original Stripe charge", "does not refund a return attached to another customer's email"; `commerce-security.test.ts` › "rejects refunds exceeding the remaining total" | Real Stripe refund: MANUS-GATE (FR-24/PAYMENT). |
| FR-06 (S) | Round 2 `a901f9e` | Confirmation, dispatch, delivery, cancellation and refund emails sent durably, once | CLOSED-VERIFIED† | `commerce/worker.ts:51-120`; `customer-communications.integration.test.ts` › "queues each business event once", "delivers and records state; a second drain does not resend", "failing addresses cannot starve newer emails" | `events/index.ts:26-58` `order.paid` handler is dead (`order.paid` is never emitted). Remove it to avoid future double-send. Real provider: MANUS-GATE. |
| FR-07 (S) | RC-021; Round 3 `3674222` | Purchased gift cards ≥3 years (ACCC); type recorded; existing cards untouched | CLOSED-VERIFIED | `gift-card-policy.test.ts` › "rejects a purchased card shorter than three years", "accepts three years or longer, and no expiry", "the server issue procedure enforces the rule…" (source guard for wiring); `loyalty.ts:139-144` | — |
| FR-08 | RC-021 | Which default: fixed 3-year or no-expiry for new consumer cards | OWNER-DECISION | Both are allowed today. Admin leaves expiry blank, which means no expiry. | Owner choice, then the default in `AdminGiftCards.tsx`. |
| FR-09 (S) | Oct audit | Gift-card redemption reserved once, released on expiry, prices nonnegative | CLOSED-VERIFIED† | `audit-integrity` › "reserves gift credit only once and sends nonnegative Stripe prices", "releases stock and credit exactly once after expiration" | — |
| FR-10 (C) | GiftCardsPage | Buy gift cards | OWNER-DECISION | Manual: `mailto:` (`GiftCardsPage.tsx:90-98`). No online purchase path. | Keep manual, or build a purchase flow. |
| FR-11 (S) SEC-001 | Oct audit | Store credit and points bound to the verified session | CLOSED-VERIFIED† | `audit-integrity` › "keeps Alice and Bob financial entitlements bound to their own verified sessions", "denies anonymous credit…" | — |
| FR-12 (C/D) | RC-022; Round 3 | Loyalty: no unimplemented earn/redeem promise; balances preserved | CLOSED-VERIFIED | `gift-card-policy.test.ts` › "does not advertise unimplemented points earning or redemption" (source guard); `LoyaltyPage.tsx:46`; ledger sum `audit-integrity` › "calculates loyalty balance across the entire ledger…"† | — |
| FR-13 | RC-022 | Loyalty points programme (earn/redeem/expiry) | OWNER-DECISION | Only `adminAdjust` writes points (`loyalty.ts:45-60`). `earn_birthday` enum unused. | Programme terms first. |
| FR-14 (S) | RC-022 | Referral: new links paused; self-referral blocked | CLOSED-VERIFIED† | `audit-integrity` › "pauses new referral issuance without calling Stripe", "does not issue referral value to a self-referring customer" | — |
| FR-15 (S) | RC-022 | Existing-code A$20 referrer credit: keep, retire or reverse on refund | OWNER-DECISION | Still live at `commerce/checkout.ts:545-580`. No reversal on refund or cancellation. | Owner decision; then a reversal rule and tests. |
| FR-16 (S/C) | Membership | Tiers from cumulative spend; benefits truthful | PARTIAL | Tier upsert in the outbox `order_paid` step (`worker.ts:70`). No downgrade on refund. The benefits are copy-only (`membership.ts:41-60`). **"Birthday message" is undeliverable: no UI or API captures `dateOfBirth`** (schema only, `drizzle/schema.ts:103`). "Early access to new product launches" has no mechanism. | Remove "Birthday message" or add DOB capture with consent. Decide refund effect on tier. |
| FR-17 (S) | Brief §H/N | Abandoned-cart capture only with marketing consent | IMPLEMENTED-UNTESTED | `cart/router.ts:19-60`; consent from the checkout newsletter box (`CheckoutPage.tsx:234-239`) | Add a test. |
| FR-18 (S) | Spam Act; central suppression | Heartbeat cart reminders honour unsubscribe and carry an unsubscribe link | OPEN (defect) | `sendCartReminders` → `sendEmail({ to, ...email })` **with no `purpose`** (`cart/router.ts:155`). The email is treated as transactional, so it skips `maySendOptionalEmail` (marketingPreferences unsubscribe) and the unsubscribe footer. Only `abandonedCarts.acceptsMarketing` is checked. The admin manual path (`cart/router.ts:96`) correctly sets `purpose:"marketing"`. | Add `purpose:"marketing"` and an `idempotencyKey` at `cart/router.ts:155`, plus a test. |
| FR-19 (S) | — | Cart marked recovered on paid order | IMPLEMENTED-UNTESTED | `commerce/checkout.ts:541-544` | — |
| FR-20 (S) | Brief §H "reviews" | Review request about 21 days after dispatch, once, only for valid orders | PARTIAL | `heartbeat.ts:157-230`: once-only guard OK; consent enforced via `purpose:"marketing"`. The comment says "paid orders" but **no `paymentStatus` or refund/cancel filter**. Tests are template-only (`review-prompt.test.ts`). | Exclude refunded/cancelled. Behaviour test. |
| FR-21 (S) | Brief §N reactivation | Win-back at 60–90 days, max once per 90 days, consented | IMPLEMENTED-UNTESTED | `heartbeat.ts:238-300`; `reliability2.test.ts` BUG-A is a source guard only | Behaviour test. |
| FR-22 (S) | Retention | Reorder reminder at 60–75 days, once per order | OPEN (defect) | `heartbeat.ts:315-410`: **no sent marker and no idempotency key**. Run daily, the same order is eligible for about 15 consecutive days. BUG-C only skips customers who already reordered. | Add a `reorderReminderSentAt` (or outbox id `reorder:<orderId>`). Test. |
| FR-23 (D) | Retention | Birthday email | OPEN (inert) | `heartbeat.ts:413-455` needs `customers.dateOfBirth`, which nothing collects, so the job finds no candidates. No discount code is issued (template param unused). | Owner decides: collect DOB with consent, or retire the job and the "Birthday message" benefit. |
| FR-24 (D) | Retention | Post-quiz day-3/day-7 follow-up | OPEN (inert) | `heartbeat.ts:462-552` reads `metadata.email` from `quiz_complete` events. The client sends `track("quiz_complete")` with no email (`QuizPage.tsx:114`), and SEC-002 forbids it, so the job never finds candidates. Copy says "Recommended by your skin quiz". | Retire, or redesign around the explicit protocol-email consent. Owner decision. |
| FR-25 (S) | — | Back-in-stock waitlist notified once, failures kept pending | CLOSED-VERIFIED† | `audit-integrity` › "keeps failed waitlist notifications pending and does not claim campaign delivery" | — |
| FR-26 | All heartbeat jobs | An external scheduler actually calls `/api/heartbeat` with a ≥32-char secret | MANUS-GATE | `heartbeat.ts:634-640` | Confirm the scheduler and job list in hosted Manus. |
| FR-27 (C) | Returns policy baseline | Subscriptions ("cancel before next billing date") | OWNER-DECISION | Management UI only (`SubscriptionsPage.tsx`, `AdminSubscriptions.tsx`). No creation or billing path. The policy text still references subscriptions (`shared/policyContentBaselines.ts:5`). | Remove the policy text or build subscriptions. |
| FR-28 (S) | RC-012 | Bundle saving rule | OWNER-DECISION | The switch is implemented and owner-only; the released exact-one-set rule is active. `bundle-policy.test.ts` (14 tests) and `audit-integrity` › "applies the server-side bundle rule from the owner setting…"† | Owner approves "per-complete-set" or not. |
| FR-29 (S) | Round 3 `787f400` finding | The flagship 4-product set is purchasable with the complimentary gift | OWNER-DECISION + MANUS-GATE | `audit-integrity` › "FINDING: default packaging refuses a single protocol set once the gift is added; launch readiness reports it"†. Default `capacityMaxItems` 4 plus gift → hold. | Owner: capacity 5 or `multiple_parcels`. Check the production `packaging_policy` setting. |
| FR-30 (S) | Oct audit | Optional emails honour central suppression and unsubscribe | CLOSED-VERIFIED† | `audit-integrity` › "central suppression overrides all old opt-ins…", "checks suppression at actual delivery and inserts a working no-login unsubscribe link" | Except FR-18. |

---

## 4. Handover findings register (all 31 entries)

| ID | Source | Requirement (one line) | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| DEC-CONTACT | dec09 contact-repair; dec10 | Contact focus, whitespace required check, configured responsePromise, autocomplete | CLOSED-VERIFIED† | `ContactPage.tsx:32, 58, 67, 196, 225, 241`; `scripts/e2e/contact-enquiry.cjs` › "success panel receives focus"; `contact-enquiries.integration.test.ts` | Visual/AT acceptance: MANUS-GATE. |
| RENI-011-QUIZ | dec09 | Routine Finder H1 | IMPLEMENTED-UNTESTED | See R-01 | — |
| RENI-018 | dec09 | QuickView `max-h-[100dvh]` base, 90vh desktop | IMPLEMENTED-UNTESTED | `ProductQuickView.tsx:54` | Rendered acceptance: MANUS-GATE. |
| RENI-019 | dec09 | Lightbox dialog, initial Close focus, Tab trap, focus restore | IMPLEMENTED-UNTESTED | `ImageLightbox.tsx:35, 64-66, 83` | Keyboard acceptance. |
| RENI-021 | dec09 | Compare: trim, validate, dedupe before cap | CLOSED-VERIFIED | `compare-selection.test.ts` (3 tests, e.g. "drops unknown and blank tokens before deduplicating and applying the selection cap") | Helper only, no component test. |
| RENI-024 | dec09 | Search dismissal returns focus with preventScroll | IMPLEMENTED-UNTESTED | `Navbar.tsx:349` | Keyboard acceptance. |
| RENI-025 | dec09 | 404 noindex and real HTTP 404 | PARTIAL | `NotFound.tsx:19`; product routes 404/503 with noindex (`seo-route-meta.test.ts` › "404 and 503 pages are noindex and carry canonical"; `scripts/e2e/seo-status.sh`) | Non-product unknown paths still return 200 (`_core/vite.ts` `app.use("*")`). |
| B01-B03 | dec10 BRAND_STAGE | Contact, Returns and shared service controls styling and focus | MANUS-GATE | Source present per dec10. Rendered acceptance pending. | Desktop/mobile visual and keyboard review. |
| B04 | dec10 | Functional labels ≥12px, hero wrap | MANUS-GATE | dec10 | Visual check. |
| B05 | dec10 | Single favicon; approved Shop/Journal share images | MANUS-GATE | `client/index.html` has 1 icon declaration | Social-card render after navigation. |
| B06 | dec10 | Legacy email header contrast | MANUS-GATE | dec10 offline fixtures | Real email-client rendering. |
| B07 | dec10 | Packing slip readable in print | MANUS-GATE | dec10 extracted print fixture | Physical or authenticated print. |
| B08-NURE | dec10 | NÛRÊ register interest | NOT-APPLICABLE | Excluded by owner. `NurePage.tsx:180` Register stays unwired. | Leave untouched. |
| CART-FIRST-CLICK | dec09 | First Add to Cart click works | MANUS-GATE | Not reproduced in 7 local Playwright conditions (CHECKPOINT; `scratchpad/e2e/firstclick*.cjs`). No cart logic changed. | Real-device reproduction on hosted preview. |
| CATALOGUE-RECOVERY | dec09 | Pending, error and empty are no longer misreported; DB-only slugs are not "not found" | CLOSED-VERIFIED | `catalogue-state.test.ts` (7 tests, e.g. "never reports a missing product while loading or unavailable"); `scripts/e2e/catalogue-states.cjs` | — |
| SEO-SHELL | dec09 | Crawler-visible per-route metadata and true status | PARTIAL | Product routes done (`server/seo/*`, `seo-route-meta.test.ts` 6 tests) | `/faq`, `/journal/:slug`, collection, checkout and unknown paths still use the shared shell with status 200. |
| ANALYTICS-DEDUPE | dec09 | Purchase counted once, atomically | PARTIAL | Journey path DB-unique (`0033`, `journeyIngest.ts:140-146`; `audit-integrity` › "records one verified purchase exactly once under concurrent returns"†) | Generic `analytics.track("purchase")` (`client/src/lib/track.ts:198`) still relies on the sessionStorage marker only, and funnels read it (`AdminMerchandisingPage.tsx:48`). |
| ANALYTICS-FILTERS | dec09 | Session filters apply to the full window, scope labelled | CLOSED-VERIFIED | `session-filter.test.ts` › "a paid session beyond the first list-limit rows is still found by the filter" | No campaign-filter argument was added. That was a scope note, not a defect. |
| PREVIEW-NO-WRITE | dec09/10 | Strict no-write preview review possible | MANUS-GATE | Debug collector POST in dev (`vite.config.ts:77-153`); consent-reject ledger write | Follow the handover's anonymous, blocked-POST protocol. |
| RENI-012-BUNDLES | historical | Measure route cost before any bundle refactor | OPEN | `scratchpad/build.log`: `index` 624.87 kB, `AdminContent` 548.82 kB (>500 kB warnings). Local Lighthouse perf 0.54–0.56 with images unavailable (not representative). | Comparable measurement, then lazy-load AdminContent subsections. |
| RENI-014-017-FAQ | historical | FAQ editors: loading/error/retry, feedback, draft preservation | OPEN | See §1 (F-02..F-07) | §1.5 |
| RENI-013-004-ADMIN | historical | Admin role, capability and session boundaries | CLOSED-VERIFIED† (scoped) | `audit-integrity` › "enforces the role policy on every marked admin procedure before business work"; `staffPermissions.test.ts`; `privacy-boundaries.test.ts` | Comprehensive security review not done. |
| RENI-022-EMPTY | historical | Admin lists say "unavailable", never "empty" | PARTIAL | Server throws for orders, products, customers and messages (`routers.ts:402-406`). AdminOrders and nav counts handle it (`01424c5`). **`AdminProducts.tsx:703-706` and `AdminCustomers.tsx:227-231` still render "No products/customers yet" on error.** FAQ lists are still `[]` (F-07). No automated test. | Add `isError` and Retry to AdminProducts and AdminCustomers. Add F-07. Test `SERVICE_UNAVAILABLE`. |
| RENI-022-COVERAGE | historical | Synthetic helper/worker-boundary fixtures | SUPERSEDED | Historical October fixtures. The live code path changed (requireAdminData). | Replace with a current test (see RENI-022-EMPTY). |
| RENI-022-FAILED-HISTORY | historical | Failed fixture logs retained | NOT-APPLICABLE | Record-keeping only | — |
| RENI-023 | historical | Action-specific generic error messages | OPEN | Proposal only. Not addressed in Rounds 1–3. | Scope per action. |
| CONTACT-SUCCESS-ANNOUNCEMENT | historical | Success state announced and focused | CLOSED-VERIFIED† | `ContactPage.tsx:58, 196` (role=status, focus); `contact-enquiry.cjs` focus and reference checks | Screen-reader confirmation: MANUS-GATE. |
| CONTACT-NOTIFICATION | historical | Saved ≠ notified; idempotent; retry | CLOSED-VERIFIED† | `contact-enquiries.integration.test.ts` (8 tests, e.g. "a notification outage does NOT fail the enquiry…", "concurrent submissions with one requestId create exactly one row"); migration 0032 | — |
| SCHEMA-BACKUP | Oct docs | Required tables present; protected backup/restore | MANUS-GATE | The local fresh migration of all migrations succeeds (CHECKPOINT). Production ledger divergent in October. **4 new migrations (0032–0035) now add to the pending set.** | Owner/provider backup proof, then ledger reconciliation, then migration. |
| PAYMENT-STAFF-READINESS | Oct/Dec | Genuine Stripe, webhook, outbox, email and staff chain | MANUS-GATE | Simulated-provider tests only | Staging with test keys. |
| OWNER-COMMERCIAL-DECISIONS | OWNER_DECISIONS doc | RC-010/012/013/021/022 decisions | OWNER-DECISION | RC-010 is effectively closed (SD and AQ are absent from the Standard Parcel allowlist; `carrier-restrictions.test.ts` › "Sudan is already refused today…"). RC-013 is implemented (§2). RC-012, RC-021 and RC-022 are open (FR-28, FR-08, FR-15), plus FR-29. | Owner sign-off. |

---

## 5. October carried-forward and other December items (compact)

| ID | Source | Requirement (one line) | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| RC-002 | MASTER | No carrier diagnostics in customer copy | CLOSED-VERIFIED | `deliveryConfiguration.test.ts` › "keeps express diagnostics out of customer copy…" | — |
| RC-003 | MASTER | Country labels alphabetical, ISO values kept | CLOSED-VERIFIED | `deliveryConfiguration.test.ts` › "keeps ISO values authoritative while presenting country labels alphabetically" | — |
| RC-004 / Checkout-INT-001 | MASTER | Stale or duplicate gift lines reconciled | CLOSED-VERIFIED | `deliveryConfiguration.test.ts` (2 gift tests); `audit-integrity` › "drops a stale client gift…", "rejects a duplicate-quantity or nonzero client gift…"† | — |
| RC-006 | MASTER | One focusable main per page, skip link | CLOSED-VERIFIED | `customer-audit-regression` › "keeps customer skip landmarks inside page content…" (source guard) | — |
| RC-009 / RC-011 | MASTER | Account heading follows mode; form labels | CLOSED-VERIFIED | `customer-audit-regression` (2 source guards) | — |
| RC-015 / RC-016 | MASTER | Privacy date; gift line not linked | CLOSED-VERIFIED | `customer-audit-regression` › "…human-readable privacy update date", "does not link the complimentary sample…" | — |
| RC-017 (not RENI-017) | MASTER | No `/batch-transparency` in sitemap | IMPLEMENTED-UNTESTED | Absent from `client/public/sitemap.xml` | — |
| RC-018/019 | MASTER | Wholesale (and NÛRÊ, excluded) copy without unsupported claims | IMPLEMENTED-UNTESTED | Wholesale privacy guard only | NÛRÊ: do not touch. |
| RC-020 / Checkout-UX-002 / RC-030 / ADM-001 | MASTER | Contrast, mobile clearance, admin wordmark | IMPLEMENTED-UNTESTED | Audit scripts in `scripts/*audit*.mjs`, not run in December | Visual: MANUS-GATE. |
| PDP-SEO-001 | MASTER | Absolute product and social image URLs; conservative PDP copy | CLOSED-VERIFIED | `customer-audit-regression` › "publishes zoom-permissive pages with absolute social and Product image URLs"; `seo-route-meta` › "200 injects … absolute og:image" | — |
| RC-031–035 | MASTER | Drop counts filtered; public chat staff-only | CLOSED-VERIFIED | `productContentSafety.test.ts` › "replaces unsupported StressDefense drop quantities…"; `ai-safety.test.ts` › "blocks anonymous callers from retired public chat procedures" | — |
| Shipping-INT-002 | MASTER | Server-owned international quote allowlist | CLOSED-VERIFIED† | `audit-integrity` › "quotes international shipping on the server…", "blocks suspended destinations before reserving stock…" | — |
| Checkout-UX-001 | MASTER | Empty checkout has shell, H1 and recovery | IMPLEMENTED-UNTESTED | `atelier-route-acceptance.mjs:304` (not run) | — |
| ADMIN-FILTERS (Round 1) | `6e7195d` | Admin list filters combine (orders, products, customers) | CLOSED-VERIFIED† | `admin-orders-filters.integration.test.ts` (5 tests) | — |
| SEC-MFA-GCM (Round 2) | `1bf131c` | 16-byte GCM tag enforced | CLOSED-VERIFIED | `mfa-encryption.test.ts` › "rejects a truncated authentication tag and tampered ciphertext" | — |
| SETTINGS-PERSIST (Round 2/3) | `a901f9e`, `91d9434` | Site settings save and reload; unknown keys rejected | CLOSED-VERIFIED† | `customer-communications` › "site settings persistence" (4 tests); `scripts/settings-roundtrip-acceptance.cjs` (needs admin credentials) | — |
| EVIDENCE-IMAGERY (Round 3) | `91d9434` | Before/after publication rules (declaration, consent, disclosure) | CLOSED-VERIFIED | `evidence-policy.test.ts` (7 tests) | Owner actions in the claims register §3: OWNER-DECISION. |
| CLAIMS-OWNER-ACTIONS | claims register §3 | Approve Phase 1 appearance claims; retire or prove legacy pairs; Phase 2 copy | OWNER-DECISION | `docs/compliance/CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md` | Owner. |
| API-RATE-LIMIT (Round 3) | `91d9434` | Configurable global limit; strict limiters kept | CLOSED-VERIFIED | `rate-limits.test.ts` (2 tests) | — |
| CHECKPOINT not-done list | CHECKPOINT_REPORT | 100-customer rehearsal, trading-day simulation, one-person admin rehearsal, rollback drills, Codex/Manus acceptance instructions, AGENTS.md/CLAUDE.md | OPEN | Not found in Rounds 2–3 commits | — |
| Ops brief (Pasted_content_100) | brief | 3-hourly Manus cycles, model restriction, persistent records | NOT-APPLICABLE | A Manus agent operating process, not a code requirement | — |
| Positioning brief (pasted_content 1/2) | brief | Four-SKU launch, protocol-first marketing | NOT-APPLICABLE | Strategy. Consistent with the Phase 1 four-product catalogue. | — |

---

## 6. Top open items, ranked by commercial impact

1. **FR-29: the flagship protocol set cannot be checked out with the complimentary gift under default packaging.** This blocks the A$1,100 headline order. It needs an owner choice (capacity 5, or multiple parcels) and confirmation of the production `packaging_policy`.
2. **FR-18: abandoned-cart reminders (heartbeat stages) bypass unsubscribe and carry no unsubscribe link.** This is a Spam Act exposure on the main recovery flow. It is a one-line `purpose:"marketing"` fix plus a test.
3. **FR-22: reorder reminders have no sent marker.** A consented customer can be emailed daily for about 15 days per order, which risks unsubscribes and complaints.
4. **SCHEMA-BACKUP / PAYMENT-STAFF-READINESS: production ledger divergence plus 4 new migrations, and no proven backup or real Stripe/email chain.** This gates any release (MANUS-GATE).
5. **R-03 and R-10: the Routine Finder shows the wrong "Start here" product for moderate preferences and says "emailed" when it was not sent.** Conversion and trust.
6. **F-09, F-11, F-12, F-13: public FAQ truthfulness.** DB rows override the reviewed fallback, and the FAQ carries copy conflicts (automated replies, "personalised", 2-hour cancellation).
7. **FR-15: the existing-code A$20 referral credit is still issued, with no refund reversal** (owner decision).
8. **FR-02: revenue definitions differ across the dashboard, geo report, daily email and sidekick.**
9. **RENI-014/017 plus F-07 and RENI-022-EMPTY remainder:** admin FAQ, products and customers pages can still present an outage as "empty", which is an operational risk.
10. **FR-16, FR-23, FR-24: the membership "Birthday message", the birthday job and the post-quiz follow-ups are inert.** Retire them or build them properly (owner decision).

## 7. Counts by status (116 table rows in §1–§5; some rows combine related IDs)

| Status | §1 FAQ | §2 Routine | §3 Fin/Retention | §4 Handover (31) | §5 Other | Total |
|---|---|---|---|---|---|---|
| CLOSED-VERIFIED (incl. †) | 1 | 5 | 10 | 7 | 14 | **37** |
| IMPLEMENTED-UNTESTED | 2 | 4 | 3 | 4 | 4 | **17** |
| PARTIAL | 2 | 2 | 3 | 4 | 0 | **11** |
| OPEN (incl. defects) | 10 | 4 | 5 | 3 | 1 | **23** |
| OWNER-DECISION | 2 | 0 | 8 | 1 | 1 | **12** (FR-29 is also MANUS-GATE) |
| MANUS-GATE | 1 | 0 | 1 | 9 | 0 | **11** |
| NOT-APPLICABLE / SUPERSEDED | 0 | 0 | 0 | 3 | 2 | **5** |

Uncertainties:
- † suites were not re-executed here.
- RENI-014 has no surviving primary document; its scope is inferred.
- Production `faqs` rows, the packaging setting, the heartbeat scheduler and migration state are unknown from source.
