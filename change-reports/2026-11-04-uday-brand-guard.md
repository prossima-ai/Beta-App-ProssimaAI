# Change report — scrub the model-visible brand layer + CI branding tripwire

**Task** (user's words): "Why still dust is referenced here even i have done work to remove dust from the Platform... Go ahead and do 1+2+3+4" — fix the help agent grounding on Dust docs, rename dust-* agents, harden the help prompt, add a tripwire.
**Date**: 2026-11-04 → 2026-11-05 (deploy)
**Branch**: `ws-4/uday-brand-guard` (worktree `/home/dust/dust-brandguard`), fixed point `origin/main@c12aff62` → HEAD `135aa908`, merged as **PR #412** (merge commit `68ac9291` on main)
**Files touched**: 10 — 4 new (`branding_guard.ts`, `branding_guard.test.ts`, `helper_prompt.ts`, `vitest.branding.config.mjs`), 6 modified (`helper.ts`, `dust.ts`, `deep-dive.ts`, `global_agent_metadata.ts`, `feature_flags.ts`, `usage_queue/activities.ts`) · **+643 / −262** (final review round included)
**Tracker**: spec [#405](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/405), tickets [#406](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/406) [#407](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/407) [#408](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/408) [#409](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/409) (ops)

## What was asked / what was done

The @help agent, asked about Slack workflows, searched the public web for *"Dust platform agents Slack workflow integration documentation"* — it had inferred "this platform is Dust" from its own context. Root cause (live-diagnosed from the repo, byte-level): (1) the help agent's system prompt carried a `<dust_platform_support_guidelines>` XML tag (body rebranded, tag identifier not); (2) ~85 code-defined global agents are *named* `dust-*` and `list_agents` feeds those names straight into model context; (3) the prompt told the agent to ground on "the product's official documentation" via web search — the platform publishes no docs, so the only findable "official docs" are the upstream product's, re-anchoring the identity no matter how clean the repo is.

The fix scrubs the model-visible identity layer (prompt tags, agent names, grounding rules) and adds a CI-enforced tripwire so the class cannot silently regress. Human-visible UI strings and internal identifiers (sIds, npm scopes, assets) were deliberately left to the already-open deep-rebrand effort (PR #330).

## Walkthrough

### `front/lib/api/assistant/branding_guard.ts` (new, 170 lines)

```diff
+export const DUST_IDENTIFIER_PATTERN = /\bdust\b|dust[-_]/i;
+const DUST_PROMPT_TAG_PATTERN = /<\/?[a-zA-Z0-9_-]*dust[a-zA-Z0-9_-]*>/g;
+const DUST_NAME_TOKEN_PATTERN = /\bdust-[a-z0-9-]+\b/g;
+export const MODEL_VISIBLE_DUST_ALLOWLIST: readonly ModelVisibleDustAllowlistEntry[] = [ …5 entries… ]
+export function findBrandingViolations(input: string): BrandingViolation[]
+export function findDustPromptTags(input: string): string[]
+export function findDustNameTokens(input: string): string[]
+export function extractTemplateLiteralContents(source: string): string[]
```

**Code:** four matchers over model-visible text. `findBrandingViolations` strips allowlisted substrings then matches the identifier pattern (bare word or kebab/snake prefix, case-insensitive) returning matches with 30-char context. `findDustPromptTags` matches tag-shaped tokens (`<…dust…>`) minus the allowlist. `findDustNameTokens` matches lowercase kebab tokens only — uppercase `GLOBAL_AGENTS_SID.DUST_TASK` enum refs and underscore feature-flag names (`dust_internal_global_agents`) structurally cannot match. `extractTemplateLiteralContents` pulls template-literal bodies (backtick strings) out of TS source — the prompt strings.
**Logic:** each pattern is scoped to a *specific model-visible surface* so infra identifiers (enum refs, flag names, npm scopes, asset URLs, import paths) stay out of the violation set — the guard enforces branding of what the model reads, not the codebase at large.
**Technical:** DB-free and side-effect-free by construction (no imports beyond TS stdlib) so both the main suite and the DB-free lane can load it; the allowlist is data (id + match + reason), and the drift-sync test turns "allowlist entry stops matching reality" into red. The `s` regex flag was dropped (front TS target predates es2018 — caught by tsgo).

Allowlist entries (all documented debt or sanctioned): `<dust_system>` / `</dust_system>` (structural message-format tag rendered into conversations and parsed by pruning/transition/noop paths), `<dust_agent_recipients>` / closing (email-format tag + parser), the help agent's non-affiliation sentence (the one sanctioned mention — naming the competitor *is* the grounding fix), and two `dust_agent_*` workspace feature-flag names (registry-registered; renaming needs flag migration).

### `front/lib/api/assistant/branding_guard.test.ts` (new, ~160 lines)

Seven legs: (1) catalog — every `GLOBAL_AGENTS_SID` member's name+description clean via `getGlobalAgentMetadata`; (2) definition-tree source scan for kebab tokens; (3) lib-wide + `types/assistant` scan for non-allowlisted prompt tags; (4) prompt-catalog template literals (helper_prompt/dust/deep-dive) scanned for bare-word identifiers; (5) helper template clean; (6) sanctioned-rule drift-sync (`toContain`); (7) guard unit tests. Root resolution uses `import.meta.dirname` (vitest-shimmed in node AND jsdom) with a `URL`-pathname fallback behind a `typeof` guard — the GEN4-compliant replacement for a non-type-safe `as`. Source legs walk the tree with `fs.readdirSync`, skipping `node_modules`/`dist`/`*.test.ts`, under 60 s timeouts.

**Technical:** authored RED-first — with the fix files stashed: 97 catalog offenders, 3 definition-tree files, 1 tag file; green after. This proves the tripwire detects the class it exists for. Leg 4 (added from the spec-axis review) immediately caught two `dust_agent_*` flag names embedded in dust.ts prompt templates — turned into the two new allowlist entries.

### `front/lib/api/assistant/global_agents/configurations/helper_prompt.ts` (new, leaf module)

The @help prompt text, zero imports, exported as `HELPER_PROMPT_TEMPLATE`. Text changes: tag `<dust_platform_support_guidelines>` → `<platform_support_guidelines>`; primary goal names the product ("Uday, an AI workspace built by Prossima"); rule 1 = non-affiliation (the sanctioned mention); rule 2 = websearch fallback (third-party docs in results → say official docs unavailable, answer from platform knowledge, escalate to support); rules 3-8 preserve the existing empathy/brevity/no-invention/no-future-promises/real-URLs-only/support-email rules verbatim in meaning.
**Logic:** a leaf module is the seam — the builder (`helper.ts`) pulls DB-reaching transitives, so the guard asserts the template without authenticator or database.
**Technical:** the drift-sync test pins prompt↔allowlist consistency; a wording edit in the rule now fails CI until the allowlist follows.

### `front/lib/api/assistant/global_agents/configurations/helper.ts`

```diff
-import … (no helper_prompt import before)
+import { HELPER_PROMPT_TEMPLATE } from "./helper_prompt";
 export function _getHelperGlobalAgent(…) {
-  let prompt = `<primary_goal>…`   // inline template
+  let prompt = HELPER_PROMPT_TEMPLATE;
```

**Code:** the inline prompt literal moves to the leaf module; runtime assembly (user-context block, guidelines concat, model selection, actions wiring) unchanged.
**Logic:** behavior-identical except the intended text changes — `instructions: prompt + globalAgentGuidelines` still byte-compatible in structure.
**Technical:** zero migration (global agents are code-defined, rebuilt per request); deployed effect requires only the front-api/front-workers roll.

### `front/lib/api/assistant/global_agents/configurations/dust/dust.ts`

~66 name-literal renames `name: "dust-X"` → `name: "uday-X"` (variant catalog builders), 31 `Same as dust-X` description prose fixes, and the `supportSkillActivation` fragment tag `<dust_platform_support_guidelines>` → `<platform_support_guidelines>` (required: the lib-wide tag scan would have flagged it — the primary agent's support-skill prompt carries the same tag identifier).
**Technical:** name literals are the @mention handles and catalog display names; sId values come from `GLOBAL_AGENTS_SID` enum refs (untouched) — mention resolution, hidden-helper attribution (`isHiddenHelperSubAgentId` keys on sIds) and history unaffected.

### `front/lib/api/assistant/global_agents/global_agent_metadata.ts`

~85 `name: "dust-…"` → `name: "uday-…"` across the catalog switch + `Same as …` prose. No sId/description-structure changes.
**Technical:** this is the source for `getGlobalAgentMetadata` → metadata flows to the UI catalog AND `list_agents` (`{id: sId, name, description, pictureUrl, scope}`) — the model-visible catalog now reads `uday-*`/Uday consistently. `pictureUrl` asset paths (`/static/systemavatar/dust-task_avatar_full.png`) deliberately untouched (asset files + URLs = deep-rebrand scope; the name-token pattern's `\b` boundary against `_` keeps them out of the tripwire).

### `front/lib/api/assistant/global_agents/configurations/dust/deep-dive.ts`

`dust-task`/`dust-planning`/`dust-browser-summary` sub-agent names → `uday-*` (4 literals), run_agent tool descriptions ("Run the uday-task sub-agent…"), the synthetic per-request tool-config sId suffixes (`-run-agent-dust-task` → `-run-agent-uday-task`), one comment.
**Code:** the tool the model faces is `name: "sub_agent"` — the sId suffix is infrastructure rebuilt every request; nothing joins on the literal.
**Technical:** a correction note lives in the review commit — the earlier feature-commit message's "internal tool sIds unchanged" was inaccurate for these two synthetic sIds; the enum values (`GLOBAL_AGENTS_SID.DUST_TASK` etc.) genuinely are unchanged.

### `front/types/shared/feature_flags.ts` + `front/temporal/usage_queue/activities.ts`

Doc-sync: the `dust_internal_global_agents` flag description lists the renamed agents ("uday-edge, uday-quick, uday-oai, uday-goog, …"), and two usage-queue comments reference `uday-task`/`uday-planning`. Spec-axis review called this scope creep; kept deliberately — they name the renamed agents explicitly and stale names would be exactly the doc-rot class past reviews flag.

### `front/vitest.branding.config.mjs` (new)

DB-free lane per the cors/urlparser precedent: node env, no globalSetup, `@app` alias, include only the guard test. **Not CI-wired** (like its precedents) — CI coverage comes free from the main sharded suite; the lane is the instant local loop.

## Architecture impact

```mermaid
flowchart LR
  subgraph model-visible layer
    meta[global_agent_metadata] -->|name/description| list[list_agents tool]
    list -->|{id,name,description}| M[[the model]]
    hp[helper_prompt leaf] -->|instructions| helper[_getHelperGlobalAgent]
    helper -->|prompt + guidelines| M
    dustcfg[dust.ts catalog] -->|instructions/fragments| M
  end
  subgraph guard
    test[branding_guard.test.ts] -->|asserts| meta
    test -->|asserts template| hp
    test -->|scans source| tree[lib + types/assistant]
    test -.->|allowlist drift-sync| hp
  end
```

- **Layer:** the agent-identity layer only — no API contracts, schema, or env changes. Consumers shift behavior at deploy time: every conversation that builds global agents (chat, Slack, triggered runs) now renders `uday-*` names; @help carries the new grounding rules.
- **Callers of renamed surfaces:** mention parsing matches names (`@uday-edge` now — old `@dust-edge` mentions remain as historical text); `list_agents` pagination keys on sId (unchanged); usage attribution keys on sIds (unchanged).
- **Deploy order:** code-only → front-api + front-workers roll (executed: gate 3/3, roll, stable, post-deploy, exit 0). No migration. Zero coordination with other services (connectors/core untouched).

## Pros and cons

**Pros**
- The class is mechanically dead: any dust identifier entering catalog names/descriptions, prompt tags, or the prompt catalogs fails CI (red-first proven, not assumed).
- `list_agents` output — the exact surface the screenshot exploited — now reads `uday-*`/Uday end to end.
- The grounding rule closes the one gap no repo sweep can (upstream docs on the public web): @help is *told* what it is and what not to ground on.
- Allowlist-as-data with ids + reasons: remaining debt is enumerated, owned (deep-rebrand), and enforced-visible rather than forgotten.
- Zero migration, zero API change, reversible by revert.

**Cons**
- The tree-walk legs read ~2-3k files per suite run (~0.3-0.6 s measured; acceptable, but a lint-rule placement would be lighter — GEN2 noted, tripwire rationale kept).
- sIds still say `dust` (enum values, `isDustLikeAgent`, `<dust_system>` format tags, npm scopes, avatar assets, `configurations/dust/` folder): accepted debt, enumerated in the allowlist + spec Out-of-scope — a model reading raw sIds from exotic surfaces could still see the string (not observed in any user-facing surface).
- The sanctioned mention means one deliberate "Dust" string in model context; a stricter reading of #406's AC would phrase the rule without the name — judged weaker (vague rules are what let the screenshot happen); drift-sync keeps it pinned.
- Rename changes @mention handles for the variant agents; existing conversations referencing `@dust-edge` keep the old text (historical), and bookmarks/habits must adapt.
- The prompt-catalog leg scans template literals only — interpolated constants (`${globalAgentGuidelines}`) are covered by the other legs, not by literal-content scanning of the injection site.

## Risks & follow-ups

- **Live behavioral check is the operator's** (needs an authenticated session): agents list shows `uday-*`; fresh @help product question doesn't self-identify as Dust or ground on upstream docs — documented on #409, kept open.
- `<dust_system>` producers/parsers must move together — already tracked as deep-rebrand scope; the allowlist entries document it.
- Feature-flag names `dust_*` rename needs a flag migration — deep-rebrand scope.
- The two named variants of the rename (flag description + usage-queue comments) ride this PR; if the deep-rebrand PR (#330) rebases, it will find these already done (conflict surface is small and textual).
- If a future global agent legitimately needs the word "dust" (e.g. another non-affiliation rule), the pattern set requires an allowlist entry — that friction is the point.

## Verification

- **Red-first:** guard test against the stashed-fix tree → `3 failed | 3 passed` — 97 catalog offenders, 3 definition-tree files, 1 tag file (run log quoted on #408).
- **Green:** main front suite (jsdom + DB globalSetup) `7 passed (7)`; DB-free lane `7 passed (7)`; earlier iterations also verified after each fix round.
- **Typecheck:** `tsgo` exit 0, 0 errors (final; one intermediate round had 3 errors — ImportMeta augmentation conflict + es2018 regex flag — both fixed and re-verified).
- **Lint:** `biome check` clean on all touched files (import-order and formatting fixes applied via `--write`).
- **DB-backed suites:** global agents tests `16 passed (16)` incl. "routes product support intent through the Uday Support skill"; branding test also verified inside the main-suite context after the `fileURLToPath`→`import.meta.dirname` fix.
- **PR CI:** all executed lanes green (danger-front, format-check, react-doctor, connectors, typechecks); front shard lanes are `ci:full`-label-gated on PRs by design (#229 cost machinery) and the merged-tree backstop runs the full suite on main pushes.
- **Deploy (2026-11-05):** `deploy_gate.sh deploy front-api front-workers` → **DEPLOY COMPLETE, exit 0** (gate 3/3: core-migrate :1, connectors-migrate :2, front-migrate :15; roll; services-stable; post-deploy green). Running digests `front-api b409c6cba9f9…` / `front-workers 8fd5a91c5147…` (pushed 18:20Z, ~13 h after the 05:06Z merge — includes the brand-guard changes). `GET https://api.prossimatech.com/api/healthz` → 200. CloudWatch alarms in ALARM state: 0.
- **Not run:** the authenticated-browser behavioral check (agents list + fresh @help conversation) — operator leg, documented on #409.

## Incidents during the run (documented for reuse)

- `npm ci` in the fresh worktree was **OOM-killed twice** (3 GB RSS peak on a 7.8 GB loaded box — dmesg-confirmed); recovered by symlinking the main checkout's `node_modules` (root + `front/`) after verifying vitest/tsgo/biome versions are identical between origin/main and the branch lockfiles. A partial `front/node_modules` real directory silently shadowed the intended symlink — the first tsgo "pass" was actually a binary-not-found artifact; re-verified with explicit `--version` + exit-code capture afterwards.
- The lefthook pre-commit runs `npm`-based steps and needs `nvm`'s bin on PATH inside the same shell invocation as `git commit`; without it the hook exits 127 and silently aborts the commit.
- `/tmp` was aggressively cleaned mid-session (twice), killing detached-run logs and assumed-role creds — migrated working state to `/home/dust/brandguard-logs/`.
- Main moved under concurrent sessions (three merges during the window); the rolled images are newer builds that contain the merge — verified by digest push-times rather than SHA pinning.
