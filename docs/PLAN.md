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
| Overview | Partial | `13` 26-152, `11` 186-215 | `pages/Home` | Has Today figures, Needs attention, customer cards. No stars or manual order, no data-fix list |
| Customers list | Partial | `04` 2203-2292 | `pages/Customer` | No stars, no "new since last look" marks |
| Customer page | Partial | see section 2 | `pages/CustomerDetail` | No tabs; most panels missing |
| Deals board | Done | `05` 1118-1199, `04` 2313-2346 | `pages/Deals` | Visual check only |
| Lender file | Done | `04` 2550-2635 | `pages/FileDetail` | Check Legal Vet quick step (`fx53` 101-111) |
| Documents | Done | `04` 2348-2416 | `pages/Documents` | Visual check only |
| Leads, approvals, bulk assign | Done | `04` 4723-5039 | `pages/Leads`, `LeadDrawer` | Visual check only |
| Lenders (4 tabs) | Partial | `13` 794-854 | `pages/Lenders` | "Reach out later" and "Want to work with" are saved in localStorage, so not shared or backed up |
| Lender page | Partial | `04` 3207-3255 | `pages/LenderDetail` | Agreement drafting is a TODO (line 203) |
| Reminders | Partial | `04` 2835-2897, `fx53` 67-86, 138-175 | `pages/Reminders`, `lib/reminders.ts` | Confirm status reminders need a chosen cadence and a live file |
| Renewals | Done | `04` 2417-2440 | `pages/Renewals` | Visual check only |
| Products, product page | Done | `04` 2637-2712 | `pages/Products`, `ProductDetail` | Visual check only |
| Team, password reset | Done | `04` 1769-1908, `13` 506-531 | `pages/Team` | Visual check only |
| Settings | Partial | `04` 2714-2801, `fx53` 176-259 | `pages/Settings` | No data-quality section |
| Analytics: diagnostic, credit reads | Partial | `04` 6137-6467, `05` 1532-1662 | `pages/Analytics`, `Diagnostic` | No per-customer page (section 3) |
| Growth / Intelligence | Missing | `growth.js` 607-955, 1010-1440 | none | Whole screen; mostly AI |
| Ask Claude panel | Missing | `14` 68-295 | `AssistantPanel` is rule-based | AI |

## 2. Customer page

Design tabs: Overview, Debt schedule, Lenders, Charts, Emails, Documents, Financials, Activity, Details (`11` 217-262, `v52` 263-278).

| Feature | Status | Design lines | AI |
|---|---|---|---|
| Tab bar with counts | Missing | `11` 217-262, `v52` 263-278 | No |
| Header: identity, numbers, one toolbar | Partial | `05` 1427-1461, `11` 235-243 | No |
| Where it stands, next steps | Partial | `08` 33-84 | Partly: Claude's priorities wait for step 19 |
| Lenders as rows, parked ones last | Partial | `13` 376-419 | No, except email lines |
| Lenders at a glance | Missing | `v52` 249-262 | No |
| Documents | Done | `05` 825-856, 1663-1702 | No |
| Activity / history | Partial | `04` 3059-3205 | No |
| Details, mandate | Done | `04` 3167-3205, `13` 433-440 | No |
| Notes side panel, two pinned | Missing | `13` 762-793 | No |
| Former names, possible lenders/investors/buyers | Missing | `13` 582-639 | No |
| Debt schedule, average rate, runway | Missing | `13` 640-700 | No, if typed in |
| Financials by year | Missing | `13` 420-432, `24` 72-146 | No, if typed in |
| Ratios and checks by business type | Missing | `23` 104-171, 295-520 | No |
| "What a lender will look at" | Missing | `13` 453-479 | No |
| Charts | Missing | `v52` 215-248 | No |
| Highlights, key-data cards | Missing | `v52` 30-146 | "Suggest" only (147-206) |
| Lender one-pager PDF, the ask | Missing | `v52` 279-456 | No |
| Internal note PDF | Missing | `v52` 457-493 | No |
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
| Page and sections | Missing | `05` 1991-2031, 4350-4377 | No |
| Ratio sheet with formulas | Missing | `05` 3416-3492 | No |
| Cross-checks | Missing | `05` 3575-3654 | No, needs bank/GST data |
| Lender policies and fit | Missing | `05` 3655-3770 | No |
| Credit note | Missing | `05` 3771-3860 | No |
| Credit snapshot PDF, group view | Missing | `05` 4458-5080 | No |
| Reading statements from Drive | Missing | `fin53` 1-85, `24` 147-222 | Yes |
| Research bots | Missing | `10` 280-381 | Yes |

## 4. Missing design files
`index.html` lines 1696-1698 load three files that are not in the folder. Ask the client for them; do not guess their contents. What we can say from the rest:
- `20-ux.js`: loads after `fx53`, so it may restyle or change any screen above. Final look is unconfirmed.
- `21-lender-fit.js`: by name, may replace the lender fit in `05` 3655-3770. Hold step 16 until we have it.
- `22-brain.js`: by name, may affect the relationship notes in `05` 4236-4270 and the panels that use them (`07`, `10`, `13`). Hold those AI steps.
- The design's own missing-file check (`fx53` 260-299) does not list these three, so it will not warn.
- Loose ends in the design: `t36|more` ("See the emails", `13` 168) opens a tab the tab list lacks; `FX.stop31` is called but never defined.

## 5. Existing work on the customer page
- The rework is committed in `98b92ed`. It splits `CustomerDetail.tsx` into `components/customers/record/`: `DealPanel`, `HistoryPanel`, `LendersPanel`, `WhereItStands`. Build on it; do not restart.
- Step 1 review fixed two regressions: mandate events hidden across deals, and "0 documents outstanding" shown when no checklist exists.

## 6. Backend changes

Schema is at V23; new migrations start at V24. Every table needs `organization_id` and the same access rules as its parent.

| Change | For |
|---|---|
| `lender_plans` (lender or free-text name, kind later/target, due, note, type, status, done) | Lenders tabs |
| `company_stars` (position; per user or shared, see section 8) | Stars |
| `company_notes` (text, pinned, author) | Notes |
| `companies`: `business_type`, `former_names`; `company_prospects` table | Names, prospects, ratios |
| `facilities` (lender, type, sanctioned, outstanding, rate, EMI, dates, security) | Debt schedule |
| `financial_years` (year, basis, figures, source) | Financials, charts, ratios, PDFs |
| `deal_pitch` (ask, tenor, security, purpose, highlights) | One-pager |
| `lender_policies` (criteria, dated) | Lender fit |
| Company merge endpoint (moves deals, documents, messages) | Data quality |
| Later: `ai_job` (status, draft result), AI usage log, `suggestions`, Gmail tables | AI steps 17-22 |

The production CSP is `connect-src 'self'`, so all AI and Google calls must go through the backend.

## 7. Build order
Each step is one small PR with lint, tests and build passing. Steps 1-6 are non-AI with no backend change:
1. **Done (27 Dec 2026, browser check passed).** Review the customer page work; fix regressions; delete the patch file.
2. Customer page tab bar: Overview, Lenders, Documents, Activity, Details. Move existing panels in.
3. Customer header: identity, numbers, one toolbar.
4. Lenders tab: rows, parked ones last, at-a-glance panel.
5. Reminders and Legal Vet rule check; add tests in `frontend/tests`.
6. Settings data quality: read-only lists of duplicates, missing amounts, placeholder files.

Non-AI, small backend change:
7. `lender_plans`, with a one-time import of what is in localStorage.
8. Stars on Overview, Customers and the customer page.
9. Notes panel with pins.
10. Former names and prospects.
11. Facilities and the Debt schedule tab.
12. Yearly financials, typed in; Financials tab; then Charts.
13. Business type, ratios, "What a lender will look at" (port the pure logic in `23`, with tests).
14. Highlights, the ask, one-pager PDF, internal note PDF.
15. Analytics customer page, ratio sheet, credit note, snapshot PDF.
16. Lender policies and fit (after `21-lender-fit.js` arrives). Company merge.

AI and integrations, last. PROPOSED; phases are from [AI-PLAN.md](AI-PLAN.md), which also has the job flow and model choice:
17. Phase 0, foundation: `AiClient` (Claude on Amazon Bedrock, EC2 IAM role, no key), `ai_job`, usage log, monthly cap, one test call.
18. Phase 1: read financials from a Drive document into steps 11-12, with approval. Hand-check every figure on 10-15 samples.
19. Phase 2: customer brief (Know this customer) and summaries, only from data already saved.
20. Phase 3: lender matching and suggestions to accept.
21. Phase 4: Gmail with per-user consent, Emails tab, email summary, deal terms; meetings once the Read AI source is known.
22. Phase 5: Ask Claude panel with read-only tools that respect the user's permissions.

Deferred: Growth, research bots. Not yet in a phase: AI agreement drafting, Today's moves.

Every AI step follows the AI-PLAN rules: a person approves before real records change, PAN/Aadhaar/account numbers are masked where possible, only fake or anonymised data until the company approves in writing, and tests use a fake `AiClient`.

## 8. Questions for the client
- Can they send files 20, 21 and 22?
- Are stars and their order shared by the team (as in the prototype) or per person?
- Do they need Growth and web research? Both need a web data source.
- Will they approve in writing sending customer documents and emails to Bedrock, who pays, and can they provide an AWS account?
- How is Read AI used today, and who owns that account?
