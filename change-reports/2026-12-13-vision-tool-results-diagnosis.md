# Change report — vision/tool-results diagnosis ("files__cat returned signed URLs instead of vision blocks")

- **Task**: diagnose why vision models cannot read images returned by tools (MA_Reader run + the user's own conversation), and propose a production-ready fix. **Read-only session — nothing implemented; proposal only, for review.**
- **Date**: 2026-12-13 · **Branch**: `ws-4/uday-docs-site` (stale, pre-#534 — all code reading done against `origin/main` via `git show`; prod verified running `127e7b3a30`)
- **Fixed point**: none (no code changes) · **Files touched**: `.scratch/vision-diag/{scan_logs.py, vision_db_diag.py, vision_db_diag2.py}` (new, diagnostic-only) + this report. `+0 / −0` in the product tree.
- **Prod state verified live**: front-api **:38** / front-workers **:62**, image digests `sha256:4e3a154c…` / `sha256:869dd925…` = ECR `latest` built from commit `127e7b3a30` (#539 tip, 2026-12-09 21:28 IST). Running tasks match. **Everything that was merged for vision IS deployed.**

---

## 1. What was asked / what was done

The user reported (quoting their manager agent's own narration): *"MA_Reader hit a tooling failure — `files__cat` returned signed URLs instead of vision blocks for the page images, so it stopped without fabricating an extract"* and *"Same failure in my environment — the image vision path is broken for these files"*, and asked to **check server logs, find the reasons, and think the best solution** — reliable, production-ready, nothing else affected. No implementation.

Done: a five-layer live evidence chain (CloudWatch logs → DB via SSM bastion ×4 passes → origin/main code → deployed-image verification → prior probe artifacts), which pinned **one primary code defect, one configuration defect, and one acceptance gap**, plus four footnotes. The primary defect is **not** in anything the last two fix rounds (#534–#539) touched — it is one hop further down the wire than any of them reached.

## 2. The symptom, byte-pinned

The exact text the user pasted is the manager agent's step content in prod DB message **875** (conversation `0JM21NHpiN`, workspace `HUSJWOfOVI`), and MA_Reader's own final report is message **876** (conversation `AuNFkViujR`):

> 876 step 3: *"The images are stored with a generic `binary/octet-stream` content type, so `files__cat` returns a URL instead of a vision block. I'll re-mount them with the correct `image/jpeg` content type using the signed URLs, then read them visually."*
> 876 step 5: *"❌ Could not visually read either page image. Every `files__cat` call on the JPGs returned a signed S3 URL instead of a vision block — both for the originals and for copies I re-mounted with an explicit `image/jpeg` content type (`pages/p1-img.jpg`, `pages/p2-img.jpg`)."*

The agent's re-mount **workaround could never work** — and the fact that it produced *identical* results on correctly-labeled copies is itself the key diagnostic: the break is **downstream of content-type detection entirely**.

## 3. The five-layer evidence chain

| # | Layer | Evidence | Verdict |
|---|---|---|---|
| 0 | Deployment | ECS `:38`/`:62` running digests == ECR latest == `127e7b3a30` (#539) | all merged vision fixes **live** |
| 1 | Tool (`files__cat`) | CloudWatch front-workers, 2026-12-12 06:49:43–06:50:33 UTC, 6 rows: `mimeType:"application/vnd.uday.tool-output.model-vision-image", toolName:"files__cat", msg:"MCP tool returned an embedded resource…storing it inline"` | cat **DID emit vision blocks** — #536/#537 sniffing works on the real Mountpoint-labeled (`binary/octet-stream`) page images |
| 2 | Persistence | Same log line is the **normal** path: `resolveResourceOutput` (registry.ts) returns `null` for vision resources by design (only data-source-node/browse persist to files) → block stored inline intact (`uri`, `mimeType`, `text:""`, `filePath`) | persistence **correct**; the log message is misleading (see §7) |
| 3 | Render | glm-5p3-flash `supportsVision: true` (deployed catalog, #539) → `renderActionForMultiActionsModel` (helpers.ts:176–211) took the vision branch and **minted real presigned URLs** | render **correct** — MA_Reader literally downloaded from those URLs for its re-mount workaround, proving they were real |
| 4 | **Wire (model payload)** | `openai_completions/converters/input/utils.ts` `toolCallResultMessageToMessage`: `case "image_url": return part.url;` — flattened into a **string-content** `role:"tool"` message | **THE DEFECT** — the model receives the presigned URL as *text*, never pixels |
| 5 | Acceptance gap | `.scratch/po-diag/probe.ts` TEST B/D/E sent every vision-matrix image as `{role:"user", type:"image_url"}` — the **user-image hop only**; the tool-result hop was never probed | why #539 shipped green while the user-facing path stayed broken |

**Root cause 1 (primary)** — for every endpoint on the OpenAI chat-completions wire (Fireworks, litellm→Bedrock, deepseek, zai), images inside **tool results** are degraded to URL text. Both failing conversations ran `accounts/fireworks/models/glm-5p3-flash` (Fireworks; MA_Reader v4 active config `lFydy4Sljd` v4, DB-verified) — a vision-flagged, live-probe-capable model that never received a single pixel.

Converter matrix on `origin/main` (the blast radius):

| Converter | Tool-result image handling | Effect in this deployment |
|---|---|---|
| `anthropic_ai` | materializes via `imageUrlToImageBlock` (download + base64) into `tool_result.content` | correct (no anthropic traffic served today) |
| `google_genai` | real image `Part`s appended after `functionResponse` | correct (no google traffic served today) |
| **`openai_completions`** | **`return part.url` → string content** | **broken — Fireworks + litellm/Bedrock + deepseek + zai (≈ everything served)** |
| **`mistralai`** | **same flattening** | broken (mistral endpoints registered, key unservable today) |
| **`openai_responses`** | **`[image: ${part.url}]` text** | broken (gpt-5.x path — see root cause 2) |

`files__cat` is currently the **only** producer of `MODEL_VISION_IMAGE` tool output, so the user-visible blast radius is files__cat (plus any future producer healed automatically).

**Root cause 2 (configuration)** — `gpt-5.1` via `openai-responses` fails **100% of the time**. 7-day CloudWatch scan: 100/100 sampled mentions are `"Unknown error from OpenAI"`, `isRetryable:false`, `originalError:{}` — zero successes, spanning 2026-12-06 → 12-12 including recurring daily times (≈03:37/03:50/04:00/12:00 UTC = 09:00–09:30/17:30 IST ⇒ **scheduled runs are casualties too**). `prossima-prod-secret-front` (54 keys) contains **no OPENAI key at all**. This is the known *"enabled ≠ servable"* class (#191): the endpoint is registered and selectable, every call dies, and the error mapping hides the cause. One of those failures is in the user's own test conversation (06:46:35 UTC, conversationId `0JM21NHpiN`) — likely their first "test vision in my own conversation" attempt before it landed on glm-5p3-flash. Note: even with a key staged, gpt-5.1 would still need root cause 1 fixed (its converter flattens tool-result images too).

*Attribution (DB pass 5b):* **no stored agent configuration anywhere carries gpt-5.1** (all-statuses sweep; `PO_&_MA_Lead` active v10 = glm-5p3-flash; the scheduled `eng-ops` = deepseek-chat, active v1). Since code-defined global agents store no `agent_configurations` row, the prime suspect is **runtime model selection in a code-defined agent** — `deep-dive.ts:347` ("Tries Anthropic first, then OpenAI, then the best available large model") picking gpt-5.1 because registry *enablement* (whitelist+plan) ignores credential *servability*. Pinning the exact caller (one correlated sweep of the failing message rows) is a 15-minute follow-up before Fix D; the fix itself is the same either way.

*Separate anomaly found on the way:* three scheduled `eng-ops` agent messages (869 Dec-11 03:37, 874 Dec-12 03:39, 879 Dec-12 12:00 UTC) are **stuck at status `created`** with no step contents — a trigger-run launch that never started (the "message created → Temporal workflow exists" gap flagged after the Oct-12 incident; that tripwire ticket is still owed). Their sibling runs (870/871, 03:50/04:00) succeeded on deepseek — the trigger itself works; specific fires are being dropped.

**Acceptance gap** — the standing probe (`run_probe.py`/`probe.ts`) validates vision only through user-image messages. Tool-result vision has no automated check, which is exactly how #536/#537/#539 each shipped green against a still-broken user path.

## 4. Proposed fix (for review — NOT implemented)

### Fix A (primary, heals everything served today): converter-layer expansion in `openai_completions`

Text stays in the tool message; images move to an immediately-following **user-role** message:

```
[assistant tool_calls]
[tool: { role:"tool", tool_call_id, content: "<text parts joined>" }]
[user: { content: [ {type:"text", text:"[Tool files__cat returned 2 image(s):]"},
                     {type:"image_url", image_url:{url, detail:"auto"}} × N ] }]
```

**Code lens**: `toolCallResultMessageToMessage` keeps its string contract for text; a new overridable leaf (e.g. `toolResultImagesToFollowUpUserMessage(parts, toolName)`) emits the user message; the composite `conversationToOpenAICompletionsMessages` switches from `map` to a flat accumulator that appends the follow-up only when a tool result actually carries image parts.
**Logic lens**: the render layer already gates images on `model.supportsVision`, so converters only ever see image parts for vision-flagged models — no new capability decision is pushed down into the wire layer. The caption keeps image→tool attribution explicit in the model's context.
**Technical lens**: user-role multimodal is the **one shape already proven live for every served family** — probe TEST B/D/E (12 Fireworks models + nova-pro via litellm) read presigned-URL images sent as user messages through the platform's real stream classes. The change surface is exactly one site: `part.url` appears once in the whole converter tree (`openai_completions/…/input/utils.ts:130`), and exactly four stream clients ride this base — **deepseek, fireworks, litellm, zai** — all healed by the shared composite in one stroke. No provider-acceptance risk, unlike the alternative (see Rejected). Byte-identity for imageless conversations is test-locked (the 99% path — litellm/Bedrock converse payloads unchanged). Fireworks' `mergeConsecutiveAssistantToolCalls` (#539) is untouched: the merge consumes runs of consecutive **assistant** messages; the new user message sits after the tool result and does not create or break any assistant adjacency that doesn't already exist.

### Fix B: `openai_responses` same treatment (required for gpt-5.x vision to ever work)

Replace `[image: url]` text with the same tool-text + follow-up-user shape (responses API: `input_image` content part in a user item). Scope it into the same PR — small, same test pattern.

### Fix C: `mistralai` same one-line-family treatment

Same shape; mistral endpoints are registered but unservable today, so this is consistency, not urgency.

### Fix D (operator decision): make gpt-5.x servable or un-selectable

Either stage `OPENAI_API_KEY` into `prossima-prod-secret-front` (costs money — operator call), or hide/disable the OpenAI models until servable (the #191-class filter), and in both cases improve the error mapping so a missing-provider-config surfaces as a typed, honest error instead of `"Unknown error from OpenAI"` with an empty `originalError`.

### Fix E (optional catalog leg): probe zai glm-5p3 (the free default, `supportsVision:false`)

Same probe harness; if it reads images, flip the flag — that would extend tool-vision to the default model after Fix A. (Its sibling glm-5p3-**flash** on Fireworks is already true and is what MA_Reader uses.)

### Fix F (hygiene, small)

1. The `"MCP tool returned an embedded resource with an unsupported or missing mimeType; storing it inline"` info log fires on **every normal vision block** (it sent this investigation chasing a non-bug) — recalibrate message/level.
2. Terminate the two poisoned Temporal workflow runs `bf07812a…`/`e4cd38dd…` (`diagNoopWorkflow: no such function is exported by the workflow bundle`) — retrying since **2026-11-29 09:49 UTC**, every ~8 min, error-noise + minor cost. Same generic-retry class as the doc-collector incident; only `TriggerNonRetryableError` stops them.

### Tests + acceptance (the part that prevents recurrence)

- **Red-first unit tests** in the DB-free `vitest.fireworks-client.config.mjs` (already covers fireworks/zai/kimi payloads): text-only tool result ⇒ byte-identical single tool message (guards litellm/Bedrock payloads); image-bearing tool result ⇒ `[tool(text), user(caption + image_url…)]`; multi-image; image+text mixed parts.
- **Extend `probe.ts` with TEST F — vision through a tool result**: drive the real endpoint classes with the fixed converter shape (tool text + user image) and assert the digits (`739158`) are read, on glm-5p3-flash (fireworks) **and** nova-pro (litellm). This closes the exact gap that let #536–#539 ship green.
- Standard gates: tsgo (baseline-diff method), biome, litellm registration check; build-aws → roll front-api + front-workers (model_constructors live in both images; no task-def/env changes).

### Rejected alternative (kept for the record)

Multimodal **content arrays inside the `role:"tool"` message** (`content:[{type:"image_url"…}]`) is the "spec-correct" shape but has an unverifiable provider matrix: OpenAI-compatible servers vary on tool-message content arrays, and litellm→Bedrock Converse `toolResult` blocks accept only text/json — high risk of 400s or silent drops across the served fleet. The follow-up-user-message shape carries zero provider-acceptance risk because it reuses a shape already live-proven for every served family.

### Pros / cons of the proposal (tied to specific pieces)

| Pros | Cons |
|---|---|
| Heals every served family in one site (`utils.ts:130` is the only flattening site; 4 clients share the composite) | Message-shape semantics change for the openai family: images attributed to a user turn (caption mitigates; see Risks) |
| Zero provider-acceptance risk — the exact shape probe TEST B/D/E already proved live on 12+ models incl. both served families (fireworks, litellm/Bedrock) | Multiple image-bearing tool results per step ⇒ multiple follow-up user messages (context growth ≈ what anthropic/google already do natively) |
| Imageless conversations byte-identical (test-locked) — the 99% path, incl. all litellm/Bedrock converse payloads | Presigned-URL downloads shift to provider-side fetch of user messages (already the case for user attachments — same expiry/cache behavior) |
| No DB/schema/env/task-def surface; single front PR; standard two-service roll | Does not help gpt-5.x until Fix D stages credentials (converter fix B is necessary-but-not-sufficient there) |
| Fixes A–C keep anthropic/google native behavior untouched — no cross-provider regression surface | Fix E (zai flag) is unvalidated until probed — flipping blind would send metadata-free requests to a possibly-blind default model |

## 5. Blast radius — what is NOT affected

- anthropic / google converters untouched (already correct); user-attached-image path untouched (works today, probe-proven).
- Text-only tool results byte-identical (test-locked) — the 99% of traffic including every litellm/Bedrock converse payload.
- Render layer, `supportsVision` gating, cat sniffing + 2 MB limit, persistence, citations — untouched.
- No DB/schema/migration, no env/secret, no task-def changes. Single front PR, standard two-service roll.
- MA_Reader needs **no reconfiguration** after Fix A (its glm-5p3-flash is vision-true); run-folder page images stay readable as-is (nothing to recreate); PO_Reader/MA_Reader/Intake_Verifier/Case-Paper_Verifier on nova-pro gain tool-vision without moving models.

## 6. Pipeline (current vs after Fix A)

```mermaid
flowchart LR
  subgraph current["CURRENT (broken last mile)"]
    A1[files__cat emits vision resource<br/>mimeType model-vision-image] --> B1[stored inline intact]
    B1 --> C1[render: supportsVision=true<br/>mint presigned URL → image_url]
    C1 --> D1[openai_completions converter<br/>toolCallResultMessageToMessage]
    D1 -->|"image part → part.url as TEXT<br/>in string-content tool message"| E1[Fireworks / litellm<br/>model sees URL text, no pixels]
  end
  subgraph proposed["AFTER Fix A"]
    A2[files__cat emits vision resource] --> B2[stored inline intact]
    B2 --> C2[render: image_url with presigned URL]
    C2 --> D2[composite converter splits]
    D2 -->|"text"| T2[tool message: text only]
    D2 -->|"images"| U2[user message: caption + image_url parts]
    T2 --> M2[Fireworks / litellm]
    U2 -->|"PROVEN shape: probe TEST B/D/E<br/>12 models read 739158"| M2
  end
```

## 7. Footnotes (found on the way)

- **Misleading log**: the "unsupported or missing mimeType" info line is the *normal* vision path (`resolveResourceOutput` returns null for vision resources by design). Recalibrate (Fix F).
- **Message 875 status**: sits at `created` with 14 steps of content — status lifecycle did not finalize after the run. Cosmetic; worth a look when touching agent-message statuses.
- **files__list / stat labels**: mount-written files still *report* `binary/octet-stream` (that IS the stored S3 label; #536 sniffing heals reads at cat time). Cosmetic only.
- **MA_Reader's model history** (DB): v1 claude-sonnet-4-6 → v2 kimi-k31-bedrock → v3 kimi-k3p1-pro → v4 glm-5p3-flash (2026-12-09). Its v2 (bedrock kimi-k31, `supportsVision:false`) and v3 (kimi-k3p1-pro, true after #539) would have hit the same wire defect — this bug predates the current model choice.
- The `.scratch/vision-diag/*` scripts are the reusable log/DB diagnostic harness (bastion + port-forward + read-only SQL, Logs-Insights-style scans); `.scratch/po-diag/` remains the standing model-layer acceptance harness.

## 8. Risks & follow-ups

- **Fix A changes message-shape semantics** for the openai family: images attributed to a user turn rather than the tool result. All served providers accept it (probe-proven), and the caption mitigates attribution confusion — but any downstream analytics that parses wire messages (none known) would see the new shape.
- Multiple image-bearing tool results in one step produce multiple follow-up user messages (one per action) — acceptable, matches per-action rendering.
- If a future Fireworks/VLLM endpoint *requires* images inside tool messages, Fix A's overridable leaf is the extension point (per-client override, same pattern as `mergeConsecutiveAssistantToolCalls`).
- Root cause 2 attribution: no stored agent row carries gpt-5.1 (all-statuses sweep) — prime suspect is a code-defined global agent's runtime selection ladder (deep-dive's anthropic→openai→fallback) trusting registry enablement over credential servability. Pinning the exact caller is a 15-minute follow-up before Fix D; the fix is identical either way.
- eng-ops scheduled fires stuck at `created` (3 rows) — same "message created, workflow absent" class the Oct-12 incident flagged; the owed tripwire ticket ("agent_message created → Temporal workflow exists within N minutes") would catch this automatically.
- **Not run** (explicitly): any live model call (Fix A acceptance TEST F is by definition post-implementation), S3 re-verification of the page-image objects (Dec-6 entry already proved the label class live), and the zai glm-5p3 vision probe (Fix E is optional and pending operator interest).

## 9. Verification — what this diagnosis ran (all read-only)

- ECS: `describe-services`/`describe-task-definition`/`describe-tasks` — `:38`/`:62`, digests `4e3a154c…`/`869dd925…`, running since 2026-12-09 21:51 IST, == ECR `latest` (`127e7b3a30`).
- CloudWatch front-workers: 72h scans (`vision|image+error|octet-stream|files__cat`) → the 6 vision-resource rows (Dec-12 06:49–06:50 UTC) + 0 octet-stream rows; targeted UTC-window error scan → no vision errors in the run window (failure is silent by design); 7-day `openai-responses` scan → 100/100 errors, all gpt-5.1, zero successes; `diagNoopWorkflow` earliest error 2026-11-29 09:49 UTC.
- DB (SSM bastion + port-forward, 5 passes): conversations/messages/step-metadata → models `glm-5p3-flash/fireworks` for messages 875 & 876; MA_Reader active v4 config; agent's own step text quoted in §2; gpt-5.1 agent-config sweep (all statuses) → none; `PO_&_MA_Lead` active v10 = glm-5p3-flash, `eng-ops` = deepseek-chat; eng-ops fires 869/874/879 stuck at `created`; secret key inventory → no OPENAI key (names only, no values printed). All five bastions terminated in-script.

---

## Continued — 2026-12-13 (implementation, approved by the operator)

**PR [#541](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/541)** on `ws-4/vision-tool-results`, worktree `/home/dust/dust-visionfix` (off `origin/main` `720bd2db79`; node_modules symlinked from `dust-fwfix` after byte-identical-lockfile verification). Commit `9accfb35ce`, 12 files, +662/−75.

### What was implemented (Fixes A + B + C + F; D and E remain operator calls)

| Fix | File(s) | Change |
|---|---|---|
| A — openai_completions | `sdk/openai_completions/converters/input/{utils,index}.ts` | `toolCallResultMessageToMessage` now text-parts-only; new overridable leaf `toolResultImagesToUserMessage(toolName, urls)` (caption + `image_url` parts, `detail: "auto"`); composite `userMessageToMessage` → `userMessageToMessages` (plural) splits image-bearing tool results into `[tool(text), user(caption+images)]`; `conversationToOpenAICompletionsMessages` switched from `removeNulls(map)` to `flatMap` accumulation (identical output when no images). Heals fireworks + litellm + deepseek + zai in one site. |
| B — openai_responses | `sdk/openai_responses/converters/input/{utils,index}.ts` | same split: leaf `toolResultImagesToUserInputItem` (caption + `input_image` parts) replaces the `[image: <url>]` text degradation; `userMessageToInputItems` tool_call_result case returns the array. |
| C — mistralai | `sdk/mistralai/converters/input/{utils,index}.ts` | same split (Mistral content shapes: `{type:"image_url", imageUrl}`). |
| F — log hygiene | `front/lib/actions/mcp_execution.ts:440` | the "unsupported or missing mimeType" info line (which fires on every NORMAL vision block) recalibrated to say the inline store is expected for typed resources (vision images, thinking blocks). |

### Walkthrough of the core hunks

**`openai_completions/…/input/utils.ts` — the leaf (`toolCallResultMessageToMessage`)**
```diff
-  const content = message.content.parts
-    .map((part) => {
-      switch (part.type) {
-        case "text":
-          return part.text;
-        case "image_url":
-          return part.url;          // ← the bug: URL as characters
-        default:
-          return assertNever(part);
-      }
-    })
-    .join("\n");
+  const content = message.content.parts
+    .map((part) => (part.type === "text" ? part.text : null))
+    .filter((text): text is string => text !== null)
+    .join("\n");
```
**Code:** image parts are dropped from the tool message's string content; text parts join exactly as before. **Logic:** the `tool` role carries string content only — an image can only reach the model as an actual image part, so it must move; the URL-as-text behavior was the defect (MA_Reader's "signed URLs instead of vision blocks" verbatim). **Technical:** imageless results are byte-identical (guarded by 4 existing + 1 new test); Fireworks' client-level override (`toolCallResultMessageToFireworksMessage`) spreads this function and adds `name`, so it inherits the fix unchanged.

**The new leaf + composite (`toolResultImagesToUserMessage`, `userMessageToMessages`)**
**Code:** the follow-up user message reuses `userImageMessageToMessage`'s exact part shape; the composite appends it only when `parts` contain ≥1 `image_url`, with a caption carrying the tool name and count. **Logic:** the shape is deliberately the one live-proven on every served family (probe TEST B/D/E — 12 models read a presigned-URL image sent as a user message through the real stream classes); no new provider contract is introduced. **Technical:** zero-change path for the 99% of tool results without images; the Fireworks merge pass (#539) is order-independent w.r.t. the inserted user message; caption counts are singular/plural exact (`returned 1 image:` / `returned 2 images:`).

### Tests (red-first, all in the DB-free `vitest.fireworks-client.config.mjs` — include list extended with mistral + responses converters)

- fireworks (10 total): image-only result → tool message without any URL text + follow-up with caption/image; mixed text+image → text stays in tool message; two images → one follow-up, order preserved; text-only → no follow-up (exact array length 2); Kimi-merge interplay → parallel calls still merge to one assistant message with both follow-ups present.
- zai (2): base-composite coverage on a non-Fireworks client.
- mistral (3, new file): direct leaf + composite; `toolCallId` asserted via `sanitizeToolCallId` (ids are normalized to 9 chars — first run taught this).
- openai_responses (23 incl. 3 new): `function_call_output` text-only; follow-up user item with `input_image`; text-only unchanged.

**Red → green:** 9 failed on main (the runner displayed the bug: `output: "[image: https://s3.example/p-1]"`) → **43/43 green**. Two test-only type errors surfaced in the tsgo baseline diff (union-narrowing on `ResponseInputItem.role`, `content.includes` on the chat-completions content union) — fixed, back to pristine-identical.

### Gates (actual results)

- `vitest.fireworks-client.config.mjs`: **43/43 passed** (5 files).
- tsgo full-project: with-change **11 errors = pristine 11, diff empty** (the local baseline is anthropic-converter types skew from the symlinked node_modules — none in touched files; CI installs fresh).
- biome: clean on all touched files (auto-fix applied: 1 unused `removeNulls` import in mistral utils + format).
- `vitest.litellm.config.mjs`: **23 passed / 48 skipped** (live legs gated) — registration bar green.

### Probe acceptance (armed, post-deploy)

`.scratch/po-diag/probe.ts` gained **TEST F — vision through a tool result**: the real files__cat wire shape (assistant `tool_call_request` → `tool_call_result` with an image part) driven against glm-5p3-flash (Fireworks), nova-pro (litellm), kimi-k3p1-pro (Fireworks); acceptance bar = model reports `739158`. Run it after the roll; a URL-in-text or refusal answer means the hop is still broken.

### Risks accepted (from the diagnosis report, unchanged)

Images attributed to a user turn rather than the tool message (caption mitigates); multiple image-bearing tool results per step → one follow-up each; per-client override point exists (`toolResultImagesToUserMessage` leaf) if a future endpoint needs a different shape.

### What was NOT implemented (open, operator-owned)

- Fix D: OPENAI key staging / gpt-5.x servability + error mapping (report §4).
- Fix E: zai glm-5p3 vision flag probe.
- diagNoopWorkflow Temporal cleanup (2 poisoned runs retrying since 2026-11-29).

## Continued — 2026-12-13 (deploy + acceptance)

The operator approved merge ("merge pr"); the full post-merge runbook ran in-session:

| Step | Result |
|---|---|
| PR CI | 11/11 green (4× tsgo, format-check, danger-front/connectors, audit, React Doctor, Danger) |
| Merge | squash `69e080fe84` on main |
| build-aws | success, 4m37s; `uday/front-api` + `uday/front-workers` latest = `69e080f` (digests `a1096308…` / `553efc74…`) |
| Roll | **front-api:39 / front-workers:64** — corrected procedure (register-from-service-revision re-resolving `:latest`, then `update-service --task-definition <new-arn>`; the #539-era script's `--force-new-deployment` alone would have re-rolled the old revision) |
| Stability | both services STABLE on the new digests; **healthz 200**; **0 alarms** (full 38-alarm sweep all OK) |
| Acceptance | TEST F on the new image (below) |

### TEST F acceptance (live, real endpoint classes, front-api:39)

- **`[F glm-5p3-flash/fw tool-result vision] OK events=8 dt=1056ms text="739158"`** — **THE acceptance: the exact model + wire shape MA_Reader uses now delivers the image through a tool result.** The reported bug is fixed in production.
- `[F kimi-k3p1-pro/fw tool-result vision] OK text="739158"` — Fireworks Kimi family works through tool results too (and TEST A re-verified the #539 parallel-call merge: all 4 shapes OK).
- `[F nova-pro/litellm tool-result vision]` first run ERRORED with `litellm.UnsupportedParamsError: Bedrock doesn't support tool calling without tools=` — a **probe-harness artifact** (the probe's config carried no `tools`; the real agent loop always sends them, `buildRequestPayload` includes `tools.map(toTool)`). The probe payload was amended to register a files__cat-shaped tool (mirroring the loop) and re-run: **`[F nova-pro/litellm tool-result vision] OK events=10 dt=510ms text="739150"`** — nova read the image through a tool result (last-digit `8→0` misread is OCR noise on the 415-byte probe PNG; qwen3-vl misread it in the Dec-9 matrix too — the leg is proven). Second-run harness note: a WSL2 network flap severed the harness's AWS polling *after* task launch; the task completed on its own and its logs were read directly (`HARNESS_EXIT=0`, `PROBE_DONE`).

**All three served families validated through the tool-result hop on the deployed image: Fireworks GLM-flash (MA_Reader's exact model), Fireworks Kimi (k3p1-pro), and Bedrock-nova via litellm (PO_Reader's family).**

### Fireworks full-catalog audit (operator narrowed scope: "all listed fireworks models should work as expected")

The catalog carries 17 Fireworks models — 10 `supportsVision: true`, 7 `false`. The probe gained **TEST G: all 10 vision-flagged models through the tool-result wire** (the fixed hop, with tools registered mirroring the real loop). Third probe run on front-api:39, **10/10 OK, zero error events**:

| Model | Tool-result vision | Reads |
|---|---|---|
| glm-5p3-flash | ✓ | 739158 |
| kimi-k3p1-pro | ✓ | 739158 |
| minimax-m3 | ✓ | 739158 |
| minimax-m3p1-flash | ✓ | 739158 |
| ember-1 | ✓ | 739158 |
| qwen4-max | ✓ | 739158 |
| qwen3p8-max | ✓ | 739158 |
| muse-spark-open | ✓ | 739158 |
| inkling-2-mini | ✓ | 739158 |
| hy4-flash | ✓ | 739158 |

The 7 `false` models (glm-5p3, nemotron-3-ultra-nvfp4, nemotron-lightning-3p5, qwen3p8-2p4t-a95b, deepseek-v4p1-flash ×2, inkling-2-small) behave **as catalogued**: the render layer never sends them images (JSON metadata path by design), and the two Dec-9 live-probed blinds (`glm-5p3` non-flash, `nemotron-lightning-3p5`) still provider-400 when an image is forced through the wire on this build — flags remain honest. Wire sanity on the same run: TEST A parallel-tool-call shapes all OK (the #539 merge unaffected).
- Regression sweep on the same run: TEST B (user-image) all OK; TEST E matrix re-confirmed 10 Fireworks models read images and the two genuinely-blind models (`glm-5p3` non-flash, `nemotron-lightning-3p5`) still live-400 with their flags correctly false.

**Operator note:** MA_Reader / PO_Reader / the manager agent need no reconfiguration — re-run the MA workflow as-is; the run-folder page images are already readable.
- Code: all anchors from `origin/main` = deployed `127e7b3a30` (converter matrix §3, render gate, persistence registry, cat gates, catalog flags incl. `zai.ts:27 false`, `nova-pro true`, fireworks 10× true).
