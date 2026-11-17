---
title: Comparative analysis
description: An agent turns collected tender documents into a live comparison matrix in Google Sheets — one row per tender, one column per decision criterion.
order: 3
---

# Comparative analysis

**The problem.** By the time a bid decision is due, the documents live everywhere — tender PDFs in conversations, corrigenda by email, eligibility rules on the portal. The question is comparative ("which of these can we bid, and which should we?"), but the material is a pile, not a matrix.

**The shape of the solution.** One analyst agent that builds and maintains a **comparative matrix in Google Sheets**: one row per tender, one column per criterion, filled from the collected documents — and re-filled as the picture changes. It's the closing leg of the tender workflow: the [tracker](tender-tracking) finds the tenders, the [collector](tender-doc-collection) gathers the paperwork, this turns both into a decision.

## The output

A spreadsheet the team can read without the agent in the room:

| Tender | Closing | EMD | Eligibility | Docs received | Fit | Notes |
|---|---|---|---|---|---|---|
| 2026/RRB/417 | 12-05 | ₹2.4 L | Meets 3/4 — missing X | 5/6 | Medium | Corrigendum moved closing +10d |
| 2026/W/882 | 09-05 | ₹90 k | Meets all | 6/6 | High | Preferred |

That shape — row per item, column per criterion, a status column for what's still missing — is the whole pattern. The agent writes it with [Google Sheets](../tools/google-sheets) (a spreadsheet it creates, then updates cell by cell, with formatted headers), which means the output is a real spreadsheet: sort it, share it, extend it, take it into the bid review meeting.

## The workflow, in stages

**Stage 1 — fix the schema.** Decide the columns with the agent in the conversation first: closing date, EMD, eligibility, document status, fit assessment, notes. Renaming columns later is cheap but noisy; deciding once is cheaper.

**Stage 2 — build the matrix.** The agent reads the documents within reach — [conversation files](../knowledge/conversation-files) from the tracker's and collector's runs, attachments it can pull via [Gmail](../tools/gmail), portal detail pages via [web sessions](../tools/web-sessions) when a rule needs checking at the source — and creates the sheet with one row per tender. Binary documents get their text extracted so figures come from the document, not memory ([Files](../tools/files) covers extraction).

**Stage 3 — keep it true.** This is where the matrix stops being a report and becomes a tool. When a corrigendum lands, tell the agent which row it touches:

```
@analyst Corrigendum on 2026/RRB/417 — closing moved to the 12th, EMD unchanged. Update the matrix
```

When new documents arrive, the document-status column moves; when a criterion's source is ambiguous, the agent notes the ambiguity in the cell instead of guessing a clean answer.

## Writing it well

- **One kind of thing per column** — a date column holds dates, not "around the 12th"; free text belongs in notes.
- **Let cells say "unknown".** A matrix that hides gaps makes decisions for you. The agent should record *not found* when it isn't — that's the signal to chase the [collector](tender-doc-collection).
- **Keep the derivation in the open.** For anything computed (totals, per-day rates), have the agent put the formula in the cell rather than a pasted number, so the sheet stays checkable.
- **Ask for the diff, not the dump.** After updates, "what changed?" beats re-reading the sheet.

## Setting it up

1. Connect [Google Sheets](../tools/google-sheets) — workspace or personal connection, per [connecting tools](../tools/connecting-tools); the workspace connection is the natural choice for a team matrix.
2. Build the analyst agent with the schema conversation in mind: its instructions should pin the column set, the unknown-not-guessed rule, and where its inputs live.
3. Run stage 2 once in chat, review the matrix, then keep it alive conversation by conversation — or let a scheduled run refresh the document-status column from the mailbox each morning.

## Adapting it

The pattern is any turn-documents-into-a-decision job: vendor comparisons across quotes and SLAs, job candidates across resumes and scorecards, sites across lease terms and inspection reports. Same skeleton — row per item, column per criterion, cells that admit what they don't know — different documents, different decision.
