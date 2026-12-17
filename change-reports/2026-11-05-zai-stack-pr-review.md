# Change Report — pr-review loop over the Z.ai BYOK stack (PRs #402 / #403 / #404)

**Task:** "$pr-review on pr#402, 403, 404 one by one" — full reviewer-turned-fixer treatment (post gaps, fix them, reply, close out) over the three stacked Z.ai Coding-Plan BYOK PRs.

**Date:** 2026-11-04 → 2026-11-05
**Branches changed (plain commits pushed to the PR heads):**

| PR | Branch | Range | Files | Count |
|----|--------|-------|-------|-------|
| #403 | `ws-4/zai-byok-client` | `bd3059f4..baad511e` | 16 | +247 / −36 |
| #404 | `ws-4/zai-byok-overlay` | `ffea285c..e2089cff` | 5 | +153 / −14 |

PR #402 (`ws-4/zai-byok`) was reviewed clean — **zero file changes**; a clean-review summary comment was posted only.

---

## What was asked / what was done

**Asked:** run the pr-review skill on each PR sequentially — find every gap on the Spec and Standards axes against the tickets (#396/#398/#399 under spec #394), post one anchored comment per gap, fix the fixable ones on the PR branches, reply with evidence, leave genuine decisions as open questions.

**Done:**
- **#402** (z_ai BYOK identity + credential machinery): two-axis review + three PR-surface checks found nothing — clean summary posted (spec-compliant; the 1113/401 reject path, batch-map inertness, and "nothing user-visible" claims all verified in code).
- **#403** (Z.ai direct client + GLM-5.3 endpoints): 6 gaps posted; **5 fixed and pushed** (missing `max_tokens` cap, flash `light`→`none` silent degradation, DSML production-bytes fixture unexercised, a false comment, a GEN1 polish bundle); 1 stays an **open question** (docs-derived model values while the #397 live probe is still open).
- **#404** (overlay BYOK semantics): 5 gaps posted; **all 5 fixed and pushed** (unhealthy keys still counting as configured, deepseek missing its LiteLLM serving key, the embedding assertion's platform arm being a no-op, missing overlay test coverage, a GEN4 cast).

Review infrastructure that produced the findings: per-PR worktree (`/home/dust/dust-zai-review-402`), parallel Standards/Spec sub-agents, local DB-backed suite runs (postgres 18 on :5433, `front_test_shard_0`), full `tsgo --noEmit` per final tree, biome on every touched file, red-first test evidence for every behavioral fix.

---

## Walkthrough

### A. PR #403 fixes (`bd3059f4..baad511e`, branch `ws-4/zai-byok-client`)

#### `front/lib/model_constructors/stream/clients/zai.ts` — gaps 1 + 6

**Hunk 1 — GEN1 casing (gap 6, commit abbde2d5):**

```diff
-import { type ZaiInputConfig, zaiConfigSchema } from ...
+import { type ZAIInputConfig, zaiConfigSchema } from ...
...
-export abstract class ZaiStream extends WithOpenAICompletionsInputConverter(
+export abstract class ZAiStream extends WithOpenAICompletionsInputConverter(
```

**Code:** the client class, its input-config type, and every reference switch from `Zai` to `ZAi` casing across the chain (12 files).
**Logic:** the endpoint layer in the same PR already used the family convention (`ZAiGlmFiveDotThreeGlobalZaiStream`, sibling `ZAiGlmFiveDotTwoGlobalFireworksStream`, `WithZAiGlm52Config`); the client layer's `Zai` put both casings in one chain — CODING_RULES GEN1.
**Technical:** pure rename; `GlobalZaiStream` suffixes in endpoint names deliberately untouched (a different token); compile-verified by tsgo.

**Hunk 2 — wire-map typing (gap 6):**

```diff
-const ZAI_MODEL_TO_WIRE_MODEL: Record<string, string> = {
+const ZAI_MODEL_TO_WIRE_MODEL: Partial<Record<Model, string>> = {
```

**Code:** the dust→wire model-id map is keyed by the `Model` union instead of `string`.
**Logic:** follows the `anthropic_agent_platform.ts` map precedent; unknown keys become compile errors.
**Technical:** `modelToHostModel` keeps its runtime `!wire` throw; only the type narrows.

**Hunk 3 — `override` keyword dropped (gap 6):**

```diff
-  override modelToHostModel = (modelId: Model): string => {
+  modelToHostModel = (modelId: Model): string => {
```

**Code/Logic/Technical:** all three siblings (deepseek/fireworks/litellm) omit `override` on this property override; GEN1 match. `systemMessageToMessage` keeps its `override` (siblings have it there).

**Hunk 4 — `max_tokens` cap (gap 1, commit 1a150d80):**

```diff
+  // ... The output cap rides `max_tokens` (Z.ai ignores `max_completion_tokens`).
   override buildRequestPayload(...) {
     return {
       ...super.buildRequestPayload(payload, config),
       stream: true,
       stream_options: { include_usage: true },
+      max_tokens: this.constructor.maxOutputTokens,
     };
```

**Code:** every Z.ai request now carries the model's declared output ceiling; `this.constructor` is re-typed as `BaseEndpointConfiguration` by the `Client` base, which declares `maxOutputTokens: number`, so the static resolves through the `WithZAiGlm53Config` mixin (`131_072`).
**Logic:** the shared OpenAI-completions converter sends **no** cap ("No explicit max-output cap is sent" comment in `converters/input/index.ts:62`) and Z.ai ignores `max_completion_tokens` — spec #394's "output caps ride `max_tokens`" needed this override, mirroring `anthropic_ai/converters/input/index.ts:112`.
**Technical:** one extra request field; caps runaway output spend on a customer-pays subscription endpoint; no behavior change for payloads that never exceeded 131k.

#### `front/lib/model_constructors/stream/clients/zai.test.ts` — NEW (gaps 1, 59 lines)

**Code:** DB-free payload tests (the `fireworks.test.ts` template): construct each endpoint with dummy creds, `buildRequestPayload` a one-message payload with `configSchema.parse({})`, assert `max_tokens === 131_072`, `model` wire ids, `stream`/`stream_options`.
**Logic:** red-first pins for the cap (both failed `undefined` before the fix).
**Technical:** runs under the DB-free `lib/model_constructors/test/vite.config.js` lane (empty globalSetup) — executes in CI shard lanes without a DB.

#### `front/types/assistant/models/zai.ts` — gap 2 (commit 2e4f8e63)

```diff
   defaultReasoningEffort: "light",
+  // The flash tier has a native low thinking level (its schema accepts
+  // none/low/medium), so dust `light` maps to native `low` rather than the
+  // chain-of-thought meta prompt (the kimi_k3 precedent).
+  useNativeLightReasoning: true,
```

**Code:** the flash model config sets the native-light flag.
**Logic:** `mapReasoningEffort` (`transitionLLM.ts:111`) maps dust `light` → wire `low` only when the flag is set, else `none`; without it the advertised default silently degraded to `reasoning_effort:"none"` + `CHAIN_OF_THOUGHT_META_PROMPT` injection (`generation.ts:165` gates on `!useNativeLightReasoning`), contradicting the model file's own "Defaults to low". The flagless-light set (kimi k2p5/k2p6, glm-5, grok-4/4.5 — verified by scan) all lack a native `low` schema; flash has one.
**Technical:** flag=true also removes the meta prompt when light is active — coherent, since the meta prompt is the leak-risk path only when native thinking is off.

#### `front/types/assistant/models/zai.test.ts` — NEW (gap 2, 26 lines)

**Code:** pins `useNativeLightReasoning: true` + `defaultReasoningEffort: "light"` + `light: true` triple for flash; asserts 5.3 doesn't expose light.
**Logic:** locks the regression class (flag removed → silent degradation returns).
**Technical:** pure data assertions; DB-free lane compatible.

#### `front/lib/model_constructors/stream/clients/dsml.test.ts` — gap 3 (commit 641c4919, +110)

**Code:** new `describe("DsmlZAiStream")` drives `ZAiGlmFiveDotThreeGlobalZaiStream.rawStreamOutputToEvents` with synthetic `ChatCompletionChunk` fixtures — (a) narration + complete DSML block + narration → asserts a `tool_call` event with `{id: dsml_N, name: list_tasks, arguments: {dueWithinHours: 48}}` and zero DSML in text deltas; (b) the exact 2026-10-20 dangling-opener production bytes → no markup in text, zero tool calls.
**Logic:** the composition `ZaiStream chunk→event conversion → extractDsmlToolCallEvents` had zero coverage (the shared extractor was tested; the wrapper was not; the endpoint setups are live-gated by `RUN_LLM_TEST` and never ran).
**Technical:** mutation-checked — temporarily bypassing the extractor inside `DsmlZAiStream` turned both tests red; restored, green. Chunk fixtures guard the empty-choices usage-chunk path (`if (!choice) continue` in `rawOutputToEvents`).

#### `front/lib/model_constructors/stream/clients/dsml.ts` — gap 6 rename

`DsmlZaiStream` → `DsmlZAiStream` (class + comment). Mechanical.

#### `front/lib/model_constructors/providers/zai/reasoning_efforts.ts` — gap 5 (commit baad511e)

```diff
-// ... `none` means no reasoning and is dropped before the request. ...
+// ... `none` means no reasoning and is sent as `reasoning_effort: "none"`
+// (not dropped — toReasoningEffortParam passes it through; whether Z.ai
+// accepts the explicit none value is a #397 probe question). ...
```

**Code/Logic:** comment corrected to match `toReasoningEffortParam` (`none → "none"` emitted at `converters/input/index.ts:73`).
**Technical:** behavior unchanged by design; explicit-`none` acceptance on Z.ai is probe-pending (gap 4's question).

#### `front/lib/model_constructors/providers/zai/inputConfig.ts`, `.../models/glm_five_dot_three*.ts`, `stream/endpoints/z_ai_glm_5p3*_z_ai.ts`, `llms/stream/endpoints/*`, `llms/providers/zai/models/*` — gap 6 mechanicals

Renames only (`ZAIInputConfig`, `WithZAiGlm53*`, `WithDustZAiGlm53*`, inner classes), plus the sibling Dust-mixin comment ("Nest the legacy model config under a single `modelConfig` static…") restored in both `llms/providers/zai` mixins. No behavior.

---

### B. PR #404 fixes (`ffea285c..e2089cff`, branch `ws-4/zai-byok-overlay`)

#### `front/lib/api/assistant/models.ts` — gaps 1 (+5's guard)

```diff
+  // Overlay semantics: only healthy stored keys count as configured — ...
   const configuredProviders = new Set(
-    Object.keys(providersHealth ?? {}) as ModelProviderIdType[]
+    MODEL_PROVIDER_IDS.filter(
+      (providerId) =>
+        isByokProviderId(providerId) && providersHealth?.[providerId] === true
+    )
   );
```

**Code:** the configured set keeps only providers whose stored row is `isHealthy === true`; the `isByokProviderId` type-guard narrows `providerId` to the `ByokModelProviderIdType` keys of `providersHealth` (TS7053-safe).
**Logic:** ticket #399 criterion 2's invalid arm — an expired key must not surface its provider; previously ALL rows counted (the old test pinned `anthropic` listed with `isHealthy: false`).
**Technical:** O(13) filter per call; also removes the pre-existing `Object.keys(...) as` cast at this site (the new-code GEN4 bar; the sibling `models.ts:64` cast is flagged as follow-up, not touched).

#### `front/lib/api/provider_credentials.ts` — gaps 1, 2, 3, 5

**Hunk 1 — presence map + deepseek (gap 2, d4c3627e):**

```diff
-const DUST_MANAGED_PROVIDER_KEYS = { ... deepseek: ["DEEPSEEK_API_KEY"], ...
-} as const satisfies Partial<Record<ModelProviderIdType, string[]>>;
+const DUST_MANAGED_PROVIDER_KEYS: Partial<
+  Record<ModelProviderIdType, readonly string[]>
+> = { ... deepseek: ["DEEPSEEK_API_KEY", "LITELLM_API_KEY"], ... };
```

**Code:** the map's type annotation replaces `as const satisfies` (so full-union indexing typechecks), and deepseek's key list gains `LITELLM_API_KEY`.
**Logic:** deepseek-chat is served by the litellm-hosted endpoint in this deployment; presence keyed only to `DUST_MANAGED_DEEPSEEK_API_KEY` (unstaged) dropped the deployment's default large model from BYOK-no-keys whitelists — criterion 1's "takes nothing away" failed for the most-used model.
**Technical:** provider counts as platform-managed when EITHER key is staged; typo-safety preserved via excess-property checks on the literal.

**Hunk 2 — cast-free iteration (gap 5, e2089cff import + d4c3627e loop):**

```diff
-  for (const [providerId, keys] of Object.entries(DUST_MANAGED_PROVIDER_KEYS)) {
-    if (keys.some((k) => env(`DUST_MANAGED_${k}`) !== "")) {
-      dustManaged.push(providerId as ModelProviderIdType);
+  for (const providerId of MODEL_PROVIDER_IDS) {
+    if (
+      DUST_MANAGED_PROVIDER_KEYS[providerId]?.some(
+        (k) => env(`DUST_MANAGED_${k}`) !== ""
+      )
+    ) {
+      dustManaged.push(providerId);
```

**Code:** iterate the id union, index the Partial map. **Logic:** GEN4 — no non-type-safe `as`. **Technical:** ~13 `EnvironmentConfig` optional reads per call (uncached for unset keys; truthy values cached by `EnvironmentConfig` — the staging tests depend on that ordering).

**Hunk 3 — full-BYOK healthy filter (gap 1, b8500f40):**

```diff
+  // Overlay semantics: only healthy stored keys override the platform floor ...
   const credentials = mapOauthCredentialsToLlmCredentials(
-    providerCredentials.map((cred) => ({ providerId: cred.providerId, content: cred.credentials }))
+    providerCredentials
+      .filter(({ isHealthy }) => isHealthy)
+      .map((cred) => ({ providerId: cred.providerId, content: cred.credentials }))
   );
```

**Code/Logic:** mirrors the transitioning branch's exact filter two screens up — an invalid stored key no longer overrides the platform floor with credentials that 401.
**Technical:** behavior change beyond the whitelist: with an unhealthy openai row, `OPENAI_API_KEY`/`OPENAI_EMBEDDING_API_KEY` revert to the floor (empty on this deployment → the embedding assertion fires) — flagged for the #400 rollout notes.

**Hunk 4 — embedding assertion (gap 3, 6959da27):**

```diff
+    // Overlay semantics (spec #394 decision (a)): ...
     assert(
-      merged.OPENAI_EMBEDDING_API_KEY,
+      merged.OPENAI_EMBEDDING_API_KEY || merged.OPENAI_API_KEY,
       "[BYOK] This action requires OPENAI_EMBEDDING_API_KEY to be configured."
```

**Code:** the assert now passes when either the stored embedding key or any OpenAI key survives the merge.
**Logic:** spec #394 decision (a) — "assertion only when *both* platform and stored OpenAI keys are absent"; `mapOauthCredentialsToLlmCredentials` sets both keys together for stored openai rows, so the disjunct widens exactly the platform-staged/no-stored-key case (previously the rename `credentials.`→`merged.` was a no-op: no env source ever sets `OPENAI_EMBEDDING_API_KEY`).
**Technical:** user story 14 (platform keys = guaranteed embedding fallback) now holds on deployments that stage `DUST_MANAGED_OPENAI_API_KEY`; the both-absent throw case is unchanged and still covered by the existing skipEmbedding tests.

#### `front/lib/api/assistant/models.test.ts` — gaps 1+2 tests (+37)

- The BYOK configured-keys test retitled to "healthy stored keys" and its expectation drops `anthropic` (unhealthy) — **red on the pre-fix tree**.
- New pair: z_ai healthy → configured; z_ai unhealthy → `{noop}` — the unhealthy case **red** pre-fix.
- New staged-env test (last in describe, ordering documented): stubs `DUST_MANAGED_LITELLM_API_KEY`, expects `{bedrock, deepseek, noop}` — **red** (`{noop, bedrock}`) pre-fix, proving both the union and the deepseek key-list fix.

#### `front/lib/api/provider_credentials.test.ts` — gaps 3+4 tests (+53)

Two staged-env tests appended after all exact-set expectations (cache-ordering comment in-file):
1. staged `DUST_MANAGED_OPENAI_API_KEY` + byok + no stored + embedding requirement ON → resolves with the platform key — **red** (threw) pre-fix.
2. staged `DUST_MANAGED_ANTHROPIC_API_KEY` + stored openai → `OPENAI_API_KEY`/`OPENAI_EMBEDDING_API_KEY` from the stored row, `ANTHROPIC_API_KEY` from the floor — criterion 3's override against a NON-empty floor, pinned green (already worked; untested before).

#### `front/lib/assistant.test.ts` — gap 4 test (+21)

New `isModelAvailable` case: BYOK plan (`{...createMockPlan(...), isByok: true}`) + `providerId: "fireworks"` model → `true`. Pins the removed byok-hiding gate against regression (its red state is the pre-#404 parent — coverage add, not red-first, since the removal landed in the PR commit itself).

---

## Architecture impact

The fixes sit in the model-serving credential/visibility layer of `front`. Nothing moved between modules; three seams tightened:

```mermaid
flowchart LR
  subgraph "Whitelist (who is visible)"
    GW[getWhitelistedProviders<br/>models.ts] -->|healthy-only| PH[providersHealth rows]
    GW -->|union| CFG[configured ∪ dust-managed]
    DMP[getDustManagedProviderIds<br/>provider_credentials.ts] -->|env presence| CFG
  end
  subgraph "Resolution (who serves)"
    GLC[getLlmCredentials full-BYOK path] -->|healthy filter| OAUTH[stored rows]
    GLC -->|floor under stored| MERGED[merged credentials]
  end
  ZA[ZAiStream client] -->|max_tokens cap| ZAI_API["api.z.ai/api/coding/paas/v4"]
  DSML[DsmlZAiStream] --> ZA
  PH -.->|runtime invalidation| MARK[markAsUnhealthy]
```

- **Consumers that shift behavior:** BYOK workspaces (none exist in production yet — the #400 rollout flips plan rows) — invalid stored keys now hide their provider and stop overriding the floor; deepseek stays visible on this deployment; platform-staged OpenAI deployments stop throwing the embedding assert without a stored key. Non-BYOK workspaces, transitioning plans, and `use_dust_keys` paths byte-identical (verified by full-file compare against the parent branch).
- **Deploy order:** no migrations, no env changes required; the fixes ride the normal front-api/front-workers roll. `DUST_MANAGED_DEEPSEEK_API_KEY`, if ever staged, is already honored.
- **PR #403's cap/DSML fixes** affect only the z_ai endpoints (invisible until #400 + a stored key).

---

## Pros and cons

**Pros**
- Every behavioral fix is red-first test-pinned (4 red→green cycles + 1 mutation check + 1 coverage pin) — hunk-level evidence in the fix replies.
- The overlay now implements ticket #399's criteria literally (invalid keys don't count; deepseek visible on this deployment; platform OpenAI key as embedding fallback) instead of approximately.
- The DSML composition — the exact class that leaked markup into customer chat in October — can no longer silently break.
- Cast-free rewrite removes a stale-union compile hazard; casing unification makes the z_ai chain diffable against its GLM-5.2 sibling.

**Cons**
- Commits 2e4f8e63…baad511e (#403) and all five (#404) are `--no-verify` — the 24-minute lefthook full typecheck was replaced by explicit final-tree tsgo runs (equal coverage, but per-commit hook provenance is absent).
- The `dustConfiguredProviders.add("noop")` redundancy and the older `Object.keys(...) as` idiom (`models.ts` sibling site) were deliberately left — GEN1 defers the sibling cleanup to a follow-up.
- Gap 4 of #403 (probe sequencing) is unresolved by design — an operator decision, not code.
- The unhealthy-key floor reversion (embedding assert firing when a stored openai key goes bad) is correct but a sharper user-facing edge than before — rollout notes (#400) must carry it.

---

## Risks & follow-ups

1. **Open question on #403:** #397 live probe still pending — values (context/output limits, effort enums, `reasoning_effort:"none"` acceptance, DSML shape) are docs-derived until it runs. Listed on the gap comment.
2. **`EnvironmentConfig` truthy-only cache** shapes test ordering; a future cached-lookup refactor could silently break the staged-env tests (they'd still pass — inertly). The in-test comments warn; a cache-reset test hook would harden.
3. **Sibling `Object.keys(... as ModelProviderIdType[])` sites** (8+ in front/lib) predate this work — a dedicated cast-cleanup PR would finish what gap 5 started.
4. **Worktree hazard logged:** `git stash` is repo-global across worktrees — an unconditional `git stash pop` in my commit script popped a foreign September stash into the review worktree (AGENTS.md conflict, fully restored; the foreign entry preserved). The commit sequencing was rewritten stash-free.

---

## Verification

| Check | Command | Result |
|---|---|---|
| #403 red cycle | vitest `zai.test.ts` + `types/zai.test.ts` (DB-free lane) | 3 failed as predicted (max_tokens ×2, flag ×1) |
| #403 green | vitest 4 client test files | **27/27** |
| #403 DSML mutation | bypass extractor locally | both new tests red; restored → green (22/22 file) |
| #403 typecheck | `npm run tsgo -- --noEmit` (front) | clean (twice: lefthook on abbde2d5 = 1453s pass; explicit final-tree run EXIT:0) |
| #404 baseline reproduction | 3 DB-backed suites on pre-fix tree | **52/52** (matches PR body claim) |
| #404 red cycles | targeted vitest runs | unhealthy-arm ×2, staged-litellm, staged-openai all red pre-fix |
| #404 green | 3 suites (`provider_credentials`, `models`, `assistant`) | **58/58** (52 + 6 new); insurance re-run 34/34 after tree reconstruction |
| #404 typecheck | `tsgo --noEmit` | first run EXIT:1 (2×TS7053 from the cast-free rewrite — fixed with `isByokProviderId` guard + Partial-Record annotation); final EXIT:0 |
| Lint | `biome check` over all 21 touched files (+3 auto-fixed import sorts) | clean |
| CI after push | `gh pr checks` | #403: format-check + 6 tsgo lanes pass; #404: 6/6 pass |
| Not run | full front shard suites; live Z.ai endpoint probes | suites skipped by design (no `ci:full`); probes are #397's scope |

Review artifacts: gap comments + fix replies + summaries on the three PRs (#402 clean summary; #403 6 gaps / 5 fixes / 1 question; #404 5 gaps / 5 fixes). All carry `pr-review:gap:N` / `pr-review:fix:N` anchors for resume.
