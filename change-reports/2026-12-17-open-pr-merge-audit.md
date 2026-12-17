# Open-PR merge audit — every open PR except #220: intent, need, health, architectural/logical impact

- **Date:** 2026-12-17, 00:10–00:50 IST
- **Task (user's words):** "except for pr#220, check all the pr's, write down their intent to be raised and check whether need to be merge it into the main is green and healthy and merging them would not affect any of our architectural or logical change.. Make a list of pr's which are green to merge.. we will merge them one by one"
- **Branch / checkout:** audit run from `/home/dust/dust` on `ws-4/uday-docs-site`. **No tracked file was changed.** Footprint: untracked `.scratch/pr-audit/` (scripts, logs, PR bodies) in this checkout; eight temporary detached worktrees under `/home/dust/pr-audit/` (created, then removed — 54 → 46 registered worktrees); unreferenced commit objects in the shared object store (no branch, no ref; garbage-collected eventually).
- **Base audited:** `origin/main` = `03b73cfc1b` at the start. **Main moved during the audit:** PR #560 was merged at 00:29 IST (`2c4e77ceea`). Everything below was re-verified against the new tip; the delta between the two is `infra/aws/rds.tf` only, which no other open PR touches.
- **Scope:** 10 open PRs at the start (#560, #526, #525, #501, #499, #474, #440, #414, #401, #331). #220 excluded as asked (it is `MERGEABLE/CLEAN`; not assessed).
- **This is a read-only audit**, so there is no diff walkthrough. The per-PR sections carry the depth; "Verified by me" means I read the code/ran the command myself, "review agent" means a parallel read-only review produced it with file:line citations that I did not re-read.

---

## 1. Verdict at a glance

| PR | Intent (why it was raised) | Kind | vs main | Verdict |
|---|---|---|---|---|
| **#331** | Record the tender-workspace agent program: 7 change reports + the AGENTS.md history entry | docs | clean | **GREEN — merge now** |
| **#499** | Stop Hostinger SPA packages shipping React's dev runtime and source maps: build guard + one checked packaging command | build tooling | clean | **GREEN — merge now** (no pr-review on record) |
| **#501** | Every agent refuses to be another AI product: one identity rule appended at the single prompt seam | logic (prompt) | clean | **GREEN technically — deliberate behaviour change**; its DB tests never ran in CI; no pr-review on record |
| **#401** | Chat file chips open in the side panel for every type + Office→PDF on the fileId route | UI + API | clean | **GREEN technically**; its tests never ran in CI |
| **#525** | Deck-parity restyle of 9 screens, "UI only" | UI | clean | **AMBER** — two findings contradict "UI only"; one-line fix recommended first |
| **#526** | Demo user whose workspace factory-resets on every login | feature (destructive) | clean | **RED — blocker** (marker writable by any member → workspace wipe) |
| **#474** | WhatsApp keys in the deploy path + secrets contract + rollout doc | infra | **conflict**: `populate_d2_secrets.sh` | **RED** — draft; precondition unmet |
| **#440** | Uday docs site + @help grounding flip + tool `documentationUrl`s | docs + logic | **conflict**: `AGENTS.md` | **RED as-is** — trivial conflict; branch has unpushed + uncommitted work |
| **#414** | Tools-audit history entry + change report | docs | **conflict**: `AGENTS.md` | **RED as-is** — trivial conflict; content is unique |
| #560 | RDS parameter spellings that stop a perpetual plan diff | infra | — | **Merged during the audit** (00:29 IST); independently verified live, §3.10 |

### The list to merge, in order

```mermaid
flowchart TD
    A["#331 docs<br/>merge now"] --> B["#499 build tooling<br/>merge now"]
    B --> C["#501 identity rule<br/>after one full-suite CI run"]
    C --> D["#401 side panel<br/>after one full-suite CI run"]
    D --> E["#525 UI restyle<br/>after Invite-gate fix + full-suite run"]
    E --> F["#414 docs<br/>resolve AGENTS.md (keep both)"]
    F --> G["#440 docs site<br/>resolve AGENTS.md, push, roll front"]
    G --> H["#474 WhatsApp keys<br/>stage keys FIRST, undraft"]
    X["#526 demo user<br/>BLOCKED — fix marker + guards"] -.->|after fix| H
    S["lift cost-test fix out of #526<br/>test-only, +7/−3, applies cleanly"] -.->|heals main's red shard| A
```

All seven mergeable PRs were simulated merging **in sequence** on top of each other: every step clean, no cross-PR collisions (63 files, +4050/−489 including #560 at the time). So the order is a recommendation about risk, not a constraint of git.

**Why "after one full-suite CI run" for #501, #401, #525:** their test shards are gated behind the `ci:full` label and none carries it, so **CI has only ever typechecked them** — the tests each PR adds have never executed in CI, and main has moved 102–259 commits under them. And the backstop that would catch a regression after merge (the full suite on every push to main) is **currently red for unrelated reasons** (§4), so a new failure would hide inside the existing one. The lever is documented in the workflow itself: add the `ci:full` label, then push once (GitHub's "Update branch" button) — the next `pull_request` run executes the full matrix on the PR's *merge ref*.

---

## 2. Main's health (the base every PR merges into)

- **Typecheck / lint / build gates: green.** Local `tsgo` on untouched main: `front` 0 errors, `front-spa` 0, `extension` 0.
- **The post-merge full-suite backstop has been red for the last four completed runs on both suites** (Dec 9, 13, 15, 16):

| Workflow (run on `e8471879`, Dec 16) | Result | Failing tests |
|---|---|---|
| `build-and-test-front-api` | 1 of 8 shards red | **1 test** — `front-api/routes/w/[wId]/cost/index.test.ts:544`: the default-saved manual entry hardcodes `month: "2026-11-01"` while the dashboard reports the current month. Red since Dec 1. |
| `build-and-test-front` | 1 of 3 shards red | **2 tests** — `node_modules/thread-stream/test/ts.test.ts`: vitest picking up a dependency's own test file (the known local-contention flake class). |

- Neither failure is caused by, or worsened by, any PR here. **#526 carries the fix for the first one** (commit `7a497a28e7`, test-only, +7/−3) — and that commit **applies cleanly to current main on its own** (dry-run `git apply --check`). Lifting it out is the fastest way to give main a green backstop again.
- The repo's secret contract is green on main: `check_d2_secret_contract.sh` exit 0 (front 42 keys; all families OK).

---

## 3. Per-PR detail

### 3.1 #331 — tender-workspace agent program records — **GREEN, merge now**

- **Intent:** written records for work already applied live by DB-swap: 7 change reports (doc-collector v8→v14, comparative-analyst v3, model allocation, org-docs correction, review fixes) + one AGENTS.md history entry.
- **Need:** yes. None of the 7 reports is on main, and the history entry ("TENDER AGENT PROGRAM COMPLETE…") exists **only on this branch** — main's AGENTS.md does not have it. It is one of three history entries that live only on unmerged branches (the others are on #414 and #440).
- **Health:** `MERGEABLE/CLEAN`; CI green (typechecks spa/extension, viz, sparkle, CLI, biome, danger); pr-review ledger re-checked Nov 17.
- **Verified on the merged tree:** AGENTS.md goes from 96 to 97 `##` headings, **zero duplicated headings**, +152 lines. Secret-pattern scan of all 752 added lines: no key- or token-shaped values (the only hits are env-var *names*).
- **Architectural / logical impact:** none. No code, no runtime, no deploy.

### 3.2 #499 — production SPA build guard + packaging command — **GREEN, merge now**

- **Intent:** every Hostinger upload until late November was a development-mode React build. Two changes: `vite.config.ts` refuses a production build when `NODE_ENV` is preset to anything but `production`; `front-spa/scripts/package-hostinger.mjs` builds and packs in one command and refuses a package containing source maps, the React dev runtime, absolute build paths, an upstream-brand token, or routing files that differ from the repo's.
- **Need:** moderate, preventive. The **live SPA is already a production build** (public fetch of the entry chunks and a component chunk: 0 `jsxDEV`, 0 `react.dev/errors`, 0 `/home/` paths, 0 `__source`), so nothing is broken today; this stops the mistake recurring and replaces a manual recipe.
- **Health:** `MERGEABLE/CLEAN`; CI green (spa typecheck, biome). **No pr-review on record** — by this repo's convention that pass is still owed.
- **Verified on the merged tree:** main also edited `vite.config.ts` since the fork (the logger alias), in a different region — the merged file carries both intact (guard at lines 263–279, `clientLogger` alias at 368). `front-spa` typecheck 0 errors. Biome rc=0.
- **Can the new guard break an automated build?** No. The `deploy-spa` workflow sources `.github/configs/*/.env.*`, and **no config env file sets `NODE_ENV`**; `.npmrc` has no `node_env`; `front.Dockerfile` sets no `NODE_ENV`; the only `NODE_ENV: test` in workflows is on test steps. The guard only fires for the manual recipe that sources the root `.env` (which sets `NODE_ENV=development`, line 84) — which is its purpose.
- **The script's deletions** are confined to `front-spa/dist/app` (rmSync of the build dir, source maps inside it, rewrites inside it) and its own archive. It reads env files as data and never sources them.
- **Architectural / logical impact:** none at runtime. One behavioural change at build time: a combination that used to silently ship a dev bundle now fails loudly.

### 3.3 #501 — identity rule for every agent — **GREEN technically; deliberate behaviour change**

- **Intent:** on Nov 24 the inbuilt agent agreed it was another product ("You are dust model right?" → "You're absolutely right!…"). Closes #481, spec #477. Adds a zero-import leaf constant `PRODUCT_IDENTITY_RULE` appended to the guidelines section of the system-prompt builder, so every agent — built-in and workspace-created — gets it. The wording names no other product.
- **Need:** yes — nothing equivalent is on main (`identity_rule.ts` absent; `generation.ts` has no such rule). Main's help prompt carries a non-affiliation sentence for @help only.
- **Health:** `MERGEABLE/CLEAN`; CI gates green (spa, extension, front-api, front typechecks; biome). **Test shards skipped** (no `ci:full`). **No pr-review on record.**
- **Verified by me on the merged tree:** `front` typecheck 0 errors; branding-guard lane 11/11 (the new file was added to the prompt-catalog scan and passes); `identity_rule.test.ts` 2/2 (and rc=1 on main, where the file does not exist — the red-first proof). The seam is real: `constructGuidelinesSection` has exactly one caller (`generation.ts:472`), its output is emitted as the `context` role message (`:539`), and the rule is appended at `:363`. None of the PR's 5 files was changed on main in the 210 commits since the fork.
- **Not run:** `generation.test.ts` (DB-backed; the two tests asserting the rule in both prompt forms) — neither here nor in CI.
- **Architectural / logical impact — this is a logic change, on purpose:** every agent's system prompt gains one section. No data, API, permission or schema change. **Merging changes nothing live** until front-api + front-workers are rolled (#486).
- **Caveats the PR itself states, still true:** the rule has never run inside the real production prompt (gate G1 after rollout); `claude-sonnet-4-6` (deep-dive) returned 500 on every test call so is untested; @help will carry two rules until #500.

### 3.4 #401 — file chips open in the side panel — **GREEN technically**

- **Intent:** clicking an xlsx/zip/doc a chat produced either raw-downloaded or opened a center modal that hid the conversation. Now every chip opens in the conversation side panel with an Open/Download menu; the `spid` hash param gains a `fileId:<id>` form; `GET /api/w/:wId/files/:fileId?preview=pdf` converts Office files so they render in the panel.
- **Need:** yes — not on main (`conversation_side_panel.ts` on main has no `fileId` form). It is a UX feature.
- **Health:** `MERGEABLE/CLEAN`; CI gates green; pr-review ledger empty (Nov 17). **Test shards skipped.**
- **Verified by me on the merged tree:** typecheck 0 errors in `front`, `front-spa`, and `front-api` (front-api shows exactly main's 10 local-install errors and nothing more); `conversation_side_panel.test.ts` 4/4; branding lane 11/11; Biome rc=0. **Authorization precedes conversion:** the handler fetches the file workspace-scoped (`FileResource.fetchById(auth, fileId)`, `index.ts:215`), returns 404, runs `checkFileAccess` (`:223-226`) and only then enters the conversion arm (`:231`). `swagger.json` is **+12/−0** in one hunk (the `preview` parameter) and main has not touched that file since the fork. The net diff changes nothing under `.github/`.
- **One model-facing text change** (review agent, confirmed in the diff): the file-preview directive instruction used by five files tools now reads "The rendered link opens the file in the side panel view, where the user can also download it" (was: frames in the side panel, other files in the preview). It matches the new behaviour.
- **Review-agent findings, cited, not re-read by me (all LOW):** the fileId arm's 50 MB cap reads the DB column `file.fileSize` where the path arm stats the object; a storage-read error surfaces as a 500 instead of a mapped `not_found`; neither arm rate-limits conversion (pre-existing on the path arm); a root-level sandbox file literally named `fileId:*` would be misparsed; every chip now shows the kebab menu even where no panel exists (a dead affordance, previously a no-op); Files-tab attachment rows keep the old download/modal rule.
- **Architectural / logical impact:** additive API surface (one query param on an existing route), no migration, no contract break. The `renderOfficeBufferToPdf` extraction was mechanically compared against the removed lines: status codes, error types, headers and body identical.
- **Deploy order:** roll **front-api no later than** the SPA upload — on the old API the `?preview=pdf` request falls through to the plain view arm. UI reaches users only via an SPA build + Hostinger upload (`front/components` is bundled by `front-spa` through the `@uday-tt/front` alias).

### 3.5 #525 — deck-parity UI restyle — **AMBER**

- **Intent:** follow-up to #523. Screens the owner found short of the approved deck: People, Usage, Pods, Space page, Pod room, Agents/Skills toolbar, conversation bubble, Welcome, command palette. Stated constraint: "UI only — no control, column, tab, filter or permission gate was added or removed."
- **Need:** product call. Main has **not** moved on for these screens — none of the 18 files changed in the 102 commits since the fork (verified by me), and per the review agent's read of the merge log the PRs merged since (#527–#560) are infra, cost, Datadog removal, model catalog, tools-picker and files work, not a redesign. So this is not superseded and does not clash.
- **Health:** `MERGEABLE/CLEAN`; CI gates green (front, front-api, extension typechecks; biome); pr-review ledger 5/5 closed. **Test shards skipped.**
- **Verified by me on the merged tree:** typecheck 0 errors in `front`, `extension`, `front-spa`; branding lane 11/11; Biome rc=0.
- **The "UI only" claim is not quite true — two findings:**
  1. **New "Invite" button with a weaker gate than the entry it duplicates** (verified by me). The pod-room header renders it on `podInfo.kind === "project" && (podInfo.isMember || !podInfo.isRestricted)` — no editor check (`PodPage.tsx:84-85`, button `:107-112`). The pre-existing entry is `{isPodEditor && …}` (`PodSettingsTab.tsx:742`). It opens "Manage Members of {pod}" with "Set as editor" — an admin sheet. **The server gate holds** (`space.canAdministrate(auth)` → 403, `spaces/[spaceId]/members.ts:41`), so this is not a security issue; it is a mislabelled button shown to non-editors whose Save always fails. Fix: gate on the editor flag and relabel.
  2. **The new "Archived" filter can never show anything** (verified by me). `PodsListPage.tsx:121,128-129` filters on `pod.archivedAt !== null`, but the feeding route lists only non-archived spaces and hardcodes `archivedAt: null` (`…/conversations/spaces/index.ts:40,110`). The segment reads 0 and "No pods match" forever.
- **Review-agent findings, cited, not re-read by me:** the default "All" view now lists pods in API order (unread, then activity), so the old Starred-on-top arrangement is gone; three requests fire on page load that did not before (invitations and groups on People, active-users on Usage — all pre-existing endpoints, all behind manager-role routes, so no new 403s for non-admins); the "Active members" card says "in the last 30 days" while the metric is a 28-day window; the counter can briefly show the search-hit count; onboarding step 1 says "Continue" while step 2 still says "Next"; the user message renders as a bubble inside a bubble. State lifting in `PodPage` is sound; no shared Sparkle primitive or global style changed; the extension consumer was updated; keyboard access improved on the categories cards.
- **Tests:** `MembersList.test.tsx` (4) asserts rendered text. It could not be executed here (see §5) and has never run in CI. The "19/19 Playwright" evidence lives on a research branch, not in the PR.
- **Architectural / logical impact:** presentation only, plus the two UI-layer behaviour changes above. No API, schema or permission change. Reaches users via an SPA build + upload (and an extension build for `PodMainPage.tsx`).

### 3.6 #526 — demo user with factory reset on login — **RED, blocker**

- **Intent:** a dedicated demo account whose workspace is reset to factory on every login so each demo replays first-time onboarding (welcome form, platform picker, personalized conversation, empty workspace). A user with a workspace-scoped `user_metadata` marker `demo_user` triggers `resetDemoUserToFactory` inside `performLogin`. Also adds a poke plugin (mark / unmark / reset) and `UserResource.resetFirstLoginState`.
- **Health on its own terms:** `MERGEABLE/CLEAN`; the **only PR that ran the full CI matrix** (`ci:full` label): front-api 8/8 + front 3/3 shards green on Dec 3; pr-review ledger 10 fixed + 1 product question. On the merged tree: `front` typecheck 0 errors, `front-api` identical to main's baseline, Biome rc=0, branding lane 11/11.
- **Blocker — the marker is writable by any logged-in member, and the reset runs as workspace admin.** The PR's premise is that the marker is operator-only (poke or a SQL row). It is not. Chain, **each link read by me on the merged tree**:

```mermaid
sequenceDiagram
    autonumber
    participant U as Any logged-in member (any role)
    participant R as POST /api/user/metadata/:key
    participant DB as user_metadata
    participant L as GET /api/login?wId=
    participant P as performLogin
    participant X as resetDemoUserToFactory
    U->>R: key=demo_user, ?workspaceId=WS, {"value":"true"}
    Note over R: free-form key/value; any active membership;<br/>route pre-exists on main, byte-identical
    R->>DB: setMetadata("demo_user","true",WS)
    U->>L: wId=WS
    L->>P: existing member + wId → targetWorkspace = WS
    P->>X: isDemoUser() → true (the only check)
    Note over X: Authenticator.internalAdminForWorkspace(WS)
    X->>DB: destroy EVERY conversation in WS (permission filter skipped)
    X->>DB: scrub every default-space data source
    X->>DB: force-delete every non-default space
    X->>DB: destroy every MCP connection in WS
```

| Link | Evidence (merged tree) |
|---|---|
| 1. The generic route takes any key | `front-api/routes/user/metadata/[key]/index.ts:16-22` (`key: z.string()`, `value: z.string()`), `:63-70` (any workspace in `user.workspaces`), `:91-106` (`setMetadata`). Mounted at `front-api/app.ts:37`. **On main today, byte-identical.** |
| 2. `user.workspaces` = every active membership, any role | `front/lib/iam/session.ts:14-28` → `getUserWithWorkspaces` (`front/lib/api/user.ts:244-256`, no role filter). |
| 3. The route writes the exact row the guard reads | `markDemoUser` **is** `user.setMetadata("demo_user","true",ws)` (`demo_user.ts:77-82`); `isDemoUser` reads it (`:66-75`); `UserResource.setMetadata` upserts `(userId,key,value,workspaceId)` (`user_resource.ts:715-739`). |
| 4. A member can route their own login to that workspace | `front-api/routes/login.ts:14-34` (`GET /api/login`, session-auth, forwards `wId`) → `signup.ts:204-217` (existing member + `wId` → target workspace). |
| 5. The only check is the marker | `maybeResetDemoUserToFactory` (`demo_user.ts:316-345`). No role check, no sole-member check. |
| 6. The reset is admin-privileged and workspace-wide | `demo_user.ts:148` (`internalAdminForWorkspace`); `:156-171` every conversation, `dangerouslySkipPermissionFiltering: true`; `:201-219` default-space data sources → scrub workflow; `:226-236` every non-default space, forced; `:240-244` **every** MCP connection in the workspace, raw destroy. |

  **Consequence:** any authenticated member of any workspace — including a non-admin — can irreversibly wipe that workspace's conversations, spaces, data sources and tool connections for everyone in it. Today, without the PR, the same metadata write is inert. This was established by reading code; **nothing was executed against any system.**
- **Review-agent findings, cited, not re-read by me:** the reset runs inline in the login request with no transaction, lock or bound, and only the agents loop has per-item error handling — `destroyConversation` is designed to throw and be retried by Temporal; errors are collected yet the user is still sent to `/welcome` with leftover data; two concurrent logins both reset; a plain sign-in (no `wId`) does **not** reset, contradicting "every login"; agents are hard-deleted without trigger/wake-up cleanup (`cleanupAgentScopedResourcesForHardDeletion` not called); conversation file rows and blobs are orphaned; no feature flag, dry run, or audit event (the PR's own open question).
- **What makes it green:** (1) make the marker un-writable by users — reject the reserved key in the generic route and/or store the flag somewhere only operators can write; (2) make the reset refuse unless the marked user is the sole member and an admin of the workspace; (3) decide the audit-event question. Add a test with a second member.
- **Do not lose the unrelated good part:** commit `7a497a28e7` fixes main's date-red cost test and **applies cleanly to current main on its own** — lift it into its own small PR now (§2).

### 3.7 #474 — WhatsApp keys in the deploy path — **RED**

- **Intent:** the code reads WhatsApp keys; the deploy path carried none. Adds them to the front-api / connectors task definitions, the populate script and the contract check (plus a new code→deploy-path direction), a rollout document, and fixes two deploy-path defects it found.
- **Why not green:** it is a **draft**, and it **conflicts** with main in `infra/aws/scripts/populate_d2_secrets.sh`. Its own body says: "do not merge before step 1 of the checklist" — once merged, the next front-api / connectors deploy registers task definitions referencing five WhatsApp secret keys; if they are not staged, every new task fails at secret resolution (the #278 class).
- **Partly superseded:** of the two defects it fixes, the first (populate staging the Firecrawl key under the old `DUST_` spelling) **is already fixed on main** — main's populate script uses `UDAY_MANAGED_FIRECRAWL_API_KEY` and the contract check passes. The second (an empty `WORKOS_ZOHO_CONNECTION_ID` treated as missing) **is still on main** — main's populate script has no `EMPTY_OK_KEYS` handling. I did not run the populate script; that defect is as the PR describes it.
- **Architectural / logical impact:** touches the ECS task definitions — the highest-blast-radius surface in the repo. Not a merge-without-operator PR.

### 3.8 #440 — Uday docs site + @help grounding flip — **RED as-is**

- **Intent:** the official docs site (markdown-driven, static, at `uday.prossimatech.com/docs`, with an `llms.txt` + per-page `.md` layer) and the in-product flips that make it load-bearing: @help fetches and links the docs instead of saying none exist, and six tool metadata files point `documentationUrl` at docs pages.
- **Need: yes, and it has grown.** Main's help prompt still says "Uday has little public documentation… say honestly that no official documentation is available" (`helper_prompt.ts:13`) while **the docs site is live** (public GET: `/docs/` 200, `/docs/llms.txt` 200, `/docs/index.md` 200). The PR's deploy-order precondition ("upload the docs first") is therefore satisfied for the site; whether the live upload equals this exact head was not checked.
- **Why not green:** conflicts with main in **`AGENTS.md` only** (both sides insert entries at the top of "Work history" — the 96 other files auto-merge). The branch also has **1 unpushed commit** (`f89b304094`, Dec 4, "model-contract fix round + deploy entry") and an **uncommitted 25-file sparkle restyle** in `/home/dust/dust` that is not part of the PR.
- **Unique content at stake:** two history entries — "BRAND GUARD DEPLOYED" and "POD-URI SELF-HEAL + GITHUB UNCONNECTED GUARD" — exist **only on this branch**; main's AGENTS.md has neither.
- **Architectural / logical impact — real, and wanted:** a prompt change for @help and six `documentationUrl` values. After merge, roll front-api + front-workers, or the new prompt points at pages until the roll. CI on the Nov-17 head was green (front-api + front typechecks, web-session test).
- **To make it green:** resolve `AGENTS.md` (keep both), decide what happens to the unpushed commit and the uncommitted sparkle work, push, re-run CI.

### 3.9 #414 — tools-audit history — **RED as-is**

- **Intent:** the AGENTS.md entry for the 2026-11-04/05 run (agent-tool live audit, CI cache eviction, PR #411 merge + front-pair deploy) plus one change report.
- **Need:** the content is **unique** — the entry "UDAY TOOLS AUDIT + COMPUTER FIX DEPLOYED" and `change-reports/2026-11-05-uday-tools-audit-sandbox-fix.md` are not on main. (An earlier pass of mine mislabelled this PR superseded; that was wrong — I had compared an older entry that both files carry as context. Corrected by substring check.)
- **Why not green:** conflicts in **`AGENTS.md` only**, same shape as #440. 340 commits behind; CI on the Nov-17 head was green (biome, danger).
- **Architectural / logical impact:** none. One personal email address appears in the change report (the operator's own), relevant only because of §6.
- **To make it green:** resolve `AGENTS.md` keeping both sides. Cheap at any time; cheapest right after #331 lands, before more entries pile on top.

### 3.10 #560 — RDS parameter spellings — merged during the audit

- **Intent:** after the #559 convergence apply, RDS echoed `track_utility=0` and `track_io_timing=1 (pending-reboot)` while config said `off` / `on` / immediate — a perpetual plan diff. Config now spells values exactly as RDS echoes them; values unchanged.
- **State:** three further commits closed review Gaps 4–6 (`be770bd29d`, `36aa8ffae0`, `fcfbfb80f3`) and the PR was **merged at 00:29 IST** (`2c4e77ceea`) while this audit ran.
- **Verified live by me** (read-only `describe-db-parameters` on `prossima-prod-postgres16-758b5cc6c71b20931de90797d6`): `pg_stat_statements.track_utility` = `0`, `immediate`, source `user`; `track_io_timing` = `1`, `pending-reboot`, source **system**. The merged config matches both — a plan no-op with no database state change.

---

## 4. What "healthy" meant for PRs 100+ commits behind

A green check on a PR head only says the gates passed on a merge ref computed at the PR's **last push**. Behind counts as of `03b73cfc1b`: #526 and #525 102, #499 208, #501 210, #474 221, #401 and #331 259, #440 272, #414 340. So for each code PR I built the tree that would actually land (`git merge-tree --write-tree origin/main <head>`) and checked it against untouched main.

| Merged tree | Packages typechecked (`tsgo`, same command as CI) | Result |
|---|---|---|
| main (baseline) | front, front-api, front-spa, extension | 0 / 10† / 0 / 0 |
| #501 | front | 0 |
| #499 | front-spa | 0 |
| #526 | front, front-api | 0 / 10† |
| #525 | front, extension, front-spa | 0 / 0 / 0 |
| #401 | front, front-api, front-spa | 0 / 10† / 0 |

† The same 10 errors on main and on both PR trees, all cascading from two packages missing from the local donor install (`@hono/mcp`, `@novu/framework`) in `routes/mcp/index.ts` and `routes/novu/index.ts`. A local artifact: CI typechecks both files green. No merged tree has any error outside that set.

File overlap with main since each fork point: **zero** for #526, #525, #501, #401 — not one file they touch was modified on main in the meantime. #499 overlaps on `vite.config.ts` only (different regions; merged file checked by eye).

---

## 5. Verification log

Run from this checkout unless noted. Scripts and raw logs: `.scratch/pr-audit/` (scripts) and `.scratch/pr-audit/logs/`.

| # | Check | Result |
|---|---|---|
| 1 | `gh pr list/view`, `gh api` — state, mergeability, checks, comments, reviews for all 10 PRs | recorded in §1, §3 |
| 2 | `git merge-tree --write-tree origin/main <head>` per PR, against `03b73cfc1b` **and** again against `2c4e77ceea` | 7 clean; #474, #440, #414 each conflict in exactly one file |
| 3 | Sequential merge simulation of the 7 mergeable PRs | every step clean; 63 files, +4050/−489 |
| 4 | `tsgo` per package on baseline + merged trees (v7.0.0-dev.20260609.1; 75–181 s each) | table in §4 |
| 5 | `biome check` on each code PR's touched files in its merged tree | rc=0 on #526 (9 files), #525 (18), #501 (5), #499, #401 (17) |
| 6 | Branding-guard DB-free lane (`vitest.branding.config.mjs`) | main 11/11; #501, #526, #525, #401 merged trees 11/11 each |
| 7 | `identity_rule.test.ts` | #501 merged tree 2/2; main rc=1 (file absent) |
| 8 | `conversation_side_panel.test.ts` | #401 merged tree 4/4 |
| 9 | React component suites: `MembersList.test.tsx`, `PreviewableCitation.test.tsx`, `AgentMessageMarkdown.integration.test.tsx` | **NOT RUN.** They need the repo's DB-backed `globalSetup` (they open a real connection and the storage layer requires TLS unless `DB_SSL=disable`). The Postgres on this box is a container whose credentials I do not have; I did not go looking for dev credentials to create databases. Three harness attempts are logged, including two harness-only failures (missing canvas mock, then the URI check). |
| 10 | DB-backed suites generally (`generation.test.ts`, front-api route tests, `demo_user.test.ts`) | **NOT RUN** here. In CI: only #526's ran (full matrix, Dec 3). |
| 11 | Main's CI state — `gh run list/view`, failing job logs via API | front-api shard 6: 194 run / 1 fail; front shard 3: 2188 run / 2 fail (§2) |
| 12 | Live RDS parameters — `aws sts assume-role` (same role as `infra/aws/tf.sh`, session creds only) + `describe-db-parameter-groups` / `describe-db-parameters` | read-only; values in §3.10 |
| 13 | Docs site live? — public GET ×3 | all 200 |
| 14 | Live SPA build mode — public GET of entry + one component chunk | production-mode markers only |
| 15 | CI/Docker `NODE_ENV` presets — grep of `dockerfiles/`, `.github/workflows/`, `.github/configs/`, `.npmrc` | none on any SPA build path |
| 16 | Main's secret contract — `check_d2_secret_contract.sh` on a main checkout ("static parse only") | exit 0 |
| 17 | Cost-test fix standalone — `git format-patch -1 7a497a28e7` + `git apply --check` | applies cleanly (dry run only) |
| 18 | Secrets / personal-data scan of the docs PRs' added lines | no key- or token-shaped values; one operator email in #414 |
| 19 | Repo visibility — `gh api repos/…` + unauthenticated fetch | **public**; unauthenticated `AGENTS.md` on main → HTTP 200, 339,953 bytes |

---

## 6. Risks and follow-ups

1. **#526 must not merge as it stands** (§3.6). The fix is small but it is a security fix, not a tidy-up.
2. **Main's backstop is red** for two pre-existing reasons (§2). Until it is green, every merge in this list lands without a working safety net. Lifting `7a497a28e7` out of #526 clears one of the two; the other is a dependency's test file being picked up by vitest.
3. **Three green PRs have unexecuted tests** (#501, #401, #525). One `ci:full` + "Update branch" each closes it.
4. **The repository is public.** `prossima-ai/Beta-App-ProssimaAI` returns `visibility=public`, and main's `AGENTS.md` — 340 KB of operational history with cloud account identifiers, role ARNs, internal hostnames, incident detail and personal email addresses — is readable without authentication. The workflow file's comment calls it "this private Free repo". None of that is introduced by these PRs, and the three docs PRs add more of the same class (#331: tender-workspace detail and third-party portal names; #414: an email address). Whether public visibility is intended is entirely your decision; I did not change it.
5. **#525 ships two UI behaviour changes** under an "UI only" label (§3.5). Neither is dangerous; the Invite gate is a one-line fix.
6. **Deploy debts that start at merge:** #501 → front-api + front-workers roll (#486), then gate G1; #401 → front-api roll no later than the SPA upload; #525 → SPA upload + extension build; #440 → front roll. #331, #499, #414 → nothing.
7. **Process gaps:** #501 and #499 have no pr-review on record; #526's audit-event question is an open product decision; #525's Playwright evidence is on a research branch, not in the PR.
8. **Limits of this audit:** no browser or runtime exercise of any UI change; no DB-backed test executed; deck parity of #525 not compared against the design deck; whether the live docs upload equals #440's head not checked; #220 not assessed, as asked.
9. **Concurrency:** PRs were being merged while this audit ran (#560). Every "open" status here is as of `2c4e77ceea` / 00:34 IST; re-check mergeability right before each merge.

---

## 7. PRs that appeared during the audit — #564 to #571 (light triage only)

Eight PRs were opened at 00:43 IST by Dependabot, after this audit's scope was fixed. They got a **mechanical pass only** — no diff review, no typecheck, no tests — and are listed so the "all open PRs" claim is honest about what it covers.

| PR | Change | Touches | Merge | Checks |
|---|---|---|---|---|
| #564 | `uuid` 11.0.2 → **14.0.0** (major) | `x/spolu/webagent/package.json` + lock | clean | success only |
| #565 | `axios` 1.8.3 → 1.20.0 | same | clean | success only |
| #566 | `form-data` 4.0.4 → 4.0.7 | `x/spolu/webagent/package-lock.json` | clean | success only |
| #567 | `semver` (multi) | `x/spolu/research/evals/package-lock.json` | clean | success only |
| #568 | `playwright` 1.48.2 → 1.55.1 | `x/spolu/webagent/package.json` + lock | clean | success only |
| #569 | `follow-redirects` 1.15.9 → 1.16.3 | `x/spolu/webagent/package-lock.json` | clean | success only |
| #570 | `cross-spawn` 7.0.6 → 7.1.2 | `x/spolu/research/evals/package-lock.json` | clean | success only |
| #571 | `ws` 8.18.0 → 8.23.3 | `x/spolu/webagent/package-lock.json` | clean | success only |

- **What they are:** scheduled dependency bumps confined to two experimental directories (`x/spolu/webagent`, `x/spolu/research/evals` — 34 tracked files, last touched by the Oct-24 rebrand sweep).
- **Do they ship?** No. Neither directory is referenced by any Dockerfile, deploy workflow, or the build-component resolver (`infra/aws/`, `dockerfiles/`, `build-aws.yml`, `deploy-*.y*ml`, `resolve_build_components.sh`: zero matches). So they cannot affect the deployed architecture or logic.
- **Not done:** diff review; whether the major bumps (#564, #568) are compatible with that code. They are low-stakes for the same reason they are low-value: nothing deployed depends on them.
- **Mechanics:** #564, #565 and #568 edit the same two files, so they will conflict with each other once the first of them merges; Dependabot rebases the rest on its own.
