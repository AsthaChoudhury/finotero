# Plan: client design in the Finotero app

The design is `docs/reference/Finotero __ Scrrip (Copy)/` (gitignored, local only). It is a prototype on the claude.ai runtime: use it as a spec, never copy its runtime code (`db`, `mcp`, `sample`, `claude.use`, `crm_*` collections).

- Later files override earlier ones. Several functions (`vHome`, `vRec`, `vLenders`) are wrapped many times; the last wrapper wins.
- File names below are shortened: `04` = `04-core.js`, `05` = `05-connectors.js`, `13` = `13-overview-cards.js`, and so on.
- `23` 172-222 lists the client's customers by name. Do not copy it into the repo.
- The prototype has customer → lender files. This app has company → deals → applications, so amount, mandate, owner and cadence live on the deal. Customer-level screens must add up or list deals.
- AI work follows [AI-PLAN.md](AI-PLAN.md) (proposed, not confirmed by the company). Where the two differ, AI-PLAN wins.
- Status comes from reading code outlines, not a side-by-side visual check. Compare each screen when its step starts.

## 1. Screens

| Screen | Status | Design lines | App file (`frontend/src/`) | Gap |
|---|---|---|---|---|
| Shell, nav, themes, login | Done | `11` 24-184, `06` 8-53, `01`, `04` 4418-4470 | `components/layout/*`, `lib/theme.ts`, `pages/Login`, `ForceChange` | Visual check only |
| Overview | Partial | `13` 26-152, `11` 186-215 | `pages/Home` | Has Today figures, Needs attention, customer cards, stars with manual order. No data-fix list |
| Customers list | Partial | `04` 2203-2292 | `pages/Customer` | Has stars. No "new since last look" marks |
| Customer page | Partial | see section 2 | `pages/CustomerDetail` | 8 of 12 tabs; some panels missing |
| Deals board | Done | `05` 1118-1199, `04` 2313-2346 | `pages/Deals` | Visual check only |
| Lender file | Done | `04` 2550-2635 | `pages/FileDetail` | Legal Vet quick step done from PD Call; from Queries needs a backend rule (section 8) |
| Documents | Done | `04` 2348-2416 | `pages/Documents` | Visual check only |
| Leads, approvals, bulk assign | Done | `04` 4723-5039 | `pages/Leads`, `LeadDrawer` | Visual check only |
| Lenders (4 tabs) | Partial | `13` 794-854 | `pages/Lenders` | Email counts and last email date wait for Gmail; "Who fits?" opens the assistant without the question |
| Lender page | Partial | `04` 3207-3255 | `pages/LenderDetail` | Agreement drafting is a TODO (line 203) |
| Reminders | Done | `04` 2835-2897, `fx53` 67-86, 138-175 | `pages/Reminders`, `lib/reminders.ts` | Status reminders need a chosen cadence and a live file on that deal |
| Renewals | Done | `04` 2417-2440 | `pages/Renewals` | Visual check only |
| Products, product page | Done | `04` 2637-2712 | `pages/Products`, `ProductDetail` | Visual check only |
| Team, password reset | Done | `04` 1769-1908, `13` 506-531 | `pages/Team` | Visual check only |
| Settings | Done | `04` 2714-2801, `fx53` 176-259 | `pages/Settings`, `lib/dataQuality.ts` | Admins merge customers from Data quality; the rest of it is read-only |
| Analytics: diagnostic, credit reads | Partial | `04` 6137-6467, `05` 1532-1662 | `pages/Analytics`, `Diagnostic`, `AnalyticsCustomer` | Customer page built; the rest is in section 3 |
| Growth / Intelligence | Out of scope | `growth.js` 607-955, 1010-1440 | none | Dummy placeholder in the design; do not build (decided 27 Dec 2026) |
| Ask Claude panel | Missing | `14` 68-295 | `AssistantPanel` is rule-based | AI |

## 2. Customer page

Design tabs, in order: Overview, Debt schedule, Lenders, Charts, Emails, Documents, Financials, CredMatrix, Lender match, Risk checks, Activity, Details (live `11` and `v52`, see section 4). A tab is added when its content is built; no empty tabs.

| Feature | Status | Design lines | AI |
|---|---|---|---|
| Tab bar with counts | Done (8 tabs) | `11` 217-262, `v52` 263-278 | No |
| Header: identity, numbers, one toolbar | Done, for what exists | live: `05` 4475-4515, `11` 230-242, `04` 3060-3083, `13` 449-450 | No |
| Where it stands, next steps | Partial | `08` 33-84 | Partly: Claude's priorities wait for step 19 |
| Lenders as rows, parked ones last | Done, for what exists | live: `13` 393-433 | No, except email lines |
| Lenders at a glance | Done, for what exists | live: `v52` 250-262 | No |
| Documents | Done | `05` 825-856, 1663-1702 | No |
| Activity / history | Partial | `04` 3059-3205 | No |
| Details, mandate | Done | `04` 3167-3205, `13` 433-440 | No |
| Notes side panel, two pinned | Done | `13` 762-793 | No |
| Former names, possible lenders/investors/buyers | Done, except the name check on files and emails | `13` 582-639 | No |
| Debt schedule, average rate, runway | Done | `13` 640-700 | No, if typed in |
| Financials by year | Done, typed in | live: `24` 118-240 | No, if typed in |
| Ratios and checks by business type | Done; type is chosen by hand | live: `23` 97-180, 560-835 | No |
| "What a lender will look at" | Done | `13` 453-479 | No |
| Charts | Done, except revenue mix | live: `v52` 215-248 | No |
| Highlights, key-data cards | Done, except Claude's suggestions | live: `v52` 30-214 | "Suggest" only (147-206) |
| Lender one-pager PDF, the ask | Done, for what exists | live: `v52` 283-456 | No |
| Internal note PDF | Done, for what exists | live: `v52` 457-493 | No |
| Emails tab, email summary | Missing | `08` 179-231, `13` 153-173 | Yes + Gmail |
| Meetings read (Read AI) | Missing | `13` 174-224 | Yes |
| Know this customer | Missing | `07` 1-273 | Yes |
| Suggestions to accept | Missing | `10` 23-61, 90-232 | Yes |
| Deal terms heard | Missing | `13` 855-890 | No (regex), needs email text |
| Revenue mix | Missing | `13` 701-761 | Yes, or typed in |

Build the `v52` one-pager; `fx53` calls `12-onepager-v1.js` "the older one-pager".

## 3. Analytics, one customer

| Feature | Status | Design lines | AI |
|---|---|---|---|
| Page and sections | Done | `05` 1991-2031, 4350-4377 | No |
| Ratio sheet with formulas | Done | `05` 3416-3492 | No |
| Cross-checks | Partial: accounts, debt schedule, credit report | `05` 3575-3654 | No, the rest needs bank/GST data |
| Lender policies and fit | Done, on the customer's Lender match tab | `05` 3655-3770, live `27`, `28`, `30` | No |
| Credit note | Done | `05` 3771-3860 | No |
| Credit snapshot PDF, group view | Partial: no group view | `05` 4458-5080 | No |
| Reading statements from Drive | Missing | `fin53` 1-85, `24` 147-222 | Yes |
| Research bots | Missing | `10` 280-381 | Yes |

## 4. The live design is newer than the local copy
The source of truth is the live artifact: https://claude.ai/artifact/5CWQTGwtC9j1ofkmGDtHmP (version `1797432131-22b8`, checked 28 Dec 2026). The local folder is an older export, and line numbers in this plan refer to it.
- `20-ux.js`, `21-lender-fit.js` and `22-brain.js` are not in the live design and it no longer loads them. Nothing to ask the client for.
- New in the live design: `25-risk.js` (eight risk checks), `26-fm.js` (finance and matching defaults in Settings), `27-lenderkb.js`, `28-match2.js`, `30-match3.js` (lender policies and matching), `29-investors.js` (investors). Read 28 Dec 2026.
- Changed: `04`, `05`, `07`, `09`, `10`, `11`, `13`, `14`, `23`, `24`, `fin53`, `fx53`, `v52`, `index.html`. Read the live file before each step.
- New customer tabs: CredMatrix, Lender match, Risk checks. Lender match is step 16. Risk checks (`25`) come after step 18, since most need documents to be read. CredMatrix has no build step yet.
- Loose ends in the design: `t36|more` ("See the emails", `13` 168) opens a tab the tab list lacks; `FX.stop31` is called but never defined.

## 5. Existing work on the customer page
- The rework is committed in `98b92ed`. It splits `CustomerDetail.tsx` into `components/customers/record/`: `DealPanel`, `HistoryPanel`, `LendersPanel`, `WhereItStands`. Build on it; do not restart.
- Step 1 review fixed two regressions: mandate events hidden across deals, and "0 documents outstanding" shown when no checklist exists.

## 6. Backend changes

Schema is at V32; new migrations start at V33. Every table needs `organization_id` and the same access rules as its parent.

| Change | For |
|---|---|
| **Done (V24):** `lender_plans` (lender, kind later/target, due, note, type, status, done) | Lenders tabs |
| **Done (V25):** `company_stars` (user, company, position; per user) | Stars |
| **Done (V26):** `company_notes` (text, when pinned, author) | Notes |
| **Done (V27):** `companies.former_names`; `company_prospects` (name, kind, note) | Names, prospects |
| **Done (V29):** `companies.business_type` | Ratios |
| **Done (V28):** `company_facilities` (lender, type, sanctioned, outstanding, rate, EMI, tenor, end date, security) | Debt schedule |
| **Done (V29):** `financial_years` (year, basis, figures, source) | Financials, charts, ratios, PDFs |
| **Done (V30):** `company_highlights` (choice, typed facts, sections, contacts); `deal_asks` (amount, product, tenor, purpose, security) | One-pager |
| **Done (V31):** `lender_policies` (kind, products, criteria, policy date, source) and `lender_policy_history`; `applications.decline_reasons` and `decline_note`; `companies.established_year` and `credit_rating` | Lender match |
| **Done (V32):** `investors` (kind, ticket range, industries, stages, notes) | Lender match, Settings |
| **Done (V28):** company merge endpoint, `companies.merged_into_id` | Data quality |
| Later: `ai_job` (status, draft result), AI usage log, `suggestions`, Gmail tables | AI steps 17-22 |

The production CSP is `connect-src 'self'`, so all AI and Google calls must go through the backend.

## 7. Build order
Each step is one small PR with lint, tests and build passing. Steps 1-6 are non-AI with no backend change:
1. **Done (27 Dec 2026, browser check passed).** Review the customer page work; fix regressions; delete the patch file.
2. **Done (27 Dec 2026).** Customer page tab bar: Overview, Lenders, Documents, Activity, Details. `DealPanel` is split: actions in Overview, mandate and fields in Details (`DealDetailsPanel`).
3. **Done (27 Dec 2026, browser check passed).** Customer header: identity, deal line, one toolbar. With several deals, a toolbar action asks which deal and each card keeps its assignee. Left out until built: financial figures, rating and industry chips, promoters, sources line, and the Ask, Notes (added in step 9), One-pager, Internal note and Analytics buttons. Schedule and New deal are ours, kept in the toolbar.
4. **Done (27 Dec 2026, browser check passed).** Lenders tab: rows, parked ones last, at-a-glance panel. One row per file, not per lender, so files on other deals are not hidden; a disbursed file counts as active, as in the design. Left out until the data exists: waiting on, they asked for, meetings, terms, lowest rate, email links, one-pager button. The live design also has stages we lack; see section 8.
5. **Done (27 Dec 2026, no browser check).** Status reminders now need a live file on the deal as well as a cadence (ours defaults to off, so any other value was chosen). PD Call offers "Send for legal vetting"; Legal Vet also offers Rejected. Quick steps live in `lib/nextSteps.ts`, shared by Home and the lender file. Left out: the design's "weekly updates for all" banner, which undoes an import default we never had.
6. **Done (27 Dec 2026, no browser check).** Settings data quality: read-only lists of companies entered twice, names that look alike, live deals with no amount, and placeholder files, each linking to its record. Hidden when there is nothing to fix. Amounts and placeholders are checked per deal, not per customer, and an amount of zero counts as missing. Left out: the design's "Remove them" button, because this step is read-only.

Non-AI, small backend change:
7. **Done (28 Dec 2026, browser check passed).** `lender_plans` (V24) and `/api/v1/lender-plans`: everyone in the organisation reads, only admins change. Every plan belongs to a lender record; one open plan per lender and kind, finished ones stay as history. Plans saved in a browser move over when an admin opens Lenders there, at the address they used before; what the server has wins, unmatched names are listed and not created, and the old copy is kept under a backup key. Backend tests run on an empty `finotero_test` database through `DB_URL`.
8. **Done (28 Dec 2026, browser check passed).** `company_stars` (V25) and `/api/v1/company-stars`: each person has their own stars and order. Any number; a new star goes to the end. A star on a customer you can no longer see is hidden but kept. Overview shows starred cards first, always, and never as quiet; order is set there by dragging or with the up/down buttons, and dropping beside an unstarred card stars both, as in the design. Customers shows starred ones on top but has no dragging (the design has it), because the list has one row per deal. The star is beside the name on the customer page.
9. **Done (28 Dec 2026, no browser check).** `company_notes` (V26) and `/api/v1/companies/{id}/notes`: shared by everyone who can see the customer, including every agent when a deal is unassigned. Adding and pinning follow the customer edit rule; only the author (while they can edit) or an admin deletes, which is stricter than the design. No editing, as in the design. A third pin replaces the one pinned longest ago. Deleted notes are kept but hidden. Remarks are per deal here, so the panel shows them read-only, labelled by deal.
10. **Done (28 Dec 2026, browser check passed).** `companies.former_names` and `company_prospects` (V27), `PUT /api/v1/companies/{id}/former-names` and `/api/v1/companies/{id}/prospects`. Customers can be renamed in Details; the old name is kept unless only case or spacing changed, and renaming back drops it. Customer list search, the command palette, the duplicate check and the sheet import also match former names; a current name wins, and the import asks when two customers share a former name. The possible lenders list is under the Lenders tab, with the same access as notes. Starting a lender file opens the log-file window, and the name leaves the list once that file is saved. Files start at Meeting, as we have no "Yet to send". Left out: the name check on Drive files and emails (needs those connected), and the design's hardcoded renames.
11. **Done (28 Dec 2026, browser check passed).** `company_facilities` (V28) and `/api/v1/companies/{id}/facilities`, with the same access as notes; Debt schedule tab after Overview. Amounts are in crore with four decimals. The new ask leaves out a deal that has paid out and has no live file. Files we arranged are listed apart and never added to existing debt. Cash runway and debt over the years came with step 12. Left out: "Build with Claude", and the source document of each loan.
    **Company merge**, moved here from step 16: `POST /api/v1/companies/{id}/merge`, admins only, from Settings > Data quality, two customers at a time. Everything moves to the kept customer; the other is soft-deleted with `merged_into_id` set, and its name becomes a former name. Per checklist item the more complete document wins and the other stays on the deleted record. At most two notes stay pinned. Loans typed on both are kept twice for a person to check. No undo in the app, and only customers with similar names are offered.
12. **Done (28 Dec 2026, browser check passed).** `financial_years` (V29) and `/api/v1/companies/{id}/financials`, with the same access as notes. One record per customer and year, saying what it is based on; a second one for the same year is refused, so there is no "where sources disagree" list. Figures are kept in crore to the rupee, can be typed in rupees, thousands, lakh or crore, and an empty one is never treated as zero. Projected years show in the table but never in tiles, charts or checks. Charts tab after Lenders. While some loans have no outstanding amount, the Debt schedule uses the balance sheet's debt. In a merge, the better basis wins a shared year. Left out: reading statements from Drive (step 18), the group view, and revenue mix.
13. **Done (28 Dec 2026, browser check passed).** `companies.business_type` (V29) and `PUT /api/v1/companies/{id}/business-type`; 30 types in `lib/businessTypes.ts`, ratios and checks in `lib/financials.ts`, both ported from the live `23` with tests. The type is chosen by hand on the Financials tab. "What a lender will look at" is on Overview once a year is on file. Left out: guessing the type from documents, the "sells to" and "sells through" tags, separate traits (they follow from the type and entity), the MSME class, and the full ratio sheet with lender norms (step 15).
14. **Done (28 Dec 2026, browser check passed).** `company_highlights` and `deal_asks` (V30), `/api/v1/companies/{id}/pitch`. Highlights are per customer, with the same access as notes; a save made on an old version is refused. The ask is per deal, or per lender file where it differs; only the deal's assignee or an admin changes it, and it never changes the deal. New figures join the one-pager by themselves after a choice was made, as in the design. Differences from the design: projections are never used, a typed fact shows only when selected and only once, long blocks break across pages instead of being cut off, and footer contacts are typed (the design hardcodes names and phone numbers). Other lenders are counted, never named, on the one-pager. PDFs are made in the browser with `jspdf` and `html2canvas`, bundled and loaded on demand; pages are images, so their text cannot be selected. In a merge the kept customer's choice wins and the other's facts and sections are added. Left out: "Suggest with Claude", rating, revenue mix, company research and compliance items, emails, meetings, ratios against norms (step 15), HTML download, and the older layout.
15. **Done (28 Dec 2026, browser check passed).** `/analytics/:id`, opened from Analytics > Customers, the customer toolbar or Financials. Tabs: key numbers, ratios, borrowings, credit report, funding gap, credit note; plus the snapshot PDF. No schema or API change: everything is worked out from saved data in `lib/ratioSheet.ts`, `creditRead.ts` and `creditDocs.ts`. The live design dropped the ratio sheet and credit note from Analytics; they are here because this step asks for them, and the ratio sheet is also on Financials. Differences: one set of norms everywhere (the design mixes 2× and 2.5× interest cover), TOL / TNW on reported net worth, projections never used in the note or snapshot, and differences from a credit report are marked "check", not "mismatch", because the report does not state its year. The snapshot is internal and names lenders; the credit note names none and hides ID numbers. Left out: group view and report (needs a group field), lender policies and best fit (step 16), GST and bank cross-checks, research, reading documents, FOIR, CredMatrix GST/PF/charges details, and the risk checks tab.
16. **Done (28 Dec 2026, browser check passed).** V31, `/api/v1/lender-policies`, `/applications/{id}/decline`, `/companies/{id}/credit-profile`, `/companies/{id}/lender-evidence`. Admins keep policies on the lender page; everyone reads them, and one over 180 days old is flagged. Decline reasons are ticked on rejected files. The customer's Lender match tab ranks lenders in `lib/lenderMatch.ts` from past files and policies, with the checks, a loan size and the gaps worth closing. Agents see other agents' files without the customer's name or dates; sanctioned amounts are ranges for everyone. Differences from the design: "Sanction Awaited" is not a win; past files count once; missing figures are "not on file", never a fail; bureau, GST, banking, collateral and location are shown to confirm by hand; the weights are in code, not Settings. Policy history is saved but has no screen. Left out: structures, the review queue and the AI "beyond your book" (step 20).
    **16b. Investors. Built (28 Dec 2026), waiting for the user's browser check.** V32, `/api/v1/investors`. Admins keep the list in Settings; everyone sees it on the Lender match tab, checked on ticket size and industry in `lib/investors.ts`. Differences from the design (live `29`): industries are ticked from the business type groups instead of matched as words, so an industry outside the list is "does not fit"; investors can be edited; anything not stated is "not known". Removed investors are kept in the table.

AI and integrations, last. PROPOSED; phases are from [AI-PLAN.md](AI-PLAN.md), which also has the job flow and model choice:
17. Phase 0, foundation: `AiClient` (Claude on Amazon Bedrock, EC2 IAM role, no key), `ai_job`, usage log, monthly cap, one test call.
18. Phase 1: read financials from a Drive document into steps 11-12, with approval. Hand-check every figure on 10-15 samples.
19. Phase 2: customer brief (Know this customer) and summaries, only from data already saved.
20. Phase 3: lender matching and suggestions to accept.
21. Phase 4: Gmail with per-user consent, Emails tab, email summary, deal terms; meetings once the Read AI source is known.
22. Phase 5: Ask Claude panel with read-only tools that respect the user's permissions.

Out of scope: Growth (dummy placeholder in the design). Deferred: research bots. Not yet in a phase: AI agreement drafting, Today's moves.

Every AI step follows the AI-PLAN rules: a person approves before real records change, PAN/Aadhaar/account numbers are masked where possible, only fake or anonymised data until the company approves in writing, and tests use a fake `AiClient`.

## 8. Questions for the client
- **Resolved (28 Dec 2026):** stars and their order are per person, not shared by the team as in the prototype. Agents see only some customers, so a shared list would have entries hidden from them.
- Do they need web research (the research bots)? It needs a web data source.
- Will they approve in writing sending customer documents and emails to Bedrock, who pays, and can they provide an AWS account?
- How is Read AI used today, and who owns that account?
- Do they want the extra lender-file stages in the live design (`04` 76-99)? Yet to send and Drop by Finotero (parked), and also Finotero Evaluation, One Pager - Internal Review, Credit Committee, Partial Disbursement, Disb Enhance and No connect/Response Lead (parked). The live design also drops Mandate Sign as a file stage, because the mandate belongs to the customer. Any of these needs a backend change and has no build step yet.
- Should a file go straight from Queries to Legal Vet, and from Lender Feedback to Sanction? The live design offers both as quick steps; our backend refuses both, so they are not shown.
- Should agents' lead edits save straight away? In the live design only name, phone and email wait for an admin, and agents can edit the other fields and convert leads. Ours lets agents only propose stage, follow-up date and comment, and only admins convert. Changing this needs backend work.
- Does a file at Sanction Awaited count as a win? The live design counts it and every later stage in win rates; ours counts only disbursed files. Kept as ours until they confirm.
