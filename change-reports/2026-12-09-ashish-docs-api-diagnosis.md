# Docs API "disabled for this workspace" — root cause + workflow read-through (diagnosis, no code change)

**Task (user's words):** "i tried running my full workflow in ashish workspace … PO summary doc: 'PO summary – 08242209101627' (the Docs API is disabled for this workspace, so the full summary body is also saved as a companion .txt in the same folder). Make sure the docs api is able to serve for its purpose, read agents info and make sure everything proceeds as intended … like filling data into excel sheet. (this must update the same sheet every time). First go for the reason, a read through then we will go for the implementation."

**Date:** 2026-12-09 · **Branch:** `ws-4/uday-docs-site` (uncommitted; NO product code touched)
**Diff:** 4 untracked scratch files only — `.scratch/ashish-docs-api/{probe.py, probe2.py, probe_report.md, probe2_report.md}` (~750 lines new, 0 deleted). Transient infra: one diag bastion launched → terminated (`i-0a0a3f72e4547aede`, reused pattern from `.scratch/tool-hang/launch_bastion.py`).

## What was asked / what was done

**Asked:** find the REASON the ashish-workspace RMPU workflow reported "the Docs API is disabled for this workspace" (and fell back to a .txt companion), read the agents' info to confirm the workflow otherwise proceeds as designed — specifically that the Excel/Tracker leg updates the SAME sheet every run — then implementation.

**Done:** code read (google_drive internal server tools → which Google API each tool hits; scopes; per-workspace view architecture), then two read-only prod probes (SSM bastion + port-forward + `default_transaction_read_only=on` psql) against workspace `ashish` (`HUSJWOfOVI`, id 2): the run's action rows + step contents, MCP server views/connections, and all active agents' instructions.

## THE REASON (root cause, byte-pinned)

**The Google Docs API is not enabled on the GCP OAuth project `1008992785046`.** The agent's "disabled for this workspace" is a mis-paraphrase of Google's own message — there is no workspace-level docs gate involved. Exact bytes (3 errored `update_document` + 1 `get_document_structure`, conversation 691 "Intake Writer — PO 08242209101627 (RUN-20261208-1018-PO)", actions 2473/2474/2475/2478, all on 2026-12-09):

> "The user is authenticated but does not have permission to perform this action. Google Drive error: **Google Docs API has not been used in project 1008992785046 before or it is disabled.** Enable it by visiting https://console.developers.google.com/apis/api/docs.googleapis.com/overview?project=1008992785046 then retry. …"

This is the **same class as the Gmail API 403 fixed on 2026-10-12** (operator enabled Gmail API on the same project). Workspace-side config is entirely healthy:

- The `google_drive` internal server view (views 681/684) is enabled with `oAuthUseCase=personal_actions` and scope `drive.file drive.readonly` — the scope set is sufficient for `documents.batchUpdate`.
- The connection resolves and works: Drive writes succeed all day (folder creates, `upload_file`, `create_document`, all Sheets writes).
- The only platform string of the shape "… disabled for this workspace" is the EXTERNAL MCP gate (`front/lib/api/mcp_server/auth.ts:206`, `isUdayMcpServerEnabled`) — not on this path.

**Why the output looked the way it did** — the write path is split across two Google APIs:

```mermaid
sequenceDiagram
  participant W as Intake_Writer (conv 691)
  participant D as Google Drive API
  participant G as Google Docs API (docs.googleapis.com)
  W->>D: create_document "PO summary – 08242209101627" (Drive files.create)
  D-->>W: OK — empty Google Doc 1F62tMJu… created
  W->>G: update_document (documents.batchUpdate — the body)
  G-->>W: 403 "API has not been used in project 1008992785046"
  W->>G: retry ×2 + get_document_structure + raw-batchUpdate probe ("test" into doc 13eftc1…)
  G-->>W: 403 same
  W->>D: upload_file "PO summary – … (text body – Docs API unavailable).txt"
  Note over W: reports .txt as "acceptable workaround"
```

Net state in the Drive folder `…/PO & MAs/` (`150CB_044gJU67MxYT1yuKvHJy6xN6ORW`): **TWO empty Google Docs** named "PO summary – 08242209101627" (docIds `1F62tMJuLQLa291E5RlDqyNbaq5H1Aili88G4zm0e6Os` and `13eftc1klQw3HNCXbfXrDkFcA46FrKMMPPPpzLieed9c` — the retry created a second) + **the .txt companion** with the full body. Drive-side actions succeeded (2469, 2472, 2477, 2480); every Docs-API call failed (2473, 2474, 2475, 2478).

**Tool → API map** (from `front/lib/api/actions/servers/google_drive/`): `create_document` / `create_spreadsheet` / `create_presentation` / `create_folder` / `upload_file` / `copy_file` = **Drive API only**; `update_document` + `get_document_structure` = **Google Docs API** (blocked); `update_spreadsheet` / `append_to_spreadsheet` = **Sheets API** (enabled, works); presentation tools = **Slides API** (same class of risk — not yet exercised; enablement recommended alongside).

## Read-through of the workflow ("proceeds as intended" check)

The ashish workspace runs the "RMPU Harness" pipeline for Prag Polymers: `PO_&_MA_Lead` (orchestrator, talks only to the user) → `PO_Reader`/`MA_Reader` (vision extraction) → `Intake_Verifier` (independent confirmation) → `Intake_Writer` (the only PO-path writer) — plus the Tracker pod (`Tracker_Keeper` → `Tracker_Verifier` → `Tracker_Writer`), `Lot_*`, `Document_Collector`, `Document_Filler`, `Dashboard_Keeper`, `Reminder_Runner`. Tool access is split per role via named internal-server views: readers hold `google_drive_read_only` only; writers hold dedicated views (`google_drive_tracker_writer`, `google_drive_doc_filler`, `google_drive_lot_writer`, `gmail_doc_collector`, `gmail_reminder_runner`, `google_drive_calibrator`); every write tool is high-stake (UDAY pauses per write; the run's 20+ blocking events confirm the design worked — user approved each folder-create/upload/row-write).

**Excel/Tracker leg — VERIFIED correct, "same sheet every time" holds:** all writes across conv 691 (main write), conv 694 (correction pass RUN-20261209-0805-PO), and the Run-Log appends target ONE spreadsheet — "RMPU Tracker" `1eO0EP3tU9ayorWSgz0iTlmxeewQh7VkFLZuJc9U_0KQ` — appending/updating tabs (`Projects!A2:AL2`, `Lots!A2:AD2`, `Run Log!A:L`) per `09_tracker_schema.md`. No `create_spreadsheet` exists in the current flow (the only one ever, action 306 conv 110, is the old 2026-09-30 sheets-fix test). Writer instructions (`Intake_Writer` v5, `Tracker_Writer` v4) hard-pin: append/update named tabs, never write formula columns, never delete rows. The run even self-healed data-quality issues in the same sheet (leading-zero PO number re-formatted as text `@` in `Projects!C2` + `Lots!C2`, verified by read-back).

**Doc leg — designed but blocked:** `Intake_Writer` Procedure A step 3 ("PO summary – <PO No>", 5-section shape) and — much bigger — **`Document_Filler`'s entire purpose** (copy T-01…T-10 templates from `RMPU Harness/Templates/` + ONE batched `update_document` with `replaceText` per template) ride the Docs API. Document_Filler hasn't run a live generation yet; it will fail identically until the API is enabled. Agent instructions contain NO baked-in "Docs API disabled" fallback (verified across all 18 active agents) — the workaround was improvised in-conversation.

## Architecture impact

None — zero product code changed. The failure lives entirely in Google Cloud project config. One observation worth recording: the deployment's Google-API enablement surface is the GCP OAuth project 1008992785046 (Drive ✓, Sheets ✓, Gmail ✓ since Oct-12, **Docs ✗**, Slides presumably ✗) — every tool that touches docs.googleapis.com/slides.googleapis.com is dead-on-arrival deployment-wide until enabled.

## Pros and cons (of the observed design, as read)

- **Pro:** read/write tool separation per role + high-stake gating contained the blast radius — the failed Docs-API calls couldn't corrupt anything; the .txt fallback preserved the user-visible artifact.
- **Pro:** the sheet leg's single-spreadsheet contract (schema doc + instructions) delivers "same sheet every time" without any platform-side state.
- **Con:** the Google error surfaces to the agent as a permission-flavored message, and the model relayed it as "disabled for this workspace" — a wrong mental model the user then acted on. (The tool error text is Google's verbatim; the paraphrase happens at the model.)
- **Con:** `create_document` succeeding before `update_document` fails leaves orphan empty docs (twice, due to retry) — no pre-flight "can I write to this doc" check exists.

## Risks & follow-ups (implementation plan — pending user go)

1. **Operator (GCP console, ~1 min):** enable **Google Docs API** (`docs.googleapis.com`) on project **1008992785046** — identical to the Oct-12 Gmail enablement. Recommended in the same sitting: **Google Slides API** (`slides.googleapis.com`) for the presentation tools. No deploy, no env change, nothing to stage in AWS; `gcloud` on this box is unauthenticated, so it's a console action.
2. **Then (agent):** live verification through the real path — mint the connection's access token via the OAuth service (2026-10-12 pattern) and call `documents.get` + `documents.batchUpdate`; with the user's OK, fill the existing empty "PO summary – 08242209101627" from the .txt body, delete the duplicate empty doc, and optionally smoke-test `Document_Filler` on a scratch template copy.
3. Optional hardening (not required for the fix): teach `Intake_Writer` to reuse a doc id (update first, create only if missing) to avoid orphan duplicates on retry.

## Verification

- Probe 1 (`.scratch/ashish-docs-api/probe.py`, bastion `i-0a0a3f72e4547aede`, SELECT-only): pinned the 4 errored actions with exact Google error bytes; enumerated all tool actions since Dec 6; located the literal "Docs API" mentions (Lead's summaries in convs 683/845, 691/842, 694/846); dumped all 18 agents' instructions. Three schema-guess queries failed (`mcp_server_views` has no `sId`/`blockedAt`; table is `remote_mcp_servers`, not `mcp_servers`; connections have no `sId`) — fixed in probe 2.
- Probe 2 (`probe2.py`): server views (read-only vs writer views, scopes, `personal_actions`), zero remote MCP servers, agents×views mapping, same-sheet proof via Run Log + write params. One residual projection miss: `toolConfiguration->>'params'` is not the params key in this build — the blocking-event `inputs` inside `agent_step_contents` carried every needed param (documentIds, titles, spreadsheetId, parents, fileNames), so nothing was left unproven. (Gotcha for future probes: params live in blocking events / a different JSON key; `"toolConfiguration"->>'name'` does work.)
- Bastion terminated; no writes made anywhere in prod (both probes ran under `default_transaction_read_only=on`).

## Continued — 2026-12-09 (implementation round: enablement verified live + owed write completed)

**Trigger:** operator enabled the API(s) in the GCP console ("done.."). This round verified through the REAL tool path and completed the blocked write.

**Sequence (all prod-access via a fresh SSM bastion `i-0795b9d0c04b9f629`, terminated after):**
1. **Token mint via the platform's own OAuth service** — `mcp_server_connections` ws2 × `internalMCPServerId=ims_Yj2URECTa8O` (google_drive) → connection `con_ARsg16JH7i-…` (userId 2, `personal`/`workspace` rows) → port-forward to `oauth.prossima.internal:3006` (the `OAUTH_API` CloudMap URL, no key) → `POST /connections/{conId}/access_token {"provider":"google_drive"}` → 200, token nested under `response`. Token never printed; file 0600, removed at end.
2. **Docs API enabled — proven on the exact doc that 403'd:** `documents.get 1F62tMJu…` → 200 (was "has not been used in project 1008992785046" the day before). Scopes (`drive.file drive.readonly`) accepted by the Docs API with no change.
3. **Folder inventory** (`PO & MAs/`): the .txt companion, TWO Google Docs ("PO summary – 08242209101627" + "…(draft body)" `13eftc1…` — the agent's retry doc), the source PDF.
4. **The owed write:** downloaded the 11,504-char .txt body (Drive files.get alt=media) → `documents.batchUpdate` insertText@1 on the main doc → 200. Read-back: 11,505 chars, head/tail match.
5. **Duplicate cleanup:** `13eftc1… ("(draft body)")` verified empty → trashed (recoverable, not hard-deleted) via drive files PATCH.
6. **Slides probe:** bogus-id GET → 404 NOT_FOUND = **Slides API also enabled** — presentation tools are live too.

**Live-path incident worth remembering:** two zombie `session-manager-plugin` processes from the killed verify attempts fought over local port 15433 and delayed the listener past the readiness loops — the tunnel looked "never up" while actually coming up late. Fix: pkill the plugins, pre-establish both tunnels detached (`.scratch/ashish-docs-api/tunnels.py`, setsid), run the verifier with `SKIP_SETUP=1`. Also: `mcp_server_connections.userId` is bigint (`::text` for coalesce), and the OAuth token-mint response nests under `response`.

**End state in Drive:** one filled "PO summary – 08242209101627" Google Doc (body = exactly the .txt the agent intended), source PDF, and the .txt companion left in place (not in the approved cleanup scope — trash manually or ask). Duplicate in Google Drive trash.

**Not run:** a full `Document_Filler` template-generation smoke test — unnecessary: it uses `copy_file` (Drive, proven) + `documents.batchUpdate` `replaceText` (same API method just proven write-enabled via insertText on the same connection token).

## Continued — 2026-12-09 (second diagnosis: vision blocks arriving as "URI references" in the MA intake)

**Task (user's words):** "MA_Reader couldn't receive the page images as vision blocks (they arrived as URI references only) … for the first 2 to 3 times, it went correctly but after that here is the issue. look at server logs … go read through only."

**Read-through only — zero changes to prod or code.** New scratch: `.scratch/ashish-docs-api/{probe3.py, probe3b.py, probe3c.py, tunnels.py, verify_docs_api.py}` + reports.

### THE REASON (byte-pinned end-to-end)

**Every agent in the vision chain runs a model the platform registry marks `supportsVision: false`. The page-image blocks are produced correctly, but the model-context renderer silently downgrades them to a JSON/URI wrapper for non-vision models.**

The three-link chain, each link verified:

1. **Tool side works.** The running `files__cat` (front-api:37 = main@981b2b5, `front/lib/api/actions/servers/files/tools/cat.ts`) returns, for images ≤ 2MB, a `model-vision-image` resource: `{"type":"resource","resource":{"uri":"uday://files/pod-vlt_…/pages/page-1.jpg","text":"","filePath":…,"mimeType":"application/vnd.uday.tool-output.model-vision-image","imageContentType":"image/jpeg"}}` — confirmed byte-exact in `agent_mcp_action_output_items` for convs 702/703/709/710 (actions 2585/2586/2596/2700/2711…), and in front-workers logs (10:38:47–10:38:58 UTC, actionConfigurationIds matching). >2MB would refuse outright ("exceeds the 2048 KB vision limit") — not hit here.
   - Gotcha that cost a wrong turn: there are TWO `cat.ts` files in the tree; `front/lib/api/mcp_server/tools/files/cat.ts` (a text-only JSON variant) is NOT the tool behind `files__cat` — the real one is `front/lib/api/actions/servers/files/tools/cat.ts`.
2. **Renderer gate (the failure point).** `conversation_rendering/helpers.ts:177` (same deployed commit): `model.supportsVision && outputItems.some(isModelVisionImage)` → for vision models: signed-URL `image_url` blocks; otherwise `JSON.stringify(outputItems.map(compactResourceItem))` — exactly what the children reported ("URI reference, no vision block", "JSON wrappers", "empty text with image content type"). Silent by design — no log line distinguishes the two paths.
3. **The models.** Deployed registry (`types/assistant/models/fireworks.ts` at 981b2b5 and on main): `glm-5p3-flash` `supportsVision: false`, `kimi-k3p1-pro` `false`, `glm-5p3` `false`; vision-TRUE: `kimi-k3` (fireworks), all Claude 4/4.5 variants. Prod modelId probe (reasoning-step metadata): MA_Reader children 702/703/709/710, Intake_Verifier 705, and even the "successful" Dec-7/8 children 674/685/690 — **all `glm-5p3-flash`**.

### Why "first 2-3 times correct, then broken"

Version history (agent_configurations): the readers originally ran vision-capable models — MA_Reader v0/v1 `claude-sonnet-4-6`, PO_Reader v6 `kimi-k3` (both vision TRUE). The **Dec 7 ~17:00 IST version bumps** moved the chain onto vision-less models: PO_Reader 6→10 and PO_&_MA_Lead 6→10 (`kimi-k3`/`deepseek-v4p1` → `glm-5p3-flash`), Intake_Verifier → v8 `glm-5p3-flash` (v7 `kimi-k3p1-pro`, also false). Runs after that still produced correct OUTPUT because the harness carries an OCR fallback (per-page `.extracted.txt` + tesseract dual-pass) — so the vision loss was invisible in PO runs. TODAY's MA intake surfaced it: MA_Reader v4 honestly refused to fabricate `ma_extract.json` without images, and Intake_Verifier v9 reported "visual reads failed in its environment too" (its own OCR pass agreed, so the verdict still landed Confirmed). The failure is a silent Dec 7 regression, not something that broke today.

### Implementation options (for the follow-up round — NOT executed)

- **(A) Model swap (recommended, config-only):** move MA_Reader / PO_Reader / Intake_Verifier (any agent whose instructions demand visual reads) onto a vision-TRUE model — `kimi-k3` (fireworks, already whitelisted) or a Claude 4.x — via the builder UI or the established DB-swap pattern. No deploy.
- (B) Keep glm-5p3-flash and relax instructions to accept OCR-only extraction (weakens the trust contract the workflow was built on).
- (C) Registry change declaring glm-5p3-flash vision-capable — wrong: it would feed images to a model that can't read them.
- Watch-item: `CAT_IMAGE_MAX_BYTES = 2MB` — renders must stay ≤2MB or vision refuses even on vision-capable models (the Lead's 200-DPI JPEGs are ~600KB, fine; the 200-DPI PNGs at 1.2–2MB are borderline).

## Continued — 2026-12-09 (resolution check: the vision fix is already merged, built, and rolled)

**Trigger (user's words):** "glm is a vision model and i want it to behave as per my intended way, i do not want to switch models everytime" → then "check if the thing is already resolved".

**Verdict: YES — resolved on the platform side, exactly the intended way (no model switches).**

- **The fix exists on main:** commit `127e7b3a30` (12-09 21:24 IST, authored by AvanishProssima, PR #539 "fix(models): Fireworks vision catalog + wire format — unblock image use and agentic flows"). It flips `supportsVision` to **true** for 10 live-probed Fireworks models — including **`glm-5p3-flash`** and **`kimi-k3p1-pro`** — matching this diagnosis byte-for-byte ("the agent loop never sent them image blocks (conversation_rendering gates on that flag) and vision-dependent agent flows silently received JSON metadata instead of pixels"). Kept false: `glm-5p3`, `nemotron-lightning-3p5` (live 400 "image inputs not supported"), `deepseek-v4p1-flash` pending re-test. It also fixes a second agentic defect: FireworksStream 400s on parallel tool calls (Kimi K3 name/order resolution of grouped tool results).
- **Built and rolled:** `uday/front-api` + `uday/front-workers` images tagged `127e7b3` pushed 12-09 15:58 UTC; services now run **front-api:38 / front-workers:62** (pointing at `:latest` = the fix build); `/api/healthz` → 200.
- **Agents untouched (the user's requirement holds):** active roster still `glm-5p3-flash` across MA_Reader v4 / PO_Reader v10 / Intake_Verifier v9 / PO_&_MA_Lead v10 / Lot_Planner v4 — zero model switches.
- **No post-roll run yet:** latest ws2 conversation remains id 711 (12:05 UTC — pre-roll). The next intake will be the live proof; expected behavior: MA_Reader/PO_Reader receive real image blocks via `files__cat` on glm-5p3-flash, no more "URI references only" refusals. If anything still misbehaves, the same probes (`.scratch/ashish-docs-api/`) pull the exact bytes.
- Note: the earlier read-through established the shared vision converters (`openai_completions` `userImageMessageToMessage`) already serialize image parts for `FireworksStream` — so the flag flip plus #539's wire-format fix is the complete change; nothing else gates the path (2MB per-image cap on `files__cat` remains the only size limit).
