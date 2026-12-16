# Owner decisions — Round 4 (nothing below has been activated)

Each item states what the code does today, the options, and what happens if no decision is made. Nothing here was switched on during development. Items marked NOT VERIFIED could not be checked from development, because production and hosted access were not available.

## A. Revenue-blocking (decide before launch)
| # | Decision | Today | Options | Recommendation |
|---|---|---|---|---|
| A1 | **Flagship protocol set packaging** (FR-29) | The parcel limit is 4 items, and the free sample counts. The 4-product set plus the sample is 5, so checkout shows a packing notice and cannot be completed. The A$1,100 headline order cannot be bought. | (a) Raise the limit to 5 after a physical pack test. (b) Allow multiple parcels. (c) Do not count the complimentary sample toward the limit. | (a), once a pack test confirms that 5 fit. The simulation with a limit of 5 sold and reconciled the set at A$1,100. It is a setting in Admin → Delivery; no code change is needed. |
| A2 | **Gift-card order totals of A$0 or under A$0.50** | Server rules allow them. What Stripe returns for these totals is NOT VERIFIED against real Stripe test mode. | Confirm in Stripe test mode (Manus staging §5.6). Block or adjust if Stripe refuses. | Test before launch. |
| A3 | **Production `packaging_policy` and FAQ rows** | NOT VERIFIED. Production FAQ rows may still contain "Botox" or other prohibited wording, and DB rows override the reviewed copy. | Check per Manus staging §3.4. | Required. |

## B. Commercial rules (inactive or unchanged until decided)
| # | Decision | Today |
|---|---|---|
| B1 | Bundle "A$90 per complete set" | Inactive. The released "exact-one-set" A$90 rule is active. |
| B2 | Sudan and other destination exclusions | Sudan is refused (it is not on the Australia Post Standard Parcel list). The editable exclusion list exists but is inactive. The source of the original Sudan instruction is NOT VERIFIED. **Question for owner:** confirm that Sudan stays excluded, and whether any other destination should be added. |
| B3 | Default expiry for new gift cards (FR-08) | Purchased cards need at least 3 years (ACCC). Leaving the expiry blank means no expiry. **Question:** a fixed 3 years, or no expiry? |
| B4 | Online gift-card purchase (FR-10) | Manual, by email. Keep manual, or build a purchase flow? |
| B5 | Existing-code A$20 referral credit (FR-15) | New links are paused. Existing codes still credit A$20, and the credit is not reversed on refund. Keep, retire, or reverse on refund? |
| B6 | Loyalty points programme (FR-13) | Balances are preserved. Only admin adjustments change them, and nothing is advertised. Terms are needed before any earn or redeem feature. |
| B7 | Membership tier benefits (FR-16), birthday email (FR-23), post-quiz follow-ups (FR-24) | Inert. Retire them, or approve a build. Do not schedule the birthday or post-quiz jobs. |
| B8 | GST presentation and gift-card liability (FR-03) | The finance panel shows estimates, labelled as such. **Accountant decision.** |
| B9 | "Orders can be modified or cancelled within 2 hours" FAQ (F-13) | The copy is unchanged. Is this promise operationally true? If not, reword it. |
| B10 | Enquiry acknowledgement email | Off by default. When on, it confirms receipt only. Turn it on? |
| B11 | Subscriptions (FR-27) | Management UI only; there is no sign-up flow. Keep it hidden, or approve a build. |

## C. Claims and assets
| # | Decision |
|---|---|
| C1 | Approve or reword the Phase 1 appearance claims (`docs/compliance/OWNER_CLAIMS_APPROVAL_REGISTER.md`). |
| C2 | Phase 2 (LIPOVECTRIX, Eye-Lift): stays unpublished. Its copy needs substantiation. Originals are preserved in the claims register. No studies or approvals may be invented. |
| C3 | Clinical and before/after imagery: requires a declaration, consent and disclosure (`CLINICAL_IMAGERY_AND_CLAIMS_REGISTER.md`). |
| C4 | Authentic assets MA-01 to MA-09 (`MISSING_ASSETS_AND_LIGHTHOUSE.md` §1). Nothing was generated. |
| C5 | Customer review photos are switched off. Re-enable only with consent and moderation. |
| C6 | One FAQ editor contract (F-08). Two admin screens edit the same table. |

## D. Platform and operations (Manus)
| # | Decision |
|---|---|
| D1 | `TRUST_PROXY_HOPS` value and instance count. Rate limits are per instance. |
| D2 | Heartbeat scheduler: which jobs, and how often (`MANUS-STAGING-INSTRUCTIONS.md` §4). |
| D3 | Production migration ledger reconciliation and backup, on a clone, with owner approval. |
| D4 | Stripe payout reconciliation against the finance panel, as a monthly owner task. |
| D5 | Whether the inline Manus runtime script (about 367 KB per page) can be removed from production. |
| D6 | Route-level bundle splitting (RENI-012): measure on hosted Lighthouse first. |
| D7 | Vite and Vitest major upgrades: dev-tooling advisories only (`SECURITY_DEPENDENCY_REVIEW.md` §2). Schedule them separately. |
| D8 | UX options not changed: sticky header, consent banner on phones, exit-intent modal on touch, folio text contrast. |

## E. Owner questions to send (copy and paste)
```
1. Flagship set: can 4 full-size products plus the 5 ml sample go in one parcel? If yes, I will set the limit to 5.
2. Sudan: confirm it stays excluded. Any other destinations to exclude?
3. New gift cards: fixed 3-year expiry, or no expiry?
4. Existing referral codes: keep the A$20 credit, stop it, or reverse it when the order is refunded?
5. Is "cancel within 2 hours" something we can always honour? If not, what should the FAQ say?
6. Turn on the enquiry acknowledgement email (receipt confirmation only)? Yes/No
7. Approve the Phase 1 claim wording in the claims register? Changes?
8. Membership "birthday message" and post-quiz follow-up emails: retire, or build properly later?
9. Accountant: how should GST and gift-card liability be shown in the finance report?
```
