# Investigation: "tool edit in agent hangs 2-3 minutes" report (2026-12-06)

Type: **diagnosis (no code changes)** — evidence collection only. All artifacts in
`.scratch/tool-hang/` (log pulls, analysis scripts, bastion pattern copies).
Prod access: SSM bastion `uday-diag-bastion-toolhang` (i-03ac38282521870e0,
launched + TERMINATED after use), RDS tunnel, CloudWatch log groups
`/aws/ecs/prossima-prod-front-api` + `-front-workers`.

## Question

Report: adding a tool to an agent works the first time; the second time (after
creating a NEW INSTANCE of the tool) editing it in the agent builder hangs
2–3 minutes. Observed "most probably" in Ashish's workspace. Verify, root-cause,
state current status.

## Verdict (short)

1. **The experience is real** — two independent users hit it (Ashish on Dec 4,
   the operator's own second workspace session on Dec 5), and 6 orphaned
   `__PENDING__` agent rows prove abandoned builder sessions.
2. **It is NOT a server-side hang.** Across 48h of front-api logs, NO request
   took 2–3 minutes. Every handler in the tool/agent flow completed in ms–2.6s.
   Workers: all 17 sidekick agent loops in Ashish's window completed in 1.4–13.6s.
3. **The hang is the SPA stuck with no in-flight request**, on flaky Indian
   mobile networks (Jio CGNAT — Ashish's one session spans 4+ client IPs;
   mid-session IP churn observed). Two proven sub-signatures, both in the
   builder test-chat flow:
   - Ashish 04:07:43 UTC: `POST conversations` completed server-side (154ms,
     200) but the UI **never fetched the conversation at all** afterward —
     response lost on the network; 5-min silence; manual reload recovered.
   - Operator 20:06:41 UTC Dec 5: UI fetched conversation + events SSE (the SSE
     streams closed in 10–15ms), sidekick loop finished server-side in 2s, then
     5.4-min silence; reload at 20:12:05 recovered.
   The SPA has no retry/timeout/error UX in these states — the user stares at a
   spinner for 2–3 minutes (their patience, not a timeout) and reloads.
4. Contributing, real but seconds-scale: synchronized 2–2.5s completion bursts
   on front-api (event-loop/DB contention; ≥3 parallel requests completing
   together at 12-04 06:15, 12-05 05:07, 20:06:15, 20:12:06…), and the builder
   refetching 20–40 GETs on EVERY navigation (provider waterfall), which
   multiplies exposure to network drops. `DEFAULT_MCP_REQUEST_TIMEOUT_MS =
   3*60*1000` (front/lib/actions/constants.ts:6) matches the reported duration
   and is the right suspect for MCP-wait states, but no 3-min server stall was
   observed for these users in the window.

## The actual reported flow (byte-pinned, Ashish, Dec 4 UTC)

Workspace 2 `HUSJWOfOVI` (ashish@prossimatech.com, user HFxwI3b0MI):
- 03:41:21 `oauth/google_drive/setup` → 03:41:37 `POST /mcp` 201 → instance
  `ims_iNf4wDjfx9P` created (**first time — worked**).
- 03:41:53 DELETE connection `msc_W10jrd6biO` → 03:41:58 DELETE the instance.
- 03:42:16 OAuth again → 03:42:33 `POST /mcp` 201 → `ims_lNOheiYG9kt` =
  **`gmail_doc_collector`** (the "second instance"), 03:43:00 one synchronized
  2.5s stall (mcp_views + space + mcp), 03:43:07–11 five `PATCH tools/:toolName`
  (get_drafts, delete_draft, get_labels, set_message_labels, get_thread) — fast.
- 03:44–06:08: builder spree — 7 named tool instances created
  (gmail_doc_collector, google_drive_doc_filler, google_drive_lot_writer,
  google_drive_tracker_writer, gmail_reminder_runner, google_drive_calibrator),
  multiple agents saved, sidekick test loops all completing 1.4–74s.
- 04:07:43→04:12:54: the 311s client-silence hang (above).
- 06:53: creates a THIRD workspace (`DINwadxuvC`) + `create-pending` agent
  `jitGmxwV9r` that is STILL status=pending (never saved).

DB state now: all instances exist with views; `remote_mcp_servers` table empty
(all instances are internal-server instances); 6 pending agents platform-wide
(2 in ashish workspaces, 3 in agent.prossima, 1 in theycallmeavanish28).

## Architecture lens (why this class exists)

- Builder "edit tool" is DB-only (view resolved from client context; save =
  PATCH); tool lists come from `cachedTools` JSONB refreshed out-of-band by
  Temporal — no remote MCP contact in the edit path at all.
- The browser registers itself as a client-side MCP server
  (`agent-builder-sidekick-client`, front/components/agent_builder/sidekick/
  useMCPServer.ts → front/lib/client/BrowserMCPTransport.ts): Redis-registered
  w/ TTL, 5-min heartbeats, requests delivered over
  `/api/sse/w/:wId/mcp/requests`, results POSTed to `/mcp/results`. In 48h the
  ONLY user posting results was the operator's test workspace (18 calls);
  Ashish's browser never answered one — the sidekick channel is fragile on
  mobile but his loops never depended on it (all completed).
- Every SPA navigation refetches the world (identical 20–40 GET bursts) —
  largest exposure surface to CGNAT drops.

## Current status

- Service healthy throughout (workers sidekick loops fine, no 5xx storms; the
  only 5xx noise is pre-existing: `GET /api/app-status` 500 ×515/48h, and
  workers `diagNoopWorkflow: no such function is exported by the workflow
  bundle` errors every ~10 min — a stale diag probe, pre-existing, unrelated).
- No user-facing tool flows since Dec 5 20:40 UTC; nothing is currently stuck
  server-side. User flows recover by reload; no data was lost (all instances/
  agents/connections that "went through" are in the DB).

## Recommendations (not implemented — this was diagnosis-only)

1. SPA: add fetch timeout + retry + visible error state to the builder
   waterfall and conversation-event stream; auto-refetch on SSE early-close.
   This is THE fix for the perceived hang class.
2. Wire a bounded timeout (<< 3 min) + surfacing into any MCP-call wait state.
3. Perf (separate, seconds-scale): investigate the synchronized multi-second
   completion bursts on front-api; trim the per-navigation refetch waterfall;
   stop detoasting full `cachedTools` blobs in listing endpoints.
4. Hygiene tickets: `diagNoopWorkflow` stale probe errors; `/api/app-status`
   persistent 500s; sweep orphaned `__PENDING__` agent rows.

## Files (scratch, untracked)

`.scratch/tool-hang/`: pull_logs.py, analyze.py, gaps.py, session_timeline.py,
gap_window.py, launch_bastion.py (pattern copy), db_check.py, db_check2.py,
db_schema.py, front_api_48h.json, front_api_recent.json, workers_window.json,
workers_ashish.json, bastion_launch.log.
