# Change report — 2026-11-18: schedule generator "finish_reason stop" tool-call drop

**Task:** "Scheduler is not working, fetch the reason" → then "implement this fix … before pushing, creating pr and merging, make sure the error is gone."
**Date:** 2026-11-18 · **Branch:** `ws-4/schedule-gen-stop-toolcalls` (worktree `/home/dust/dust-schedfix`) · **Merged:** PR #469 → main `45c1f3a1f3` · **Deployed:** front-api `:33` / front-workers `:57`, images `uday/front-api@32f0a5ee` / `uday/front-workers@aeab8156` (build `45c1f3a`, pushed 20:21–20:22Z, rolled 20:32Z).
**Fixed point:** `ccc0efd6f9` (main before the branch) · **Task commit:** `305c6e3ce2` · **Files:** 3 · **+267 / −5.**

## What was asked / what was done

**Asked:** the agent-builder *Create Schedule* form failed on every input with "Unable to generate a schedule. Please try rephrasing." (7/7 attempts, workspace `hc0OPCW2em`, 2026-11-18 10:13–10:14Z). Diagnose (previous turn), then implement the proposed converter fix, verify the error is gone *before* push/PR/merge, ship it.

**Done:** the OpenAI-completions stream converter's `finish_reason: "stop"` branch now materializes accumulated tool calls exactly like the `"tool_calls"` branch. LiteLLM/Bedrock ends **forced** tool-call streams (`tool_choice` names the function) with `"stop"`; the old code discarded the accumulated `toolCalls` map on that branch, so the schedule generator's forced `set_schedule` call vanished between the wire and the app — "LLM Success", 41 tokens, zero actions. Two red-first tests seed the byte-captured production chunks; the fix is 10 lines of branch merge plus comments.

## Walkthrough

### `front/lib/model_constructors/sdk/openai_completions/converters/output/utils.ts` — the fix (hunk 1, the only change to prod code)

```diff
     switch (finishReason) {
       case "stop":
-        for (const e of flushAccumulated(acc, metadata, aggregated)) {
-          yield e;
-        }
-        break;
       case "tool_calls": {
         for (const e of flushAccumulated(acc, metadata, aggregated)) {
           yield e;
         }
+        // Both finish reasons must materialize accumulated tool calls: some
+        // providers end a FORCED tool call stream with "stop" instead of
+        // "tool_calls" (observed live on LiteLLM/Bedrock GLM 2026-11-18 —
+        // the schedule generator's forced set_schedule call was silently
+        // dropped, failing every "Create Schedule" attempt). Calls missing an
+        // id or name (truncated stream) stay dropped.
         for (const entry of toolCalls.values()) {
           if (!entry.id || !entry.name) {
             continue;
```

- **Code:** the two `case` labels now fall through into one shared body. `flushAccumulated` emits pending reasoning/text, then every entry in the `toolCalls` accumulator map with both `id` and `name` is converted to a `ToolCallEvent` (arguments via `parseToolArguments`, `{}` fallback for malformed JSON), pushed into `aggregated`, and yielded. Identical statements that previously existed only under `"tool_calls"`; the deleted lines were the `"stop"`-only text flush + `break`.
- **Logic:** the converter's contract is "a complete tool call on the wire becomes a `tool_call` event." The finish reason is provider metadata, not a completeness signal — the per-entry `id && name` guard already encodes completeness. Making `"stop"` drop the map meant a provider labeling choice silently deleted data the app had fully received. One path for both labels restores the invariant.
- **Technical:** behavior change is strictly additive: streams ending `"stop"` **with** tool-call deltas previously yielded zero tool-call events (100% data loss for that shape), now yield them; streams ending `"stop"` **without** deltas hit an empty map and are byte-identical to before. Truncated calls (missing id/name) stay dropped by the untouched guard. `"length"`/`"content_filter"` branches unchanged (they `return` an error event). No allocation or ordering change beyond the emitted events themselves; `toolCalls.values()` iteration order (insertion order) matches the `"tool_calls"` path consumers already handle.

### `front/lib/model_constructors/sdk/openai_completions/converters/output/utils.test.ts` — new file (177 lines)

- **Code:** first test suite for this converter (mirrors the `anthropic_ai/converters/output/utils.test.ts` idiom). A local `chunk()` builder produces `ChatCompletionChunk`s; `collect()` drives `rawOutputToEvents` over an async generator and gathers `ModelResponseEvent`s. Four cases:
  1. **production fixture** — the byte-captured 6-chunk sequence from `repro_A_stream.jsonl` (empty delta → `tool_calls` delta with `id`/`name` → `tool_calls` args delta `{"cron":"0 9 * * *","timezone":"Asia/Calcutta","type":"cron"}` → `finish_reason:"stop"` → empty delta → usage). Asserts a full `tool_call` event (id `tooluse_K8uEDUjNaawYKSW4od92QG`, parsed args object) **and** its presence in `success.aggregated` — the list downstream action-reading consumes.
  2. text-only stop stream → still text-only (false-positive guard).
  3. args-only delta then stop (no id/name) → still no `tool_call` (truncation guard parity).
  4. `finish_reason:"tool_calls"` path → still emits (regression lock on the pre-existing behavior).
- **Logic:** case 1 is the test that failed on main (red) and passes with the fix; cases 2–4 pin everything the fix must NOT change. The fixture bytes are the exact production failure, so a future refactor cannot "fix" the test by softening the shape.
- **Technical:** pure unit test, DB-free, no network — runs in the model_constructors vitest lane (`lib/model_constructors/test/vite.config.js`). `usage` chunk exercises the final `token_usage` + `success` emission order.

### `front/lib/model_constructors/stream/clients/dsml.test.ts` — new `DsmlLiteLLMStream` describe block (+85 lines, import line widened)

- **Code:** imports `BedrockGlm47FlashGlobalLiteLLMStream` (the production endpoint class — `WithGlm47FlashConfig(DsmlLiteLLMStream)`) and `GLM47FLASH`. New `litellmChunk()` builder uses the **real** production response id (`chatcmpl-190715aa-…`, from the captured trace). One test: the same forced-call production bytes driven through `endpoint.rawStreamOutputToEvents(...)` — i.e. converter **composed with** the DSML extractor — asserting the `tool_call` survives with its **native** `tooluse_…` id (not rewritten to a synthetic `dsml_N` id) and lands in `success.aggregated`.
- **Logic:** the DSML extractor (`extractDsmlToolCallEvents`) rewrites the stream and re-builds the final `success` event; this test locks the composition so a converter fix cannot be silently re-swallowed one layer up, and vice versa. The native-id assertion distinguishes pass-through (correct here) from DSML-lifted synthesis (only for calls embedded in text).
- **Technical:** DB-free; instantiates the endpoint with a dummy `LITELLM_API_KEY` (no request is made — only the pure event-conversion path runs; the OpenAI client is lazy). This is also the pre-deploy end-to-end proxy: same class prod runs, same bytes prod received.

## Architecture impact

```mermaid
flowchart LR
  subgraph before-fix["before (both branches distinct)"]
    A1[LiteLLM/Bedrock stream\ntool_calls deltas + finish stop] --> B1["rawOutputToEvents\ncase stop: flush text only"]
    B1 -->|tool calls DROPPED| C1[No schedule action generated → 500]
  end
  subgraph after-fix["after (shared body)"]
    A2[LiteLLM/Bedrock stream\ntool_calls deltas + finish stop] --> B2["rawOutputToEvents\ncase stop / tool_calls:\nflush text + emit complete calls"]
    B2 -->|tool_call event| D[DsmlLiteLLMStream extractor\npasses native calls through]
    D --> E[runMultiActionsAgent → actions]
    E --> F["set_schedule(cron 0 9 * * *, Asia/Calcutta)"]
  end
```

- **Layer:** `sdk/openai_completions` output converter — the lowest shared parse layer for every OpenAI-shape host (litellm, openai, deepseek, fireworks, xai, z.ai). The change is intentionally at this layer, not in `DsmlLiteLLMStream` (too narrow) or the proxy config (fragile coupling).
- **Direct consumers whose behavior shifts:** every caller of `runMultiActionsAgent` with `forceToolCall` — schedule generation (`text_as_cron_rule` route + `schedules_management` MCP tool), `agent_suggestion`, `template_suggestion`. All resolve to `glm-4-7-flash` first (fast/small lists since #321), so all were broken on this shape and all heal.
- **Unaffected:** agent loops (`tool_choice: auto` → finish `"tool_calls"`, the always-working branch — proven 3/3 live); DSML-lifted calls (synthesizer path untouched); every stop stream without tool-call deltas.
- **Deploy order:** none — code-only, no migration, no env, no TF. The merged-tree backstop suite + build-aws on main validated the artifact actually rolled.

## Pros and cons

**Pros**
- Restores the converter's data-completeness invariant at the correct layer; provider-agnostic (any host that labels forced-call streams `"stop"` is covered, not just this litellm build).
- One 10-line branch merge heals four features at once (schedule form, schedules MCP tool, agent/template suggestions).
- Test fixtures are byte-captured production chunks — the regression test cannot drift from the real wire shape.
- Truncation guard untouched: incomplete calls still dropped, so no corrupt id-less actions can appear.

**Cons**
- Shared converter means every OpenAI-shape endpoint's `"stop"` path changes behavior at once (bounded: only streams carrying tool-call deltas + stop — previously always a total loss, but wide in principle).
- The comment pins the observation to a date/provider; if the proxy later fixes its finish-reason mapping, both branches simply agree (harmless), but the extra events remain a behavioral fact future debugging must know.
- The live-verification probe (bastion + tunnel) is not CI-encodable; CI coverage of the wire shape relies on the captured fixture staying representative.

## Risks & follow-ups

- **Providers that emit tool-call deltas *and* expect them ignored on stop** would now see calls materialized — none known; OpenAI semantics say deltas are data, and the pre-fix behavior was silent data loss.
- **Partial argument truncation**: a stream cut mid-args after id+name arrived yields `arguments: {}` (parse fallback) rather than nothing — pre-existing on the `"tool_calls"` branch, now shared. Acceptable; callers treat `{}` as malformed input.
- **Operator leg:** re-test the Create Schedule form in the browser ("Run every day at 9 am." → cron `0 9 * * *`, Asia/Calcutta). Post-deploy logs show 0 schedule-gen errors, but no user attempt has hit the route since the roll.
- **Known gap (unchanged, from #321):** "enabled" (whitelist+plan+region) ≠ "servable" (credentials/endpoint exist) in model enablement.
- Housekeeping: worktree `/home/dust/dust-schedfix` can be removed; diagnostics in `~/.scratch/sched-diag-1118/` (traces, chunk dumps, probe + live-verify scripts).

## Verification

| Check | Command | Result |
|---|---|---|
| Red on main (converter) | vitest, fix stashed | 1 failed (`emits complete tool calls … stop`) / 3 passed |
| Red on main (dsml endpoint) | vitest `-t "production bytes"`, fix stashed | 1 failed / 22 skipped |
| Green focused | vitest both files | 27/27 passed |
| Neighbor suites | vitest `stream/clients/` (dsml+fireworks+zai) | 25/25 passed |
| Full tree | vitest `lib/model_constructors/` | 251 passed, 114 skipped (live-gated) |
| tsgo | `tsgo --noEmit -p tsconfig.json` ×2 (after edits, after biome) | exit 0, 0 errors, binary verified 7.0.0-dev |
| biome | check + `--write` (import order only) then re-check | clean |
| **Live pre-push proof** | production endpoint class + captured request vs live LiteLLM proxy (bastion tunnel), 3 passes | 3/3 PASS — `tool_call_started,tool_call,token_usage,success`; `set_schedule("0 9 * * *", Asia/Calcutta)` each pass |
| PR CI | `gh pr checks 469` | all pass (4× tsgo, format-check, 2× danger, react-doctor skip) |
| Build | build-aws on merge `45c1f3a` | success; `uday/front-api@32f0a5ee`, `uday/front-workers@aeab8156` pushed 20:21–20:22Z |
| Deploy | `deploy_gate.sh deploy front-api front-workers` | gate 3/3 exit 0 → roll → stable → post-deploy COMPLETE |
| Running fleet | describe-tasks vs ECR | tasks started 20:32Z run exactly the merge digests; defs `:33`/`:57` |
| healthz | `GET /api/healthz` | 200 |
| Alarms | describe-alarms, StateValue != OK | NONE |
| Post-deploy errors | CW filter `"Failed to generate schedule rule"` since roll | 0 events |

*Note: earlier AGENTS.md guidance said ECR repos are `dust/front*` — services actually pull `uday/front*` (verified live from running task image URIs). The `dust/*` repos still exist but are stale (latest = Nov-05).*
