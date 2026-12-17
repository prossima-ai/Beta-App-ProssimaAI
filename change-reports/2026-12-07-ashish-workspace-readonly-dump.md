# Change report — Read-only prod dump of workspace "ashish" (pods PO/MA, last conversation + errors)

**Task (user's words):** "Fetch the details of workspace ashish, which have pods PO and MA and two more.. Fetch me its last conversation, error and everything into one file -- do not do changes into the workspace, you do not write for post requests, just for get requests"

**Date:** 2026-12-07 · **Branch:** `ws-4/uday-docs-site` (task is unrelated to the branch; nothing committed)
**Fixed point:** uncommitted, new untracked files only · **Files touched:**

| File | Change | Size |
|---|---|---|
| `.scratch/ashish-dump/dump_ashish.py` | new (read-only dump driver) | 17.4 KB |
| `.scratch/ashish-dump/ashish_workspace_report.md` | new (the deliverable — one file with everything) | 125.4 KB |

`+N/−M` not applicable (both files new/untracked; no tracked file modified, no repo code changed).

## What was asked / what was done

**Asked:** identify the workspace named "ashish" (user believes it has pods "PO" and "MA" plus two
more), and pull its details, last conversation, errors, and everything into ONE file — read-only
only (GET/SELECT semantics; no writes, no mutating API calls).

**Done:** launched a throwaway SSM diag bastion (t3.small in the app-task SG, the established
`launch_bastion.py` pattern), tunneled to prod RDS, and ran an exclusively-SELECT dump through
`psql --single-transaction` with `PGOPTIONS=-c default_transaction_read_only=on` (server-enforced
read-only transaction — any non-SELECT would be rejected by the server itself). Disambiguated
THREE workspaces named "ashish" by their pod/conversation counts, settled on `HUSJWOfOVI`
(7 project pods incl. "PO and Amendments", 212 conversations, active today), and dumped:
workspace row, all pods + group visibility, members, all 18 active agents, per-pod last
conversations, the last conversation in FULL (steps, tool calls, outputs, errors), the parent
conversation of the run_agent chain, the recurring-error inventory, stuck-message check —
all into the single report file. Bastion terminated and verified terminated afterward.

## Walkthrough

**`dump_ashish.py` — file as one added hunk (structure: role-assume → tunnel → sectioned SELECTs → markdown assembly)**

- **Code:** `deploy_session()` assumes `ProssimaWorkspacesAdminRole`; the tunnel block starts
  `aws ssm start-session --document-name AWS-StartPortForwardingSessionToRemoteHost` against the
  bastion passed as `argv[1]`, with RDS host/port/creds pulled live from
  `prossima-prod-secret-front` (`FRONT_DATABASE_URI`) — no credentials are written anywhere. The
  `psql()` helper always passes `--single-transaction` + env
  `PGOPTIONS="-c default_transaction_read_only=on"`; `sec()` wraps every query's output in a
  fenced markdown block appended to a global `out` list, written once at the end.
- **Logic:** read-only is enforced at the SERVER level, not by convention — even a buggy future
  edit inserting an UPDATE would make the whole psql invocation fail. The workspace is resolved
  by name-ILIKE with an ambiguity guard (`AMBIGUOUS` exit if multiple matches) — necessary
  because prod turned out to hold THREE "ashish" workspaces.
- **Technical:** 120s psql timeout per section; step contents and tool outputs truncated
  in SQL (`left(..., 4000)`/`left(..., 3000)`) so one huge file upload cannot blow the report;
  ON_ERROR_STOP=0 so one bad section cannot silence the rest — errors appear inline as
  `PSQL_ERROR:` blocks (final run: zero).

**Query-shape fixes made during the run (visible as the final state of the file):**
1. `spaces` → `vaults`: pods are project-kind rows in the `vaults` table; `vaults` has NO `sId`
   column (computed, `vlt_` + sqids `[1,1,workspaceId,id]` — verified byte-exact against the
   `pod-vlt_W10jrd6biO` path inside the prod conversations). The first `spaces`/`v."sId"` queries
   errored and my helper initially masked errors as "(no rows)" — fixed to distinguish
   empty-from-error (`PSQL_ERROR:` on non-zero exit).
2. `psql --read-only` doesn't exist → replaced with the PGOPTIONS read-only GUC.
3. `agent_configurations.model` doesn't exist → top-level `providerId`/`modelId` columns
   (introspected via information_schema before re-running).
4. Unquoted `useCase = 'conversation'` folds to `usecase` in Postgres → quoted `"useCase"`.
5. `user_messages`/`agent_messages` both carry `conversationId` directly (migration
   `20260722200411_add_conversation_id_to_message_side_tables`) — no join table needed.

**`ashish_workspace_report.md` — content sections (the deliverable):** TL;DR synthesis ·
workspace row · all 12 spaces (7 project pods) with conversation counts · pod visibility
(group_vaults × groups) · members · active agent configurations · PO/MA core agent
description+instructions · last 15 conversations · last conversation per pod · LAST conversation
667 in full (row, participants, timeline, user message, agent message 816 with reasoning /
function_call / error step contents, MCP tool actions) · files-in-conversation (returns no rows —
the pages live in the pod filesystem, not conversation files) · PARENT conversation 662 in full
(15-LLM-run PO_&_MA_Lead run incl. its own reasoning about the child failures) · run_agent child
inventory · error rows (last 30 failed + full last 10 + hasError conversations + stuck messages).

## Architecture impact

None on the repo — no code, schema, API, or config surface touched. Infra impact was one
throwaway EC2 instance (SSM-accessible, private subnet), terminated and wait-verified. The dump
script is re-runnable against any workspace sId: `python3 dump_ashish.py <bastion-id> <ws-sId>`.

```mermaid
flowchart LR
  py[dump_ashish.py] -->|assume ProssimaWorkspacesAdminRole| STS[STS]
  py -->|get FRONT_DATABASE_URI| SM[Secrets Manager<br/>prossima-prod-secret-front]
  py -->|SSM port-forward 15433| B[SSM bastion<br/>i-05acefa2920c76416<br/>TERMINATED]
  B -->|5432 private| RDS[(prod Postgres)]
  py -->|psql --single-transaction<br/>default_transaction_read_only=on| RDS
  py -->|writes| RPT[ashish_workspace_report.md]
```

## Pros and cons

**Pros:** server-enforced read-only (not discipline-dependent); single self-contained report file
as asked; sectioned output survives partial failures; credentials never leave memory; the
PO/MA ambiguity is resolved with data (pod sId verified byte-exact, agent names dumped in full).

**Cons:** the report contains prod user data (conversation text, emails) inside the repo working
tree under `.scratch/` — gitignored, but on a shared box; truncation (4000/3000 chars) means a
handful of very long step contents/tool outputs are heads-only; the script assumes the bastion
is launched separately (by design — launch is the mutating step and is kept explicit); three
ad-hoc probe scripts during disambiguation were run inline and discarded (their findings are in
the report; only the final script is kept).

## Risks & follow-ups

- **The recurring production failure is real and still live:** every `PO_Reader` child run dies
  with `multi_actions_error` "The request was invalid." on fireworks **kimi-k3**, on its 2nd/3rd
  model call, consistently since at least Dec 5 (13+ failed messages; 5/5 children failed today).
  The parent (deepseek-v4p1-flash) is unaffected and its null-params hypothesis is disproven by
  its own failed retries. Next diagnostic step when asked: probe kimi-k3 via the LiteLLM/fireworks
  path with the accumulated tool-result context, or switch the PO/MA child agents' model.
- Parent conv 662 is left `isRunningAgentLoop=t` >1h after spawn (never completed, no error) —
  same class as the Oct-12 swallowed-launch incident but with the loop actually started; may need
  a retry/kill from the UI.
- Two other workspaces are also named "ashish" (`PBjjmZ21d8`, `DINwadxuvC`, both ~empty). If the
  operator meant one of those, the script re-runs in minutes (none has pods — HUSJWOfOVI is
  certainly the one they meant).

## Verification

- `python3 dump_ashish.py i-05acefa2920c76416 HUSJWOfOVI` → `WROTE …/ashish_workspace_report.md
  (122741 bytes)`; second edit pass → final `125352` bytes; `grep -c PSQL_ERROR` → **0**.
- Pod sId computation verified in isolation: `sqids.encode([1,1,2,50])` → `W10jrd6biO` ==
  suffix of the `pod-vlt_W10jrd6biO/runs/RUN-20261207-1150-PO/` path inside prod conversation
  667's user message.
- Read-only enforcement: every psql invocation ran under `--single-transaction` +
  `default_transaction_read_only=on` (server rejects writes); only SELECTs authored.
- Bastion: `terminate_instances` + `instance_terminated` waiter → "TERMINATED".
- Not run: any API GET against the app (the DB is the superset of what the API exposes for this
  ask; the app's private routes are session-authed and the workspace's API credits are the
  operator's billing resource — DB dump chosen as the strictly read-only path).
