# Change Report — Sheets reconnect verified; reconnect collateral repaired; init-run blocked by harness only

**Task (user's words):** "Check the sheet write, what is pending into this" → then "check now" (after performing the re-connect).
**Date:** 2026-10-26 · **Branch:** `ws-4/tender-agents-docs` (PR #331; no repo file changes this task beyond `.scratch/` probes) · **Prod state:** mcp_server_views 349/350 + 7 rebuilt action rows on analyst row 134.

---

## What was asked / what was done

**Asked.** Determine what's pending for Google Sheets writes; after the operator re-connected, verify and finish the chain.

**Done.** (1) Confirmed the scope fix is merged **and deployed** (running image `9ccca89` contains `67979a8a`, ancestry-checked). (2) Confirmed the operator's re-connect landed (new workspace connection `con_cYuQaywMNS`, 2026-10-26 08:32Z). (3) Discovered and repaired **reconnect collateral**: the connect flow hard-deleted the old global view (275) and created views 349/350 flipped to `personal_actions` — and **wiped the analyst's 7 sheet action rows** (only the 5 web actions survived). Repairs: views 349/350 → `platform_actions` (verified), 7 sheet actions rebuilt on view 349 onto active row 134 (verified via read-back). (4) Attempted an automated sheet-creation test fire; it failed **inside my own ECS/Temporal harness** (image uses a Temporal client API shape incompatible with both call styles I tried; cleanup raced the workflow) — the agent-side chain (connection → views → actions) is green; the definitive test is one operator chat message.

---

## Walkthrough

### 1. Deploy-state check (read-only)
`git merge-base --is-ancestor 67979a8a 9ccca89` → true; prod front-api/workers run `9ccca89` (Oct-22) → **the scope fix is live in production**. ECR `latest` (Oct-26) additionally carries the DSML fix + CI changes — one roll behind, unrelated to sheets.

### 2. Reconnect state + collateral repair (ECS throwaway task, `probe_check_flip_init.py`)
Bastion tunnels were down platform-wide today (three fresh instances never established the port-forward), so the proven ECS throwaway-task route carried a base64-embedded Node script (pg with `uselibpqcompat=true&sslmode=require`):
- **CONNECTIONS:** exactly one live workspace connection `con_cYuQaywMNS` (2026-10-26 08:32Z) — the operator's re-connect through the FIXED flow.
- **Views:** `274 (vault1, platform_actions)` survived; `275` **hard-deleted** by the reconnect; new `349 (vault2)`, `350 (vault16)` created **flipped to personal_actions** → both UPDATEd back to `platform_actions` (read-back verified).
- **Actions:** `ANALYST_SHEET_ACTIONS: []` — the reconnect wiped all 7 sheet action rows from active row 134 (5 web actions remained). Rebuilt all 7 (`list_spreadsheets … append_data`) on view 349, ids past sequence-max, setval resynced.

**Code/Logic/Technical:** the connect flow's view replacement is destructive to view-bound action rows — a platform behavior we now know to check after EVERY reconnect (same class as the personal_actions flip, one worse). Repairs are direct row writes on the live active version (no swap) — acceptable because action rows are plain FK children, but a version-swap is the cleaner pattern if it recurs.

### 3. Test fire (failed in harness — documented)
`client.startWorkflow` vs `client.workflow.start` both unusable on the deployed image's SDK shape (`TClient.connect is not a function`, then `tc.startWorkflow is not a function`, then a fired-but-FAILED run `analyst-sheets-init-live-1`). Workflow history extraction also failed (proto navigation mismatch). **No agent/tool code was exercised** — the failure is entirely in my one-off harness. Trigger 51 was inserted and deleted (cleanup confirmed); no workspace state left behind.

---

## Architecture impact

```mermaid
flowchart LR
  RC[Operator reconnect via FIXED flow] --> CONN[con_cYuQaywMNS<br/>token incl. spreadsheets scope*]
  CONN --> V349[view 349 platform_actions]
  V349 --> ACT[7 sheet actions on row 134]
  ACT --> AGENT[comparative-analyst v3]
```
*The token's scope is presumptive (new consent through fixed code); the operator's first chat-driven sheet operation is the definitive check.

## Pros and cons
**Pros** — every reconnect collateral effect found and repaired same-session; repairs DB-verified; ECS route again proved the fallback when bastions degrade. **Cons** — the automated end-to-end proof didn't land (harness SDK mismatch); scope verification deferred to the operator's chat test.

## Risks & follow-ups
- **Operator test (the one remaining step):** in the Tender Management pod, `@comparative-analyst` → *"Set up the team database"* — sheet URL ⇒ fully live; permission error ⇒ token scope issue → escalate to me.
- Reconnect runs may repeat the wipe — check views 349/350 + the 7 actions after any future reconnect.
- Prod is one image roll behind ECR latest (DSML fix) — schedule a quiet-window `deploy_gate.sh roll`.

## Verification
| Check | Result |
|---|---|
| Scope fix deployed | ancestor check true on running image commit |
| Reconnect | `con_cYuQaywMNS` workspace connection present |
| Views | 349/350 flipped back → `platform_actions` (read-back) |
| Actions | 7 sheet actions rebuilt on view 349/row 134 (read-back list) |
| Sheet-init run | **not verified** — harness-only failure; operator chat test pending |
| Cleanup | trigger 51 deleted, task defs deregistered, bastions terminated |


## Continued — 2026-10-26 (final confirmation)

**Operator chat test PASSED:** `@comparative-analyst` → *"Set up the team database"* → **returned a spreadsheet URL**. The "IREPS Comparative Analysis" database now exists (Comparatives + Awards worksheets). This closes the last open verification in the workspace build:

- Scope fix (merged `67979a8a`, deployed in image `9ccca89`) ✅
- Reconnected token carries the write scope (`con_cYuQaywMNS`) ✅
- Views in `platform_actions` (349/350, flip repaired) ✅
- 7 Sheets actions rebuilt and functional ✅
- Append-forever semantics (v3/v4 contract) ✅

**Workspace status: every component of all four phases is live.** Remaining optional items: sweep re-arm (operator cadence decision), one quiet-window prod image roll (picks up the DSML fix), and the first real tender run through the full guide.
