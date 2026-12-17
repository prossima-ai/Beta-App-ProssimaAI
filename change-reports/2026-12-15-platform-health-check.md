# Change report — platform health check (sandbox, Temporal, agents, tool calls, vision)

| | |
|---|---|
| **Task** | "Go ahead and do some checks, is everything, sandbox, temporal, agent, tool calls and other things work fine?? Are they going healthy…" and, of the pasted `files__cat` "returned signed URLs instead of vision blocks" failure: "we tried to solve these, are these solved and good…" |
| **Date** | 2026-12-15, 15:10–16:40 IST (09:40–11:05 UTC) |
| **Branch** | `ws-4/uday-docs-site` (docs branch; all code reading done against `origin/main` = the deployed build `69e080f`) |
| **Range** | **Uncommitted; no tracked product file changed.** Fixed point: HEAD `f89b304094`. One tracked file touched: `AGENTS.md` **+108 lines** appended (it already carried 80 uncommitted lines from earlier sessions — not mine). New untracked: `.scratch/health-1215/` — 6 scripts (**+823 lines**), 12 query files, 14 output logs — and this report. |
| **Scripts** | `ecs_overview.py` (93) · `log_scan.py` (109) · `lq.py` (46) · `run.py` (140) · `probe.ts` (398) · `probe_sql.ts` (37) |
| **Live footprint** | Read-only on the product. ~17 one-off `front-api:39` tasks (all stopped), CloudWatch Logs Insights queries, `curl`. **Nothing deployed, restarted, written to, or approved.** One exception, deliberate: the sandbox test woke one real sandbox (row 40) through the real tool path. |

---

## 1. What was asked / what was done

**Asked.** A health sweep of the platform — sandbox, Temporal, agents, tool calls, and anything else — plus a straight answer on whether the vision failure of Dec 12/13 is actually fixed.

**Done.** Every layer was checked live rather than taken from the notes, each through the path it really runs on: public edge and sign-in; the ECS fleet against ECR; alarms; sandbox configuration, then a real sandbox through `runSandboxBashTool`; Temporal's namespace, queues, schedules and outcomes; agent runs in the database; seven days of tool calls; seven days of provider errors; and a full CloudWatch error sweep across every service.

### The answer

**Yes — everything you listed is healthy, and the vision failure is fixed.** It is proven on your own work, not a synthetic probe: `MA_Reader`, the agent whose failure you pasted, ran twice today and **read both page images visually both times** and succeeded.

| Area | State | Key evidence |
|---|---|---|
| Edge + sign-in | ✅ | `healthz`/`ready`/`startup` 200 on commit `69e080f`; token exchange returns `invalid_grant` (the healthy answer), not `invalid_client` |
| ECS fleet | ✅ | 12 services, running = desired, one completed deployment each; front-api:39 / front-workers:64 run the exact ECR `latest` digests of the vision-fix build |
| Alarms | ✅ | 40 OK / 0 in ALARM (checked three times) |
| **Vision (`files__cat`)** | ✅ **fixed** | Messages 890 (09:49 UTC) and 902 (10:31 UTC): `model-vision-image` items returned, "Both pages read and verified", `succeeded` in 25 s, no OCR fallback |
| Sandbox — config | ✅ | JWT secret, E2B key, egress allowlist all present on the live task definitions |
| Sandbox — live | ✅ | Woke in 1 s, mounts remounted, egress healthy in 7 s; API reachable (200) and `example.com` denied by the allowlist — from inside the sandbox |
| Temporal | ✅ | 482 completed / 0 failed in 24 h; 15 queues, every one with a live poller; 9 schedules firing; custom search attributes present and queryable |
| Agents | ✅ | Last 2 h: 22 succeeded, 1 failed (provider error, below), 1 cancelled by a user. No failed message in the preceding 3 days |
| Tool calls | ✅ | 7 days: `files__cat` 106 ok, `sandbox__bash` 30 ok, Sheets writes 31 ok. Tool errors are wrong agent inputs, not tool faults |
| Core backends | ✅ | database / Qdrant / Redis 2882 of 2882 probes OK; Elasticsearch 2844 OK, 38 timeouts (1.3%) |

**Four real defects turned up — none covered by an alarm, none fixed here:**

1. **A background worker in `core` has been dead for 14 days**, logging an error every second since Dec 1 13:45 UTC. No impact today (the feature is unused), but it will fail silently the moment anyone uses it.
2. **Conversation title suggestions fail 100% of the time** — 84 failures in 7 days — because of one hardcoded model pick that bypasses an earlier fix.
3. **In-app notifications have never been provisioned** — every Novu trigger fails with `workflow_not_found`. *(Corrected Dec 16: first written as "the approval notification is dropped, which is why runs park". It is not a fault in the approval path — see "Continued — 2026-12-16", §3.)*
4. **One agent run failed today on a provider hiccup the platform refuses to retry**, and shows a generic message that hides the cause.

**And one correction to the standing notes:** the "103 (now 109) stuck messages" are not stuck. 108 are parked waiting for a human, by design; one is a live run. None was ever left unlaunched.

---

## 2. Walkthrough

Everything here is diagnostic tooling. No product code changed. Each file is explained because the next person re-running this check will use them.

### `AGENTS.md` — one appended entry (+108)

**Code:** a new work-history section at the end of the file, in the file's existing format: headline verdict, what was healthy, the vision proof, corrections to earlier notes, the five findings, probe gotchas, and what is owed.
**Logic:** this file is the project's memory and is loaded into every later session. The three things a later session most needs — "`created` is not stuck", "Temporal reports search attributes as aliases", and the ECS override cap — are exactly the kind of fact that gets re-derived expensively.
**Technical:** appended after line 4704; additive only. Left **uncommitted** — this branch is a docs branch and the file already holds other sessions' uncommitted entries.

### `.scratch/health-1215/ecs_overview.py` (new, 93)

**Code:** lists every service in `prossima-prod-ecs` (in chunks of ten — `describe-services` caps at ten), the revision each **running task** uses, and for four families compares the image digest the task actually pulled (`containers[].imageDigest`) against the repo's `:latest` digest in ECR.
**Logic:** "is the deployed build what we think it is" is answered by digest, not by revision number or tag — a re-registration re-resolves `:latest`, so only the pulled digest is truth.
**Technical:** `repo_of` splits `registry/namespace/repo:tag` on the **first** colon after the registry. The first version split at the last slash and broke on `uday/egress-proxy`; fixed. One known false flag is left in on purpose: Temporal's image is on Docker Hub (`server:1.25.2`), so its ECR lookup fails — read past it.

### `.scratch/health-1215/run.py` (new, 140)

**Code:** runs a TypeScript probe inside a **one-off task** built from the registered `front-api:39` definition. It gzip+base64-encodes the script and its arguments into the container `command`, uses the front-api service's own network configuration, tails the task's awslogs stream, masks token-shaped strings, and writes the masked output to a file.
**Logic:** this is the established harness pattern (`.scratch/sbx-diag/run_harness.py`) — no bastion, no new task definition, no IAM; the probe sees exactly the production environment, so every dependency it reaches is the real one.
**Technical:** two guards — the arguments must parse as JSON, and `sql` mode refuses anything that is not a single `SELECT`. Log lines are de-duplicated on `(timestamp, message)` because this CLI's `get-log-events` returns no event id. **ECS caps the whole container override at 8192 characters**, discovered when a query batch was refused ("Container overrides length must be at most 8192"); hence the compressed payload and the tiny SQL probe below.

### `.scratch/health-1215/probe.ts` (new, 398)

Four modes, each reading through the app's own modules:

- **`temporal`** — **Code:** `describeNamespace`, counts per status, running and unsuccessfully-closed workflows, pollers per task queue, schedules. **Logic:** these are the five things that were each individually broken in past incidents (Oct 12 lost the search attributes; Dec 6 had no worker polling). **Technical:** uses `client.connection.workflowService` (there is no `.service` in SDK 1.15 — first run failed on that); `describeTaskQueue` needs `versions: [{ version: "default", type }]`; visibility rows are flat (`workflowId`, `status` is an enum object, timestamps are `Date`).
- **`conv`** — **Code:** for given conversation ids, every workflow and how it closed (close-failure events from history), plus three control queries. **Logic:** distinguishes "parked waiting for a human" from "never launched" — the question the "stuck messages" note had wrong. **Technical:** the query must use the app's spelling `conversationId` (lower-case c, as in `agent_loop/terminate.ts`); `ConversationId` returns `INVALID_ARGUMENT`.
- **`sql`** — **Code:** runs read-only statements against the front database. **Logic:** classification queries over `agent_messages`, `agent_mcp_actions`, `agent_mcp_action_output_items`.
- **`redis`** — **Code:** `HLEN`/`HKEYS` on the `TABLE_UPSERT` hash through the app's `runOnRedis`. **Logic:** answers "is anything stranded behind the dead core worker". **Technical:** the app's client exposes `hLen`/`hKeys`, not `hlen`; `ioredis` itself is not resolvable from `/tmp`.

### `.scratch/health-1215/probe_sql.ts` (new, 37)

**Code:** a SQL-only variant of the probe — imports only `frontSequelize`.
**Logic:** the full probe plus a query batch exceeded the 8192-character override cap; SQL runs do not need the Temporal imports.
**Technical:** same single-`SELECT` guard; `run.py` selects it automatically for `sql` mode.

### `.scratch/health-1215/log_scan.py` (new, 109)

**Code:** a CloudWatch Logs Insights sweep: per log group, volume, level counts, top error messages, errors per hour; `--window` runs one targeted look.
**Logic:** the fleet's alarms are green by design; only the logs show a worker that is failing silently.
**Technical:** goes through the AWS CLI. This box has no `boto3`, and the distro awscli's vendored `botocore` is too old to assume the deploy role ("ARN is invalid") — both failures hit before the CLI path was chosen. The `errors per hour` line is broken (`sort bin(1h)` is a parse error) and was not needed; per-day counts were run through `lq.py` instead.

### `.scratch/health-1215/lq.py` (new, 46)

**Code:** runs one Logs Insights query between two timestamps and prints its rows with the number of records scanned.
**Logic:** every specific finding below ("when did this start", "who calls this") came from one targeted query through this file.

### Query and output files (untracked)

`sql*.json`, `conv1.json` are the exact read-only statements; `out_*.{log,txt}` are their masked results and the probe transcripts. **They contain business content from the workspace** (MA numbers, PO values, spreadsheet ids) — they must stay untracked and local.

---

## 3. Architecture impact

No product architecture changed. What changed is what is *known* about it.

**How the checks reached each layer** — every arrow is a real path that exists:

```mermaid
flowchart LR
    curl[curl from this machine] -->|GET healthz, POST workos authenticate| edge[ALB api.prossimatech.com]
    cli[AWS CLI prossima-tf] --> ecs[ECS describe-services / describe-tasks]
    cli --> ecr[ECR describe-images]
    cli --> cw[CloudWatch alarms + Logs Insights]
    cli -->|run-task one-off| task[one-off front-api:39 task]
    task -->|frontSequelize| db[(front database on app RDS)]
    task -->|workflowService gRPC 7233| temporal[Temporal server :15]
    task -->|runOnRedis| redis[(main Redis)]
    task -->|runSandboxBashTool| e2b[E2B sandbox]
    e2b -->|egress proxy| edge
    edge --> fa[front-api:39]
```

**The one defect with a causal chain worth drawing** — core's dead worker:

```mermaid
sequenceDiagram
    participant Ops as ElastiCache resize (Dec 1 13:33 UTC)
    participant R as prossima-prod-redis node
    participant W as TableUpsertsBackgroundWorker
    participant L as main_loop
    Note over W: holds one redis_conn, opened at task start 10:06 UTC
    Ops->>R: change cache node type
    R-->>W: connection closed
    L->>W: loop_iteration() every 1 s
    W-->>L: Err Broken pipe (os error 32)
    L->>L: log error, sleep 1 s, repeat (no reconnect)
    Note over W,L: still repeating at 11:00 UTC Dec 15: 86,288 lines/day
```

**Who is affected by what this session did:** the one-off tasks consumed brief Fargate capacity and have all stopped (cluster back to its 11 service tasks). The sandbox test updated `lastActivityAt` / `lastRuntimeRefreshAt` on sandbox row 40 and woke it for about a minute; it sleeps again on its own. No conversation, message, or action row was written.

---

## 4. Pros and cons

**Pros**

- **Every "healthy" is a live observation** (digests pulled by running tasks, pollers with last-poll age, a command executed in a real sandbox with its network answer), so the verdict does not depend on notes that were two days old.
- **The vision fix is proven by real runs** — stronger than the synthetic TEST F probe, which was therefore not run.
- **Three standing notes were corrected** with evidence ("stuck messages", "gpt-5.1 caller unknown", "search attributes present" — the first probe run mis-read them as missing, which would have been a false alarm).
- The probe files are reusable and small; the gotchas are recorded in `AGENTS.md`.

**Cons**

- **A dead worker in core was found and left dead** — fixing it means restarting a production service and changing Rust code, which a health check should not do unasked. It is the top item below.
- **The checks touched production more than "read-only" suggests:** ~17 tasks ran in the cluster and one real sandbox was woken. Each was bounded and has stopped, but a busier cluster would have felt it.
- **The raw outputs hold business data** (document numbers, values, spreadsheet ids). They are untracked, but they exist on this machine.
- **The SQL guard is a regular expression**, not a read-only database role — it refuses anything not starting with `SELECT`/`WITH`, which is adequate here and not a security boundary.
- **One finding is only half-explained:** the four `500 "Failed to retry blocked actions"` responses are observed, but the route swallows the inner error, so the cause is not pinned.
- **`log_scan.py`'s per-hour line is broken** and left broken (unused; per-day counts were taken separately).

---

## 5. Risks & follow-ups

Ordered by what would hurt first. Nothing here was changed.

### R1 — `core`'s table-upsert worker has been dead for 14 days (fix owed)

- **What:** `TableUpsertsBackgroundWorker: Error in loop: Broken pipe (os error 32)`, once per second since **2026-12-01 13:45:44 UTC** — 86,288 lines a day, about 1.2 million so far.
- **Why:** ElastiCache "Applying modification to cache node type" ran 13:33–13:48 UTC that day and replaced the Redis node. The worker holds **one** Redis connection in a fixed field; `main_loop` logs the error, sleeps a second, and never reconnects. An earlier fix made *construction* retry, not a connection that dies mid-life. Core itself has been the same healthy task since 10:06 UTC that day.
- **Impact today: none.** No table upsert has been processed since at least Nov 20, **no upsert-table activity ran on the front side in 14 days** (its 120 matching log lines are all the upsert worker's own lifecycle lines — state changes, startup notices, shutdowns), and the `TABLE_UPSERT` hash is empty (`hlen=0`).
- **Why it still matters:** the first agent that writes rows to a table through this path will have the work accepted and never merged, with nothing but a green dashboard to show for it.
- **Fix:** (a) restart the core service — a new task gets a fresh connection, which holds until the next Redis event; (b) reconnect on error in `core/src/databases/table_upserts_background_worker.rs`; (c) an alarm on core's ERROR rate. The Dec 1 resize should also be a reminder: any Redis change needs a core restart until (b) lands.

### R2 — Conversation titles fail every time (small code fix)

`front/lib/api/assistant/conversation/title.ts:270` — `getFastModelConfig` returns `GPT_5_1_MODEL_CONFIG` whenever `openai` is in the workspace's provider whitelist, before ever reaching `getSmallWhitelistedModel`. The Oct-13 reorder made that function servable-first, but this caller never gets there, and no OpenAI key is configured. Result: **84 failures in 7 days, all `conversation_title_suggestion`** (front-api's 5 not broken down), non-fatal by design, and every scheduled-run conversation has a NULL title unless an agent sets one. Fix: lead with the servable list, the same pattern as the Oct-13 change.

### R3 — In-app notifications (Novu) were never provisioned — every trigger fails

> **Corrected Dec 16.** This section first said the dropped notification was *why* scheduled runs park. That was wrong twice over: `workflow_not_found` is Novu's per-event error, not a Temporal one, and the notification is an optional in-app nudge — the pending approval is visible in the conversation without it. The cause is in "Continued — 2026-12-16", §3.

`Failed to trigger manual action required notification: workflow_not_found` fires the moment a run parks — Dec 14 12:01:38 UTC (a run waiting on a question) and Dec 15 03:40:41 UTC (a run waiting to send an email). Over 14 days **every** Novu notification that reported an error failed the same way, across four workflows (104 in total). Separately, of the **109** messages still at `created`: **108 are parked on a blocked action** (`send_mail` approval ×7, Gmail login ×4, a question for the user ×2, a Sheets write ×1, a child agent ×1, others older), one is a live run, and **zero** were never launched. Their workflows closed cleanly (62 and 188 events). The parked runs are the designed waiting state; they wait because nobody approves them, and approvals work when a person is present (today's PO/MA runs resumed on each approval).

### R4 — A retryable provider error is treated as fatal (small code fix)

`Intake_Writer` (message 893) failed at 10:21:17 UTC on `minimax-m3p1-flash`: *"Grammar verification failed while checking a generated token against the grammar. The request was stopped; please retry…"*. Fireworks says retry; the platform did not. The error arrives with no HTTP status, so `streamErrorToErrorEvent` (`sdk/openai_completions/converters/output/utils.ts`) falls to its default branch → `unknown_error` → `isRetryable: false` → the user sees "An unexpected error occurred". **It has happened once in 7 days.** Fix: map this error to a retryable type with one retry, and surface the provider text.

### R5 — Minor, recorded

- **Four `500 "Failed to retry blocked actions."`** on `…/retry?blocked_only=true` during approvals today (09:53, 09:54, 10:35 UTC ×2). The route turns any inner failure into a generic 500 and logs nothing; the runs resumed each time. A UI wart with no diagnosability.
- **`githubProcessIndexFileActivity` retry loop** in connectors-workers: 10,444 failures in 24 h, one workflow (`…code-sync-stateless-1302787951`, attempt 83). Known, still running.
- **`/api/app-status` returns 500** 131 times a day (ticket #533, `STATUS_PAGE_API_TOKEN` unset), polled by the app.
- **Google Docs API is disabled** on project `1008992785046` (Sheets is on): `update_document` / `get_document_structure` failed Dec 9 with that exact message. Enable it if agents should edit Google Docs.
- **Three sandbox rows say `sleeping` but E2B no longer has them** (38, 39, 40). Benign: the `sleeping` branch of `ensureActive` falls through to recreation on next use. Only `pending_approval` hard-fails, and no row is in that state.
- **12 stale action rows** (`running` since Sep–Dec 9, `ready_allowed_implicitly` since Oct).
- **Elasticsearch readiness:** 38 timeouts at 2 s out of 2,882 probes in 24 h. Watch, not act.
- **Standing, unchanged:** `main` lags live on several out-of-band fixes — a full apply from `main` would strip the sandbox secret and allowlist. Targeted applies only, as already recorded.

### Not checked

A real browser sign-in (only the redirect and token exchange were probed); the web-session relay and Tika; connectors' internal workflows beyond the log scan; any Terraform plan.

---

## 6. Verification

Every row was run. Failed attempts on my own tooling are listed, not smoothed over.

| # | Check | Result |
|---|---|---|
| 1 | `GET /api/healthz`, `/ready`, `/startup` | 200 · 200 `commitHash 69e080f` · 200 `redis ok 1.4 ms, database ok 18.8 ms` |
| 2 | `GET /api/app-status` | **500** `STATUS_PAGE_API_TOKEN is required but not set` (known, #533) |
| 3 | App SPA, `GET /api/workos/login` | 200 · 307 to AuthKit (`client_01M0MJYV1K0W9EZA3RZ6R32DH4`) |
| 4 | `POST /api/workos/authenticate` (bogus code) | 400 `invalid_grant` "code expired or is invalid" — the client is accepted |
| 5 | ECS services | 12 listed; all running = desired; `PRIMARY/COMPLETED`, one deployment each (connectors:16, connectors-workers:13, core:10, datadog-agent 0/0, egress-proxy:5, front-api:39, front-workers:64, litellm:7, oauth:12, temporal:15, tika:6, web-session:4) |
| 6 | Running digest vs ECR `latest` | front-api `a1096308` = · front-workers `553efc74` = · egress-proxy `624a293b` = (ECR tags `69e080f`, pushed Dec 13 17:24 IST) |
| 7 | Alarms | `{'OK': 40}` — three times |
| 8 | Sandbox env on live definitions | `UDAY_SANDBOX_JWT_SECRET`, `E2B_API_KEY`, `EGRESS_PROXY_JWT_SECRET` present; `EGRESS_PROXY_ALLOWED_DOMAINS=api.prossimatech.com` on egress-proxy:5; `DISABLE_SANDBOX_TOOLS` unset |
| 9 | E2B API | key valid; `/templates` 200, 5 templates; 0 live sandboxes at 09:43 UTC |
| 10 | **Sandbox live** (real `runSandboxBashTool`, 10:27 UTC) | woke `isoab8pjmg3cm7v8asmmo` in 1 s · two S3 mounts restaged · `egress.restart_after_wake` → healthy in 7 s · tool OK in 16.7 s · Python 3.14.7 · **API `HTTP 200` in 1.11 s** · **`example.com` denied** (`blocked by egress allowlist`) |
| 11 | Temporal namespace | `REGISTERED`; `customSearchAttributeAliases {KeywordList01: conversationId, KeywordList02: workspaceId}`; retention 259,200 s |
| 12 | Temporal counts (10:02 UTC) | Running 10 · **Completed 482** in 24 h · Failed / TimedOut / Canceled / Terminated / ContinuedAsNew **0** |
| 13 | Temporal pollers | 15 queues × (workflow, activity): 1 poller each, last poll ≤ 55 s; **0 queues without pollers** |
| 14 | Temporal schedules | 9, each with 5 recent actions and a sane next fire time |
| 15 | Temporal custom-attribute query | `conversationId = …` → 4; `ConversationId` → `INVALID_ARGUMENT`; 109 workflows closed in the last hour carry `workspaceId` |
| 16 | Temporal logs, 24 h | 6 errors = 2 shutdown transients (Dec 14 12:54:59, 21:12:56 UTC, "context canceled"); none since |
| 17 | Agent messages, `created` | 109 total: 108 parked on a blocked action, 1 live, **0** with no steps or actions |
| 18 | Agent messages, last 2 h (11:01 UTC) | 22 succeeded · 1 failed · 1 cancelled (user) |
| 19 | **Vision, run 1** — message 890, 09:49:25–50 UTC | 4 `files__cat`; items 3796, 3797 `model-vision-image` `image/jpeg`; "Both pages read and verified"; `succeeded` |
| 20 | **Vision, run 2** — message 902, 10:31:19–49 UTC | items 3915, 3917 `model-vision-image`; `succeeded` |
| 21 | Vision, parallel reads — message 892 | both pages requested in one step; items 3830, 3831; "Verified on page images" → `Confirmed` |
| 22 | Vision, before the fix — Dec 12, item 3680 | "The tool returned signed URLs rather than rendering the image inline … report a tooling failure" |
| 23 | Stale workaround in agent instructions | 0 active configurations mention "signed URL" or "OCR fallback" |
| 24 | Tool calls, 7 days | `files__cat` 106 / 5 · `files__list` 42 / 3 · `sandbox__bash` 30 / 0 · `get_worksheet` 59 / 2 · `update_spreadsheet` 31 / 0 · `list_tasks` 40 / 5 — error texts are all wrong inputs except Docs-API (4) and `semantic_search` (3) |
| 25 | Provider errors, 7 days | `Unknown error from OpenAI` 84 (workers) + 5 (api), all `conversation_title_suggestion` in workers · `Grammar verification failed` **1** |
| 26 | Intake_Writer failure, cause | worker log 10:21:17.325 UTC: Fireworks `invalid_request_error`, grammar verification, iteration 17, `isRetryable:false` |
| 27 | Core error loop | 86,288–86,293 lines/day Dec 2–15; first line **2026-12-01 13:45:44 UTC**; only ERROR type in core |
| 28 | Core loop, cause | ElastiCache events: "Applying modification to cache node type" 13:33:15, succeeded 13:48:48 UTC Dec 1; core task started 10:06:11 UTC Dec 1 (rev 10, HEALTHY, same task) |
| 29 | Core loop, impact | 0 "Processing upserts" since Nov 20 · `TABLE_UPSERT hlen=0` · front: 0 upsert-table activity executions in 14 days (120 lifecycle lines: 80 state changes, 32 startup notices, 8 shutdowns) |
| 30 | Core dependencies, 24 h | database 2882/2882 · qdrant 2882/2882 · redis 2882/2882 · elasticsearch 2844 ok, 38 timeout |
| 31 | Other services, 24 h | connectors 0 error lines · oauth 0 · litellm 0 · egress-proxy 0 · connectors-workers 10,444 (known GitHub loop) |
| 32 | Approval notifications | `workflow_not_found` at Dec 14 12:01:38 and Dec 15 03:40:41 UTC |
| 33 | Sandbox table vs E2B | DB: 1 running, 3 `sleeping`; E2B: 1 sandbox (`iuibvavfycaifkk6j8rik`, started 10:30:39 UTC) |
| 34 | Cleanup | 0 probe tasks running; cluster back to 11 running tasks; `__pycache__` removed |

**Failed attempts on my own tooling (all corrected before being relied on):**

- `ecs_overview.py` split `uday/egress-proxy` at the wrong slash → `InvalidParameterException` on `imageTag`.
- First Temporal probe: `c.connection.service` is undefined in SDK 1.15 → switched to `workflowService`.
- **Second Temporal probe printed "search attribute MISSING"** — a false flag: it read the legacy `searchAttributes` map, which is empty; the attributes live in `customSearchAttributeAliases`. Confirmed present by a successful query through them.
- First `conv` probe used `ConversationId` → `INVALID_ARGUMENT`; the app's spelling is `conversationId`.
- A query batch was refused: "Container overrides length must be at most 8192" → compressed payload + `probe_sql.ts`.
- `log_scan.py`: `ModuleNotFoundError: boto3`, then the vendored botocore "ARN is invalid" → rewrote over the CLI.
- `sort bin(1h)` → `MalformedQueryException` (per-hour line dropped).
- `aws --query` with a backticked hyphenated key → parse error → read the JSON in Python.
- `ioredis` not resolvable from `/tmp`; app client is `hLen`, not `hlen`.
- The Dec-6 `sbx-diag/e2b_sandboxes.py` crashes: E2B now returns an ISO `startedAt`.

**Not run:** the synthetic TEST F vision probe (real runs cover it); a browser sign-in; any Terraform command.

---

## Continued — 2026-12-16: why the four problems happen

**Asked:** "Account for the reason behind four problems, we will create the solution." This is the cause account for solution design — **no fix is implemented here.**

**Range:** uncommitted. Read-only against production: code read at `origin/main` (the deployed build is `69e080f`, main's tip at deploy), three log queries, one database query, one secrets key-name check (names only). Files: `.scratch/health-1215/sql10.json` and `out_sql10.log` (new, the title-history query); this section and two corrections above (summary item 3, R3); the `AGENTS.md` entry corrected and extended (+29 lines today; 137 for the entry as a whole).

| # | Problem | Mechanism | What triggered it | Why nothing caught it |
|---|---|---|---|---|
| 1 | core's upsert worker dead | One Redis connection held for the worker's lifetime; the loop never reconnects | ElastiCache node-type change, Dec 1 13:33–13:48 UTC | Readiness opens a *fresh* connection per probe; no alarm on application errors; the queue was empty |
| 2 | Titles never generated | Title picker chooses gpt-5.1 from the provider whitelist alone; no OpenAI key exists | Every new conversation, since go-live | Non-fatal by design; one error line; no alarm |
| 3 | Notifications never arrive | Novu was never provisioned; the key is a stand-in; 13 workflows never synced; code still triggers them | Every notification-worthy event | Declared "unused" at a boot fix; fire-and-forget; no alarm |
| 4 | A retryable provider error is fatal | A mid-stream error carries no HTTP status → `unknown_error` → not retryable | Fireworks grammar verification failure (once in 7 days) | Single event; generic text hides the cause |

### 1. `core`'s table-upsert worker — a connection assumed permanent

**Mechanism.** `core/src/databases/table_upserts_background_worker.rs` opens its Redis connection **once**, in the constructor (line 77: `let redis_conn = REDIS_CLIENT.get_async_connection().await?;`) and stores it in the struct. Every pass of `loop_iteration()` begins by using that same object (line 149: `self.redis_conn.hgetall(REDIS_TABLE_UPSERT_HASH_NAME).await?`). `main_loop` (line 318) catches the error, logs it, sleeps one second and calls `loop_iteration()` again — with the same dead connection.

```rust
loop {
    if let Err(e) = self.loop_iteration().await {
        error!("TableUpsertsBackgroundWorker: Error in loop: {}", e);
    }
    tokio::time::sleep(std::time::Duration::from_secs(1)).await;
}
```

**Why the connection stayed dead.** The crate is `redis = "0.24.0"` with features `["tokio-rustls-comp", "tls-rustls-webpki-roots"]`. `redis::aio::Connection` is a single socket with no reconnection. The crate does ship a reconnecting type — `ConnectionManager`, in `src/aio/connection_manager.rs` — behind the `connection-manager` feature, which is **not** enabled.

**The trigger.** ElastiCache: "Applying modification to cache node type to Replication Group prossima-prod-redis" at 2026-12-01 13:33:15 UTC, "Succeeded" 13:48:48. The node was replaced and every open connection was dropped at about 13:45:44 — the timestamp of the first `Broken pipe`. The core task itself has been the same healthy task since 10:06 UTC that morning.

**Why nothing noticed.**
- *The readiness probe cannot see it.* `core/src/cache.rs` (lines 80–99) opens a **new** `redis::Client` and a **new** connection for every `PING`. It reported 2,882 of 2,882 OK in 24 hours. Every other Redis user in core works the same way — a fresh connection per call (`cache.rs:29`, `:118`, `databases/table.rs:647`). The worker is the only place that holds one for its lifetime, so it is the only place that could be hurt.
- *A past fix stopped one step short.* Commit `ca4c3654de` ("… + upsert-worker backoff, Refs #89") made the worker retry its **construction** with backoff when Redis is unavailable at boot. That covers a blip at start-up. A connection that dies later is a different event and was not covered.
- *Nothing was waiting.* `TABLE_UPSERT` is empty and no upsert-table activity ran in 14 days, so no user saw a symptom; and no alarm reads core's error logs.

**What a solution must respect.** Restarting core restores the worker only until the next Redis restart, failover or resize. The durable fix is to rebuild the connection when a loop iteration fails — or switch to `ConnectionManager` — and to add an alarm on core's ERROR rate. One rule to keep in view for the moment the worker comes back with a non-empty queue: `MAX_UPSERT_AGE_MS` (1 hour) drops entries that are both older than an hour **and** have `attempts > 0`; entries that were never tried survive.

### 2. Conversation titles — "enabled" used as "servable"

**Mechanism.** `front/lib/api/assistant/conversation/title.ts:270` has its own picker:

```ts
function getFastModelConfig(auth: Authenticator): ModelConfigurationType | null {
  const providers = getWhitelistedProviders(auth);
  if (providers.has("openai")) return GPT_5_1_MODEL_CONFIG;
  if (providers.has("anthropic")) return CLAUDE_4_5_HAIKU_DEFAULT_MODEL_CONFIG;
  if (providers.has("google_ai_studio")) return GEMINI_3_5_FLASH_MODEL_CONFIG;
  return getSmallWhitelistedModel(auth);
}
```

`openai` is in the workspace's provider whitelist, so the function returns on the first line every time.

**Why that model cannot answer.** The OpenAI key comes from one managed variable plus any BYOK row (`front/lib/api/provider_credentials.ts:101`: `OPENAI_API_KEY: env("UDAY_MANAGED_OPENAI_API_KEY")`). In production there is **no OpenAI key under any name** — neither in the front secret nor in the task definition (checked by name only, Dec 16). So the stream client is built with `apiKey: undefined` (`stream/clients/openai_responses.ts:54`), and the OpenAI SDK (6.48.0, `client.ts:460`) throws a plain `OpenAIError("Missing credentials…")`. That is not an `APIError`, so `classifyStreamError` (`sdk/openai_responses/converters/output/utils.ts:279–287`) returns `kind: "unknown"`, which becomes the log line `Unknown error from OpenAI` (line 372). `ensureConversationTitle` (line 123) logs "Conversation title generation error" and returns `null`; the conversation keeps no title.

**Since when.** Since go-live. The generator prefixes every scheduled-run title with `"Triggered - "` (line 134); **0 of 762 conversations** carry that prefix, and failures appear on every day of the 14-day log retention (175 in total: 158 in front-workers, 17 in front-api).

**Why the Oct-13 fix missed it.** That fix reordered the shared lists behind `getFastestWhitelistedModel` / `getSmallWhitelistedModel` in `models.ts`. The title picker has its own ladder and returns before reaching them. The file is untouched since the repository's initial commit. The Oct-13 entry already named the pattern — *"enabled" (whitelist + plan + region) ≠ "servable" (credentials exist)* — and listed "web summarization" as another unreached consumer; titles were a third.

**What a solution must respect.** The choice has to consult servability before the hardcoded ladder, or that ladder has to go. Staging an OpenAI key would also "fix" it, at a cost the operator has not chosen.

### 3. In-app notifications — wired in code, never provisioned

**Mechanism.** Thirteen notification workflows are defined in code with `@novu/framework` under `front/lib/notifications/workflows/` and served to Novu at `/api/novu` ("The Novu platform calls this endpoint to execute workflow steps"). With this framework the definitions reach Novu only through a sync step (`novu dev` or `novu launch`). **No such step exists** anywhere in CI, the deploy scripts or the Dockerfiles.

**Why the key does not help.** This deployment has no Novu account. The build config says so directly (`.github/configs/us-central1/.env.prossima:21–28`):

> *"Values are Novu's public cloud endpoints + an inert identifier **until a Prossima Novu account exists** … notifications stay off; matches the NOVU_SECRET_KEY stand-in on the server side."* — `NEXT_PUBLIC_NOVU_APPLICATION_IDENTIFIER="prossima-inapp-pending"`

On the server, `infra/aws/ecs_app.tf:2182–2186`: *"The value may be a stand-in while notifications are unused; the env must simply EXIST."* That was added on 2026-08-21 (`ae9adf64c2`) because the Novu client reads the key at module load and crashed the first production boot.

**Why it still errors.** "Unused" was true of the account, not of the code. Triggers still fire from several places — `notifyManualActionRequired` in `agent_loop/activities/run_tool.ts:450`, `run_model_and_create_actions_wrapper.ts:292` and `sandbox/create_child_action.ts:260` (only for users with sound notifications enabled), plus project-new-conversation, conversation-unread and pod-added-as-member. Each calls `novuClient.triggerBulk` against Novu's cloud and gets a per-event error, which `manual-action-required.ts:85–96` turns into `Failed to trigger … : workflow_not_found` and an ERROR log line. Over 14 days: 104 failures across four workflows, and no Novu workflow is known to have ever succeeded here.

**Correction of this report's first version.** The dropped notification is not why scheduled runs park. It is one nudge on top of a pending approval that the conversation already shows; approvals resumed correctly each time a person gave one today.

**What a solution must respect.** This is a decision before it is a fix: either provision Novu (an account and environment, a real `NOVU_SECRET_KEY` and application identifier, and a sync step in the deploy pipeline for all 13 workflows), or stop firing triggers while the key is a stand-in. Nothing in the approval flow depends on the outcome.

### 4. A provider error that says "retry" is treated as final

**Mechanism, in order.**
1. Fireworks streams on the OpenAI-compatible wire. The failure occurred **mid-stream**, after the HTTP response was already 200. The SDK therefore builds the error without a status (`openai/core/streaming.ts:70`: `throw new APIError(undefined, data.error, …)`).
2. `streamErrorToErrorEvent` (`sdk/openai_completions/converters/output/utils.ts:70–135`) switches **only on `error.status`**: 400, 401, 403, 404 and 429 are named; anything in 5xx becomes `server_error`; everything else — including `undefined` — becomes `unknown_error`: `Error from Fireworks (undefined): Grammar verification failed…`.
3. `mapErrorType` (`front/lib/api/llm/transitionLLM.ts:400–437`) decides retryability by type. Retryable: `rate_limit_error`, `overloaded_error`, `network_error`, `timeout_error`, `server_error`, `stream_error`, `model_output_error`, `stop_error`. **`unknown_error` is not retryable.**
4. `run_model.ts:917`: `if (!isRetryable || isLastAttempt)` publishes the agent error. The retry budget is `RUN_MODEL_MAX_RETRIES = 5`; it was never used. The user sees the `unknown_error` text (`lib/api/llm/types/errors.ts:332`): "An unexpected error occurred. Please try again or contact support if the issue persists."

**Why status alone could not have saved it.** Had Fireworks sent this as an HTTP 400, it would have become `invalid_request_error` — also not retryable. The provider's own `code` is `invalid_request_error` with the message "please retry"; the information needed is in the message, not the status.

**Blast radius of the mapping.** The `openai_completions` base is shared by the Fireworks, LiteLLM, DeepSeek and Z.ai clients, so all four classify by status the same way; `openai_responses` has the same switch. The error itself is rare — once in 7 days, on `minimax-m3p1-flash` — and it is a Fireworks-side failure of constrained tool-call decoding.

**What a solution must respect.** Recognition has to be by error content (provider code plus message), for this one error, with a bounded retry; and the provider's text should reach the error metadata so the cause is visible.

### What the four have in common

- **All four log at ERROR; none has an alarm.** The 40 alarms are all on infrastructure. An alarm on each service's error rate would have surfaced 1, 2 and 3 within a day.
- **Two are "wired but not provisioned"** (2 and 3): integrations inherited from upstream whose accounts or keys do not exist here. The platform checks *presence* of configuration (the env var exists, the provider is whitelisted), never whether the thing behind it can answer.
- **Two assume the transport is stable** (1 and 4): a connection assumed permanent, and an error's meaning assumed derivable from its HTTP status.

### Verification of this continuation

| Check | Result |
|---|---|
| Worker code at `origin/main` | single `redis_conn` created in `new()`; `hgetall` on it first in `loop_iteration()`; `main_loop` logs + sleeps 1 s |
| `core/Cargo.toml` / lock | `redis 0.24.0`, features `tokio-rustls-comp`, `tls-rustls-webpki-roots`; `connection-manager` feature present in the crate, not enabled |
| Readiness probe code | new `redis::Client` + `get_async_connection()` per `PING` (`cache.rs:80–99`) |
| Title picker | `title.ts:270–285` returns `GPT_5_1_MODEL_CONFIG` when `openai` is whitelisted |
| OpenAI key, live | 0 keys matching `OPENAI` in the front secret and in front-workers:64 env/secrets (names only) |
| SDK behaviour | `client.ts:460` throws `OpenAIError("Missing credentials…")`; `classifyStreamError` → `unknown` |
| Title history | `Triggered - ` titles: 0 of 762 conversations; failures on 13 of 14 days in front-workers (158) and 7 of 14 in front-api (17) |
| Novu provisioning | stand-in documented in `.env.prossima:21–28` and `ecs_app.tf:2182–2186` (added 2026-08-21, `ae9adf64c2`); no sync step in `.github`, `infra/aws/scripts`, Dockerfiles or `deploy_gate.sh` |
| Novu failures, 14 days | project-new-conversation 36 + 38 · manual-action-required 25 · conversation-unread 3 · pod-added-as-member 2 |
| Retry classification | `transitionLLM.ts:400–437`; `RUN_MODEL_MAX_RETRIES = 5`; `run_model.ts:917` |
| In-stream error shape | `openai/core/streaming.ts:70` and `:85` construct `APIError` with `undefined` status |

**Not run:** anything against Novu's API (the key is a stand-in; nothing to learn and no reason to call); no fix, restart or deploy.
