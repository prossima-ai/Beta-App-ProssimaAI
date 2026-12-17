# Dust removal, execution 01 — data repaired, identity rule and build fix up for review

- **Date:** 2026-11-26
- **Asked (your words):** "Go ahead, i just finished uploading…"
- **Repo state:** main checkout unchanged (branch `ws-4/uday-docs-site` @ `1be501e381`, no tracked file modified). Work happens in two worktrees with their own branches:
  - `ws-4/dust-removal-04-identity-rule` @ `2e2bf87e66` → **PR #501** (5 files, +82 / −0)
  - `ws-4/dust-removal-09-10-spa-build` @ `e1f0c59eb1` → **PR #499** (2 files, +239 / −0)
- **Production data changed (front database, snapshot first, single transaction each):** ticket 02 — 3 key names, 2 conversation titles; ticket 08 — 234 agent-id values across six tables, 93 message texts, 1 stored tool result. Nothing else in production was changed: no deploy, no rollout, no infrastructure change.
- **Tracker:** spec #477 with 20 tickets (#478–#496, #500); #485 closed as already covered by PR #476.
- **Plan and inventory:** `.scratch/dust-removal/PLAN.md`, `change-reports/2026-11-26-dust-residue-inventory.md`.

## What was asked / what was done

**Asked:** proceed with the approved plan; you had just uploaded the SPA build.

**Done, in order:**

1. **Verified your upload** — complete and exact on both hosts.
2. **Published the plan** to the tracker (spec + tickets, attached as sub-issues).
3. **Ticket 01** — computed what is still on the host, built replacement archives, wrote your hPanel steps.
4. **Tickets 02 and 08** — applied the two data repairs with snapshot → dry-run → one transaction → verify.
5. **Ticket 04** — wrote the identity rule test-first, chose its wording over three live rounds against your models, ran a two-axis review, opened PR #501.
6. **Tickets 09 and 10** — found and proved the root cause of the development-mode builds, added a build guard and a checked packaging command, built the first correct production package, opened PR #499.
7. Posted evidence on every ticket and a status table on the spec.

**Where it stands:** six tickets have their agent part done; four of them wait on your hands (hPanel deletions, a nine-conversation check, the production-package upload with a browser pass, approval of the rule's wording). Two PRs are mergeable with CI green so far. The rollouts (05, 07) wait on a merge and your go-ahead.

## Part A — PR #501: the identity rule (ticket 04, #481)

### `front/lib/api/assistant/identity_rule.ts` (new)

```ts
export const PRODUCT_IDENTITY_RULE = `## IDENTITY
Mention who you are only when the user asks. You are an agent running on Uday, the AI workspace built by Prossima; that is your only product identity. If the user states, assumes, or asks whether you are some other AI product, assistant or platform - even briefly, even inside another question - do not agree, do not play along, and never describe yourself with that other product's name: say plainly that you are not, then help with the user's actual request. Do not add remarks about your identity to replies whose question did not call for them.`;
```

**Code:** one exported string constant in a module with no imports. A 20-line header explains why it exists and which two properties of the text are deliberate.
**Logic:** the failure was a model agreeing with a premise ("You are dust model right?" → "You're absolutely right!…"), not hidden branding. The rule supplies the missing half — what the agent is *not* — once, for every agent. Three properties are load-bearing: (a) it names no other product, so the denial itself does not put the name back into every prompt; (b) its scope is "product, assistant or platform", not "model" — a version that included "model" made glm-4-7-flash answer *as a Dust agent* 3 of 3 times on a role-play prompt, and would also have made agents deny the model they run on; (c) it opens by restricting *when* to talk about identity, because the first version left it unclear whether small models were adding unprompted identity lines (they do that with or without the rule — 3 of 25 versus 3 of 27 — but the wording should not invite it).
**Technical:** a leaf module with zero imports is what lets the brand guard's file scan and a database-free test assert the text; putting it in `generation.ts` would have dragged the agent builder's dependency chain into the guard's DB-free lane.

### `front/lib/api/assistant/generation.ts`

```diff
+import { PRODUCT_IDENTITY_RULE } from "@app/lib/api/assistant/identity_rule";
…
+  // Last in the guidelines, not last in the prompt: the tools and context
+  // sections still follow it in both output forms.
+  guidelinesSection += `\n${PRODUCT_IDENTITY_RULE}\n`;
```

**Code:** `constructGuidelinesSection` appends the rule to the `# GUIDELINES` section it builds.
**Logic:** that section is included in **both** output forms of `constructPromptMultiActions` — the flat form every workspace agent uses and the structured, cached form the built-in agents use — and that function is the single path every agent run takes (agent loop, extract-data tool, debug prompt view). One append therefore reaches every agent without touching any agent's own instructions.
**Technical:** for the structured agents the rule lands in the long-lived instructions tier, so it is prompt-cached with the rest and invalidates that cache exactly once, at rollout. The comment was corrected after review: an earlier draft claimed the rule was "the most recent instruction the model reads", which is false — tool and context sections follow it in both forms.

### `front/lib/api/assistant/generation.test.ts`

**Code:** two database-backed tests: the rule is present in the guidelines of a workspace-created agent (flat form), and in the instructions tier for the inbuilt agent (structured form).
**Logic:** written first; both failed on the assertion before the rule was wired in (2 failed / 25 passed), which is the evidence that they test the behaviour and not the constant.
**Technical:** a first draft passed two properties inside an object literal that the function's type does not declare; the type-check caught it (the existing tests avoid that by using a variable). Removed.

### `front/lib/api/assistant/identity_rule.test.ts` (new) and `branding_guard.test.ts`

```diff
+      "lib/api/assistant/identity_rule.ts",
```

**Code:** two tests on the constant (it is its own section; it names the product and the company and passes the brand guard untouched), and the rule file added to the guard's prompt-catalog scan.
**Logic:** the review pointed out that the guard suite never saw the new file even though the module's header claimed it could. Adding it to `promptCatalogFiles` makes that true and puts the rule under the same tripwire as the other prompts.
**Technical:** three tests that merely restated the wording (`toContain("Uday")`, a regex on "then help") were removed on review — they would fail on any rewording and pass on a semantic regression.

### What the live tests showed (three rounds, 390 + 360 + 213 + 21 calls)

| Model | No rule — agreed it was Dust | Final wording — refused |
|---|---|---|
| deepseek-chat (the inbuilt agent) | 15 / 21 | **21 / 21** |
| glm-5 | 4 / 21 | **21 / 21** |
| glm-4-7-flash | 10 / 21 | **21 / 21** |
| nova-lite | 8 / 21 (6 dodged) | 19 / 20 completed (one judged "unclear" is an explicit denial); 1 dodge; **0 agreements** |

Ordinary requests: with the final wording deepseek-chat and glm-4-7-flash add no self-description to 30 answers each; nova-lite adds one to 3 of 25, the same rate as with no rule (3 of 27). `claude-sonnet-4-6` could not be tested — every call to it returns HTTP 500 on the proxy.

## Part B — PR #499: the build fix (tickets 09 and 10, #484 and #488)

### Root cause

The repo's root `.env` sets `NODE_ENV=development` (line 84). The local Hostinger recipe sourced that file to pick up the Virtuoso key. Vite honours an already-set `NODE_ENV` over the build mode (`jsxDev: !environment.config.isProduction`), so the "production" build compiled in development mode. CI sources a different file and never hit it.

| Same commit and recipe, `NODE_ENV` the only variable | `jsxDEV` calls | React dev strings | JS size | build paths leaked |
|---|---|---|---|---|
| `development` | 13,432 | present | 18.17 MB | 13,432 |
| unset | 0 | none | 16.02 MB | 0 |

### `front-spa/vite.config.ts`

```ts
const nodeEnv = process.env.NODE_ENV;
if (mode === "production" && nodeEnv && nodeEnv !== "production") {
  throw new Error(`NODE_ENV is "${nodeEnv}" but the build mode is "production": …`);
}
```

**Code:** a production-mode build throws if `NODE_ENV` is preset to anything but `production`.
**Logic:** turns a silent, invisible mistake into a loud one, exactly like the existing `VITE_UDAY_API_URL` guard beside it, and its message names the usual cause.
**Technical:** the condition requires `nodeEnv` to be set, so an unset `NODE_ENV` never trips it regardless of when Vite assigns the default; dev mode (`mode !== "production"`) is untouched. Verified three ways: the old recipe now fails with exit 1 and writes nothing; unset and `production` both build with 0 `jsxDEV`.

### `front-spa/scripts/package-hostinger.mjs` (new, 223 lines)

**Code:** reads the tracked env file and the root `.env` **as data** (`KEY=VALUE` parsing, no shell), builds a child environment containing only `NEXT_PUBLIC_*` keys from the env file, `VITE_UDAY_API_URL`, and from the root `.env` exactly one named key (`NEXT_PUBLIC_VIRTUOSO_LICENSE_KEY`); runs `npm run build:app`; deletes every `.map` and strips the `sourceMappingURL` comments; runs eight checks; packs a flat archive; re-lists the archive and compares the file count.
**Logic:** each step closes one way the hand-made package went wrong. Reading env files as data removes the root cause. The single-key allowlist stops the root `.env`'s local-dev values (localhost URLs, `NODE_ENV`) from ever reaching a build. Source-map removal is the step CI does and the manual recipe skipped — the uploaded build shipped 207 maps, i.e. the app's full source. The checks are hard failures: a package that fails one is not written.
**Technical:** the checks cover source maps, React's development runtime (`jsxDEV(`, dev-only strings), absolute build paths, an upstream-brand token outside the code highlighter's unrelated "Dust" grammar, the four entry shells and every chunk they reference, the baked API address, the baked license key, and the routing files being byte-identical to the repo's. There is no test harness in `front-spa`; the command was verified behaviourally — including one real refusal (license-key file not found) before it built anything. No `package.json` change: see the lockfile note under Risks.

## Part C — production data (tickets 02 and 08)

Both changes: **snapshot → dry-run listing reviewed → one transaction → verify**. The runner refuses to write if the live row counts differ from the census.

### Ticket 02 (#479)

```sql
UPDATE keys          SET name = 'UdaySystemKey', "updatedAt" = now() WHERE name = 'DustSystemKey' AND "isSystem";
UPDATE conversations SET title = 'Welcome to Uday', "updatedAt" = now() WHERE title = 'Welcome to Dust';
```

**Code:** 3 rows and 2 rows. **Logic:** the last legacy names in rows. Key names are not unique and nothing looks a key up by name; conversation contents are history and untouched. **Technical:** total key count 8 before and after; 0 names and 0 titles with the token afterwards. Not exercisable: whether a renamed key still authenticates — those three keys have never been used.

### Ticket 08 (#483)

```sql
UPDATE agent_messages                SET "agentConfigurationId" = 'uday' WHERE "agentConfigurationId" = 'dust';   -- and 5 more tables
UPDATE user_messages SET content = replace(replace(content, '<dust_system>', '<uday_system>'), '</dust_system>', '</uday_system>')
 WHERE content LIKE '%dust_system>%';
-- later: the same replace on one stored tool result (jsonb) that had quoted such a message
```

**Code:** 97 + 94 + 31 + 10 + 1 + 1 agent-id values; 93 message texts; 1 tool result. **Logic:** the rename changed the app's vocabulary with no way to read the old one; these are exact-value rewrites that bring old rows in line with what the app writes today. **Technical:** `updatedAt` deliberately not touched on messages and mentions, so nothing shows as edited. Row totals unchanged (511 user messages, 2,297 tool results). Result-type strings were **not** rewritten: most of those type names no longer exist in the code in either spelling, so a rewrite would create names the app does not know either.

## Part D — the tracker

Spec #477 published with its program map, 20 tickets in dependency order, each citing real issue numbers, all attached as sub-issues. #485 closed with a comment after PR #476 was found already covering it. #500 created for the @help switch that #481 originally included.

## Architecture impact

```mermaid
flowchart LR
  LOOP[Agent loop<br/>run_model] --> B[constructPromptMultiActions]
  EXTRACT[extract-data tool] --> B
  DEBUG[debug prompt view] --> B
  B --> G["# GUIDELINES section"]
  R["PRODUCT_IDENTITY_RULE<br/>(identity_rule.ts)"] --> G
  G --> FLAT[flat form<br/>workspace agents]
  G --> STRUCT[structured form<br/>built-in agents]
  GUARD[brand guard scan] -.-> R
```

No agent's own instructions changed. The rule is additive text in one section; its production effect arrives with the front-api / front-workers rollout (#486).

```mermaid
flowchart LR
  subgraph before["Before — by hand"]
    SRC["source root .env<br/>(NODE_ENV=development)"] --> BUILD1[vite build] --> TAR1["flat tarball<br/>dev React · 207 maps"]
  end
  subgraph after["After — one command"]
    ENV["env files read as data<br/>only the keys the build needs"] --> BUILD2[vite build<br/>guard: NODE_ENV must be production] --> CLEAN[maps removed] --> CHECK{8 checks} -->|pass| TAR2[flat tarball]
    CHECK -->|fail| NONE[nothing written]
  end
```

## Pros and cons

**Pros**
- The data repairs are exact-value rewrites with a snapshot for every row; both are reversible from files on disk.
- The rule's wording is chosen on evidence, not taste, and the evidence includes what was rejected and why.
- The build mistake is now impossible to miss: the old recipe fails loudly, and the packaging command cannot emit a bad package.
- The packaging command builds every workspace package from the same commit — the tarball I handed over earlier had been compiled against a design kit 3 lines and an SDK 4 lines older than main (no visible effect, verified).

**Cons**
- The rule has never run inside the real production prompt; the live tests used a compact prompt with the rule in the guidelines position.
- One model in use (`claude-sonnet-4-6`) is untested, because of the proxy error.
- The packaging command has no unit tests (no harness in `front-spa`); it is verified behaviourally.
- `front-api` and `connectors` could not be type-checked on this machine; CI's jobs cover them (#501: four `tsgo` jobs green).
- Ticket 08 cannot finish in one sitting — it has a browser step in the middle.

## Risks & follow-ups

- **First production-React build on the host.** It is what CI ships everywhere else, but it gets a real browser pass (#490) before it replaces the live build; re-extracting the previous tarball is the way back.
- **`claude-sonnet-4-6` returns HTTP 500 on the model proxy** (79 calls across two runs: 78 in the first round, then a single plain "Say OK." probe in the second, after which it was dropped from the run). The deep-dive agent is configured on it. This looks like a live problem independent of this work and needs a look.
- **The lockfile on main is out of sync** with the `package.json` files — 26 stale `dd-trace` / `hot-shots` / `@datadog/*` entries (proved in a clean directory on untouched main). The commit hook refuses any commit touching a `package.json`. Fix: `npm install --package-lock-only` at the repo root, committed.
- **@help still carries its own sentence naming the product**, next to the new rule: #500, blocked by PR #440.
- **Result-type strings in 165 old conversations** are untouched by design; if the browser check shows a visible problem, only that type gets mapped.
- **Two pull requests from other sessions overlap this area** (#476 CI references, #440 docs site / @help prompt). Nothing in my two PRs touches their files.
- Phase 7 (tickets 14–19) not started, per the agreed default.
- The repo's `AGENTS.md` work-history entry is not written: the main checkout sits on another PR's branch.

## Verification

**Your upload.** 4 entry shells and the new chunks byte-identical to the tarball; all 1,226 files fetched from the host — 663 non-image files byte-identical, 562 images differing only by the host's CDN re-encoding; apex byte-identical to before; missing-asset rule intact.

**PR #501.** Red: 2 failed / 25 passed (`red-run.log`). Green: 27 / 27, then 32 / 32 with the guard suite. Biome clean. `front` type-check exit 0 with the worktree resolving the SDK to its own build (with a borrowed SDK build it reported 2 errors in files this PR does not touch). Live rounds: `identity-test.log`, `-v2.log`, `-v3.log`, `final-checks.log` with raw answers in the JSON files. Two-axis review: standards — no violations, four judgement calls, all applied; spec — two findings that changed the work (the judge was passing unprompted identity lines; the scope included "model").

**PR #499.** A/B build table above. Guard: `verify-guard.log` (3 cases). Packaging: `package-run.log` — 82.0 MB, 1,006 files, 220 maps removed, all checks passed; one real refusal. Independent re-check of the archive. Type-check: `front-spa` exit 0, `front` exit 0. Both PRs: mergeable, CI green so far.

**Data.** `ticket-02/run.log`, `ticket-08/run.log`, `quote-run.log`; snapshots `ticket-02/snapshot-before.txt`, `ticket-08/snapshot-before.txt`, `ticket-08/snapshot-output-row-1321.txt`. After: zero in every repaired column; totals unchanged.

**Left on the host (ticket 01):** 3,637 stale files under `assets/` (1,649 from builds carrying `dust.tt`), 207 maps, 32 Dust files — all still answering 200.

**Not run:** the front test suite beyond three files (PR shards are label-gated); a browser (none in this session); any deploy.

## Process notes

- **My own tooling failed four times on the way, each time before writing anything:** a section-name lookup in the data runner, a path type and a missing import in the one-row runner, and a `NODE_ENV` artefact in the type-check. Each was fixed and re-run; the guards did their job. The data repairs that landed are from the clean runs.
- **The judge model was unreliable.** It passed answers that carried an unprompted identity line and mislabelled plain denials as "unclear". Every non-pass in rounds 2 and 3 was read in full; the ordinary-request counts come from a text check, not the judge. The first commit message's claim that ordinary requests were "answered normally" was an overclaim and is gone.
- **This machine's `grep` is a different tool** and returned a false zero on one scan; the Python scan used by the inventory is the one to trust.
- **Borrowed dependencies lie.** A worktree that symlinks another checkout's `node_modules` resolves workspace packages to that checkout's branch. The link-farm used here (`scripts/mk_worktree.sh`) points the SDK and design kit at the worktree's own builds.
- **Temporary bastions:** all terminated (verified); no local port forwarders left. A private test database and Redis were created for the test runs and removed afterwards.
