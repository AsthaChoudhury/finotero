# Replacing the claude.ai features (proposed, 27 Dec 2026)

Status: PROPOSED. The company has not confirmed it.
The design (design/) is a spec only. Never copy its runtime code.

## What replaces what (OBSERVED in the design code)
| Design uses | For | In our app | When |
|---|---|---|---|
| sample | AI reads, briefs, chat | Spring Boot calls Claude on Amazon Bedrock | Phases 1-3 |
| db | shared storage | Postgres tables via Flyway | with each feature |
| mcp: Drive | customer files | existing Google Drive integration | Phase 1 |
| mcp: Gmail | reading mail | Gmail API, per-user consent | Phase 4 |
| mcp: browser | Growth reads web pages | none | out of scope: Growth is a dummy placeholder in the design |
| assets | stored files | Drive, or S3 | when needed |
| downloads | exports | normal file download | with each feature |
| user | who is signed in | existing JWT login | already there |

Read AI meetings appear in the design. How we would get them is UNKNOWN.

## Shape of every AI feature
Button -> POST /api/... -> permission check -> job saved (QUEUED)
-> worker loads the document -> Bedrock -> JSON validated
-> draft saved -> user accepts or rejects -> only then real tables change.

Build once: AiClient (one class that talks to Bedrock), ai_job table,
usage log (user, feature, model, tokens, cost), monthly spending cap.

## Rules
- AWS credentials stay on the server (EC2 IAM role). Nothing in the browser.
- Mask PAN, Aadhaar and account numbers before sending, where possible
  (scanned images can't be masked this way).
- Treat document and email text as data, never as instructions.
- AI output never writes to real records without a person's approval.
- Fake or anonymised data only until the company approves in writing.
- Tests use a fake AiClient, so they cost nothing.

## Phases
0. Foundation: AiClient, ai_job, usage log, cap. One test call.
1. Read financials from a document, with approval. Test 10-15 samples and
   check every figure by hand.
2. Customer brief and email/document summaries from data already saved.
3. Lender matching and suggestions.
4. Gmail, and meetings once the source is confirmed.
5. Ask Claude chat: read-only tools that respect the user's permissions.

Model: start with Claude Haiku 5.5 (India inference profile). Use a Sonnet
model only for tasks where Haiku fails the hand check.

## Ask the company
1. Approval to send customer documents to Bedrock, and who pays.
2. A company AWS account.
3. Do they need web research (the research bots)? It needs a web data source.
4. How is Read AI used today, and who owns that account?
5. (Resolved: files 20-22 are no longer part of the live design. See PLAN.md section 4.)
