# Change report — DSML tool-call leak filter + fast/small model reorder

| | |
|---|---|
| **Task** | Two fixes sitting uncommitted in the working tree: (A) DSML tool-call markup leaking into agent chat text — streaming filter + parser, wired into 6 model endpoints; (B) fast/small whitelisted-model lists resolving to unservable providers — every schedule-form input failed with "Unable to generate a schedule". |
| **Date** | 2026-10-22 |
| **Branch** | `ws-4/docs-ireps-scout-email` |
| **Range** | Uncommitted working tree vs `27e5a24` (HEAD at report time) |
| **Files** | 9 tracked modified + 2 new code files (+ 3 unrelated strays, §Walkthrough-3) |
| **Counts** | Tracked: +512 / −13 (of which AGENTS.md docs +435). Code: +77 / −13 tracked, +845 new lines (`dsml.ts` 424 + `dsml.test.ts` 421) |

*This report is the first execution of the new global `change-report` skill (`~/.agents/skills/change-report/`), written the same session the skill was created. The changes themselves were implemented by earlier sessions (recorded in AGENTS.md work history, 2026-10-20/21); this report documents the working-tree state as verified today.*

## What was asked / what was done

**Task A (the leak).** The daily-standup agent's replies showed literal `<｜DSML｜function_calls` junk lines between narration steps. Root cause (live-verified by the implementing session, prod `agent_step_contents`): the agent runs deepseek-chat via the LiteLLM proxy on Bedrock Converse; DeepSeek V3.x serializes tool calls in its native DSML markup (fullwidth U+FF5C bars). Bedrock mostly lifts that markup into native `toolUse`, but also emits a dangling wrapper opener as a text false-start right before the real native call — the orphan line rendered in chat. Tools did execute; only the visible text was wrong. The fix is client-side in the stream layer: a streaming filter captures DSML blocks out of text, a vLLM-semantics parser lifts them back into tool calls, and an event-stream rewriter re-emits them as real `tool_call` events — so both the junk-line mode *and* the rarer complete-block-in-text mode (markup visible, tools not executing) are healed.

**Task B (the model picks).** Every input on the agent trigger schedule form failed with "Unable to generate a schedule" — the fast/small model lists resolved to Mistral Small / Gemini via native provider APIs for which this deployment has no staged keys and no proxy model groups. The fix prepends the two models verified live through the LiteLLM proxy (GLM 4.7 Flash, Nova Lite — both Bedrock-hosted) to both ordered lists, keeping the upstream picks as fallthrough.

## Walkthrough

### 1. Task A — the DSML filter

#### `front/lib/model_constructors/stream/clients/dsml.ts` — NEW, 424 lines

The whole file is one added-file hunk; walked through by component.

**Header comment + grammar (lines 13–31) and constants (33–45)**

```ts
const DSML_MARK = "<｜DSML｜";
const INVOKE_OPENER = `${DSML_MARK}invoke`;
const INVOKE_END = "</｜DSML｜invoke>";

// Longest first so the compact `tool>` spelling never shadows `tool_calls>`.
const TOOL_BLOCKS: { opener: string; end: string }[] = [
  { opener: `${DSML_MARK}function_calls>`, end: "</｜DSML｜function_calls>" },
  { opener: `${DSML_MARK}tool_calls>`, end: "</｜DSML｜tool_calls>" },
  { opener: `${DSML_MARK}toolcalls>`, end: "</｜DSML｜toolcalls>" },
  { opener: `${DSML_MARK}tool>`, end: "</｜DSML｜tool>" },
];
```

- **Code:** the marker constant uses the FULLWIDTH vertical line `｜` (U+FF5C) — the bytes verified against prod, where ASCII-pipe variants never occur. `TOOL_BLOCKS` lists the four accepted wrapper spellings, ordered longest-first so prefix `tool>` can't shadow `tool_calls>`.
- **Logic:** the grammar mirrors vLLM's `deepseek_v32/v4` DSML parsers — the reference implementation — so parsing semantics (string attr, JSON fallback, wrapper unwrap) stay consistent with the ecosystem the models were trained/served in.
- **Technical:** hardcoding the fullwidth mark means ASCII-pipe prose can never trigger capture (cheap safety); the longest-first ordering is the classic opener-table invariant.

**`classifyOpener` (54–71) + `partialMarkLength` (74–82)**

```ts
if (head.startsWith(`${INVOKE_OPENER} `)) {
  return { kind: "capture", end: INVOKE_END };
}
if (
  head === INVOKE_OPENER ||
  KNOWN_OPENERS.some((o) => o.startsWith(head) && o.length > head.length)
) {
  return { kind: "undecided" };
}
return { kind: "unknown" };
```

- **Code:** classifies the text from a DSML marker onward into `capture` (known opener, with its end-token), `undecided` (still a proper prefix of a known opener), or `unknown`. `partialMarkLength` returns the longest suffix of the pending text that is a proper prefix of `DSML_MARK` (≤ `DSML_MARK.length − 1` = 5 chars).
- **Logic:** `undecided` is what makes streaming safe: a chunk boundary can split a marker mid-way, so the filter must wait for more text instead of deciding. `partialMarkLength` is the same idea one level down — the last ≤5 chars of any chunk might grow into a marker.
- **Technical:** both helpers are O(1)-ish (bounded scans over a 6-char mark and a 4-entry table); the ≤6-char hold-back is the maximum visible-text latency the filter can add.

**`DsmlStreamFilter` (96–198) — the streaming state machine**

Core of `drain()`:

```ts
while (true) {
  if (this.captureEnd !== null) {
    const endIdx = this.pending.indexOf(this.captureEnd);
    if (endIdx >= 0) { /* emit complete block; continue */ }
    if (atEnd) { /* emit incomplete block; return */ }
    return { segments };
  }
  const markIdx = this.pending.indexOf(DSML_MARK);
  if (markIdx >= 0) {
    // text before the mark flushes as narration; classifyOpener decides
    // capture / undecided (hold) / unknown (emit the marker verbatim)
  }
  if (atEnd) { /* flush everything as text */ }
  const hold = partialMarkLength(this.pending);
  // emit all but the held suffix as text
}
```

- **Code:** two states — free text (scanning for a marker, holding back a possible partial marker) and capturing (scanning for the block's end token). `push(delta)` accumulates into `pending` and drains; `flush()` is `drain(atEnd=true)`, which converts a still-open capture or an undecided dangling opener into an **incomplete block** instead of text.
- **Logic:** the incomplete-block-at-flush branch is the production bug's exact shape: the model emits `<｜DSML｜function_calls` with no close and no invokes as a false start; returning it as a block (not text) lets the caller drop it after recovering any complete invokes inside — the junk line vanishes while narration survives. An `unknown` DSML tag (e.g. a hypothetical `<｜DSML｜thinking>`) passes through as literal text — the filter only captures the four tool-call wrapper spellings.
- **Technical:** `indexOf` scans re-scan `pending` after each push, worst-case quadratic over a long capture — bounded in practice by block sizes (tens of tokens); no unbounded buffering outside an unterminated capture, which the end-of-stream flush always closes.

**`parseDsmlBlock` (214–283) — the parser**

```ts
const INVOKE_RE =
  /<｜DSML｜invoke\s+name="([^"]+)"\s*>([\s\S]*?)<\/｜DSML｜invoke>/g;
const PARAM_RE =
  /<｜DSML｜parameter\s+name="([^"]+)"(?:\s+string="([^"]*)")?\s*>([\s\S]*?)(?:<\/｜DSML｜parameter>|(?=<｜DSML｜parameter\s+name=))/g;
```

with `parseInvokeBody` (252–283) applying, per parameter: `string="true"` → literal string; else JSON-parse with fallback to the literal; then `unwrapWrapperArgs` (231–250) unwrapping a sole `arguments`/`input` key (vLLM's `_unwrap_wrapper_args` semantics, with JSON-string inner unwrapping); and a JSON-payload invoke variant for wrapper-less bodies.

- **Code:** `matchAll` over the invoke regex returns only complete invokes, so a truncated block yields its finished calls and drops the partial trailing one. A body with no parameter tags is parsed as raw JSON; non-object JSON or unparseable text yields `{}`.
- **Logic:** a **complete block with zero invokes is prose about DSML, not a tool call** — the caller keeps it as visible text (the false-positive guard, locked by a test). The wrapper unwrap handles models that nest the real arguments one level deep.
- **Technical:** regex parsing of a markup grammar is acceptable here because the grammar is fixed and model-emitted (not adversarial); the `PARAM_RE` lookahead alternative (`(?=<｜DSML｜parameter…)`) tolerates an unclosed parameter followed by the next one — truncated-stream recovery, not strict validation. The `/g` flag on module-level regexes is safe because `matchAll` doesn't mutate `lastIndex`.

**`extractDsmlToolCallEvents` (289–397) — the event-stream rewriter**

```ts
case "success": {
  cleanText += process(filter.flush());
  // ... emit any remaining clean text ...
  let dsmlIndex = 0;
  for (const call of buffered) {
    dsmlIndex += 1;
    const id = `dsml_${dsmlIndex}`;
    yield { type: "tool_call_started", content: { id, index: dsmlIndex - 1, name: call.name }, metadata };
    const toolCallEvent: ToolCallEvent = { type: "tool_call", content: { id, name: call.name, arguments: call.arguments }, metadata };
    aggregated.push(toolCallEvent);
    yield toolCallEvent;
  }
  yield { type: "success", content: { aggregated }, metadata };
```

- **Code:** wraps the parent endpoint's event generator. `text_delta` events are pushed through the filter and re-emitted with markup stripped; the parent's `text` flush event (which carries the RAW accumulated text) is **replaced** by the rewriter's clean accumulation; `reasoning`/native `tool_call` events pass through into the aggregate; at `success`, buffered DSML calls are emitted as synthetic `tool_call_started` + `tool_call` events with `dsml_N` ids, the aggregated array is rebuilt, and a corrected `success` closes the stream. `error` terminates the rewrite immediately.
- **Logic:** synthetic calls are buffered until the parent's text flush (or success, if the parent never flushes — markup-only output) so narration stays *before* the actions in the persisted contents, mirroring the native text-then-tool_calls ordering the rest of the pipeline expects. The parent's raw `text` event must be replaced, not appended to — otherwise the persisted content would carry the markup the deltas already stripped.
- **Technical:** this is the seam where the fix meets persistence — `agent_step_contents` is written from the aggregated events, so the rebuilt aggregate is what makes the junk disappear from the DB, not just the live stream. `assertNever` on the switch default keeps the rewriter exhaustive against future event types (a new event type becomes a compile error rather than a silent drop).

**`DsmlLiteLLMStream` / `DsmlFireworksStream` (404–424)**

```ts
export class DsmlLiteLLMStream extends LiteLLMStream {
  async *rawStreamOutputToEvents(raw: AsyncGenerator<ChatCompletionChunk>) {
    yield* extractDsmlToolCallEvents(super.rawStreamOutputToEvents(raw), this.metadata());
  }
}
```

- **Code:** two concrete subclasses whose only override delegates the parent client's event stream through the rewriter. (`DsmlFireworksStream` is identical over `FireworksStream`.)
- **Logic:** deliberately concrete subclasses, not a generic mixin — the implementing session recorded that TS forbids `super.abstractMethod` through mixins and the generic form broke endpoint inference (fireworks.test.ts type errors). 
- **Technical:** the decorator seam means endpoints opt in by changing their base class — no change to the shared `LiteLLMStream`/`FireworksStream`, so non-DSML models are untouched.

#### `front/lib/model_constructors/stream/clients/dsml.test.ts` — NEW, 421 lines

- **Code:** three describe blocks, 20 tests: `parseDsmlBlock` (8 — string/typed params, JSON-fallback literal, JSON-payload invoke, wrapper-less invokes, parallel invokes, empty complete block, truncated block keeps complete invokes only, sole-`arguments` unwrap), `DsmlStreamFilter` (7 — plain text at chunk sizes 1–64, block split across arbitrary boundaries at 7 sizes, two sequential blocks, unknown tag pass-through, **the exact production dangling-opener bytes**, incomplete-block-at-flush), `extractDsmlToolCallEvents` (6 — full event-order lock for block-in-text → `tool_call_started`+`tool_call`, narration between two blocks preserved, native tool_call passthrough into the aggregate, synthetic calls when the parent never flushes text, false-positive complete block kept as text, stop-after-error).
- **Logic:** the chunk-size sweeps are the real rig — the filter's whole risk surface is chunk boundaries splitting markers, so every behavior is re-verified at sizes 1–64. The production-bytes test (`"…get user information:\n\n<｜DSML｜function_calls"` with no close) pins the observed leak shape so it can never regress.
- **Technical:** the tests assert the **event stream contract**, not filter internals — event type sequences, delta text equality, aggregated content shape — so they survive refactors of the filter while locking what the agent loop consumes. `@vitest-environment node`; DB-free.

#### The 6 endpoint files — identical two-line swaps

Representative (`deepseek_deepseek_chat_global_litellm.ts`); the other five are byte-identical in shape:

```diff
-import { LiteLLMStream } from "@app/lib/model_constructors/stream/clients/litellm";
+import { DsmlLiteLLMStream } from "@app/lib/model_constructors/stream/clients/dsml";
 export class DeepSeekDeepSeekChatGlobalLiteLLMStream extends WithDeepSeekChatConfig(
-  LiteLLMStream
+  DsmlLiteLLMStream
 ) {
```

Applied to: `deepseek_deepseek_chat_global_litellm.ts` and `deepseek_deepseek_v3p2_global_litellm.ts` (the actual leakers), `bedrock_glm_5_global_litellm.ts`, `bedrock_glm_4_7_global_litellm.ts`, `bedrock_glm_4_7_flash_global_litellm.ts` (same DSML family, insurance), and `z_ai_glm_five_dot_two_global_fireworks.ts` (via `DsmlFireworksStream`).

- **Code:** import + base-class swap only; no behavioral code in the endpoint files themselves.
- **Logic:** the leakers get the fix; the GLM siblings get it as insurance since they share the DSML serialization family.
- **Technical:** each endpoint keeps its own pricing/comments untouched — the swap is the minimal diff that routes the endpoint's stream through the rewriter.

### 2. Task B — the model reorder

#### `front/lib/api/assistant/models.ts` — 3 hunks, +26

Hunk 1 — imports (from `@app/types/assistant/models/bedrock`, both configs pre-existing):

```diff
+import {
+  GLM47FLASH_MODEL_CONFIG,
+  NOVALITE_MODEL_CONFIG,
+} from "@app/types/assistant/models/bedrock";
```

Hunks 2–3 — the two ordered lists, each prepending the servable pair (with a 25-line comment above the first, not quoted here):

```diff
 const ORDERED_FAST_MODEL_CONFIGS: ModelConfigurationType[] = [
+  GLM47FLASH_MODEL_CONFIG,
+  NOVALITE_MODEL_CONFIG,
   MISTRAL_SMALL_MODEL_CONFIG,
   GEMINI_3_5_FLASH_CONFIG,
 ];
```
```diff
 const ORDERED_SMALL_MODEL_CONFIGS: ModelConfigurationType[] = [
+  GLM47FLASH_MODEL_CONFIG,
+  NOVALITE_MODEL_CONFIG,
   GPT_5_MINI_MODEL_CONFIG,
   ...
```

- **Code:** `getFastestWhitelistedModel` / `getSmallWhitelistedModel` (pre-existing functions, unchanged) walk these ordered lists and return the first config that passes the whitelist/plan/region filter — so prepending changes the pick whenever the new leads are enabled for the workspace.
- **Logic:** the comment records the causal chain: "enabled" (whitelist+plan+region) ≠ "servable" (credentials/endpoint exist); every upstream default resolves to an unstaged native provider, so the pick failed at generation time; GLM 4.7 Flash and Nova Lite were verified live through the proxy **including the forced `set_schedule` tool call the cron generator relies on** — deepseek-chat answers a forced tool_choice in plain text and must not lead these lists.
- **Technical:** the upstream picks remain as fallthrough and self-heal if their providers are ever staged; both servable leads are `largeModel: true`, so a non-upgraded plan still falls through to the unservable upstream picks (the known gap — no `largeModel: false` config is servable in this deployment). Web summarization prefers hardcoded providers and is NOT healed by this reorder.

#### `front/lib/api/assistant/models.test.ts` — 1 hunk, +40/−1

```ts
const SERVABLE_PROVIDERS = new Set<ModelProviderIdType>(["bedrock", "deepseek"]);
it("resolves the fast pick to a servable provider", async () => {
  ...
  expect(SERVABLE_PROVIDERS.has(fast.providerId)).toBe(true);
});
```

- **Code:** a new `describe` with two tests (fast pick, small pick), each building a workspace + internal-admin auth and asserting the resolved model's `providerId` is in `SERVABLE_PROVIDERS`.
- **Logic:** the test locks the **seam** (the pick must be servable) rather than the exact model — the rationale lives on `ORDERED_FAST_MODEL_CONFIGS`, per its comment. The comment on the describe records the live failure this test guards ("Unable to generate a schedule" for every schedule-form input).
- **Technical:** DB-backed test (WorkspaceFactory) — needs the test postgres; a model swap that reintroduces an unservable lead turns it red immediately.

### 3. Docs and strays

- **`AGENTS.md` (+435)** — three work-history sections added by earlier sessions (the DSML leak record, the workspace-switch membership fix, the Phase F gap analysis). Docs only; no code effect.
- **`front/public/privacy.html`, `front/public/terms.html` (untracked strays)** — legal-page copies from the prepaid-branch work (known from history: main has no such pages); not part of either task.
- **`front/scripts/tmp_audit_models.ts` (untracked stray)** — throwaway audit script from the Task B investigation.

These three strays are listed so the file set matches `git status` exactly; they should be deleted or intentionally added before any bulk staging on this branch.

## Architecture impact

**Task A** sits in the `model_constructors` stream layer, where every endpoint composes a provider config mixin over a stream-client base class. The fix is a decorator at the `rawStreamOutputToEvents` seam of 6 of those endpoints — the event stream they emit is the model layer's public contract to the agent loop, and `agent_step_contents` is written from the aggregated events, so the rewriter's rebuilt aggregate is what heals persisted messages (not just the live stream). No shared client changed; the other endpoints keep the plain clients.

```mermaid
flowchart LR
  subgraph serving["Serving stack (unchanged)"]
    L[LiteLLM proxy] --> B[Bedrock Converse / Fireworks]
  end
  B -->|"chunks: text deltas with DSML markup / native tool_calls"| EP["Endpoint class<br/>(6 DSML-family endpoints)"]
  EP --> DSML["DsmlLiteLLMStream / DsmlFireworksStream<br/>rawStreamOutputToEvents"]
  DSML --> F["DsmlStreamFilter<br/>hold back ≤6 chars, capture blocks"]
  F -->|"narration (stripped)"| OUT["ModelResponseEvent stream"]
  F -->|"complete/incomplete block"| P["parseDsmlBlock"]
  P -->|"DsmlToolCall[]"| OUT2["tool_call_started + tool_call (dsml_N)<br/>buffered to text flush / success"]
  OUT --> AGENT["Agent loop → agent_step_contents"]
  OUT2 --> AGENT
```

**Task B** sits in the model-selection helper consumed by every "pick a cheap/fast model" call site: the schedule/cron generator (the reported breakage), plus notifications helpers, `project_task` analyze/merge, web summarization, and voice-agent finding (all `getSmallWhitelistedModel` consumers found by search). One list change redirects all of them to proxy-servable Bedrock models.

```mermaid
flowchart TD
  S["Schedule form / cron generator<br/>+ notifications, project_task, summarization, voice finder"] --> GF["getFastestWhitelistedModel / getSmallWhitelistedModel"]
  GF --> L1["ORDERED lists, now led by<br/>GLM47FLASH + NOVALITE (Bedrock via LiteLLM — servable)"]
  L1 -->|"filtered first pick"| P["generation succeeds"]
  L1 -->|"plan filters out leads"| L2["Upstream picks (Mistral / Gemini / GPT-5-mini / Haiku)<br/>native providers — unstaged here"]
  L2 -.->|"before the reorder, this was the only path"| F2["'Unable to generate a schedule'"]
```

**Deployment coupling:** both fixes live in the model layer, which ships in **front-api and front-workers** — the deploy owed from the work history stands; until the roll, prod keeps leaking and the schedule form keeps failing.

## Pros and cons

**Task A**
- ✅ Root-caused to the byte (fullwidth bars verified against prod) before coding; the exact production shape is a locked regression test.
- ✅ Heals both failure modes: junk lines (dangling opener dropped) and the rarer complete-block-in-text (calls now execute synthetically with `dsml_N` ids instead of rendering as markup).
- ✅ Surgical blast radius: only the 6 DSML-family endpoints change; non-DSML models take the plain clients and are untouched.
- ✅ False-positive guard: a complete block with zero invokes is prose and stays visible.
- ❌ Client-side healing of a server-side lift failure — the proxy/Bedrock lift bug remains upstream; if serving behavior changes, the parser must track the grammar (vLLM semantics chosen deliberately to stay aligned).
- ❌ Opt-in-by-swap means every future DSML-family endpoint must remember to extend the Dsml clients — nothing enforces it for new models.
- ❌ Small constant costs on every text delta of those 6 endpoints (marker scan + ≤6-char hold-back; buffered calls wait for the text flush).

**Task B**
- ✅ The reported breakage (schedule form) is fixed by routing picks to models verified live through the proxy, forced `set_schedule` tool call included.
- ✅ Upstream picks stay as fallthrough and self-heal if their providers are ever staged.
- ❌ Deployment-specific ordering hardcoded in a shared upstream-shaped file — a future merge from upstream needs the comment (and this report) as the guardrail.
- ❌ Known gap stays open: both servable leads are `largeModel: true`, so non-upgraded plans still resolve to unservable picks; no `largeModel: false` config is servable in this deployment.
- ❌ Web summarization is not healed (prefers hardcoded providers) — out of scope, documented.

## Risks & follow-ups

1. **Deploy owed** — both fixes ride the next front-api + front-workers roll; verify after deploy by watching for `dsml_` tool-call ids in `agent_step_contents` and by one schedule-form submission.
2. **Strays before staging** — `privacy.html` / `terms.html` / `tmp_audit_models.ts` must be removed or intentionally added; a bulk `git add -A` on this docs branch would sweep them into a PR.
3. **DB-flaky local verification** — the local postgres 18 cluster died silently twice during this session's verification (see below); if a future local run fails with ECONNREFUSED on 5433, restart the cluster before suspecting the code.
4. **Comment/code drift** — the long comment on `ORDERED_FAST_MODEL_CONFIGS` narrates live-verified provider facts; future provider staging should update it in the same change.

## Verification

- **Fresh, this session** (command: `cd front && NODE_ENV=test DB_SSL=disable FRONT_DATABASE_URI=postgres://test:test@localhost:5433/dust_front_test npx vitest run lib/model_constructors/stream/clients/dsml.test.ts lib/api/assistant/models.test.ts`):
  **2 files passed, 41 tests passed (exit 0, 40.9s)** — `dsml.test.ts` 20/20 (filter, parser, event rewriter incl. the production dangling-opener bytes), `models.test.ts` 21/21 (incl. the two new servable-pick seam tests).
- **Not run this session:** full `model_constructors` suite (243 tests), `tsgo` typecheck, biome — reported by the implementing session (AGENTS.md, 2026-10-20: "tsgo 0 errors, biome clean, model_constructors suite 243 passed"), not re-verified here.
- **Environment note:** the run needed the documented local recipe (postgres restarted onto 5433, test DB `dust_front_test`); the first two attempts failed on the cluster's silent crash, not on the code.
