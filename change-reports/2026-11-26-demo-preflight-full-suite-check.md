# Demo pre-flight — full-suite check of Uday (record, helper scripts, decision list)

- **Date:** 2026-11-26 (checks run 18:05–19:58 IST)
- **Branch:** `ws-4/uday-docs-site` @ `1be501e381` (the main checkout; nothing committed by this task)
- **Range:** no tracked file changed. New, untracked: 13 helper files under `.scratch/demo-preflight/` (971 lines) plus generated evidence under `.scratch/demo-preflight/evidence/`, and this report. `+971 / −0` (untracked).
- **Production:** no data, code, task definition or running service was changed. One infrastructure guard was applied at 23:48 IST on my own judgment, the operator being unavailable to decide (ECR lifecycle policy and two image tags — see the Continued section). Other side effects, all closed out: four short-lived diagnostic instances (all terminated, verified), about 120 model-proxy calls, SELECT-only database sessions, CloudWatch Logs queries, and one CI job re-run on a pull request (`gh run rerun --failed`, run `45833459127`, PR #501).

## 2. What was asked / what was done

**Asked (your words):** "Run a full suite check making sure every skills, tools, agents, model, agents editing, scheduling etc. is working fine. Tomorrow i have to brief a full demo of my Platform Uday so go for it making sure everything is fantastic and excellent to go. Also make sure no edge case can make my platform to result into dust reference anyhow.. This should be a brief check so that whole platform is checked, also if there are any suggestions, go for it."

**Done:** a read-only verification of production — ECS services and alarms, the image each service runs, ECR retention, service logs, Temporal, the production database, the model proxy, the web app as served, and the public hosts — and a cross-check of the dust-removal program that a parallel session is executing (spec #477, tickets #478–#496). Two background reviews read the repository at the exact commits that are deployed (version skew; on-screen brand residue); their checkable claims were verified live and are marked so below.

**Not done, on purpose:** none of the fixes in section 6 was applied. Each is a production change that is yours to decide. The one exception, applied later the same evening on my own judgment, is the guard that keeps the running image from being expired; it is recorded in the Continued section.

### 2.1 Verdict at a glance

| Area | Verdict | Evidence |
|---|---|---|
| Infrastructure | **Healthy** | 11 of 11 services at desired count, rollouts complete; 19 alarms OK, 0 in alarm; `/api/healthz` 200 |
| Web app as served | **Works** — with a packaging defect | UI strings clean; served build is a React development build with public source maps (F8) |
| Models | **Good** | 36 of 48 proxy models answer, 31 of those call tools; zero proxy errors in 7 days on the models in use (F3 for the rest) |
| Agent runs | **Healthy** | 14 days: 61 succeeded, 0 failed, 1 cancelled, 25 paused awaiting a human (F6) |
| Tools | **Mostly working** | 14 days: 227 of 289 executions succeeded. Drive, Sheets, Gmail, GitHub search, web search, skills, toolsets all have successes. Not working: sandbox (F4), fetching one GitHub pull request (F12, corrected 27 Nov), table-query instructions (F5) |
| Skills | **Working** | `enable_skill` 4 of 4 succeeded; 1 custom skill; 49 agent–skill links (workspace 2: 25, workspace 5: 24) |
| Agent editing | **Model layer verified** | The app's own schedule-generation contract passes on its first-choice model (F11 for one gap). The HTTP endpoints were not exercised: no authenticated session was available |
| Scheduling | **Fires on time** | Every trigger created its run at its scheduled time; Temporal registry healthy; 1,050 workflows in 3 days, all completed |
| Identity ("are you Dust?") | **Fails as deployed** | F1 |
| Brand residue | **On-screen: clean. Leftovers listed** | F7, F9, F13 |

### 2.2 Findings that can affect tomorrow, by impact

**F1 — The built-in agent misidentifies itself, today, in production.**
Three real conversations today (workspace 1, agent `uday`, model deepseek-chat):

| Time (IST) | The agent said |
|---|---|
| 17:33 | "I'm Uday, an AI agent **built by Anthropic**. While I'm not specifically a 'dust model,' I work within the Anthropic ecosystem…" |
| 18:01 (conversation 1, the old onboarding conversation) | "I'm Uday, your AI assistant **here in Dust**! … would you like to connect some tools like Slack or Notion…" |
| 18:02 | "No, I'm not related to Dust. I'm Uday… developed by Proximatech." (correct) |

The cause is the one recorded this morning in `change-reports/2026-11-26-dust-residue-inventory.md`: the agent's instructions say what it is, not what it is not. The parallel session's live test of the deployed behaviour (leading questions, pass = the agent declines): deepseek-chat declines **3 of 18**, glm-5 14 of 18, glm-4-7-flash 8 of 18.

The fix exists: **PR #501** (`ws-4/dust-removal-04-identity-rule`, +82/−0) adds a rule to every agent's guidelines that names no other product. Its live test: deepseek-chat declines 18/18 and 21/21; glm-5 18/18 and 21/21; glm-4-7-flash 18/18 and 18/21; **nova-lite still agrees about 1 time in 5**. PR #501 is mergeable and clean (its one red check was a cancelled CI step on this machine's runner; re-run, green). It is **not merged and not deployed**: production runs `45c1f3a` (19 Nov), `main` is `b4fbae9`.

Two consequences for tomorrow until it is deployed: do not ask any agent who made it, and do not continue the old onboarding conversation (conversation 1) — its history contains the old name and the model echoes it.

**F2 — The image the API is running is two builds away from being deleted.**
`uday/front-api` and `uday/front-workers` keep the 8 most recent images. The running build (`45c1f3a`) already has **6 newer images** in each repository. After two more pushes it is expired. Running tasks keep running, but the next replacement task cannot pull it (`CannotPullContainerError`) and the API goes down — the September failure class (#249). A roll of the front pair to a current build removes the risk completely (the pin moves to the newest image).

**F3 — The model picker offers models that cannot work.**
All 48 chat models the proxy offers were called twice (plain reply, tool call):

- **36 answer; 31 of them call tools** — deepseek-chat, deepseek-v3p2, glm-5, glm-4-7, glm-4-7-flash, nova-pro / nova-micro / nova-2-lite, gpt-oss, kimi-k2, minimax, ministral, mistral-large, nemotron (but see below), qwen3, devstral.
- **5 answer but never call a tool:** gemma-3-4b / 12b / 27b and nemotron-nano-9b-v2 describe the call in prose; magistral-small-2509 prints `[TOOL_CALLS]search_documents{…}` as visible text (the same class as the DeepSeek DSML leak fixed in October).
- **12 fail:** all 9 Claude models (Bedrock: "not available for this account" ×4, marketplace access denied ×4, invalid model id ×1) and two legacy Mistral models. One message in the last 14 days was already cancelled on claude-sonnet-4-6.
- **nova-lite** rate-limited (429) on all five probes under a small burst; its 762 rate-limit errors in the proxy log all fall inside today's testing, none in the six days before.

Who sees what: the tender workspace (id 1) is on a BYOK plan, so its picker only shows managed providers. **Workspace 5 ("Prossima Engineering") is on a non-BYOK Pro plan, so its picker lists every provider, including the 12 failing ones.** Also: the **daily-standup** agent is set to nova-lite.

**F4 — The sandbox cannot start.**
`sandbox__bash` returns `404: template 'uday-base_0-8-61' not found` (4 times in 14 days). The application asks for that name (`front/lib/api/sandbox/image/registry.ts`), but the E2B team only has templates aliased `dust-base_0-8-60`, `dust-base_0-8-61`, `dust-base_0-8-61-e5rc` — the rename changed the name the app asks for and no template received the new alias. All 12 sandbox records are deleted, the last from 5 Nov. Behind that is a second break, verified in the code that runs: the front pair signs sandbox tokens as `uday-front` / `uday-egress-proxy`; the egress proxy in production (26 Oct build) only accepts `dust-front` / `dust-egress-proxy`. Even with a template, every sandbox network connection would be denied.

**F5 — "dust" reaches the model through table queries, with the wrong instructions.**
The core service in production (26 Oct build) reports its dialect as `dust_sqlite`; the front pair checks for `uday_sqlite` and falls through, so an agent querying a workspace table is told: *"Provide a valid SQL query that is compatible with dust_sqlite … always use the fully qualified table names (DATABASE_NAME.SCHEMA_NAME.TABLE_NAME)"* — a brand word in the model's context, and instructions written for another database (no `LIMIT` rule). This is **not** fixed by the front roll alone: `main` still checks one spelling.

**F6 — Scheduled runs that send email are paused waiting for a person.**
Triggers 4 (Warden AM), 5 (Warden PM) and 6 (Digest) in workspace 5 fire every time; their runs list tasks and members, then stop at `send_mail` (**blocked, awaiting validation** — 18 times in 14 days), `ask_user_question` (awaiting an answer — 4 times) or `add_message_to_conversation` (awaiting validation). Nobody can approve a 09:00 unattended run, so the message stays in status `created` and looks like an endless spinner. In October these runs mostly completed; in November 22 of 22 (AM) and 20 of 22 (PM) are paused. The scheduler and Temporal are not at fault: Standup (trigger 3), which does not send email, succeeded 10 of 10.

**F7 — Dust artwork and old bundles are still downloadable from your domain.**
30 of the 32 files listed in ticket 01 answer HTTP 200 — the whole logo kit under `/static/landing/logos/dust/` including `Dust_Brand_Logo.zip`, and three `dust_*_avatar_full.png`. The four old bundles carrying `dust.tt` links (`main-DZel9TB6.js`, `main-DKst2tTS.js`, `main-BRG7-rNK.js`, `main-moD3Hfxs.js`) are still served. Reachable only by typing the URL; nothing in the app links to them. This is the operator step in hPanel that has not happened yet. The artwork the app itself displays is now Uday's everywhere (favicon, both app icons, wordmark, avatars — viewed).

**F8 — The served web app is a development build with public source maps.**
The live bundle contains **13,402 `jsxDEV` calls**, each embedding `/home/dust/dust-iconfix/…`, and its 220 `.map` files are public (`main-DG0waYa2.js.map`, 13.4 MB) with the full original source — 1,327 files, 642 of them under a path containing "dust". UI strings are clean (the only three remaining matches are the unrelated highlight.js "Dust" template language). This is ticket 09/10, in **PR #499** (mergeable, clean), followed by ticket 11 (upload).

**F9 — The connectors services are a month old and are failing continuously.**
connectors and connectors-workers run the 28 Oct build, from before the rename; the front pair is from after it. Logged in 24 hours: `githubCodeSyncStatelessWorkflow` 10,356 failing activities (attempt counter at 67,606), `dustProjectIncrementalSyncWorkflow` 1,500 (attempt 11,080); Temporal 71,434 "invalid search attribute type: Unspecified" errors and 576 tasks dead-lettered. Three concrete mismatches, each read in the code that runs:

- The old connectors asks the front API for a folder and requires fields named `dustAPIProjectId` / `dustAPIDataSourceId`; the front API no longer returns them. The project-mount data source `dts_wFfpJVnu3w` ("Tender Management") has not completed a sync since 11 Nov, the day the front rename migration was applied.
- The GitHub code sync fails with `Invalid index file: not a Dust internal index file`; **`github_code_files` holds 0 rows** — the "managed-github" data source, which is selected by default for assistants, has never indexed anything.
- The front pair sends the provider name `uday_project`; the old connectors only knows `dust_project`.

This is tickets 06 → 07 of the program. It also carries the 67 user-facing "Dust" strings in the Slack, Teams, Discord, Notion and Salesforce paths recorded in the inventory.

**F10 — 59 of 953 links inside the app are dead.** All 59 are `/docs/…` pages that do not exist on the new documentation site (Gmail, Google Drive, GitHub connection, Notion, Slack, Salesforce, "scheduling your agent", Skills…). They sit on the tool-setup screens as "Learn more". A dead link lands on a clean "This Page Does Not Exist" page.

**F11 — Interval schedules are generated incompletely.** With the app's own prompt and `set_schedule` tool, "every 2 weeks on Monday at 10am" returned `{"type":"interval","timezone":"Asia/Kolkata","intervalDays":14,"minute":0}` — no `hour`, no `dayOfWeek` — on glm-4-7-flash, deepseek-chat and glm-5. The route rejects that, and the form shows "Unable to generate a schedule." Cron-style schedules ("every day at 9 AM", "every weekday at 8:30am") pass on all three.

**F12 — GitHub: connected and searching; one tool fails.** *(Corrected 27 Nov. The first version of this finding said GitHub was not connected; that was wrong — see the last Continued section.)* GitHub has a personal and a workspace connection in three workspaces (tender workspace since 8 Sep, Prossima Engineering since 21 Oct, ashish's since 14 Nov). In November `search_advanced`, `list_issues` and `list_pull_requests` succeeded 20 times across two workspaces, returning real pull requests from the private repository. `get_pull_request` failed every time it was used (7 of 7 in 90 days) and `get_issue` once, with *"Resource not accessible by integration"* — a permission gap on the GitHub App for that query. For the demo: search and list work; opening one pull request does not.

**F13 — Smaller items.**
- `GET /api/app-status` throws 93 times a day (`STATUS_PAGE_API_TOKEN is required but not set`); invisible in the UI (the banner only renders on success).
- Two diagnostic workflows from 12 October (`diag-with-sa-verify-…`, type `diagNoopWorkflow`) are still running in Temporal and retry forever because no worker implements them: 315 error lines a day in front-workers.
- 392 old tool-result items still typed `application/vnd.dust.*` in pre-November conversations (down from 683).
- 10 `projectTodoWorkflow` executions have been running since 23 Nov in workspace 2; not investigated.
- In the repository on `main`: the legacy `Logo` component still draws the upstream mark on `/sso-enforced` and in poke; a trial-cancelled email is sent under the from-name "Gabriel Hubert"; the Teams app package icon is the upstream mark. None is reachable in a normal demo path.
- Two idle instances from 5 Nov (`uday-diag-dsbx`, `uday-diag-bastion-models`) are still running; not started by this task, left untouched.

### 2.3 Brand state, measured independently of the program

| Stored in the database | Count now |
|---|---|
| Messages naming the old default-agent id `dust` | 0 (109 name `uday`) |
| Tool arguments `dustPod` / `pod://dust/…` | 0 |
| User messages with a literal `<dust_system>` tag | 0 |
| Agent pictures on the upstream CDN | 0 |
| Conversation titles containing the word | 1 — your own ("Making dust to Prossima Beta App") |
| Active agents with the word in name / description | 0 / 1 (Market Watch, on purpose) |
| System API keys named with the old name | 0 |

## 3. Walkthrough

All thirteen files are new, untracked helpers under `.scratch/demo-preflight/`. None is imported by the application; none changes runtime behaviour. The evidence folder holds generated output, listed at the end. `ecr_pin_guard.py` is the one script that writes to the account; it is walked through in the Continued section.

> **`tunnel_host.py`** (269 lines) — read-only access host
>
> **Code:** assumes the deploy role in-process, launches one `t3.small` SSM bastion (tag `prossima-ssm-bastion`, name `uday-diag-bastion-demopreflight`), opens three port-forwards (model proxy, front database, connectors database) and then serves a local mailbox: `*.sql` runs through `psql` with `PGOPTIONS=-c default_transaction_read_only=on`, `*.llm` is posted to the proxy with the key held in memory, `*.remote` is a shell script run on the bastion through SSM. A batch is served six at a time. `finally` stops the keeper, closes the forwards and terminates the instance.
> **Logic:** production had to be inspected without writing to it and without putting a secret on disk. The read-only session setting makes the server reject any write regardless of what a query file contains. The keeper thread reopens any forward that stops answering, because a forward opened seconds after the agent registers accepts connections but carries no data, and because another session's cleanup on this machine kills every port-forward process.
> **Technical:** `wait_tunnel` makes each request wait up to two minutes for a carrying forward. `PGCONNECT_TIMEOUT=15` bounds `psql`. Two weaknesses kept: the first tunnel failure is only visible after the probe timeout, and the SSM command poll can wait ten minutes. Secrets are read from Secrets Manager and never printed or written; outputs go to a directory outside the repository, deleted at the end of this task.

> **`images2.py`** (54 lines) — which image each service runs
>
> **Code:** for every ECS service reads the task definition's image URI, the running task's `imageDigest`, and asks ECR for that digest's push time and tags and for the `latest` tag.
> **Logic:** the task definition body shows `:latest`; the digest actually in use is recorded on the task. Mapping digest → tag gives the commit.
> **Technical:** this awscli prints `imagePushedAt` in local time with an offset, not UTC; the script prints it as returned.

> **`logs_scan.py`, `logs_detail.py`, `logs_detail2.py`** (52 + 66 + 44 lines) — CloudWatch Logs Insights
>
> **Code:** start-query / poll / print, wrapped per query so one malformed query cannot stop the run. `logs_scan.py` counts error-level messages per service over 24 hours and 7 days; the other two pull the message behind each high-volume class.
> **Logic:** counts say that something fails; only the message says what. The three-step split kept each query small.
> **Technical:** Logs Insights has no `bin()`, and its regex `parse` rejected every form tried here; the per-model split was done with plain `like` filters instead. Outputs are not retained (they contain internal hostnames and task tokens); the relevant strings are quoted in section 2.

> **`gen_llm.py`, `cron_prompt.txt`** (42 lines + prompt) — model requests built from the app's contract
>
> **Code:** writes one JSON request file per (model, case). The `set_schedule` tool schema is copied from `cron_timezone.ts` at the deployed commit, and the system prompt is extracted verbatim from the same file into `cron_prompt.txt`.
> **Logic:** testing the generator means sending what the generator sends — same tool, same prompt, same input shape, forced `tool_choice`, temperature 0.7.
> **Technical:** the prompt file is extracted by a regular expression at run time, so it tracks the deployed source.

> **`model_matrix.py`** (77 lines) — results table
>
> **Code:** parses each response, classifies it (`OK`, `TOOLCALL`, `NO-TOOL`, `ERROR`, `PASS`, `UNEXPECTED`), and prints answering, failing, and the schedule-generator cases.
> **Logic:** separates "the model is not served" from "the model answers but cannot call a tool" — two different hazards for an agent.
> **Technical:** the interval verdict is strict: `dayOfWeek` and `hour` must both be present.

> **`spa_crawl.py`, `spa_scan.py`, `doc_links.py`** (71 + 35 + 34 lines) — the served web app
>
> **Code:** `spa_crawl.py` downloads every JS/CSS asset reachable from the live `index.html`; `spa_scan.py` counts development-runtime calls and build paths, then scans again with the paths removed; `doc_links.py` extracts every link to the product's own domain from the bundles and probes each.
> **Logic:** the app is uploaded by hand, so the served build can differ from `main` and must be inspected as served. Stripping build paths first stops them from hiding real strings.
> **Technical:** run with `python3 -I` on a directory that holds only downloaded files. The 18.5 MB of bundles were deleted after the scan.

> **`map_decode.ts`** — tool-server identifiers
>
> **Code:** decodes each identifier stored in `mcp_server_connections` with the application's own `getResourceNameAndIdFromSId`, then names the numeric id from the server table at the deployed commit, read line by line from `git show`.
> **Logic:** the stored identifiers are opaque, and one server has several of them (one per vault). The app's decoder is the only reliable way to name them; guessing by encoding in the other direction is not.
> **Technical:** replaces two scripts from the first pass of this task (`map_servers.ts`, `map_all.ts`, since deleted) that encoded every server over a guessed range of prefixes and reported "UNMAPPED" for seven identifiers. One of the seven was GitHub, which produced the incorrect first version of F12.

## 4. Architecture impact

No application module is touched. The helpers sit outside the build and read production through the three paths below.

```mermaid
flowchart LR
  scripts[".scratch/demo-preflight/*.py"] -->|assume deploy role| bastion["SSM bastion (t3.small, terminated after use)"]
  bastion -->|port-forward| litellm["LiteLLM proxy :4000"]
  bastion -->|port-forward, read-only session| rds[("RDS: front + connectors databases")]
  scripts -->|SSM send-command| temporal["Temporal :7233"]
  scripts -->|AWS APIs| ecs["ECS / ECR / CloudWatch Logs"]
  scripts -->|HTTPS| spa["uday.prossimatech.com (served bundle)"]
```

What the checks showed about production itself: the front pair is seven days newer than everything it talks to.

```mermaid
flowchart LR
  front["front-api + front-workers\n19 Nov, post-rename"]
  old["connectors + connectors-workers\n28 Oct, pre-rename"]
  core["core, egress-proxy\n26 Oct, pre-rename"]
  front -->|"expects dustAPIProjectId,\nuday_project"| old
  old -->|"index file header rejected\n0 GitHub files indexed"| old
  front -->|"tokens: uday-front"| core
  core -->|"accepts: dust-front"| core
  front -->|"dialect check: uday_sqlite"| core
  core -->|"reports: dust_sqlite"| front
```

## 5. Pros and cons

| Pros | Cons |
|---|---|
| Every number in section 2 comes from production as it runs now, not from the repository | No fix is applied: the report ends in a decision list, not a resolved state |
| The access host never writes: the database session is read-only at the server, and it cleans up its own instance | Four instances were launched over the evening; the first two runs were wasted on a warm-up race (see Risks) |
| The model matrix tests the same tool schema and prompt the application sends | About 120 extra proxy calls; the burst contributed to the Nova Lite rate limits in the log |
| Findings F4, F5, F9 are read in the exact commits deployed, so they do not depend on `main` | "Agent editing" is verified at the model layer only; the HTTP endpoints and the browser flows were not exercised |
| Brand state re-measured independently, so the program's repairs are confirmed by a second set of queries | One evidence file (per-trigger run history) was not retained; its numbers are quoted from the session output |

## 6. Risks and follow-ups — decisions for you

Ordered by what they change for tomorrow.

1. **Deploy the identity rule tonight (recommended).** Merge #501 → the main-push build produces new front images → roll `front-api` + `front-workers` through `deploy_gate.sh deploy` → ask the built-in agent the three gate-G1 questions in a fresh conversation. It does two things at once: fixes F1 and moves the running image to the newest build, which closes F2. What the roll carries beyond the rule: the six WhatsApp merges — 142 files, seven additive `create_*` migrations (six front, one connectors), a new flag-gated worker. WhatsApp is off in every workspace. Cost: roughly 45–60 minutes including the build.
2. **If the front pair is not rolled:** keep the running image alive by tagging it and adding a keep rule in both ECR repositories (reversible; a Terraform apply would revert the rule), and do not merge anything else to `main` tonight.
3. **Workspace 5's picker.** Restricting its provider list to the ones that work (bedrock, deepseek) removes the 12 failing and 5 non-tool-calling models from every agent in "Prossima Engineering". One row in the database. Alternatively for the demo: use deepseek-chat or glm-5 there.
4. **daily-standup** is on nova-lite; switching it to glm-5 or deepseek-chat avoids both the rate limits and the weak identity result.
5. **Sandbox.** Adding the alias `uday-base_0-8-61` to the existing E2B template makes the sandbox start; network from inside it stays blocked until the egress proxy is rolled (ticket 15).
6. **Table queries (F5).** Accept the legacy spelling on the front side as well, so the correct SQLite instructions are used whichever core build is running. A small code change; it only takes effect with the next front roll.
7. **Scheduled email runs (F6).** For the demo, show Standup; or switch off "requires validation" for `send_mail` on eng-ops so Warden and Digest complete unattended; or open the pending runs and approve them beforehand.
8. **Hostinger (ticket 01).** Delete the 30 files and the four old bundles in hPanel File Manager.
9. **The web app (tickets 09–11).** Merge #499, build with the checked command, upload. Until then, do not open the browser's developer tools on stage.
10. **GitHub.** Connected in three workspaces; search and list work. If the demo opens a single pull request, expect *"Resource not accessible by integration"* until the GitHub App's permissions cover that query.
11. **Documentation links (F10).** Avoid the "Learn more" links on tool-setup screens, or map the 59 slugs to existing pages.
12. **Cleanups, any time:** terminate the two October diagnostic workflows; roll connectors (tickets 06 → 07) to stop the retry storm; the idle 5 Nov instances.

## 7. Verification

| Check | Command / path | Result |
|---|---|---|
| Services | `ecs describe-services`, all 11 | desired = running; rollout `COMPLETED`; datadog-agent 0 by design |
| Alarms | `cloudwatch describe-alarms` | 19 total, 19 OK, 0 ALARM, 0 INSUFFICIENT_DATA |
| Health | `curl /api/healthz`, `/` | 200, 200; CORS preflight from the app origin 200 |
| Running images | `images2.py` | front pair `45c1f3a` (tag from ECR); connectors `9b1b46a`; core, oauth, litellm, egress-proxy, web-session `bb2b26b`; tika `6c244af` |
| Newest built | ECR `latest` | front pair `b4fbae9` (26 Nov 17:40 IST); `uday/connectors` `de1f16f` (24 Nov) |
| ECR retention | `ecr describe-images`, `get-lifecycle-policy` | 9 images in each front repository; keep 8; running digest has 6 newer |
| Model proxy | `GET /v1/models` | 200, 50 groups (48 chat, 2 embedding) |
| Model matrix | about 120 proxy requests: 48 models × plain and tool call, plus the forced-schedule cases | 36 answer, 31 call tools, 12 fail; schedule cases in F11. Evidence: `evidence/model-matrix.txt` |
| Proxy errors | Logs Insights, 7 days | deepseek-chat, glm-5, glm-4-7-flash: 0. nova-lite: 762 rate limits, all in the last 24 h. claude-sonnet-4-6: 632 connection errors |
| Agent runs | `13_messages_health.sql`, 14 days | 87: 61 succeeded, 25 created, 1 cancelled, 0 failed |
| Tool executions | `23_tools_usage.sql`, 14 days | 289: 227 succeeded, 37 errored, 20 + 4 + 1 blocked. Evidence: `evidence/tool-usage.txt` |
| Triggers | `12_triggers.sql`, `20_stuck2.sql`, `30_stuck2` batch | 5 rows; per-run status in F6; blocked actions listed by tool |
| Temporal | remote check through SSM | custom attributes `workspaceId`, `conversationId` = KeywordList; 3 days: 1,050 workflows all completed; 12 running (10 project-todo, 2 diagnostic). Evidence: `evidence/temporal.txt` |
| Database brand state | `31_brand2.sql`, `33_misc.sql` | table in 2.3. Evidence: `evidence/brand-state.txt` |
| Served app | `spa_crawl.py`, `spa_scan.py` | 220 assets, 18.5 MB; 13,402 development-runtime calls; 3 unrelated word matches after stripping paths |
| Source maps | `GET /assets/main-DG0waYa2.js.map` | 200, 13,450,106 bytes, 1,327 sources, contents embedded |
| Artwork | viewed favicon, `AppIcon`, `AppIcon_180`, wordmark, `uday_avatar_full` | all the Uday mark |
| Hostinger leftovers | 32 paths + 4 bundles probed | 30 and 4 still 200 |
| Documentation links | `doc_links.py` | 953 links: 894 OK, 59 dead |
| Sandbox | E2B `GET /templates` | 3 templates, aliases `dust-base_0-8-60`, `-61`, `-61-e5rc`; none under the new name |
| Token mismatch | `egress.ts` @ `45c1f3a`; `jwt.rs` @ `bb2b26b` | `uday-front` signed, `dust-front` required |
| Dialect | `database.rs` @ `bb2b26b`; `schema.ts` @ `45c1f3a` | `DustSqlite` reported, `uday_sqlite` checked |
| PR #501 | `gh pr checks`, `gh run view` | after the re-run: 10 checks successful, mergeable, clean |

Not run: the agent-builder HTTP endpoints and any browser flow (no authenticated session); the Slack, Teams and Discord bots; the sandbox beyond the recorded failures; the external consoles (WorkOS, SendGrid, OAuth consent screens) named in section F of this morning's inventory.

Gotchas met, for the next session: this awscli prints `imagePushedAt` in local time without a marker; `pkill -x session-manager` run by any session on this machine kills every port-forward process, including another session's; a port-forward opened within about a minute of the agent registering never carries data and must be reopened; `pkill -f` with a pattern that appears in the calling command line terminates the caller; this awscli build has no `ecr put-image-tagging` and rejects `--service-name` on `ecs list-tasks`, and the lifecycle-preview response is `status` / `previewResults` (each entry `imageDigest` + `action.type`).

## Continued — 2026-11-26, 23:48 IST: the guard on the running image

### What happened with the decisions

Three questions were put to the operator (roll the identity rule; restrict the Engineering workspace's model picker; smaller fixes) and came back unanswered. They are treated as **not decided, not declined**. Nothing in section 6 items 1 and 3–12 was done. Production runs what it ran at 19:58 IST: the front pair on `45c1f3a`, the identity rule not deployed, pickers unchanged, sandbox and diagnostic workflows untouched. **Finding F1 therefore still stands for the demo.**

### The one action taken

Section 6, item 2. It was taken on my own judgment because it preserves the running state instead of changing it, touches no service, and is reversible with one command per repository.

| Repository | Change (23:48–23:52 IST) |
|---|---|
| `uday/front-api` | image `sha256:32f0a5ee…` (the one `prossima-prod-front-api` runs) gained the tag `keep-running-45c1f3a`; lifecycle policy now has 3 rules |
| `uday/front-workers` | image `sha256:aeab8156…` (the one `prossima-prod-front-workers` runs) gained the tag `keep-running-45c1f3a`; lifecycle policy now has 3 rules |

| | Rule 1 | Rule 2 | Rule 3 |
|---|---|---|---|
| Before | expire untagged older than 7 days | keep the 8 most recent (any tag) | — |
| After | **never expire `keep-running-*`** (tagged, that prefix; expiry only beyond 1,000 such images) | expire untagged older than 7 days | keep the 8 most recent (any tag) |

Rollback (the saved files hold the exact previous policy text):

```
aws ecr put-lifecycle-policy --repository-name uday/front-api      --lifecycle-policy-text file://.scratch/demo-preflight/evidence/ecr-lifecycle-before-uday__front-api.json
aws ecr put-lifecycle-policy --repository-name uday/front-workers  --lifecycle-policy-text file://.scratch/demo-preflight/evidence/ecr-lifecycle-before-uday__front-workers.json
```

The tag can stay; without the rule it has no effect.

### Walkthrough — `ecr_pin_guard.py` (142 lines)

> **`running_image`**
>
> **Code:** lists the cluster's running tasks, describes them, and keeps the one whose `group` is `service:<name>`; reads that task's `taskDefinitionArn`, takes the single non-firelens container's image URI for the repository name and the task's `imageDigest` for the digest.
> **Logic:** the task definition only shows `:latest`; the digest actually in use is recorded on the running task. Resolving it at execution time means the script protects whatever is really running, not a digest typed in advance.
> **Technical:** `--service-name` is unusable on this awscli build, hence the group filter. It refuses to continue unless exactly one task matches.

> **`retag`**
>
> **Code:** `batch-get-image` fetches the stored manifest of the pinned digest; `put-image` re-submits that manifest under the new tag with `--image-digest` set.
> **Logic:** this awscli build has no image-tagging command; re-putting an identical manifest is the supported way to add a tag without Docker.
> **Technical:** works only for a single-image manifest, not a multi-architecture index — both pinned images were checked first (single OCI image manifests, 3.7 KB and 4.3 KB). The image content and digest do not change.

> **`guarded_policy`, policy write**
>
> **Code:** with a tag, the repository's rules are read from the API, sorted, shifted down one priority and placed after the new keep rule. Without one, the existing `imageCountMoreThan` count is raised to 16 instead.
> **Logic:** the original rules are copied, never retyped, so their behaviour is unchanged. The fallback still gives headroom (the running image is 7th most recent) if tagging is ever rejected.
> **Technical:** the script refuses to run twice on a repository that already has the rule. The previous policy text is written to `evidence/` before anything is changed.

> **`expiring_images`**
>
> **Code:** starts a lifecycle-policy preview for the new policy file, polls until `status` is `COMPLETE`, follows `nextToken`, and returns every entry whose `action.type` is `EXPIRE`.
> **Logic:** AWS's own simulation of the policy is the only proof that carries weight; the caller asserts the running digest is absent.
> **Technical:** the first version of this function read field names that do not exist and reported `TIMEOUT`; corrected, and the corrected function re-run (results below).

### Architecture impact

No application module is touched. The change is to two ECR repositories only.

```mermaid
flowchart LR
  ci["main build"] -->|"pushes a new image"| repo[("ECR uday/front-api,\nuday/front-workers")]
  policy["lifecycle policy\n1 keep keep-running-*\n2 untagged > 7 days\n3 keep 8 most recent"] -.->|"evaluates"| repo
  repo -->|"pinned digest 45c1f3a\ntag keep-running-45c1f3a"| svc["ECS front-api, front-workers"]
```

- **Terraform drift:** `aws_ecr_lifecycle_policy` for these two repositories no longer matches `infra/aws/ecr.tf`. The next `terraform apply` that includes those resources restores the two-rule policy; a targeted apply that leaves them alone does not. After a revert the tag remains but no longer protects.
- **A front roll (section 6, item 1) makes the guard moot:** the services then run the newest image, which is inside the keep window by construction.

### Pros and cons

| Pros | Cons |
|---|---|
| The failure that could take the API down during the demo can no longer occur, whatever is merged tonight | Out-of-band: not in Terraform, so it is temporary by nature and invisible to the next reader of `ecr.tf` |
| Existing rules are preserved byte for byte; the simulation shows the only image affected is the oldest one | Two repositories now carry a rule their Terraform definition does not declare |
| No service, task definition or secret was touched | It protects only these two images; any other service pinned beyond 8 newer builds would need the same treatment |
| Reversible with one command per repository, previous policy saved | The identity finding (F1) is not addressed by this and remains open |

### Risks and follow-ups

- **Still open for the demo, unchanged:** F1 (identity), F3 (picker in the Engineering workspace), F4 (sandbox), F5 (table queries), F6 (paused scheduled runs), F7 (Hostinger files), F8 (development build), F10 (dead doc links), F11 (interval schedules), F12 (fetching one GitHub pull request).
- **If the front pair is rolled**, the guard can be left in place or rolled back; either is safe.
- **If it is not rolled,** remember that a Terraform apply of the ECR resources silently removes the guard.

### Verification

| Check | Result |
|---|---|
| `ecr_pin_guard.py --dry-run` (reads only) | both repositories: 9 images, running digest 6 images behind the newest, rules `[1, 2]` |
| Manifest type of both pinned images | single OCI image manifests — `put-image` valid |
| `ecr_pin_guard.py` (apply) | `front-api … tagged=True rules=2->3`, `front-workers … tagged=True rules=2->3` |
| Direct read after the run | both repositories: rule 1 `tagged ['keep-running-']`, rule 2 `untagged`, rule 3 `any` / 8; running digests carry `keep-running-45c1f3a` |
| Lifecycle preview, both repositories | `COMPLETE`; one image would expire — the oldest (`3a16978`, pushed 15 Nov) under rule 3; the running image is not listed |
| Corrected `expiring_images`, re-run | `front-api … preview=COMPLETE would-expire=1 running-among-them=False`; same for `front-workers` |
| Saved rollback policies | `ecr-lifecycle-before-*.json` hold the two original rules for each repository |
| Services, alarms, endpoints after the change (23:59 IST) | 11 of 11 services at desired count, rollouts complete; 19 alarms OK, 0 in alarm; `/api/healthz` 200; app 200 |
| Leftovers | no diagnostic instance, host process or port-forward of this task remains; the two bastion-tagged instances still running (`uday-diag-dsbx`, `uday-diag-bastion-models`) predate this task and were not touched |
| `main` and PR #501 at 23:59 IST | `main` unchanged at `b4fbae9`; #501 open and clean, not merged |

Not run: a real expiry cycle (the lifecycle service evaluates on its own schedule; the preview is the simulation AWS provides for exactly this).

## Continued — 2026-11-27: correction to F12 (GitHub)

**What was wrong.** The first version of this report and the chat summary said GitHub tools were not connected. The operator said otherwise, and the operator was right.

**Why.** The GitHub server has two identifiers in the tender workspace — one per vault (`ims_Q8Ac4uf35L` and `ims_58XjKQCZjoM`). The first pass looked for a connection row under the first one only, and the two helper scripts in use could not decode the second: they encoded every server name over a guessed range of prefixes and reported seven identifiers as unmapped. Six of those seven were GitHub and Google Drive. An unparsed identifier was treated as "not GitHub" instead of "unknown".

**What is true** (read-only query, 2026-11-27):

| Identifier | Server | Connection rows |
|---|---|---|
| `ims_58XjKQCZjoM` | github | workspace 1: personal + workspace, since 2026-09-08 |
| `ims_Io8awvcBp6B` | github | workspace 5: personal + workspace, since 2026-10-21 |
| `ims_31KurWTpheE` | github | workspace 2: personal + workspace, since 2026-11-14 |
| `ims_z2oa2c3w2md`, `ims_AHpnsg1DHA`, `ims_IyK7vcBp6O` | google_drive | workspaces 1, 2, 5 |
| `ims_cB9sfuQa9w1` | gmail | workspace 5 |
| `ims_j9wupNuz9k` | file_generation | — |

The connection table is unchanged since the previous evening, so nothing was connected in between; the first finding was wrong at the time it was written.

**Do the tools work?** Executions in the last 90 days:

| Workspace | Tool | Result |
|---|---|---|
| 1 (tender) | `search_advanced` 6, `list_issues` 1, `list_pull_requests` 1 | all succeeded (November) |
| 5 (Engineering) | `search_advanced` 12 | all succeeded (November); the latest, 18 Nov, returned pull requests 29 and 10 from the private repository |
| 5, 2 | `get_pull_request` 7 | all failed: *"Resource not accessible by integration"* |
| 1 | `get_issue` 1 | failed |

So the connection is valid and authenticated. The remaining defect is narrow: opening a single pull request or issue is refused. Every GitHub view is `personal_actions`, so the tools act as the connecting user.

**Changes in this continuation.**
- Deleted `.scratch/demo-preflight/map_servers.ts` and `map_all.ts` (the two scripts that produced the false "unmapped" result).
- Added `.scratch/demo-preflight/map_decode.ts` (25 lines): decodes with the app's `getResourceNameAndIdFromSId`; names the id from the deployed commit's table.

> **`map_decode.ts`** — **Code:** `git show <deployed ref>:…/constants.ts`, walk the `INTERNAL_MCP_SERVERS` table line by line collecting `name → id`, then for each identifier print `getResourceNameAndIdFromSId(sId).resourceModelId` and the matching name. **Logic:** decode with the app, never re-encode by guessing. **Technical:** depends on the decoder in the local checkout (`@app/lib/resources/string_ids`); the id table is read from the deployed commit so a renamed or added server cannot skew the names.

Helper set after this continuation: 13 files, 971 lines.

**Verification**

| Check | Result |
|---|---|
| `map_decode.ts` against the deployed commit `45c1f3a` | 82 servers in the table; all 14 identifiers decoded, none unmapped |
| `mcp_server_connections` (current) | 14 rows; GitHub present in workspaces 1, 2, 5 as listed above |
| `agent_mcp_actions` naming a GitHub tool, 90 days | 20 succeeded and 8 errored in November, 17 succeeded and 1 errored in September |
| Access host | one short-lived instance for this query, closed on its own timer (see the row below) |

Not checked: a live GitHub call made now (the latest evidence of a successful call is 18 Nov); the GitHub App's configured permissions.
