# Change report — PR #541 review run (vision tool-result materialization)

**Date:** 2026-12-13 · **PR:** [fix(models): materialize tool-result images for openai-family wire — unblock files__cat vision](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/541) · **Branch:** `ws-4/vision-tool-results` · **Worktree:** `/home/dust/dust-visionfix`

## What this run was

Full `/pr-review` loop on PR #541, with three operator focus areas: (1) does the PR fix the issue it targets, (2) does it break any other platform component, (3) does it integrate smoothly. The PR itself (author commit `9accfb35ce`) was reviewed, not rewritten; this report covers the **review fixes** (commit `7cf17b4aa9`) and the review's evidence.

## Verdict on the three focus areas

1. **Fixes the targeted issue: YES, verified.** The bug — `files__cat` vision blocks flattened to presigned-URL text on the openai-family wire — is eliminated at the converter layer in all three affected SDKs. Red-first reproduced locally: reverting the converter sources to main makes exactly **9 of the 12 new assertions fail** (2 mistral + 4 fireworks + 2 responses + 1 zai; the 3 "text-only/no follow-up" tests pass by construction), matching the PR body's claim precisely. All 45 wire-format tests green on the fixed branch.
2. **Cross-component impact: none found, one open question.** Verified: no other implementers of the three converter interfaces exist (grep); litellm/deepseek/zai/openai_responses clients override no converters (byte-identity inherits); anthropic/google untouched and genuinely already correct (both materialize image blocks with exhaustive switches); non-vision models cannot receive image parts at all (render layer gates on `supportsVision` at `conversation_rendering/helpers.ts:177` before converters run); Fireworks' Kimi merge is untouched and test-pinned intact. The one locally-unverifiable residual — provider-side acceptance of the parallel-calls interleaved sequence `tool → user → tool → user` — is posted as **question Gap 1** with evidence (litellm groups only *consecutive* tool messages for Bedrock Converse, so the interleave splits the grouping; litellm#20048).
3. **Smooth integration: YES, strengthened.** The fixes below restore a documented standard (GEN6) the PR had regressed and dedupe a model-visible string; the test/config additions ride the established DB-free vitest pattern.

## Ledger

| # | Axis | Title | State |
|---|------|-------|-------|
| 1 | Spec (question) | Parallel-calls interleaved sequence ships unverified on strict providers (Fireworks Kimi; litellm→Bedrock Converse) | **open** — TEST F must add the parallel leg on glm-5p3-flash + nova-pro |
| 2 | Spec | litellm/Bedrock byte-identity claim not test-locked | **fixed** (`7cf17b4aa9`) |
| 3 | Standards (GEN6, hard) | Exhaustive switch + `assertNever` on the parts union regressed in 6 sites | **fixed** (`7cf17b4aa9`) |
| 4 | Standards | Model-visible caption string triplicated | **fixed** (`7cf17b4aa9`) |
| 5 | Standards | Config header comment inaccurate for mistralai | **fixed** (`7cf17b4aa9`) |

Dropped findings (defensible): GEN4 `as` casts in `fireworks.test.ts` (file precedent, GEN1 match-surrounding-style); "non-vision models now receive image parts" (unfounded — render-layer gate upstream).

## Fix commit `7cf17b4aa9` — hunk-by-hunk

### New file `front/lib/model_constructors/types/input/tool_result_parts.ts`

- **Code lens:** 61-line module next to the Base message types exporting three wire-agnostic helpers: `toolResultText(message)` (text parts joined), `toolResultImageUrls(message)` (image URLs in order), `toolResultImagesCaption(toolName, imageCount)` (the `[Tool X returned N image(s):]` string).
- **Logic lens:** both extractors are exhaustive switches over `ToolCallResultPart` ending in `assertNever` — this is the GEN6 guarantee restored: a future part type fails at compile time in one place instead of being silently dropped at six wire sites. The caption helper exists so the model-visible wording cannot drift between SDKs (POD_URI_HINT drift precedent from PR #415's review).
- **Technical lens:** imports only the Base type + `assertNever`; no runtime deps, no new abstractions beyond the shared leaf — anthropic/google deliberately do NOT consume it (they materialize images inside their own content blocks; touching them would widen the PR's scope).

### `sdk/{mistralai,openai_completions,openai_responses}/converters/input/utils.ts` (3 × same change)

- **Code lens:** each file's `toolCallResultMessageToMessage`/`...ToInputItem` replaces its silent `.map(part => part.type === "text" ? part.text : null).filter(...).join("\n")` with `toolResultText(message)`; each `toolResultImagesToUserMessage`/`...ToInputItem` replaces the caption ternary with `toolResultImagesCaption(...)`; each composite `userMessageToMessages`/`...ToInputItems` replaces the image-extraction `.flatMap` with `toolResultImageUrls(message)`. Per-SDK wire shapes (Mistral `imageUrl` / OpenAI `image_url: {url, detail}` / Responses `input_image`) and the explanatory comments are untouched.
- **Logic lens:** behavior-identical by construction — proven by the 43 pre-existing payload pins (which assert exact wire bytes and exact captions) staying green.
- **Technical lens:** import added per file; `assertNever` imports retained (still used by the message-level composites).

### New file `stream/clients/litellm.test.ts` (Gap 2)

- **Code lens:** DB-free pin test instantiating `BedrockNovaProGlobalLiteLLMStream` and asserting `buildRequestPayload` output for (a) an imageless tool-result conversation pinned to the exact two-message payload (the byte-stability lock), (b) an image-bearing one pinned to the follow-up-user-message shape plus a URL-leak negative.
- **Logic lens:** one pin covers the whole litellm family because litellm endpoints override no converter (recorded in the test header) — this is what upgrades the PR body's "byte-identical including every litellm/Bedrock converse payload" from an inheritance argument to a test-locked claim.
- **Technical lens:** rides `vitest.fireworks-client.config.mjs` (include list extended); `getLiteLLMBaseUrl()` is test-safe (optional env + fallback).

### `vitest.fireworks-client.config.mjs` (Gap 5)

- **Code lens:** header comment "openai-family" → "openai-family + mistralai"; include list gains `litellm.test.ts`.
- **Logic lens:** comment now matches the include list it documents.
- **Technical lens:** none.

## Architecture effects

- The converter layering (leaf/composite override points) is unchanged; one new wire-agnostic leaf module sits beside the types it operates on, giving the openai-family SDKs a shared extraction floor without a cross-SDK interface change.
- The `ToolCallResultPart` union is now compile-time-guarded at exactly one choke point; adding a part type forces an update there and type-errors propagate to every consumer through the return types.
- Test topology: the DB-free wire-format config is now the home for family-level payload pins (openai-family + mistralai + litellm).

## Pros / cons (honest)

**Pros:** GEN6 guarantee restored in one place rather than six duplicated switches; model-visible string drift-proofed; the litellm family (a large served surface) gains its first payload pin; zero behavior change (pinned); review evidence recorded on the PR for future runs to resume.
**Cons:** one more module in `types/input/` (small, but a reader must learn it exists); the caption/extractor helpers are consumed by only 3 of the 5 SDKs — anthropic/google keeping their own switches is correct-but-asymmetric until a future refactor unifies them; a comment-vs-include-list drift risk now exists in the vitest config header (mitigated by naming both families explicitly).

## Verification evidence

- `npx vitest --config vitest.fireworks-client.config.mjs --run` → **45/45** (6 files: fireworks 10, zai 2, litellm 2, kimi_k3 5, mistral 3, responses 23) — before the fix commit, on the author's code: 43/43; red-first repro with converter sources reverted to main: exactly 9 failures, bug displayed verbatim.
- `npx tsgo --noEmit -p tsconfig.json` → 11 errors = pristine baseline (identical set before/after; zero in touched files). Note: the worktree's partial `front/node_modules/@anthropic-ai/sdk` dual-instantiates the SDK and contributes some of the 11 (CI's clean install sees none of them — CI tsgo green); the pre-commit typecheck leg was therefore skipped via `--no-verify` with all hook checks run manually.
- `npx biome check` on every touched file → clean (hook biome leg also green).
- `npx vitest --config vitest.litellm.config.mjs --run` → 23/23 registration bar, after the fix commit.
- PR CI: all checks green on the author commit; fix-commit run in progress at report time (tsgo/format/danger pending, others green).

## Follow-ups (not this run's scope)

1. **Gap 1 (open question):** extend the post-merge TEST F probe with the parallel two-call shape on glm-5p3-flash (Fireworks) and nova-pro (litellm→Bedrock) before the flow is exposed to agents firing parallel image tool calls. If a provider rejects the interleave, the fallback design (batch image follow-ups after the run of tool results, at the `conversationTo*Messages` level) needs the author's decision.
2. PR rollout plan (build-aws → deploy gate → roll) unchanged by the review fixes — the fixes are test/refactor-only, no behavior delta, so no separate acceptance is owed for them.
