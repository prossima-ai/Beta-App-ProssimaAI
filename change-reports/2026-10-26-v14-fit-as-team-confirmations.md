# Change Report — v14: technical & commercial fit redefined as team confirmations

**Task (user's words):** "technical and commercial fit is a confirmation from the technical and commercial team that we are fit both term wise to proceed… Technical fit involves sending a mail to the technical team and confirming the supply route, product quantity… Commercial fit is confirming that the organization have enough funds to bid… via mail. And then document collection which is the collection of documents from the check list. They also include MOA, COI, AOA and other documents as well — after this everything for now is same."
**Date:** 2026-10-26 · **Branch:** `ws-4/tender-agents-docs` (PR #331) · **Prod DB:** doc-collector v13 → **v14 (row 144, active)**.

---

## What was asked / what was done

**Asked.** Replace the org-papers notion of "fit" with **two per-tender email confirmations from internal teams** — technical (supply route / product quantity / other technical aspects fine) and commercial (enough funds to bid) — gating all tender work; and fold MOA/COI/AOA into the collection checklist alongside the uploaded tender documents. Everything downstream unchanged.

**Done.** A v13→v14 instructions swap (complete-block replacements, per the v12 substring-anchor lesson): new JOB D (FIT ledger lines, two request-email templates, reply-matched confirmations, verdict gating Phase 1, declined = loud relay), JOB A step 1 rewritten (ORG TRIO always prepended to the uploaded checklist), JOB C reminder coverage + six-kind email limits updated, PURPOSE reordered. Live-drilled end to end.

---

## Walkthrough

- **PURPOSE (full block):** PHASE 0 = technical & commercial fit **team confirmations**; PHASE 1 = collection (uploaded checklist **plus the org trio**); PHASE 2 EMD; PHASE 3 bid payment. L1-by-comparative note retained.
- **JOB D (full block replace):** D1 gather tender details (tracker → Gmail → ask-never-guess) + team contacts; D2 two request emails on the user's go — `"<tender no> — technical fit confirmation"` ("confirm the supply route, product quantity and other technical aspects… fine and cause no issue") and `"<tender no> — commercial fit confirmation"` ("confirm the organisation has sufficient funds to bid") — each its own thread; ledger `FIT <tender> | tech|comm | from | sent | last-msg | status=OPEN`; D3 reply-matched close (`CONFIRMED <date> | via` / `DECLINED <date> | concern <line>` relayed loudly; user's word closes too); D4 verdict `"TENDER X FIT: YES (tech CONFIRMED <d>, comm CONFIRMED <d>)"` — only YES starts Phase 1; open FIT lines get JOB C reminders.
- **JOB A step 1 (block replace):** checklist = ORG TRIO (MOA, COI, AOA — always) + uploaded items verbatim, deduped; CHK lines numbered accordingly.
- **JOB C:** reminder coverage now "document, FIT confirmation, OR EMD confirmation".
- **HARD LIMITS (paragraph replace):** six kinds — fit confirmation requests (JOB D), document requests (A), EMD confirmations (F), bid payment reminders (G), reminders (C), acknowledgements (B); no-price-duty clause kept.

**Post-check incident (recurring class, documented):** the ok-line compared `orgdocs == 3`, but the replaced JOB D legitimately carried two of the three `pod/org-docs` references — the storage rule now lives (correctly) only in JOB B's exception. Verified directly (`14|active|fit=t|no_orgfit=t|glm-5`); the lesson — regenerate post-check constants per design change — is recorded in AGENTS.md.

---

## Architecture impact

```mermaid
flowchart LR
  D1[JOB D: two request emails<br/>tech + comm] -->|replies| V{FIT verdict}
  V -->|YES| A[JOB A: checklist = ORG trio + uploaded]
  A --> B[JOB B: collect → pod/org-docs + pod/tender-docs/&lt;t&gt;]
  B --> G[JOB G: bid payment window] 
  F[JOB F: EMD — parallel] -.-> B
```

The gate moved from "papers on file" to "humans on email" — org papers became ordinary checklist items with their own storage home. Old `ORG n` ledger lines remain as inert history (append-only memory).

## Pros and cons

**Pros** — matches the org's real go/no-go (term-wise team sign-off) instead of a document check; concern replies surface loudly instead of silently blocking; trio-in-checklist removes a whole concept (no separate org gate to maintain); drill proved template fidelity and the ask-never-guess details hunt.
**Cons** — fit now depends on two humans replying (reminders mitigate); old ORG lines orphaned in memory; one more email kind to police.

## Risks & follow-ups

- FIT contacts are per-tender, user-supplied — no defaults yet; a standing "tech@/fin@" default is a one-line addition if the addresses are stable.
- If a team replies "yes but…" (conditional), the loose-affirmative matcher may ask the user — acceptable; note for first real run.
- Everything downstream (EMD, bid payment, comparative) untouched, as specified.

## Verification

| Check | Result |
|---|---|
| Dry-run invariants | passed (complete-block anchors; one invariant relaxed with justification) |
| Apply + direct DB check | `v14 active, FIT contract in, ORG FIT gone, glm-5, 11 actions` |
| Live drill (msg 320, ~40s) | FIT tech+comm lines persisted via real memory tools; both email templates verbatim incl. subjects and confirmation asks; verdict formats + YES unlock; checklist = trio + 2 uploaded items numbered 1–5; storage split org-docs vs tender-docs; DECLINED-concern → loud relay; hunted tracker→Gmail before deferring details to the user; **no email sent** |
| Trigger / bastion | restored `disabled` / terminated |
