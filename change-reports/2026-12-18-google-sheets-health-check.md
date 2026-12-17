# Google Sheets tool — live health check (read-only diagnostic)

| | |
|---|---|
| **Task** | "Check google sheet tool in my platform, is it working? if not then what is the error?" |
| **Date** | 2026-12-18 (evidence captured 2026-12-17 ~18:37Z–19:10Z) |
| **Branch** | `ws-4/uday-docs-site` (scratch only — nothing committed) |
| **Range** | Uncommitted. **No tracked file was changed by this task.** The tree was already dirty before the session (`sparkle/*`, `AGENTS.md`, other sessions' `.scratch` tarballs) — out of range. |
| **Files touched** | 4 new untracked files in `.scratch/sheets-check/` + this report |
| **Size** | `+640 / −0` across the 4 scratch files (whole-file adds) |

## Verdict

**The Google Sheets tool is working.** There is no Sheets error.

- The Oct-22 fix (`67979a8af0`, Sheets OAuth riding `google_drive`) is **deployed**: the running `front-api:41` image (commit `5bf7d86`) has `provider:"google_drive"` + scope `…/auth/spreadsheets …/auth/drive.readonly` compiled into `/app/front-api/dist/server.js`.
- Both Sheets connections in workspace `txF19TxDsq` mint a valid token through the exact code path tool execution uses. Google confirms the token carries the **read+write** `spreadsheets` scope; the Sheets API is **enabled** on GCP project `1008992785046`.
- The real handlers succeeded live against real data: `list_spreadsheets` → `get_spreadsheet` → `get_worksheet`.
- Write is **authorized**: a write verb against a non-existent spreadsheet id returns `Requested entity was not found` (resource missing), not `insufficient authentication scopes`.
- Historical proof: the only 6 Sheets tool runs ever (all 2026-10-26, agent `comparative-analyst`) include a successful `create_spreadsheet` ("IREPS Comparative Analysis") and two successful `update_cells`. **No agent has called a Sheets tool since Oct 26** — the tool is healthy but unused.

Related failures found on the way are in *other* tools — see "Risks & follow-ups": the **Google Docs API is disabled** on the same GCP project (breaks `google_drive` document tools), and **gmail in workspace `hc0OPCW2em`** is blocked for scheduled runs.

---

## What was asked / what was done

**Asked:** a yes/no on whether the Google Sheets tool works in production, and the error if it doesn't.

**Done:** a read-only, evidence-first investigation across four layers — (1) code on `main` and what the running image compiled, (2) 30 days of CloudWatch logs, (3) the prod DB (views, connections, attached agents, every tool run ever), (4) a live token + handler probe run inside a one-off prod task. No production code, config, or data was modified. A real write was deliberately **not** performed (see "Not run").

## Walkthrough

All four files are new, untracked diagnostic tooling under `.scratch/sheets-check/`. None of it ships or is imported by the app.

### `.scratch/sheets-check/insights.py` — new (71 lines)

```python
q = (f"filter {flt} | stats count(*) as n by bin(1d) as day" if mode == "count"
     else f"filter {flt} | sort @timestamp desc | limit {limit}")
…
SECRETISH = re.compile(r'(ya29\.[A-Za-z0-9._-]{20,}|eyJ[A-Za-z0-9._-]{20,}|sk-[A-Za-z0-9]{16,}|'
                       r'AIza[A-Za-z0-9_-]{20,}|1//[A-Za-z0-9._-]{20,}|'
                       r'"(access_token|refresh_token|token|accessToken|refreshToken|id_token)"\s*:\s*"[^"]+")')
```

**Code:** runs one CloudWatch Logs Insights query on both front log groups (`front-api`, `front-workers`) in `count` (per-day histogram) or `rows` (newest-first samples) mode, polls to `Complete`, and redacts token-shaped strings before printing.
**Logic:** the existing `.scratch/sbx-diag/cw.py` paginates `filter-log-events` and timed out at 280 s on a 30-day window; Insights scans the whole retention window in seconds.
**Technical:** read-only (`logs:start-query` / `get-query-results` only). Redaction is belt-and-braces — log lines carrying bearer tokens never reach the transcript. The Insights grammar is picky: `not @message like /…/` and `parse @message /"k":"*"/ as x` both returned `MalformedQueryException`; plain `like` + local grouping in Python is the working shape.

### `.scratch/sheets-check/decode_sids.ts` — new (12 lines)

```ts
const decoded = getResourceNameAndIdFromSId("ims_cB9sfuQa9w1");
const byId = Object.entries(INTERNAL_MCP_SERVERS).find(([, s]) => s.id === decoded?.resourceModelId);
```

**Code:** decodes an internal-MCP-server sId with the repo's own `getResourceNameAndIdFromSId` and maps the embedded `resourceModelId` to a server name via `INTERNAL_MCP_SERVERS`.
**Logic:** the logs name servers only by opaque sId; this identified the one failing server (`ims_cB9sfuQa9w1` → **gmail**, id 15, workspace model id 5) instead of hand-decoding sqids.
**Technical:** run locally with `npx --no-install tsx` from `front/`; the same mapping could be done in-prod (the harness uses `getInternalMCPServerNameFromSId` instead). `google_sheets` is server id 19; its sId in workspace 1 is `ims_ARsg16H979`.

### `.scratch/sheets-check/harness.ts` — new (387 lines)

```ts
async function q(sql: string, replacements: Record<string, unknown> = {}) {
  if (!/^\s*(select|with)\b/i.test(sql) || /;\s*\S/.test(sql)) {
    throw new Error("read-only harness: a single SELECT statement only");
  }
  …
}
…
const res = await getConnectionForMCPServer(auth, {
  mcpServerId: c.internalMCPServerId as string,
  connectionType: c.connectionType as "workspace" | "personal",
});
…
const res = await tool.handler(params as never, { authInfo: { token } } as never);
```

**Code:** runs inside a one-off prod task (`npx --no-install tsx /tmp/h.ts`, cwd `/app/front`) with four modes.
- `meta` — locates the compiled bundle and prints the ~340 chars around the `auth/spreadsheets` literal, plus the image's source copy and build env.
- `schema` — `information_schema.columns` for the mcp-ish tables (ground truth for column names).
- `db` — google-family internal views, all internal connections, active agents with a google-family server attached, per-(server, tool, status) run history, and every `google_sheets` run.
- `probe` — for each Sheets connection: builds an `Authenticator` for the connection's user, mints the token via the real `getConnectionForMCPServer`, calls `tokeninfo`, checks Sheets-API reachability, runs the write-authorization probe, then calls the real `list_spreadsheets` / `get_spreadsheet` / `get_worksheet` handlers with `authInfo.token`.
**Logic:** the question "is it working" can only be answered on the same path an agent's tool call takes. `getConnectionForMCPServer` is exactly what `connectToMCPServer` runs before an internal-OAuth tool call, and the handlers are the exported ones — so the probe exercises production code with production credentials, minus the MCP transport.
**Technical:** every SQL goes through `q()` which refuses anything but a single `SELECT`; one failing query degrades to `[]` via `tryQ` instead of aborting the run. Tokens are never printed (length only); e-mails are masked to `a***@domain`; OAuth connection ids to 6 chars. The write-authorization probe cannot mutate: it calls `update_cells` against a synthetic, timestamped spreadsheet id that does not exist, and relies on Google evaluating scopes before the resource.

### `.scratch/sheets-check/run_harness.py` — copy of `.scratch/sbx-diag/run_harness.py` + 3 hunks

```diff
-    blob = base64.b64encode(gzip.compress(HARNESS.encode(), 9)).decode()
+    # ECS caps a container override at 8192 chars: drop comment/blank lines and indentation
+    # before compressing (only lines that START with // are touched, so URLs inside strings stay).
+    slim = "\n".join(
+        t for t in (ln.lstrip() for ln in HARNESS.splitlines()) if t and not t.startswith("//")
+    )
+    blob = base64.b64encode(gzip.compress(slim.encode(), 9)).decode()
…
+    print(f"command override length: {len(script)}")
…
-            "--started-by", "sandbox-harness")
+            "--started-by", "sheets-check")
```

**Code:** the runner gzips + base64s the harness into a `bash -c` command override on a one-off `run-task`, polls the task's CloudWatch stream, and prints the log with token masking. The hunks: strip comments/blank lines/indentation before compressing; print the override length; tag the task `started-by=sheets-check`.
**Logic:** the harness outgrew ECS's 8192-char override cap (`InvalidParameterException: Container overrides length must be at most 8192`) once the Sheets-only history query was added; slimming brought 17,908 source chars to a 6,727-char command. The `started-by` tag makes leftover-task detection a one-liner.
**Technical:** only lines whose first non-space characters are `//` are dropped, so `https://…` inside strings survives; leading-whitespace stripping does reach into multi-line SQL template literals, which changes string content but not SQL meaning. The original `sbx-diag` runner is untouched (the copy is what was edited).

## Architecture impact

**None on production.** No app module, task definition, service, secret, or data row was changed. The one-off tasks ran on the already-registered `front-api:41` revision with a command override only; all exited (`exit=0`) and `list-tasks --started-by sheets-check --desired-status RUNNING` returns `[]`. `front-api` and `front-workers` stayed at 1/1 desired/running, rollout `COMPLETED`.

What was verified is the path below — unchanged, recorded so the next person knows which links were tested:

```mermaid
sequenceDiagram
  participant W as Agent loop tool call (front-workers)
  participant M as connectToMCPServer (mcp_metadata.ts)
  participant AU as getConnectionForMCPServer (mcp_authentication.ts)
  participant DB as mcp_server_connections
  participant OA as OAuth service /connections/{id}/access_token
  participant G as googleapis (Sheets / Drive)
  W->>M: tool call, oAuthUseCase from mcp_server_views
  M->>AU: connectionType = personal (all 3 Sheets views are personal_actions)
  AU->>DB: findByMCPServer(internalMCPServerId, personal, userId)
  AU->>OA: getMCPConnectionAccessToken(connectionId)
  OA-->>M: access_token (scope: spreadsheets + drive.readonly)
  M->>M: client + server setAuthInfo(token)
  M->>G: handler → googleapis
```

The probe harness enters that diagram at `getConnectionForMCPServer` and at `handler`, skipping only the MCP in-memory transport and the agent loop.

## Pros and cons

**Pros**
- `harness.ts` answers on the production path with production credentials — the result is about the real system, not a mock.
- `q()`'s single-SELECT guard plus masked output make the tool safe to re-run by anyone with the `prossima-tf` profile.
- `insights.py` makes 30-day log questions a few seconds instead of a timeout.
- The write-authorization probe establishes "write works" without leaving a file in anyone's Drive.

**Cons**
- `harness.ts` hard-codes schema knowledge that cost four iterations to get right (Sequelize-pluralized table names, `"sId"` quoting, `bigint::text` joins, no `serverType` on `agent_mcp_server_configurations`). The `schema` mode exists because of it.
- The probe calls handlers directly; it does not exercise MCP transport, tool-search deferral, or the agent loop — a failure there would not be seen.
- Slimming in the runner mutates string content of multi-line template literals (harmless for SQL, a trap if prose is ever added).
- `decode_sids.ts` duplicates what `harness.ts` does in-prod; it exists only because the log check came first.

## Risks & follow-ups

1. **Google Docs API is disabled on GCP project `1008992785046`** — `google_drive__update_document` (×3) and `google_drive__get_document_structure` (×1) failed on 2026-12-09 02:09–02:11Z in workspace `HUSJWOfOVI`: *"Google Docs API has not been used in project 1008992785046 before or it is disabled."* This is the Drive **tool**, not Sheets, but it is the same class as the Oct-12 Gmail outage. **Operator fix:** enable `docs.googleapis.com` on that project in the Cloud console.
2. **gmail is blocked for scheduled runs in workspace `hc0OPCW2em` (Prossima Engineering)** — 12× `blocked_authentication_required` (2026-11-24 → 2026-12-12) with `"No connection found for MCP server"` under `personal_actions`. The two gmail views (341/342) were flipped to `personal_actions` on 2026-11-19 05:00Z and only a **workspace** connection exists (id 32) — the same view-flip seen on Oct 12. Also 67× `blocked_validation_required` on that server (a tool needing approval in an unattended run — separate cause). **Fix:** flip those views back to `platform_actions`, or have the scheduled agent's user connect personally.
3. **Sheets is `personal_actions` in all three views (274/349/350)** — tool execution uses the caller's *personal* connection strictly (`mcp_metadata.ts:439`). It works for user 1, who has one (id 64, 2026-12-05). Any other member of the workspace would get `requires personal authentication` until they connect their own Google account; the workspace connection (id 27) is unused at execution time while the views stay `personal_actions`.
4. **The tool is unused** — zero agent runs since 2026-10-26. If the expectation was that an agent is writing to Sheets regularly, that agent is not calling it; worth checking instructions/attachments rather than auth.
5. **Model-shaped errors exist** — the two `errored` Sheets runs were the agent passing a range narrower than its values (*"Requested writing within range [Comparatives!A1:L1], but tried writing to column [M]"*). Auth was fine; a tool description that states "range must cover every column of `values`" would prevent it.
6. **Not run:** a real end-to-end write (creating or updating a real spreadsheet). It would leave a file in the connected Google Drive that this tooling cannot delete (no `drive.file` scope on the Sheets connection). Authorization is proven at the scope level; say the word and I'll run a create → write → read-back → delete cycle using the Drive connection for cleanup.

## Verification

| Check | Command / method | Result |
|---|---|---|
| Fix on `main` | `git log origin/main -- …/google_sheets/` | `67979a8af0 fix: google_sheets OAuth rides google_drive — write scope never reached the consent` |
| Running services | `ecs describe-services` | `front-api:41`, `front-workers:66`; 1/1, rollout `COMPLETED` |
| Compiled in the image | `run_harness.py front-api:41 meta` | `NEXT_PUBLIC_COMMIT_HASH=5bf7d86`; `/app/front-api/dist/server.js` contains `authorization:{provider:"google_drive",…,scope:"https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly"}` |
| Sheets error logs | `insights.py count '@message like /Google Sheets/' 720` | 0 events in 30 days, both groups |
| Internal auth failures | `insights.py rows '@message like /Internal server workspace authentication failed/' 720` | 12 events, all `ims_cB9sfuQa9w1` (gmail) in `hc0OPCW2em`; none for Sheets |
| Views / connections | `run_harness.py front-api:41 db` | 3 Sheets views (personal_actions, scope spreadsheets + drive.readonly); connections id 27 (workspace, 2026-11-05) and id 64 (personal, 2026-12-05), both user 1 |
| Attached agents | same | `comparative-analyst` v4 (7 tools), `IREPS_Tender_Tracker` v9 (whole server) — both active, workspace `txF19TxDsq` |
| Tool-run history | same | 6 runs total, 2026-10-26 23:29:57–23:31:52Z: 4 succeeded (list, create_spreadsheet, update ×2), 2 errored (model range mistake); none since |
| Token mint (production path) | `run_harness.py front-api:41 probe` | OK for both connections (444 ms / 370 ms cold, 35–47 ms warm) |
| Granted scopes | `tokeninfo` | HTTP 200, `scope="https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/spreadsheets"`, `aud` = project `1008992785046`'s client |
| Sheets API enabled | GET `spreadsheets/<non-existent id>` | HTTP 404 `NOT_FOUND` (an `accessNotConfigured` 403 would mean disabled) |
| Write authorized | `update_cells` on a non-existent id | `Requested entity was not found.` — no scope rejection, no mutation |
| Reads | `list_spreadsheets`, `get_spreadsheet`, `get_worksheet` | OK — 765/663 ms, 1538/363 ms, 505/385 ms; 5 spreadsheets visible incl. "IREPS Comparative Analysis"; values read from `Projects!A1:C5` |
| Leftover tasks | `ecs list-tasks --started-by sheets-check --desired-status RUNNING` | `[]` |
| **Not run** | real write to a real spreadsheet | deliberately skipped (see follow-up 6) |

**Attempts that failed on the way (kept honest):** `cw.py summary` over 720 h timed out at 280 s; the first `insights.py` had an unclosed regex group (`PatternError`); two Insights queries failed to compile (`not … like`, `parse … as`); a `--query` with a hyphenated key failed JMESPath; the first `meta` grep looked in `/app/front/dist` (only `migrate.js`) — the API bundle is `/app/front-api/dist/server.js`; the first three `db` runs failed on guessed schema (`relation "mcp_server_view" does not exist`, `column w.sid does not exist`, `operator does not exist: bigint = character varying`, `column mc.serverType does not exist`); one runner edit referenced `script` before assignment (crashed locally, nothing ran); one pair of runs hit the 8192-char override cap. Each was corrected and re-run; the results above are from the clean runs.
