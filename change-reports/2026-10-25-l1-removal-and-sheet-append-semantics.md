# Change report — L1-by-email removed; Sheets append semantics hardened

- **Task (user's words)**: "the L1 price collection won't be done by emailing person of contact -> remove this step.. L1 price will extracted into comparative analysis... when every time, data is fetched... is the data appended to the previous sheet or new sheet is created every time. Because, the data should be appended every time. Check this thing and then we will start testing."
- **Date**: 2026-10-25
- **Branch**: session uncommitted in the main checkout; shipped on `ws-4/tender-agents-docs` as PR **#331**
- **Files touched**: this report (+87/−0 in the PR) · `AGENTS.md` (v9/v10 + analyst-v3 leg of the consolidated program entry committed with this PR) · `.scratch/doc-collector/`: `make_v9.py` (new, ~438 lines — generator; see Walkthrough §1 for its one live bug), `make_v9.sql` (generated; two applies), `scout_v8_snapshot.json`, `applied_v9.json`, `make_analyst_v3.py`, `make_analyst_v3.sql`, `applied_analyst_v3.json` (all new, untracked)
- **Prod DB**: doc-collector rows 133 (bad, archived) + 135 (v10, active); comparative-analyst row 134 (v3, active); +23 action rows total across applies
- **Totals**: report +90/−0 committed; session artifacts untracked scratch; prod DB 2 bad→good applies + 1 analyst swap

---

## What was asked / what was done

**Asked.** (1) Delete the email-based L1-price step — prices arrive via comparative analysis. (2) Verify, and guarantee in the contract, that every comparative's data is **appended to the same Google Sheet** (never a new sheet per fetch), because the sheet is the accumulating database.

**Done.** doc-collector v8→v10: JOB E (L1 price desk) deleted block-wise, phases renumbered (Phase 2 = EMD only + an explicit "no price-asking duty" clause), reminder coverage and the email-limits enumeration dropped L1. comparative-analyst v2→v3: the DATABASE paragraph now states **APPEND SEMANTICS** verbatim — one spreadsheet forever; new comparatives `append_data` rows; re-analysed tenders `update_cells` in place; never duplicate `(tender_no, vendor)` — plus the L1-source note. Both verified live.

**The append question, answered:** the design was already append-to-one-sheet (find-first, create-once, upsert rows); the risk was ambiguity in wording, now removed by the explicit APPEND SEMANTICS block. No new sheet per fetch — ever.

---

## Walkthrough

### 1. `make_v9.py` — doc-collector instruction surgery

Four hunks on the live v8 text (anchors taken from `make_v8.sql`, not memory):

- **PURPOSE:** `(3) PHASE 2 — JOB E (L1 price) and JOB F (EMD)…` → `PHASE 2 — JOB F (EMD tracking)…` + parenthetical: *L1/bid prices are NOT collected by email; they are recorded from comparative statements by @comparative-analyst.* **Code:** ordering text the model reads first. **Logic:** single source of truth for prices = the comparative sheet. **Technical:** cross-agent handoff by mention-name only — no tool coupling.
- **JOB E block deleted** (`JOB E — L1 PRICE DESK` … `JOB F — EMD TRACKER` spliced out). **Code:** the whole ask-capture-store price loop (request emails, reply capture, `pod/l1-prices.csv` writes, PRC/PRICE ledger lines) no longer exists in the instructions; the splice keeps JOB F's heading intact. **Logic:** the ask's step 1 — prices arrive via comparative analysis, not email. **Technical:** its PRC/PRICE ledger grammar becomes dead vocabulary (ignored, append-only memory keeps old lines harmless); `pod/l1-prices.csv` stays on disk as inert data.
- **JOB C:** reminder coverage `document, L1 price, OR EMD confirmation` → `document OR EMD confirmation`. **Code:** one enumeration string in the reminder rule. **Logic:** reminders may no longer chase price replies — the only chasable gaps after this change are documents and EMD confirmations. **Technical:** prevents the reminder loop from resurrecting the deleted flow by inference.
- **HARD LIMITS:** `exactly six kinds` → `exactly five kinds`, L1 requests removed from the enumeration, closing sentence added: *"You have NO price-asking duty: L1 prices arrive via comparative statements (@comparative-analyst records them), never by email."* **Code:** the safety enumeration and its count, plus a new explicit refusal clause. **Logic:** the never-send-elsewise invariant must survive the flow deletion — a user asking "email them for the L1 price" now hits an in-contract refusal instead of an unmapped request. **Technical:** the count and the enumeration must stay in lockstep; a future edit that changes one but not the other re-opens ambiguity (the class of drift the swap asserts guard against).

**The live bug this task hit (and what it taught):** the generator's INSERT still read `lit(v8)` — the unedited text — while every assert checked the edited `v9`. First apply committed row 133 as "v9" with **v8-identical instructions**; the post-check (`no_jobe=f`) caught it. Fix: insert `lit(v9)`, guard re-aimed at the current v9 row, re-applied as **v10 (row 135)** with all checks green. Both asserts and post-checks are now known-necessary: asserts prove the edit was computed; post-checks prove the edit **landed**.

### 2. `make_analyst_v3.py` — append semantics

One surgical replacement in the live DATABASE paragraph:

> Find-first/create-once (unchanged), then — after that first creation, NEVER create another spreadsheet or worksheet for this purpose.
> **APPEND SEMANTICS (the sheet is a running database):** every NEW comparative ADDS ROWS to the existing "Comparatives" worksheet with `append_data` — new tenders accumulate below older ones; data is never moved to a new sheet. Re-analysing or amending an ALREADY-recorded tender UPDATES its existing rows in place (`update_cells`). NEVER duplicate a `(tender_no, vendor)` row.
> The quoted prices (L1/L2/L3…) you record here are the team's price record: L1 prices are captured from comparative statements, never by email.

**Code:** instruction-level contract on tool choice (`append_data` vs `update_cells`). **Logic:** append-only log + upsert key = (tender_no, vendor) — the accumulation the operator specified. **Technical:** no code changed — the `append_data`/`update_cells` tools already implement row-append/range-write; the contract just binds the model to the right one per case.

### 3. Applied SQL — both agents

Standard version-swap transactions (archive active → insert new version row + carried action rows → setval). Doc-collector: rows 132(v8)→133(bad v9, now archived)→**135(v10, active, 11 actions)**. Analyst: 102(v2)→**134(v3, active, 12 actions)**. Post-checks verbatim: doc-collector `{"active": "1", "no_jobe": "t", "five": "t", "rest": "t", "actions": "11"}`; analyst `{"active": "1", "uvm": "t", "phase": "t", "append": "t", "actions": "12"}`.

---

## Architecture impact

```mermaid
flowchart LR
  U[User drops comparative doc] --> CA[comparative-analyst v3]
  CA -->|append_data rows / update_cells in place| SHEET[(ONE sheet, PLANNED — IREPS Comparative Analysis<br/>does not exist yet: scope-fix deploy + re-connect owed<br/>L1/L2/L3 prices will live here)]
  DC[doc-collector v10] -.->|"no price-asking duty"| CA
  DC --> POD[(pod: tender-docs/ · emd-tracker.csv · doc-compliance.csv)]
```

The price record moves from doc-collector's private loop (PRC/PRICE lines + `pod/l1-prices.csv`) to the analyst's shared sheet — one price source, visible to the team. No schema/API/deploy effects (data-layer change only).

## Pros and cons

**Pros** — single price source of truth (sheet) instead of two; agent now refuses out-of-contract L1 asks explicitly; append contract is unambiguous and tool-bound; bad row 133 caught by post-checks before any user could run it.
**Cons** — `l1-prices.csv` remains as dead pod data until deleted; prices now depend on comparative statements arriving (no proactive price capture until stage 4 runs); sheet writes still blocked at the DEPLOY level — the scope fix itself landed in code on 2026-10-22 (metadata provider one-liner, PR #325; see AGENTS.md) but the front roll + operator re-connect are still owed, so append semantics are verified at contract level, not yet against a live sheet.

## Risks & follow-ups

- **Sheets write path still blocked at deploy level:** the scope fix landed in code 2026-10-22 (root cause = the sheets server metadata declaring provider "gmail"; one-liner + regression test, PR #325 — see AGENTS.md and the RESOLVED section of `SCOPE_FIX_PLAN.md`). Owed: the front-api/front-workers DEPLOY and the operator re-connect (then the sheet's first creation). Until then all sheet writes 403 — the upcoming full platform test will exercise everything *except* sheet persistence.
- Row 133 (bad "v9") stays archived in the version history — cosmetic.
- If a comparative amends prices for a recorded tender, semantics say update-in-place; original quote is overwritten (no price-history rows) — acceptable now, may want history later.
- Full platform test next: real docs, real IREPS fetching (fresh OTP login needed — sessions are short), real mailing.

## Verification

| Check | Method | Result |
|---|---|---|
| v9 dry-run invariants | asserts on edited text | passed (yet see the landed-text gap below) |
| v9 apply #1 | post-checks | **FAILED as designed** — `no_jobe=f` exposed the `lit(v8)` insert bug |
| v10 apply #2 | post-checks | all green (above) |
| analyst v3 apply | post-checks | all green incl. `append=t` |
| Behavioral drill (doc-collector v10) | one-shot trigger fire, conv 222, msg 306, ~40s | **succeeded**: phases listed without L1; *"I do NOT send any email asking for L1 prices… recorded from comparative statements by @comparative-analyst"*; email kinds enumerated, no L1 kind; no email sent |
| Trigger state | restored after drill | `disabled` |
| Bastion | terminated after use | confirmed |

Not run: a live sheet append (blocked until the scope fix is deployed + Sheets re-connected — contract-level verification only) and a real comparative through the analyst (operator's upcoming platform test).
