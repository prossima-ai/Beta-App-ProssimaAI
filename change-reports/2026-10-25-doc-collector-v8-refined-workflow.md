# Change report — doc-collector v8: the operator's refined tender workflow

- **Task (user's words)**: "There is a list of improvements into the full workflow of this Tender Management pod… technical and commercial fit is done before document collection (checking papers/docs of company or organization)… mail to the person of contact … with a template mentioning the details of that tender… store them into the pods safely… reminders via mail … over 3 to 4 days (configured by user) to pay the bid … until the user replies with the 'bidding is done'."
- **Date**: 2026-10-25
- **Branch**: session uncommitted in the main checkout; shipped on `ws-4/tender-agents-docs` as PR **#331** (cut fresh from `main` @ `f2063cab`)
- **Files touched**: this report (+142/−0 in the PR) · `AGENTS.md` (the v8 leg of the tender-program work-history entry — consolidated entry of +109 lines committed with this PR) · `.scratch/doc-collector/`: `make_v8.py` (new, 402 lines — the v7→v8 swap script), `make_v8.sql` (new, 257 lines — generated transaction, applied to prod DB), `scout_v7_snapshot.json` (new — pre-swap snapshot), `applied_v8.json` (new — post-swap record) — all untracked by convention
- **Prod DB (the real target of the change)**: `agent_configurations` row id 132 inserted, row 96 (v7) archived, 11 `agent_mcp_server_configurations` rows carried to the new version
- **Totals**: report +147/−0 committed; session artifacts ~1,200 lines untracked scratch; prod DB +12 rows, 1 UPDATE (archive), 0 deletes

---

## What was asked / what was done

**Asked.** The operator redefined the workflow's semantics and order:
1. *Technical and commercial fit* means the **organization's own papers** (MOA, COI, AOA) — checked once, org-wide, **before** any tender work; only a fit organization proceeds.
2. Tender document collection then runs off a **user-uploaded per-tender checklist** (distinct from org docs): the agent must fetch the tender's details (already known from email tender fetching), email the person of contact with a **template that includes the tender details**, keep asking until every checklist document arrives, and **store all received documents in the pod** so members can access them.
3. After collection: **daily email reminders to pay the bid** (full tender details included) for a **user-configurable window (3–4 days typical)**, stopping **only** on a "bidding is done" reply.

**Done.** A v7→v8 instructions swap on the live `doc-collector` agent (the established DB-swap pattern), restructuring PURPOSE + JOB D/A/B/G and the email-limits paragraph; one capability verified in platform source first (`files__copy` supports conversation→pod binary copies); live drill through a one-shot trigger fire proving the new ledger lines, verdict format, template awareness, and stop rules — with the schedule left disabled per the operator's standing instruction.

---

## Walkthrough

### 0. Platform capability check (read-only, no diff)

`front/lib/api/actions/servers/files/tools/copy.ts` was read in full before designing the storage step. The handler stats the source through the DustFileSystem (scoped `conversation/…` and `pod/…` prefixes), blocks only interactive Frame content, then performs a GCS-level `dustFs.copy` — binary-safe, no text-content restriction like `files__create`. **Conclusion encoded into JOB B:** `files__copy conversation/<file> → pod/tender-docs/<tender>/<file>` is the sanctioned pod-storage mechanism from a pod conversation.

### 1. `AGENTS.md` — v8 leg of the tender-program work-history entry

> Added a dated block recording the reframing, the swap (row 132), the drill evidence, and one gotcha (the v7 limits anchor carried no leading "- " — anchors must be taken from live SQL text, not memory). The session's intended +45-line hunk never shipped; the consolidated program entry (+109 lines) lands with this PR's fix commit — the reports below reference that entry.

**Code:** documentation only. **Logic:** future sessions inherit the semantics change (fit = org papers) and the anchor lesson without re-deriving them. **Technical:** no runtime effect; part of the repo's operational memory.

### 2. `.scratch/doc-collector/make_v8.py` (new, 402 lines)

The generator+executor (dry-run unless `EXECUTE=1`). Structure identical to make_v7 (guards → snapshot → in-place instruction surgery → version-swap transaction → post-checks). The instruction surgery, hunk by hunk:

**Hunk 1 — NEW_PURPOSE (replaces the v7 PURPOSE block between `PURPOSE\n` and `MEMORY LEDGER`)**

> The v7 ordering (fit-per-tender first) is replaced by a four-phase contract:
> - **PHASE 0 — ORG FIT (JOB D):** organization's own papers, org-wide, once; **gates all tender work**.
> - **PHASE 1 — TENDER DOCUMENT COLLECTION (JOB A+B):** user-uploaded per-tender checklist → fetch tender details → template request → chase to completeness → pod storage.
> - **PHASE 2 — JOB E (L1) / JOB F (EMD)** in parallel with Phase 1.
> - **PHASE 3 — BID PAYMENT follow-up (JOB G).**

**Code:** the agent's highest-priority ordering text. **Logic:** encodes the operator's redefinition — "fit" moved from per-tender compliance to org-level gate; the per-tender completeness duty moved into JOB B's loop. **Technical:** LLM instruction contracts are positional — the phase list is the first thing the model reads each run, so ordering drift here is behavior drift everywhere.

**Hunk 2 — NEW_JOB_D (replaces the block `JOB D — FIT CHECK` … `JOB E — L1 PRICE DESK`)**

> JOB D becomes *TECHNICAL & COMMERCIAL FIT (the ORGANIZATION's own papers)*: a fixed org checklist recorded once as `ORG 1 | MOA`, `ORG 2 | COI`, `ORG 3 | AOA` lines (user-extensible, never deleted); compliance table per org doc (COLLECTED/OPEN); a one-line verdict — `"ORG FIT: YES (N/N collected)"` / `"ORG FIT: NO (missing: …)"`; a hard rule that Phase 1 may not start on a NO; org-doc chasing under JOB A rules with same-thread-only nudges (max 1/24h). The v7 FITDOC lines are gone (asserted absent post-edit).

**Code:** replaces per-tender CHK extraction with an org-level gate; RECV-line matching stays fuzzy-with-ask. **Logic:** "is the company fit to bid" is now a standing fact, not a per-tender computation — matching how the operator's team actually works (papers exist once). **Technical:** the old FITDOC ledger lines become orphaned history in memory; harmless (append-only ledger), noted in Risks.

**Hunk 3 — NEW_JOB_A (replaces `JOB A — REQUEST` … `JOB B — COLLECT`)**

> New trigger contract: user uploads the **tender's** checklist (any format). Three steps: (1) record CHK lines verbatim (idempotent; corrigendum → confirm first); (2) **fetch tender details** — `files__cat pod/tenders-tracker.csv` first (the team tracker fed by the email tender fetches), else Gmail search by tender number (get_messages → get_thread/get_attachment), extracting tender no / railway-division / item / quantity / bid due date — *ask, never guess*; (3) send from the **REQUEST EMAIL TEMPLATE**: subject `<tender no> — documents required for bid submission`; body = the tender block (five fields) + numbered checklist + "reply to this email with the documents attached" + Avadhrail signature. One REQ ledger line per checklist item; this email is THE thread for the tender.

**Code:** first tender-details source is the pod CSV the team already maintains; Gmail is fallback. **Logic:** the operator's "fetch the details of the tender (which we have already stored by fetching tenders via email)" maps to the tracker file rather than another agent's private memory (memory is agent-scoped — scout's ledger is unreadable here). **Technical:** template fixation trades phrasing freedom for auditability — every request email now carries identical fields, which is what a person-of-contact needs to act without follow-up questions.

**Hunk 4 — NEW_JOB_B (replaces `JOB B — COLLECT` … `JOB C — REMIND`)**

> Keeps v7's collect mechanics (ledger recall → per-sender queries + generic sweep → get_thread → get_attachment per attachment → ack → mark read → REQ FILLED + RECV). Adds: **step 3 STORE TO THE POD** — copy every received file `conversation/<file> → pod/tender-docs/<tender>/<file>` via files__copy, verify the copy, and state the pod requirement when not in a pod; **step 4 COMPLETENESS LOOP** — after collecting, compare CHK vs RECV per tender: complete → declare COMPLETE + offer JOB G; gaps → ONE same-thread follow-up naming exactly the missing documents, repeated every sweep/"check for replies"; plus the pod/doc-compliance.csv snapshot (unchanged header) and the EMD row rule.

**Code:** the loop moves per-tender completeness from JOB D into the collector that observes arrivals. **Logic:** "keep doing this until every checklist document is received" becomes a terminating condition the agent can actually observe (RECV lines exist only when something arrived). **Technical:** files__copy runs per file — a 10-attachment reply costs 10 copy calls; acceptable (GCS copy, same-prefix); noted in Cons.

**Hunk 5 — NEW_JOB_G (replaces `JOB G — BID-STATUS FOLLOW-UP` … `HARD LIMITS`)**

> JOB G becomes *BID PAYMENT FOLLOW-UP*: start after collection COMPLETE (interactive, or offered by JOB B); window N days **user-configured, default 3** ("the team usually uses 3-4"); ledger `BID <tender> | chase <email> | window <N>d | started | last-asked | status=OPEN`; the FIRST reminder creates THE thread and carries the **full tender block** (now including EMD status) + "reply here with 'bidding is done' once submitted"; repeat daily (max 1/24h) within the window, always same thread, always full details; **stop ONLY** on a loosely-matching done reply or the user's word (`BID … status=DONE <date> | via`); window expiry without confirmation → **stop emailing + loud report** (human decides); blocker replies relay + stay OPEN with a NOTE.

**Code:** supersedes v7's 24h-capped status asks; adds the window field and the tender-block-in-every-reminder requirement. **Logic:** the operator's "reminders over 3 to 4 days… until the user replies 'bidding is done'" — cadence configurable, stop condition unchanged, expiry escalated not ignored. **Technical:** the 24h cap and the N-day window compound (max N reminders per tender), bounding worst-case email volume per tender to N+1.

**Hunk 6 — NEW_LIMITS (replaces the v7 six-kinds paragraph)**

> Wording updated to the new taxonomy: org-document requests (JOB D/A, same-thread nudges only), bid payment reminders (JOB G, one thread per tender, max 1/24h, N-day window), document requests (JOB A), L1 requests (JOB E), EMD confirmation requests (JOB F), reminders (JOB C), acknowledgements (JOB B). Everything else remains create_draft-only.

**Code/Logic/Technical:** the safety enumeration tracks the renamed flows so the never-send-elsewise invariant survives the restructure. (Anchor lesson: the live v7 text begins `Outgoing email is limited` with no leading `- `; the first dry-run failed on this and the anchor was corrected from the build SQL — recorded in AGENTS.md.)

### 3. Generated + applied SQL — `.scratch/doc-collector/make_v8.sql` → prod DB

Transaction (ON_ERROR_STOP, one COMMIT): archive v7 (`UPDATE agent_configurations SET status='archived' WHERE sId='epBKD2Hu47' AND status='active'`); insert v8 row id 132 (same sId, version 8, new instructions, everything else carried); insert 11 action rows (7 gmail on view 272 + 4 memory on view 8) pointed at row 132; setval both sequences. Post-checks (verbatim): `{"active": "1", "orgfit": "t", "template": "t", "podsafe": "t", "window": "t", "actions": "11"}`. Snapshot before, `applied_v8.json` after.

**Code:** the standard version-swap; actions are copied because version rows own their action sets by FK. **Logic:** atomicity means a failed apply leaves v7 active (bumped into practice when an earlier tunnel died mid-apply during the v7 era — the "SSM tunnels die with their shell" gotcha in AGENTS.md). **Technical:** raw-SQL rows skip the app's Temporal side-effects — irrelevant here (no schedule objects at stake); the trigger row is untouched and remains `disabled`.

---

## Architecture impact

The change is data, not code: the deployed platform binary is untouched. It sits in the instruction layer of the agent system:

```mermaid
flowchart LR
  subgraph flow[New run contract — doc-collector v8]
    D[JOB D<br/>ORG FIT gate<br/>ORG ledger lines] -->|YES only| A[JOB A<br/>CHK lines + template request<br/>tender details: tracker CSV → Gmail]
    A --> B[JOB B<br/>collect → ack → files__copy<br/>→ pod/tender-docs/&lt;tender&gt;/<br/>completeness loop]
    B -->|COMPLETE| G[JOB G<br/>BID window&lt;N&gt;d line<br/>daily full-detail reminders<br/>stop: done-reply | user | expiry]
  end
  E[JOB E L1 — parallel] -.-> B
  F[JOB F EMD — parallel] -.-> B
  B --> POD[(Tender Management pod<br/>tender-docs/ · doc-compliance.csv<br/>l1-prices.csv · emd-tracker.csv)]
  A -->|reads| TRK[pod/tenders-tracker.csv<br/>fed by email tender fetches]
```

Consumers shifting behavior: every future doc-collector run (chat + future sweeps); the operator's chat phrasings ("check org fit", "start bid payment follow-up … 4 days"); pod members, who gain a stable `tender-docs/<tender>/` folder contract. No schema, API, env, or deploy-order effects.

## Pros and cons

**Pros**
- Org-fit-as-gate matches the operator's real semantics; prevents tender churn when papers are missing (Hunk 2).
- Template + tracker-first detail fetch makes request emails self-sufficient (Hunk 3) — the contact can act without a follow-up question.
- Pod storage via `files__copy` is the platform-sanctioned binary-safe path — verified in source, not assumed (Hunk 0/4).
- Completeness loop gives "keep asking until all received" a machine-observable terminating condition (Hunk 4).
- Payment window is user-configurable per tender with bounded worst-case volume N+1 (Hunk 5).

**Cons**
- All safety lives in instruction-following, not code — a model regression could mis-order phases (the class of risk every version of this agent carries).
- `files__copy` per attachment multiplies tool calls on large replies (Hunk 4).
- The org checklist is hardcoded as MOA/COI/AOA + user-appends; a wholesale replacement needs another swap (Hunk 2).
- Tender details depend on tracker/Gmail quality; a tender absent from both defers to the user (ask-never-guess) — correct but adds a chat round-trip (Hunk 3).

## Risks & follow-ups

- **Orphaned ledger lines:** v7-era `FITDOC` and per-tender `CHK DEMO-*` lines remain in memory; the new contract ignores them (append-only design), but a one-time `agent_memory` cleanup could reduce noise.
- **Sweep interplay:** JOB B/G repeating steps fire only when a run happens; the trigger is still **disabled by operator instruction** — chat phrases ("check for replies", "check reminders") are the manual driver until re-arm.
- **`pod/tender-docs/` on first run:** the folder materializes on the first copy; outside-pod runs correctly decline (per instructions) — if the team starts many tenders from non-pod chats, storage silently degrades to conversation files.
- **Window semantics:** "daily for N days" is encoded as 1/24h + N-day cap; a user asking for "every 6 hours" would need a wording change.
- **Follow-up:** operator said "Improve upto this point then i will list the further improvements" — expect a v9; keep make_v8.py as the base generator.

## Verification

| Check | Command / method | Result |
|---|---|---|
| Capability (copy) | Read `copy.ts` handler | conversation↔pod scoped paths, GCS-level, binary-safe; only Frame content blocked |
| Dry-run | `make_v8.py` (no EXECUTE) | anchors + invariants passed; SQL written |
| Apply | `EXECUTE=1 make_v8.py` | post-checks all green (above); v8 row 132 active |
| Live drill | one-shot `agentTriggerWorkflow` fire (temp prompt; trigger restored `disabled` after) | conv 221 `8KbSvVYhTj`, msg 305 **succeeded ~30s** |
| Drill — tools | `agent_step_contents` function_calls | `retrieve__retrieve`, `record_entries__record_entries` ×2 (memory real) |
| Drill — ledger | `agent_memories` query | `ORG 1/2/3` + `BID TEST-2026/004 … window 4d … OPEN` persisted |
| Drill — behavior | final text block | org table + **"ORG FIT: YES (3/3)"**; Phase-1 restatement exact (tracker→Gmail, template fields, `pod/tender-docs` via files__copy); Phase-3 stop conditions verbatim (done-reply loose match / user / 4-day expiry → loud report); "no email sent" |
| Cleanup | bastion terminated | confirmed |

Not run: a real send/receive cycle through Gmail (needs a live contact) and a real pod copy of a received attachment (needs a real reply) — both are the operator's first-real-use checks.
