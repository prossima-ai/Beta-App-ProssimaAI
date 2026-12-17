# Change report — 2026-12-02 schedule/wake-up timezone validation rejects IANA link zones

## Header

- **Task (user's words):** "this issue again started hitting — Unable to understand the schedule 'every Monday morning'. Please try rephrasing…"
- **Date:** 2026-12-02 (prod incident 2026-12-01 20:52 UTC)
- **Branch:** `ws-4/schedule-link-timezone-validation` (worktree `/home/dust/dust-schedtz`), PR [#522](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/522)
- **Fixed point:** `61231191fa` (origin/main tip, PR #521 merge) → HEAD `6aa2213131`
- **Files touched (5):** `front/lib/utils/timezone.ts` (new), `front/lib/utils/timezone.test.ts` (new), `front/vitest.timezone.config.mjs` (new), `front/lib/api/assistant/configuration/triggers.ts`, `front/lib/resources/wakeup_resource.ts`
- **Counts:** +85 / −11

## What was asked / what was done

**Asked:** the schedule-creation failure the user last saw in October was back — "every Monday morning" produced the rephrase error.

**Diagnosed first (no code read could have distinguished the layers):** prod CloudWatch logs + the four S3 LLM traces for conversation `OjyEVOwN1f` (workspace `txF19TxDsq`, 2026-12-01 20:52 UTC) prove the model did everything right — `glm-4-7-flash` returned `{"type":"cron","cron":"0 9 * * 1","timezone":"Asia/Kolkata"}` on **all four attempts** (~0.7–1.2 s each, `hasError:false`), echoing the user's `defaultTimezone` exactly as the generator prompt instructs. The failure was `generateScheduleRule` at `triggers.ts:107`: `isValidIANATimezone("Asia/Kolkata")` → `false`.

**Root cause:** the validator used list membership over `Intl.supportedValuesOf("timeZone")`. That list contains only **one canonical spelling per zone** for the running Node's bundled tzdata — Node 24.16.0 (`.nvmrc`, prod image `node:24.16.0-slim`, CI runner) canonicalizes to `Asia/Calcutta`, `Europe/Kiev`, `Asia/Saigon`; link zones (`Asia/Kolkata`, `Europe/Kyiv`, `Asia/Ho_Chi_Minh`, `UTC`, `Etc/*`) are **excluded**. tzdata ≥2025b flips the canonical spellings, so list-membership rejects valid IANA IDs on *every* Node version, just different ones. The user's profile timezone is `Asia/Kolkata`, so every schedule creation — agent tool and builder form alike — was unconditionally rejected. This layer was masked until now by the unservable-fast-model bug fixed 2026-10-13 (PR #321), which failed the same chain one rung earlier; the one schedule created since (doc-collector, Oct 12) bypassed this code via direct DB+Temporal writes. Wake-ups carried the same latent rejection (`wakeup_resource.ts` twin).

**Done:** validation by construction — `Intl.DateTimeFormat` accepts every valid IANA ID (canonical, link, special) and throws `RangeError` otherwise. The twin private validators collapsed into one shared util. Red-first test on a DB-free lane.

## Walkthrough

### `front/lib/utils/timezone.ts` (new, 20 lines)

```ts
export function isValidIANATimezone(timezone: string): boolean {
  // Intl.DateTimeFormat accepts every valid IANA ID — canonical zones, link
  // zones and special IDs (UTC, Etc/*) alike — and throws a RangeError on
  // anything else. List membership via Intl.supportedValuesOf("timeZone")
  // would only accept the single canonical spelling per zone bundled with the
  // running Node version.
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}
```

- **Code:** constructs a `DateTimeFormat` scoped to the candidate zone; `RangeError` from ICU on unknown IDs is caught and folded to `false`, everything else `true`. Signature identical to the two private functions it replaces (`(timezone: string) => boolean`).
- **Logic:** the invariant changes from "is this the one canonical spelling Node's tzdata prefers" to "can ICU resolve this IANA ID at all" — which is the actual contract the callers need, since every downstream consumer (cron-parser, luxon, Temporal's Go tzdata) accepts both spellings.
- **Technical:** constructing a `DateTimeFormat` per call is O(µs–ms) and runs once per schedule/wake-up creation (never in a hot loop); the alternative precomputed `Set` was rejected because it reintroduces the canonicalization dependency the fix removes. The file header documents the incident (conversation id) per repo comment style.

### `front/lib/api/assistant/configuration/triggers.ts` (−7/+1 net)

```diff
 import { getCronTimezoneGeneration } from "@app/lib/api/assistant/configuration/triggers/cron_timezone";
 import type { Authenticator } from "@app/lib/auth";
+import { isValidIANATimezone } from "@app/lib/utils/timezone";
 import type { ScheduleConfig } from "@app/types/assistant/triggers";
 import type { Result } from "@app/types/shared/result";
 import { Err, Ok } from "@app/types/shared/result";
 
-function isValidIANATimezone(timezone: string): boolean {
-  // Get the list of all supported IANA timezones
-  const supportedTimezones = Intl.supportedValuesOf("timeZone");
-  return supportedTimezones.includes(timezone);
-}
-
 function isTooFrequentCron(cron: string): boolean {
```

- **Code:** the private list-based validator is deleted; both call sites in this file (`generateScheduleRule` line 106 cron path, `validateIntervalConfig` line 54 interval path) now resolve the shared import. No behavioral code in the file otherwise changes.
- **Logic:** `generateScheduleRule` is the single validation funnel for **both** producers — the builder form route (`text_as_cron_rule`) and the agent tool (`schedules_management/create_schedule`, which surfaced the incident). One import swap heals both.
- **Technical:** import placement is alphabetized (biome `organize-imports`); the module adds no new dependency edges beyond `lib/utils` (a leaf direction, no cycle).

### `front/lib/resources/wakeup_resource.ts` (−6/+1 net)

```diff
 import { concurrentExecutor } from "@app/lib/utils/async_utils";
+import { isValidIANATimezone } from "@app/lib/utils/timezone";
 import { getNextWakeUpFireAtFromScheduleConfig } from "@app/lib/utils/wakeup_description";
...
-function isValidIANATimezone(timezone: string): boolean {
-  const supportedTimezones = Intl.supportedValuesOf("timeZone");
-  return supportedTimezones.includes(timezone);
-}
-
```

- **Code:** identical swap of the second private twin; its call site (line ~167, wake-up cron validation) unchanged.
- **Logic:** wake-up creation by agents in link-zone conversations had the same latent rejection — an agent in a `Asia/Kolkata` user's conversation could never set a cron wake-up. Same fix, same seam.
- **Technical:** GEN1-motivated collapse: two identical private copies → one exported util; future tz-validation changes (e.g. accepting offset forms) now land once.

### `front/lib/utils/timezone.test.ts` (new, 41 lines) + `front/vitest.timezone.config.mjs` (new, 22 lines)

```ts
it.each([
  "Asia/Kolkata", "Asia/Calcutta",
  "Europe/Kyiv", "Europe/Kiev",
  "Asia/Ho_Chi_Minh", "Asia/Saigon",
  "Europe/Paris", "America/New_York",
  "UTC", "Etc/GMT+5",
])("accepts valid IANA timezone %s", (timezone) => {
  expect(isValidIANATimezone(timezone)).toBe(true);
});
it.each(["", "Garbage/Zone", "Asia/Kolkata ", "9/9", "UTC+5:30"])(
  "rejects invalid timezone %s", ...
```

- **Code:** 15 cases — both spellings of three renamed zones + two stable canonicals + three special IDs asserted valid; empty, garbage, trailing-space, numeric, and offset forms asserted invalid. The config mirrors `vitest.cors.config.mjs` (node env, single-file include, `@app` alias, no globalSetup).
- **Logic:** the pair structure is the tripwire: on **any** Node version, the old list-membership implementation fails at least one spelling of each renamed pair, so the test cannot silently pass via a Node upgrade that merely flips which zones are broken. The header comment records the incident and that property.
- **Technical:** DB-free lane (15th such config; the default `vite.config.mjs` globalSetup demands a live test database a pure function test must not need) — runnable locally and on any runner in ~0.3 s.

## Architecture impact

```mermaid
flowchart LR
  subgraph producers
    form["Builder form<br/>POST text_as_cron_rule (front-api)"]
    tool["Agent tool create_schedule<br/>(front-workers, MCP)"]
    wake["Agent wake-up set<br/>(front-workers)"]
  end
  form --> gen["generateScheduleRule<br/>configuration/triggers.ts"]
  tool --> gen
  gen -->|"cron + interval paths"| tz["isValidIANATimezone<br/>lib/utils/timezone.ts (shared)"]
  wake -->|"wake-up cron validation"| tz
  tz -->|constructs| intl["Intl.DateTimeFormat<br/>(ICU: canonical + link + special)"]
  tz -.replaces.-> old["Intl.supportedValuesOf<br/>list membership (deleted ×2)"]
```

- **Modules/layers:** one new leaf util in `front/lib/utils`; two consumers slimmed. No schema, API, env, or config changes.
- **Consumers shifting behavior:** every schedule/wake-up creation whose timezone is a link zone or special ID (previously always rejected); nothing else — canonical spellings behaved identically before and after.
- **Deploy order:** none required beyond the usual — but the fix only reaches prod after `build-aws` → roll of **both** `front-api` (form route) and `front-workers` (agent tool + wake-ups). Until the roll, the user-visible error persists.

## Pros and cons

**Pros**
- Correct-by-construction validation; immune to tzdata canonicalization flips in either direction (`timezone.ts` hunk).
- One definition instead of two drifting twins (`triggers.ts`/`wakeup_resource.ts` hunks, GEN1).
- Tripwire test fails on any Node version if anyone reverts to list membership (`timezone.test.ts` pair structure).
- DB-free 0.3 s lane — the loop stays cheap for the next debugger.

**Cons**
- `DateTimeFormat` construction per validation is heavier than a `Set.has` — irrelevant at creation-path frequency, but a hot-loop caller would want caching (`timezone.ts`).
- The validator now accepts `Etc/*` and other special IDs the old list also happened to exclude (`Etc/GMT+5`); downstream libs handle them, but they surface in UI schedule descriptions verbatim rather than as friendlier metazone names.
- Error contract unchanged: an invalid zone still maps to the same `INVALID_TIMEZONE_MESSAGE` — the message's claim ("don't follow the IANA standard") was wrong for link zones before; now it is only wrong for genuinely malformed input, but the wording was left untouched (product-copy change, out of scope).

## Risks & follow-ups

- **Deploy owed:** merge → build-aws → `deploy_gate.sh deploy front-api front-workers` → verify by creating "every Monday at 9am" schedule in the builder form and via an agent. Until then the bug is live.
- **Unrelated prod noise observed during diagnosis (not addressed here):** `conversation_title_suggestion` on `gpt-5.1` failing "Unknown error from OpenAI" on every message (unservable-provider class again — `conversation_title` prefers hardcoded providers before the healed lists; the Oct-13 entry already noted web summarization shares this gap); `diagNoopWorkflow` "not exported by the workflow bundle" worker errors; `WorkflowExecutionAlreadyStartedError` warnings on unread notifications. Each deserves its own ticket.
- **Model picks:** the fast/small lists were re-verified intact on current main (BYOK overlay did not disturb them for this workspace — `glm-4-7-flash` was selected and served).
- **Node upgrade direction:** when the base image eventually moves to tzdata ≥2025b, the *old* spellings become the links — the fix is indifferent, but any persisted schedules carrying old spellings keep working (all consumers accept links), so no data migration is needed.

## Verification

| Check | Command | Result |
|---|---|---|
| Red-first (old impl in new util) | `npx vitest --config vitest.timezone.config.mjs --run lib/utils/timezone.test.ts` | **5 failed / 10 passed** (`Asia/Kolkata`, `Europe/Kyiv`, `Asia/Ho_Chi_Minh`, `UTC`, `Etc/GMT+5`) |
| Green (fixed impl) | same | **15/15 passed** |
| Biome | `npx biome check <5 files>` | clean (1 auto-format applied to the test file) |
| tsgo | `npx tsgo --noEmit -p tsconfig.json` | **exit 0, 0 errors** (after local overlay; see note) |
| Pre-existing-error proof | `git stash` → tsgo | same 10 `model_constructors` errors without my changes — local `node_modules` artifact (dual `@anthropic-ai/sdk` 0.131.0 front-local vs 0.110.0 root-hoisted); origin/main lockfile resolves 0.110.0 and main CI is green |
| Downstream link-zone acceptance | `node -e` with repo-installed `cron-parser`/`luxon` | `0 9 * * 1` + `Asia/Kolkata` → Mon Dec 07 2026 09:00 IST; luxon round-trips both spellings |
| Lefthook commit | `git commit` | all hooks ✔ (incl. `front-typecheck` 20.4 s) |
| CI | PR #522 checks | pending at report time |

**Not run:** full front suite locally (environment DB/dependency state; CI is the authoritative gate — PR checks pending), prod end-to-end (blocked on merge + roll).

## Continued — 2026-12-02 (deploy)

Operator said "go ahead" on the owed legs; executed in order:

1. **PR #522 CI green** — all checks pass (danger, format-check, react-doctor, 4× tsgo; front shards label-gated per #229, covered by the merged-tree backstop). Merged with a merge commit → main tip `1e2f4a5153`.
2. **Ticket [#524](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/524) filed** — conversation titles fail on every message: `title.ts getFastModelConfig` hardcodes `GPT_5_1` whenever `openai` is whitelisted, but no OpenAI key is staged (same "enabled ≠ servable" class as the Oct-13 incident; the healed `getSmallWhitelistedModel` list is unreachable behind the hardcoded picks).
3. **build-aws** run `46761836110` on the merge push: success — the component resolver correctly rebuilt only `front-api` + `front-workers`; images pushed to **`uday/*` ECR repos at 2026-12-01T22:42Z** (post-rebrand naming; the `dust/*` repos are stale relics that still hold Nov-5/6 images — a verification trap, noted below).
4. **`deploy_gate.sh deploy front-api front-workers`** (ProssimaWorkspacesAdminRole, log `.scratch/deploy-522/gate.log` in the worktree): pre-deploy gate 3/3 (core :1, connectors :4, **front-migrate :17** — front migration family ran pre AND post), both services force-rolled, `services-stable` reached, front post-deploy migrations exit 0. `DEPLOY_GATE_EXIT=0`. (connectors post-deploy skipped by design — no connectors images in this roll.)
5. **Verification:** running tasks' imageDigest == `uday/front-api:latest` (`sha256:f937f143…`) and `uday/front-workers:latest` (`sha256:34126229…`) exactly, both pushed 22:42Z — i.e., prod runs the merge-build carrying this fix; `GET /api/healthz` → 200; CloudWatch alarms not-OK → **0**.

Operator browser check (the true end-to-end): retry "every Monday morning" in the agent builder schedule form / via the agent — previously-unconditional rejection is gone.

**New gotcha:** ECR verification must target `uday/*` (post-rebrand); querying the stale `dust/*` repos by muscle memory shows month-old "latest" images and mismatches every running digest. `deploy_gate.sh` takes ambient credentials (no self-assumed role) — export the admin-role session before invoking.
