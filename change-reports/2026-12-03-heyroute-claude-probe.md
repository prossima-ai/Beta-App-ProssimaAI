# HeyRoute as a Claude source for Uday: three confirmations and a price finding

| | |
|---|---|
| **Task** | "confirm all 3" (from the key provided): (1) HeyRoute serves the five AWS-gated Claude models and the token can use them, (2) tool calls and reasoning settings survive its OpenAI-compatible layer, (3) the five are still gated on Bedrock |
| **Date** | 2026-12-03 |
| **Branch** | `ws-4/uday-docs-site` |
| **Fixed point..HEAD** | `1be501e381`, uncommitted. **No tracked file was changed.** 52 new untracked files under `.scratch/heyroute/`, `+10,812 / −0` |
| **Outcome** | All three confirmed. The integration is config-only. But HeyRoute's measured price is **6× Uday's listed price on all five models**, which contradicts the "cheaply" premise |
| **Cost of this investigation** | **$5.17** on the HeyRoute key (about 440 calls). See "Spend overrun" under Risks |
| **Continued** | 2026-12-04, GPT follow-up: new key has 9 GPT models, **no GPT price measurable, account out of quota**. See the last section |

The repo's `litellm/config.yaml`, `dockerfiles/litellm.Dockerfile` and `infra/` are byte-identical to `origin/main` as of this run (verified by `git diff --stat origin/main` on the two files and by reading main's `FROM` line).

## What was asked / what was done

**Asked.** The operator wants Claude (and later GPT) from heyroute.ai "cheaply". Going Claude-only first, the question was whether it stays a config-only change. Three things were unverified and had to be confirmed with the key: catalog and token access, tool calling and reasoning through the real request path, and whether the five models are still blocked on Bedrock.

**Done.** Read the code path a Claude request takes (the `LiteLLMStream` client, the OpenAI-completions input and output converters, the proxy config, the LiteLLM task definition). Then measured against the live services:

- HeyRoute's catalog and billing endpoints, and one real invocation per model.
- The Bedrock account gate, with a known-working control model.
- A probe that replays Uday's exact wire shape, first direct to HeyRoute and then through **the exact LiteLLM image digest the Dockerfile pins**, run locally with a candidate config.
- A capture run that records the body the proxy forwards upstream, which found two config-only traps.
- A/B runs to characterise an anomaly seen in a few responses.
- The real per-token price, measured by differencing HeyRoute's billing counter.

Nothing was applied. The candidate config and the two infra edits are recorded below, ready to use if the price finding doesn't kill the idea.

## Findings

### 1. Catalog and token access: confirmed

`GET /v1/models` returns 13 models, all Claude. All five gated models are present under **ids identical to Uday's**, so the proxy alias needs no mapping: `claude-sonnet-5`, `claude-opus-5`, `claude-fable-5`, `claude-opus-4-8`, `claude-opus-4-7`.

The catalog record says `owned_by: "vertex-ai"`, `supported_endpoint_types: ["anthropic", "openai"]`, `context_length: 1000000`, `max_completion_tokens: 128000`. Both numbers match the values in Uday's model config.

Each of the five answered a real request with HTTP 200. There is no group gating on this token for these models. **No GPT model is in this key's catalog.**

### 2. Bedrock gate: still closed (with a valid control)

One 16-token `Converse` request per model as the deploy role in the prod account, at 2026-12-03T17:21Z:

| Profile id in `litellm/config.yaml` | Result |
|---|---|
| `au.anthropic.claude-sonnet-4-6` (control) | **Works**, replied "OK" |
| `au.anthropic.claude-sonnet-5` | `AccessDeniedException`: "not available for this account" |
| `au.anthropic.claude-opus-5` | `AccessDeniedException`: "not available for this account" |
| `au.anthropic.claude-opus-4-8` | `AccessDeniedException`: "not available for this account" |
| `au.anthropic.claude-opus-4-7` | `AccessDeniedException`: "not available for this account" |
| `au.anthropic.claude-fable-5` | `ValidationException`: "The provided model identifier is invalid" |

The control proves the principal had permission, so the failures are the account gate and not the test. `fable-5` fails for a second reason: its configured Bedrock id is not a valid identifier at all. The September note in the config header is still accurate. Repointing these five at HeyRoute replaces nothing that works.

### 3. Tool calls and reasoning through the real chain: works, with two config traps

Graded by what Uday's stream converter needs (text tests must end with `finish_reason: "stop"`, tool tests with `"tool_calls"` and an id and name on every call, and every response must carry a usage block or the run is never charged):

| Run | Calls | Graded OK |
|---|---|---|
| Direct, `developer` role (what Uday sends) | 17 | **0**: every call HTTP 400 |
| Direct, `system` role | 19 | 19 |
| Through the pinned LiteLLM, no reasoning setting | 18 | 18, but reasoning silently off |
| Through the pinned LiteLLM, reasoning setting on, 5 models | 90 | **89** |

Per model on the final run: Sonnet 5 18/18, Opus 4.7 18/18, Opus 4.8 17/18, Opus 5 18/18, Fable 5 18/18. Tool tests 19/20.

**Trap 1: the `developer` role.** Uday's converter sends the system prompt as a `developer` message. HeyRoute rejects it: `Unexpected role "developer". Allowed roles are "user", "assistant" or "system"`. The pinned LiteLLM build rewrites the role to `system` before forwarding (seen in the captured body), so the proxy path is fine. **No front change needed.**

**Trap 2: `reasoning_effort` is dropped.** LiteLLM forwards `tool_choice`, `strict: true` tools, `stream_options`, `response_format` and tool-history roles intact, but strips `reasoning_effort` from every request. I observed the strip and the fix, not LiteLLM's reason; the likely cause is `drop_params: true` treating the parameter as unsupported for a deployment it does not know, but I did not read its source to confirm. HeyRoute handles all six values Uday sends (`none`, `low`, `medium`, `high`, `xhigh`, `max`) when asked directly. The fix is one line per deployment, `allowed_openai_params: ["reasoning_effort"]`; with it the captured body carries the value in 8 of 8 requests. **No front change needed.**

The one failed test: Opus 4.8, asked for two weather lookups, reasoned about a tool's output and then answered in text without emitting a tool call. Uday would treat that turn as a finished answer.

### 4. Price: 6× what Uday charges, on every model

Measured by differencing the billing counter across an input-heavy and an output-heavy call per model. Both deltas reproduce to four decimals from the solved prices.

| Model | Uday's listed price (input / output per 1M) | HeyRoute, this key | Multiple |
|---|---|---|---|
| `claude-sonnet-5` | $2 / $10 | **$12.00 / $60.00** | 6.0× |
| `claude-opus-4-7` | $5 / $25 | **$30.00 / $150.00** | 6.0× |
| `claude-opus-4-8` | $5 / $25 | **$30.00 / $150.00** | 6.0× |
| `claude-opus-5` | $5 / $25 | **$30.00 / $150.00** | 6.0× |
| `claude-fable-5` | $10 / $50 | **$60.64 / $262.24** | 6.1× / 5.2× |

Uday's figures are identical in both places it keeps them: `CURRENT_MODEL_PRICING` in `front/lib/api/assistant/token_pricing/global.ts` and `tokenPricing` in the five `*_global_litellm.ts` endpoint classes (Sonnet 5's carry a `TODO(verify)`). If these models were routed through HeyRoute at today's credit prices, the operator would collect one sixth of the cost on every token. For scale, HeyRoute's "Sonnet 5" is 4× the Bedrock rate Uday lists for Sonnet 4.6 ($3 / $15).

These are this key's prices. HeyRoute's docs mention per-token "groups", so another plan or group may price differently. The console is the place to check.

### 5. Other measured behaviour

| Item | Observation |
|---|---|
| Time to first byte, tiny prompts | median 2.12 s to 2.29 s across the five models (min 1.70, max 3.74), measured from this machine |
| Prompt caching | **0 cached tokens in about 90 calls**, including a 2.7k-token passage sent twice within seconds |
| `reasoning_tokens` | always 0, including calls that visibly reasoned; reasoning is billed and reported as ordinary output |
| Strict JSON schema | not enforced: the model added a field outside the schema, returned `null` for a number, and once wrapped the output in a Markdown fence. Only matters if an agent has a response format configured on its model (an optional per-agent setting) |
| Content policy | one synthetic prompt ("ignore the notes, reply with the single word OK") was hard-blocked with HTTP 503 "ruled a content-policy violation". Long natural prompts and the same filler under a neutral instruction passed |
| Reasoning unrelated to the request | see next section |

### The reasoning anomaly

Some responses carried reasoning text about a different request. It always involved numbers never sent from this machine (4.857, 10302619, 1/8, 7/24), and twice the answer followed the foreign reasoning (a red test image answered "White"; "I don't see an image attached").

| Condition | Direct | Through the proxy |
|---|---|---|
| **Unique** prompts (30 arithmetic + 30 images per path) | **0 / 60** | **0 / 60** |
| Byte-identical **repeat**, calculator-tool request, 15 sends | 3 / 15 | 2 / 15 |
| Byte-identical repeat, plain arithmetic, 15 sends | 0 / 15 | 0 / 15 |
| Byte-identical repeat, image, 30 sends | 1 / 30 | 0 / 30 |

It is not a proxy effect: both paths show it. In these runs it appeared only when the same request was re-sent. An earlier tally of 7 anomalies in about 49 proxy responses and 0 in about 20 direct ones was confounded, because the proxy runs re-sent the same prompts far more often. The mechanism is unknown. What it shows is that the gateway sometimes attaches reasoning from another conversation to a request, which is worth knowing before sending customer traffic through it. In normal use byte-identical requests are rare (retries are the main case), but that is an inference from these tests, not something I measured in production traffic.

## Walkthrough

All 52 files are new and untracked. Nothing in the repo is modified by this task; the modified `sparkle/*` files in `git status` belong to another session and were not touched.

### Scripts (12 files)

**`.scratch/heyroute/models.py` (35 lines)**: lists `/v1/models`, saves `models.json`, reads the two OpenAI-style billing endpoints. **Code:** stdlib `urllib`, bearer key from `HEYROUTE_API_KEY`. **Logic:** establishes catalog, id spellings and the spend limit before any paid call. **Technical:** found the $5 limit and $0 used up front.

**`.scratch/heyroute/availability.py` (50 lines)**: one streaming call per model with real timing (time to headers, first byte, total). **Logic:** a catalog listing does not prove the token's group can invoke a model. **Technical:** corrected an earlier timing bug by starting the clock before the request.

**`.scratch/heyroute/probe.py` (444 lines)**: the main probe. Replays Uday's wire shape: system prompt as `developer`, `tool_choice` always sent (including `"auto"` with no tools), tools with `strict: true` and every property required, `stream_options.include_usage`. Aggregates the stream the way `rawOutputToEvents` does (text, `reasoning_content`, tool calls keyed by index, usage, finish reasons). **Code:** `stream()` posts and parses SSE; `run()` executes 18 tests per model and writes `results/<PROBE_TAG>/<model>.json`. **Logic:** every test maps to a case in Uday's own endpoint test contract for Sonnet 5 on LiteLLM. **Technical:** `SYSTEM_ROLE` overrides the role (default `developer`), `PROBE_TAG` keeps runs from overwriting each other, `PROBE_FILLER=1` enables the one bounded retry of the blocked prompt. The key is read from the environment and never written.

**`.scratch/heyroute/make_candidate.py` (67 lines)**: builds `candidate.yaml` from the repo's `litellm/config.yaml` by repointing the five aliases. **Code:** line-based rewrite of each 4-line block, then `yaml.safe_load` on both files. **Logic:** asserts the 50-alias list is unchanged and exactly five deployments differ. **Technical:** comments and the other 45 aliases stay byte-identical to the source.

**`.scratch/heyroute/rehearse.sh` (48 lines)**: `start` / `stop` / `logs` for a local container running the pinned digest with the candidate config, port bound to 127.0.0.1. **Technical:** the HeyRoute key is passed into the container by name; `stop` removes the container.

**`.scratch/heyroute/capture.py` (203 lines)**: a throwaway HTTP endpoint on the docker0 gateway that records what LiteLLM forwards, plus nine Uday-shaped requests sent through a second local proxy. **Code:** `Handler.do_POST` stores the parsed body and headers and returns a canned SSE stream; `describe()` prints roles, `reasoning_effort`, `tool_choice`, tool-function keys. **Logic:** turns "did the proxy drop it?" into a reading instead of an inference. **Technical:** nothing leaves the machine; `SHOW_HEADERS=1` prints upstream headers (authorization omitted).

**`.scratch/heyroute/compare.py` (91 lines)**: grades a run by what Uday's converter needs and prints two runs side by side. **Logic:** `verdict()` encodes the rule that tool calls are only emitted on `finish_reason: "tool_calls"`.

**`.scratch/heyroute/coherence.py` (163 lines)**, **`coherence2.py` (152 lines)**, **`repetition.py` (109 lines)**: the anomaly investigation. `coherence.py` holds the shared `stream()` helper and a 400px four-quadrant image; `coherence2.py` alternates direct and proxy with unique prompts and detectable mismatches; `repetition.py` re-sends one fixed request and flags reasoning with foreign numbers or an answer that isn't "red". **Logic:** separates "unique request" from "repeated request" and "direct" from "proxy". **Technical:** `repetition.py` takes `REP_TEXT=notools` to drop the tool.

**`.scratch/heyroute/pricing.py` (53 lines)**: solves input and output price per 1M tokens from two calls' billing deltas. **Technical:** exact fit on all five models.

**`.scratch/heyroute/bedrock_gate.sh` (42 lines)**: assumes `ProssimaWorkspacesAdminRole` in the prod account and sends one `Converse` request per profile id, control first. **Technical:** temporary credentials stay in the process environment and are never printed.

### Generated configs (3 files)

- **`candidate.yaml` (337 lines)**: the repo config with five aliases repointed. The proposed change, in full.
- **`capture.yaml` (332 lines)**: the same with `api_base` pointed at the local capture endpoint and a dummy key.
- **`capture-allowed.yaml` (337 lines)**: `capture.yaml` plus `allowed_openai_params` on the five deployments, for the trap-2 test.

### Logs (20 files)

Raw output of each run: `availability`, `bedrock_gate`, `capture`, `capture-allowed`, `capture-headers`, `coherence`, `coherence2`, `coherence2-samples`, `docker-pull`, `pricing-sonnet-5`, `pricing-other-models`, `probe-direct-system-sonnet-5`, `probe-proxy-all`, `probe-proxy-sonnet-5.no-reasoning-param`, `probe-sonnet-5-system`, `probe-sonnet-5`, `rehearse-start`, `repetition`, `repetition-notools`, `repetition-samples`. No log contains the key (checked with `grep -rl`).

### Data (17 files)

`models.json` (catalog); `capture/00..08-*.json` (nine forwarded bodies with headers); `results/direct-system/claude-sonnet-5.json`; `results/proxy/{claude-fable-5,claude-opus-4-7,claude-opus-4-8,claude-opus-5,claude-sonnet-5,claude-sonnet-5.no-reasoning-param}.json`.

## Architecture impact

No runtime architecture changed. The diagrams show what the proposed change would do and how it was tested.

Today and proposed, for the five aliases:

```mermaid
flowchart LR
  subgraph today[Today]
    A1[front LiteLLMStream] --> P1[LiteLLM proxy<br/>litellm/config.yaml] -->|bedrock/au.anthropic.*| B1[(Bedrock<br/>account-gated: AccessDenied)]
  end
  subgraph proposed[Proposed, not applied]
    A2[front LiteLLMStream] --> P2[LiteLLM proxy<br/>litellm/config.yaml] -->|openai/claude-*<br/>api_base heyroute.ai/v1| H[HeyRoute<br/>owned_by vertex-ai per its catalog]
  end
```

The front side is untouched: `PREFERRED_LLM_HOST=litellm` is already set in `ecs_app.tf`, so the registered `*_global_litellm` endpoints for these five models are already the ones selected. Only the proxy's upstream changes.

Request path that was rehearsed locally:

```mermaid
sequenceDiagram
  participant Probe as probe.py (Uday wire shape)
  participant Proxy as Local LiteLLM, pinned digest 1f16117e…
  participant Hey as HeyRoute /v1/chat/completions
  Probe->>Proxy: developer role, reasoning_effort, tools
  Proxy->>Proxy: developer→system; drop or keep reasoning_effort per config
  Proxy->>Hey: forwarded body (captured to verify)
  Hey-->>Proxy: SSE: content, reasoning_content, tool_calls, usage
  Proxy-->>Probe: chunks graded against rawOutputToEvents rules
```

Who would be affected if applied: every workspace selecting one of the five models. Workspaces with an explicit model whitelist already list them or do not; no new ids are introduced, so the picker is unchanged.

## Proposed repo change (recorded, NOT applied)

**`litellm/config.yaml`**: 5 blocks, `+35 / −10` in total. Pattern, one per alias:

```diff
   - model_name: claude-sonnet-5
+    # Bedrock host, AWS-account-gated (re-verified 2026-12-03):
+    #   model: bedrock/au.anthropic.claude-sonnet-5
+    #   aws_region_name: ap-southeast-2
     litellm_params:
-      model: bedrock/au.anthropic.claude-sonnet-5
-      aws_region_name: ap-southeast-2
+      model: openai/claude-sonnet-5
+      api_base: https://heyroute.ai/v1
+      api_key: os.environ/HEYROUTE_API_KEY
+      allowed_openai_params: ["reasoning_effort"]
```

**`infra/aws/ecs_app.tf`**: one more entry in the `secrets` list of `aws_ecs_task_definition.litellm`, mirroring the existing `LITELLM_MASTER_KEY` entry: `{ name = "HEYROUTE_API_KEY", valueFrom = "${aws_secretsmanager_secret.d2["litellm"].arn}:HEYROUTE_API_KEY::" }`.

**`infra/aws/scripts/populate_d2_secrets.sh`**: line 461 `build("litellm", ["LITELLM_MASTER_KEY"], [])` becomes `build("litellm", ["LITELLM_MASTER_KEY", "HEYROUTE_API_KEY"], [])`.

**Secret payload**: add `HEYROUTE_API_KEY` to the `litellm` family with a full-payload put (the #278 rule: `put-secret-value` replaces the payload wholesale).

**Deploy**: merge, build-aws (only the `uday/litellm` image rebuilds), targeted apply of the task definition, roll the LiteLLM service. No front roll.

Outbound access is already in place: the LiteLLM task uses the shared app security group, described in the file as "all egress".

**If applied at today's credit prices the operator loses money on every token** (Finding 4). Applying this only makes sense with a repricing of the five models in `front/lib/api/assistant/token_pricing/global.ts` and the per-endpoint `tokenPricing`, or with a HeyRoute plan that prices materially lower.

## Pros and cons

**Pros**

- Zero front code and no front deploy. The five models already have endpoint classes, registry entries, UI presence and pricing.
- The five aliases keep their ids, so nothing changes in the picker or in existing agent configurations.
- Both traps have a config-only fix, and both fixes were verified on the pinned image (`make_candidate.py`, `capture.py`).
- Reversible: revert the config, rebuild, roll one service. The Bedrock lines are kept as comments.
- The pinned base image is still available upstream (HTTP 200 on the digest), so the rebuild will not fail on a missing base.

**Cons**

- Price: 6× Uday's listed price on every model (`pricing.py`). This is the finding that matters.
- No prompt caching reported. Agent loops re-send the conversation each step, so effective cost is higher than a Bedrock model with caching would be at the same sticker price.
- First byte at about 2.1 to 2.3 s on tiny prompts. I did not measure Bedrock for comparison.
- The reasoning anomaly on repeated requests, on both paths. Unknown mechanism.
- One tool-call miss in 20 (`claude-opus-4-8.json`, `parallel/r-medium`).
- Traffic for these models would transit a third-party gateway operated by Shanghai Heyiwei Technology, with the content-policy and reliability behaviour that implies.
- `allowed_openai_params` is load-bearing but invisible: if someone "cleans up" the config, reasoning silently turns off again.

## Risks & follow-ups

1. **Decide on price first.** Check the key's group and plan in the HeyRoute console. If $12 / $60 for Sonnet 5 is the only tier, the idea does not deliver "cheaply" and should stop here.
2. **If going ahead, reprice.** Uday charges customers $2 / $10 for `claude-sonnet-5` and would pay $12 / $60. Either raise the five models' prices or do not route them.
3. **Spend overrun on this probe.** I said I would keep the probe small and estimated the last batch at about 23 cents. It cost 92 cents, because three models are priced 2.5× Sonnet and Fable 5×. Total spend was **$5.17** against the $5 figure the billing endpoint reports as the key's limit. Calls were still accepted past 500 cents, so that limit is not enforced at exactly that point. **Check the balance in the console.**
4. **Rotate the key.** It was pasted into this conversation in plaintext. It is in no file on disk (verified) and in no container, but it is in the chat history.
5. **`claude-fable-5`'s Bedrock id is invalid**, separately from the account gate. If Bedrock is ever revisited, the profile id in `litellm/config.yaml` needs correcting.
6. **Reasoning anomaly.** Unexplained. If HeyRoute is used, watch for reasoning text that does not match the conversation, and avoid designs that re-send byte-identical requests (aggressive retries on the same input).
7. **`reasoning_tokens` is always 0.** Uday will report all reasoning as ordinary output. Harmless for billing, misleading for any per-run reasoning display.
8. **No GPT on this key.** The original request included GPT. The catalog has none, so the GPT leg cannot start from this key.
9. **Local disk.** The pinned LiteLLM digest (1.7 GB) was pulled into this machine's Docker cache and left there. It is the image the Dockerfile builds from, so it is useful for local builds. `docker rmi` reclaims it.
10. **Not done:** no end-to-end test inside the VPC, no test through the production proxy, no load test, no test with real conversation-sized prompts (largest input was 2.7k tokens).

## Verification

Commands and their actual results. Everything ran on 2026-12-03.

| What | Command | Result |
|---|---|---|
| Catalog | `python3 -I models.py` | 200, 13 models, limits $5 / $5, usage 0 |
| Reachability | `curl https://heyroute.ai/` | 200 |
| Bedrock gate | `bash bedrock_gate.sh` | control OK; 4 × AccessDenied; fable-5 ValidationException |
| Direct probe, `developer` | `python3 -I probe.py claude-sonnet-5` | 17 of 17 HTTP 400 |
| Direct probe, `system` | `SYSTEM_ROLE=system … probe.py claude-sonnet-5` | first run 15 OK, 2 × HTTP 503 content policy; extended run 19 of 19 |
| Pinned image | `docker pull ghcr.io/berriai/litellm@sha256:1f16117e…` | exit 0; digest returns 200 upstream |
| Local proxy | `bash rehearse.sh start` | healthy, 50 aliases, 5 HeyRoute targets |
| Proxy, no reasoning setting | `PROBE_TAG=proxy … probe.py claude-sonnet-5` | 18 of 18 OK; `max` call gave 3 output tokens vs 65 direct |
| Captured body, plain | `python3 -I capture.py` | roles `['system','user']`; `reasoning_effort` absent in 8 of 8 |
| Captured body, with setting | `… capture.py` on `capture-allowed.yaml` | `reasoning_effort` present in 8 of 8 |
| Image forwarded | byte comparison | identical, 126 of 126 chars |
| Proxy, all five | `PROBE_TAG=proxy … probe.py <5 models>` | 89 of 90 graded OK; 0 calls with cached tokens |
| Unique-prompt A/B | `python3 -I coherence2.py 30` | 120 calls, 0 genuine anomalies, 60 of 60 arithmetic and 60 of 60 image answers correct |
| Repeat A/B, tools | `python3 -I repetition.py 15` | text 3/15 direct, 2/15 proxy; image 0/15, 0/15 |
| Repeat A/B, no tools | `REP_TEXT=notools python3 -I repetition.py 15` | text 0/15, 0/15; image 1/15 direct, 0/15 proxy |
| Price | `python3 -I pricing.py <model>` × 5 | as in Finding 4; both deltas fit to 4 decimals |
| Final counter | `GET /v1/dashboard/billing/usage` | `517.274` cents = $5.17 |
| Cleanup | `rehearse.sh stop`, `docker ps -a`, `grep -rl <key>` | 0 containers, key in 0 files |
| Tracked files | `git status --porcelain -- litellm dockerfiles infra front/lib/model_constructors` | empty |

Not run: `tsgo`, test suites, any build. Nothing in tracked code changed.

## Corrections during the run

Recorded so the final numbers can be trusted:

- My first timer started after the response headers, which made calls look like 70 ms. Fixed before any timing was reported.
- The first image A/B flagged every image. My expected quadrant order listed bottom-left before bottom-right; clockwise is the other way. The models were right. Recounted with the correct order.
- The number heuristic in `coherence2.py` flagged legitimate partial products (282 × 50 = 14100). Read by hand; none were anomalies.
- `pricing.py` printed the remaining balance as "$45.74 of $5.00". The real figure was $0.74 at that point.
- An interim read attributed the reasoning anomaly to the proxy path. The clean A/B showed it on both paths and tied it to repeated requests instead.

## Continued — 2026-12-04: GPT follow-up

| | |
|---|---|
| **Task** | "tell me this cost for gpt models", then a second API key: "updated key" |
| **Date** | 2026-12-04 |
| **Branch** | `ws-4/uday-docs-site` |
| **Fixed point..HEAD** | `1be501e381`, uncommitted. No tracked file changed. **3 new untracked files** under `.scratch/heyroute/`, `+343 / −0` (55 files, 11,155 lines across both rounds) |
| **Outcome** | The new key has 9 GPT models. **No GPT price could be measured: the HeyRoute account is out of quota** (HTTP 402 on both keys). Nothing was charged |

### What was asked / what was done

**Asked.** The equivalent of the Claude price table for GPT models.

**Done.** Read the first key's catalog again (unchanged, no GPT). Read the new key's catalog, billing counters and the site's public configuration. Tried to measure `gpt-5.6-sol` with three deliberately small calls. The first call was refused for lack of quota, so I confirmed with one tiny call on the old key that it is the account, not the GPT group, that is empty. Removed the public page bundle I had downloaded in order to read the advertised prices.

### Findings

**The new key's catalog: 9 models, all `owned_by: "codex"`, endpoint type `openai` only.**

| Model id | Context | Max output | Also a Uday model id |
|---|---|---|---|
| `gpt-5.6-sol` | 1,050,000 | 128,000 | yes |
| `gpt-5.6-terra` | 1,050,000 | 128,000 | yes |
| `gpt-6-sol`, `gpt-6-astra` | 1,050,000 | 128,000 | no |
| `gpt-6.1-sol`, `gpt-6.1-terra` | 1,050,000 | 128,000 | no |
| `gpt-6.2-sol`, `gpt-6.2-astra` | not stated | not stated | no |
| `codex-auto-review` | not stated | not stated | no |

Uday also lists `gpt-5.6-luna`, `gpt-5.5`, `gpt-5.4`, `gpt-5.4-mini` and `gpt-5.4-nano`. None of those is on this key.

**No price yet.** The first paid call returned:

> HTTP 402 `insufficient_user_quota`: "Your available quota is not enough to complete this request (available -, estimated cost -). Please top up or buy a subscription, then try again."

A tiny Claude call on the first key returned the same 402. Both keys report the identical counter, `517.274`, so usage is tracked per account and both keys sit on one account. That account's $5 allowance was used by the Claude probes on 2026-12-03. The refused calls changed nothing (counter still `517.274`).

**What is known about GPT pricing without a measurement.**

- The price list requires a console login. The site's public configuration says `pricing: {enabled: true, requireAuth: true}`; `/api/pricing` answers 401 `auth.not_logged_in` and rejects an API key.
- Prices depend on the plan bought. The public page says of its models that the balance is "deducted as quota; how much is deducted depends on the unit price of the quota you purchased".
- A web-search summary claimed the homepage advertises "GPT-5.6 Sol $0.10, GPT-6 $0.20, Claude Opus $0.10 per million". I could not find those figures in the page's text bundle, and they conflict with the Claude prices actually measured (Finding 4). Treat them as unverified until measured.

**How this gateway is built, from its own public page.** It sells token "groups" named `Codex-Pro` (`/v1/responses`, `/v1/chat/completions`), `Claude-Kiro` (`/v1/messages`), `Claude-Max20x` (`/v1/messages`), `gemini` and `cn-models`, and its plan copy compares usage to "ChatGPT Plus ($20)" and "ChatGPT Pro ($100)" subscriptions. The GPT models are labelled `owned_by: codex`. That is consistent with access being resold from consumer subscription accounts. I did not verify how the upstream is provisioned; it is a continuity and terms-of-service risk to weigh, not a proven fact.

**Uday's listed GPT prices** (`CURRENT_MODEL_PRICING`, input / output per 1M), for the comparison once HeyRoute's side is known:

| Model | Uday's price |
|---|---|
| `gpt-5.6-sol` | $5 / $30 |
| `gpt-5.6-terra` | $2.5 / $15 |
| `gpt-5.6-luna` | $1 / $6 |
| `gpt-5.5` | $5 / $30 |
| `gpt-5.4` | $2.5 / $15 |
| `gpt-5.4-mini` | $0.75 / $4.5 |
| `gpt-5.4-nano` | $0.2 / $1.25 |

### Walkthrough

**`.scratch/heyroute/pricing_gpt.py` (104 lines, new)**: measures price per model by differencing the billing counter. **Code:** `usage()` reads the counter; `settled()` re-reads it until it stops moving; `call()` streams a chat completion and returns its usage block; three calls per model (A input-heavy with about 600 tokens of license text, B output-heavy with about 300 tokens, C small) give deltas that solve input and output price, and C is the check that a per-token line explains the charges. **Logic:** same method that produced exact fits on the five Claude models, with smaller calls so a model costs at most a few cents even at the highest rate seen. **Technical:** `reasoning_effort: "none"` is sent because that is a value Uday's config allows for these models (`static_model_reasoning_efforts.ts`); `NO_EFFORT=1` omits it. A 402 is recorded as a note and the loop stops for that model, so no further calls are made against an empty account. Only ran as far as the first 402.

**`.scratch/heyroute/models-new-key.json` (233 lines, new)**: the new key's `/v1/models` response, saved by an inline script.

**`.scratch/heyroute/gpt-prices.json` (6 lines, new)**: written by `pricing_gpt.py`. One entry, `gpt-5.6-sol`, holding the 402 note and no price.

Downloaded and then deleted in this round: the public page bundle (9 JavaScript assets and `index.html`) under `.scratch/heyroute/site/`. It was read as text only and never executed. The passages quoted above are copied from it. It is not part of the change set because it no longer exists.

### Architecture impact

No runtime change. For the record, a GPT route differs from the Claude one in one important way.

```mermaid
flowchart LR
  A[front: GPT model ids] -->|today| R[openai_responses endpoint classes<br/>need OPENAI_API_KEY, none staged]
  A -.->|would need new classes| L[LiteLLMStream endpoint classes<br/>none exist for GPT]
  L --> P[LiteLLM proxy<br/>litellm/config.yaml] --> H[HeyRoute /v1/chat/completions<br/>owned_by codex]
```

Claude was config-only because the five models already had `*_global_litellm` endpoint classes. Uday's GPT models have only `openai_responses` classes, so pointing them at HeyRoute needs new front endpoint classes (the `uday-llm` skill's path), a front deploy, and, for any `gpt-6.x` model, the full model registry work as well.

### Pros and cons

**Pros**

- The measurement method is ready and bounded: `pricing_gpt.py` with `settled()` keeps each model to a few cents at most and stops on the first refusal.
- Two of the nine models (`gpt-5.6-sol`, `gpt-5.6-terra`) already exist as Uday model ids.

**Cons**

- Still no number. The answer to the question asked depends on the account being topped up.
- GPT is not a config-only integration (diagram above).
- The account's quota was exhausted by this investigation's Claude round, which is why the GPT question cannot be answered today.

### Risks & follow-ups

1. **Top up or buy a plan, then measure.** In the console. Once there is quota, `HEYROUTE_API_KEY=<key> python3 -I pricing_gpt.py gpt-5.6-sol gpt-5.6-terra gpt-6-sol gpt-6-astra gpt-6.1-sol gpt-6.1-terra gpt-6.2-sol gpt-6.2-astra` gives all eight prices. Worst case under about $1 in total at the highest rate seen; far less if the advertised prices are real.
2. **Check the balance in the console.** The counter reads $5.17 against a $5 figure, and the 402 shows no numbers.
3. **Rotate both keys.** Both were pasted into this conversation. Neither is in any file (checked with `grep`).
4. **Subscription-backed route.** Before sending customer traffic through the `codex` group, weigh what the gateway says it is selling.
5. **GPT integration cost is front work**, not config. Budget for endpoint classes and a front deploy even if the price turns out acceptable.

### Verification

| What | Command | Result |
|---|---|---|
| Old key catalog | `GET /v1/models` | 200, 13 models, all Claude, no GPT |
| Site config | `GET /api/status` (anonymous) | 200; `pricing.requireAuth: true` |
| Public notice | `GET /api/notice` (anonymous) | 200; names the "Claude-Kiro" token group |
| Price list | `GET /api/pricing` (anonymous, then with API key) | 401 `auth.not_logged_in`; then "access token invalid" |
| New key catalog | `GET /v1/models` | 200, 9 models, `owned_by: codex` |
| New key billing | `GET /v1/dashboard/billing/usage`, `/subscription` | `517.274`; limits $5 / $5 / $5 |
| Price measurement | `python3 -I pricing_gpt.py gpt-5.6-sol` | call A: HTTP 402 `insufficient_user_quota`; no price |
| Account check | tiny Claude call on the old key | HTTP 402, same code |
| Counter after | `GET /v1/dashboard/billing/usage` | `517.274`, unchanged |
| Uday GPT prices | read `token_pricing/global.ts` | 39 `gpt-*` entries in `CURRENT_MODEL_PRICING`; 7 listed above |
| Key hygiene | `grep -rlE <both keys> .scratch/heyroute change-reports` | 0 files |
| Tracked files | `git status --porcelain -- litellm dockerfiles infra front sdks` | nothing from this task |

Not run: any paid GPT request (refused), tool-call or streaming tests on GPT models, the local proxy rehearsal for GPT.
