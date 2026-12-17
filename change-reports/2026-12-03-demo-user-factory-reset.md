# Change report — demo user with factory-reset-on-login

| | |
|---|---|
| **Task** | "Create a dedicated demo user… Every time I log in using this account, the platform should start from its basic root structure and display the initial welcome screen… without retaining previous sessions, selections, or configurations" — for daily onboarding demos |
| **Date** | 2026-12-03 |
| **Branch / range** | `ws-4/demo-user` (worktree `/home/dust/dust-demo`), `0f249545b8..ec8d6b79b` (4 commits), **PR [#526](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/526)** |
| **Files touched** | `front/lib/api/demo_user.ts` (new, 444+ lines), `front/lib/api/demo_user.test.ts` (new, 223), `front/lib/api/login.ts`, `front/lib/api/poke/plugins/workspaces/demo_user.ts` (new, 127), `front/lib/api/poke/plugins/workspaces/index.ts`, `front/lib/iam/users.ts`, `front/lib/resources/user_resource.ts`, `front/lib/user.ts` |
| **Counts** | +846 / −11 |

## What was asked / what was done

**Asked:** a dedicated demo account that, on every login, lands on the genuine first-time experience — welcome form collecting basic details and a role/department selection (Marketing, IT, Design…), then the fresh workspace root — with nothing retained between demos.

**Done:** a workspace-scoped `demo_user` marker in user metadata plus a factory-reset routine hooked into `performLogin`. Design choice (user was asked, no answer; best judgment applied): the demo user should be the **sole admin of a dedicated demo workspace**, because the platform only plays the *complete* onboarding (platform-picker step + personalized onboarding conversation) for a sole admin of a conversation-less workspace (`front/lib/api/assistant/onboarding.ts:484-508`). The reset converges the workspace to exactly that state every login; the platform's own first-login machinery does the rest unchanged.

## Walkthrough

### `front/lib/api/demo_user.ts` (new — the feature)

**Hunk: marker constants + helpers**

```ts
export const DEMO_USER_METADATA_KEY = "demo_user";
const DEFAULT_SPACE_KINDS: ReadonlySet<SpaceKind> = new Set(UNIQUE_SPACE_KINDS);
export async function isDemoUser(user, workspaceModelId) { … getMetadata(key, workspaceModelId)?.value === "true" }
export async function markDemoUser / unmarkDemoUser(user, workspaceModelId) { … }
```

- **Code:** a `user_metadata` row keyed `demo_user`, workspace-scoped via the metadata table's nullable `workspaceId` (unique index `(userId, workspaceId, key)`). `DEFAULT_SPACE_KINDS` is a Set over the full `SpaceKind` union of the three default kinds (`global`, `system`, `conversations`).
- **Logic:** the marker binds (user, workspace) — the reset triggers only when the login targets the marked workspace, so a demo user can hold other memberships untouched.
- **Technical:** the Set-over-union shape avoids the `readonly-tuple.includes(wider)` type error without casts (GEN4); metadata rows are RESTRICT-FK'd to users, so the marker can't dangle.

**Hunk: `resetDemoUserToFactory({ user, workspace, externalUser })`**

Seven sequential steps through a `step(name, fn)` helper that owns the try/catch → `normalizeError` → `summary.errors.push` scaffold (ERR1/ERR2; one copy instead of six):

1. **conversations** — `ConversationResource.listAll(auth, { includeDeleted, dangerouslySkipPermissionFiltering })` then `destroyConversation` per conversation, per-item error collection. `auth = Authenticator.internalAdminForWorkspace(workspace.sId)`.
   - *Logic:* zero conversations is one of the three onboarding-conversation gates.
   - *Technical:* `destroyConversation` (`lib/api/assistant/conversation/destroy.ts:179`) is the data-retention-grade hard delete (messages, actions, feedback, skills, forks, files, sandbox policy). GEN14-noted: sequential per-resource destroys, bounded by "a few dozen" demo conversations.
2. **agents** — `AgentConfigurationModel.findAll({ workspaceId, authorId: user.id })`, per-agent `deleteAgentForDemoReset` with per-agent error tolerance, then `AgentUserRelationResource.deleteForAgents` for the batch.
   - *Logic:* global/system agents have no author in the workspace and survive; everything the demo user built dies.
3. **data sources** (added in the review round) — default spaces' data sources soft-deleted via `softDeleteDataSourceAndLaunchScrubWorkflow`, mirroring `temporal/scrub_workspace`'s `deleteDatasources` exactly.
   - *Logic:* a document uploaded to Company Data during a demo is the most visible residue; this was the review's biggest Spec catch.
   - *Technical:* soft delete + launched Temporal scrub workflow (async permanent cleanup); login latency only pays the launch.
4. **spaces** — non-default kinds deleted via `softDeleteSpaceAndLaunchScrubWorkflow(auth, space, /* force */ true)` (also scrub machinery; `force` covers residual agent references after step 2 already removed the agents).
5. **connections** — `MCPServerConnectionModel.destroy({ workspaceId })`: in a dedicated demo workspace both workspace and personal tool connections are residue.
6. **user state** — metadata wipe scoped `workspaceId IS NULL OR = demoWs` minus the marker row itself; `user_tool_approvals`; `agent_user_relations` for the user (favorites on *kept* global agents included); `OnboardingTaskResource.deleteAllForUser`; labs transcripts (histories via `configurationId IN`, then configurations — histories have no `userId`).
   - *Logic:* the marker must survive to re-arm the next reset; other workspaces' metadata must survive per the module contract.
7. **first-login re-arm** — `idpName(externalUser)` → `user.resetFirstLoginState({ firstName, lastName })` → set `onboarding:profile_pending = "true"`.

Returns `Ok(summary)` with counts + collected errors always (partial reset beats blocked login; errors logged via `logger.error`).

**Hunk: `deleteAgentForDemoReset(auth, agent)`** — the per-agent model-level deletion sequence: MCP server configurations + their three child tables (data source configs, tables-query tables, child agents), tag/group-join/skill/memory/suggestion rows, editor group via `GroupResource.fetchByAgentConfiguration({ isDeletionFlow: true })` + `group.delete`, then the agent row. Mirrors the reviewed `scripts/delete_agents_by_author.ts` plus the `GroupAgent` join rows that script misses.

**Hunk: `maybeResetDemoUserToFactory`** — marker check (failure → log + `false`, login proceeds normally), then the reset; returns whether it ran. **`idpName`** — derives `(firstName, lastName)` exactly like `createOrUpdateUser`: both IdP parts when present, else `guessFirstAndLastNameFromFullName(name)`, else empty.

### `front/lib/api/login.ts` (the hook)

```diff
+  let demoResetRan = false;
+  if (targetWorkspace) {
+    demoResetRan = await maybeResetDemoUserToFactory({
+      user, workspace: targetWorkspace, externalUser: session.user,
+    });
+  }
-  const isFirstLogin = user.lastLoginAt === null;
+  const isFirstLogin = user.lastLoginAt === null || demoResetRan;
```

- **Code:** after workspace resolution, before the first-login computation, the reset runs; the boolean OR forces the first-login path.
- **Logic:** placement is the whole design — everything downstream (`/welcome` redirect, `ONBOARDING_PROFILE_PENDING_METADATA_KEY` re-set at `login.ts:332-337`) is the platform's existing, battle-tested first-login machinery; the reset just restores its preconditions (`lastLoginAt` null in DB + pending marker).
- **Technical:** runs in the front-api login request path; cost is bounded by demo-workspace size (tens of rows). A reset failure degrades to a normal login (logged loudly), never a blocked one.

### `front/lib/resources/user_resource.ts` + `front/lib/user.ts` + `front/lib/iam/users.ts` (the name seam)

- `softHtmlEscape` moved from a private function in `iam/users.ts` to exported const in the leaf `lib/user.ts` (no import cycle: `lib/user.ts` imports nothing from resources). `iam/users.ts` imports it back — byte-identical behavior, now shared.
- New `UserResource.resetFirstLoginState({ firstName, lastName })`: protected `update({ firstName: softHtmlEscape(…), lastName …, lastLoginAt: null })`.
  - *Logic:* `update` is protected (BaseResource), so the demo reset needed a public seam; escaping lives inside the method like sibling `updateName` (one convention — a review catch).
  - *Technical:* deliberately skips `launchIndexUserSearchWorkflow` (a demo account's search-index freshness is irrelevant; also keeps the login path workflow-free). Uses `softHtmlEscape` (only `<`/`>`), **not** html-escaper's 5-entity `escape` — the login sync owns the bytes the welcome form prefills, and `createOrUpdateUser` never rewrites non-empty names, so apostrophes would have rendered mangled forever (review catch #3).

### `front/lib/api/poke/plugins/workspaces/demo_user.ts` (new) + `index.ts` registration

Poke plugin `demo-user` (resource `workspaces`, args: `email`, `action` enum) with an exhaustive `switch` + `assertNever` dispatch (GEN6; review catch — `reset` was initially reachable by fall-through): **mark** sets the marker; **unmark** removes it (idempotent message if absent); **reset** requires the marker and runs the reset now, replying with the summary counts. Registered via one `export * from "./demo_user";` line in the workspaces barrel — `plugin_manager.ts` picks up every exported plugin.

### `front/lib/api/demo_user.test.ts` (new — red-first)

Four DB-backed tests: (1) no-op without the marker (conversation + metadata survive); (2) the full reset — conversations destroyed, authored agent + favorites gone, all onboarding metadata cleared, `profile_pending` re-armed to `"true"`, marker survives, `lastLoginAt` null, name restored from the fake `ExternalUser`; (3) user-created spaces deleted, defaults kept (`SpaceFactory.defaults` setup — a fresh workspace does *not* auto-create its default spaces); (4) workspace-scoping — a marker for workspace A never triggers for workspace B. Red state captured on main before implementation: `Failed to resolve import "@app/lib/api/demo_user"`.

## Architecture impact

```mermaid
sequenceDiagram
  participant IdP as WorkOS AuthKit
  participant PL as performLogin (front-api)
  participant R as demo_user reset
  participant DB as Postgres
  IdP->>PL: session (externalUser)
  PL->>PL: createOrUpdateUser
  PL->>R: maybeResetDemoUserToFactory(user, targetWorkspace, externalUser)
  R->>DB: marker check (user_metadata, workspace-scoped)
  R->>R: conversations → agents → data sources → spaces → connections → user state → re-arm
  R-->>PL: true
  PL->>PL: isFirstLogin = lastLoginAt===null ‖ demoResetRan
  PL->>DB: set onboarding:profile_pending="true" (existing code)
  PL-->>IdP/Client: redirect /w/<ws>/welcome
```

- **Callers shifted:** only `performLogin` and the poke plugin call the new module. Every login of every user now executes one indexed `user_metadata` lookup (marker check) — negligible.
- **No migrations, no API surface, no env vars** — deploy is a plain front-api + front-workers roll (the module lives in shared `front/lib`, compiled into both).
- **Operator bootstrap (after merge + roll):** sign up the demo email at uday.prossimatech.com (creates the demo workspace, user = first admin) → poke `demo-user { action: mark, email }` against that workspace (or one `user_metadata` INSERT) → every subsequent login replays the full onboarding.
- **Reuse over invention:** conversation destroy, data-source/space scrub workflows, agent deletion sequence, and the poke plugin framework are all pre-existing, prod-proven paths; the new code only orchestrates them.

## Pros and cons

**Pros**
- Zero UI/SPA changes — the first-time UX shown is the product's own, so demos can't drift from reality.
- Reset converges to the genuine preconditions (sole member, zero conversations, no onboarding metadata) instead of faking them — the personalized onboarding conversation re-arms through the platform's own gate.
- Step-independent failure handling: one failing cleanup step never blocks a demo login.
- Workspace-scoped marker keeps real workspaces safe even if the demo account holds other memberships.
- Red-first suite locks the contract (including marker survival and scoping).

**Cons**
- Reset runs synchronously in the login request (bounded, but a very heavy demo workspace would slow that one login).
- Data-source and space cleanup is soft-delete + async scrub workflow — rows linger until Temporal scrubs them (invisible to users; DB-only window).
- Logging out and back in mid-demo resets mid-story (accepted: reset-on-every-login is the requested semantics; documented in the PR).
- Templates created during demos survive (workspace-level presets, no user attribution) — documented, deliberate.
- The demo user's `memberships.firstUsedAt` is deliberately not reset (billing-seat semantics, not UX).
- No WorkOS audit events on the mass delete — open question on the PR (gap 11), recommendation: keep internal-log-only.

## Risks & follow-ups

- **Open question (PR gap 11):** audit trail for demo resets — internal logs vs a summarized `demo_workspace.reset` audit event.
- **Sequenced deletes are O(n) queries per entity** (GEN14-noted, bounded by demo scale). If demos ever bulk-create, the steps could batch — deliberately not done now.
- **Marker is operator-set** (poke or SQL): nothing prevents marking a user in a workspace with other members; the reset would then destroy *their* conversations too. Mitigation: the plugin's warning text says "dedicated demo workspace only"; a guard (refuse when membersTotal > 1) is a cheap follow-up if wanted.
- **Deploy owed:** merge → build-aws → `deploy_gate.sh deploy front-api front-workers` → operator bootstrap (above) → first demo-login verification (welcome form → greeting conversation → chat → re-login → fresh again).

## Verification

- Red-first: `npx vitest --run lib/api/demo_user.test.ts` on main → `Failed to resolve import "@app/lib/api/demo_user"` (suite cannot pass pre-implementation).
- After implementation + review fixes: **demo_user 4/4**, **login 8/8**, **user_resource 39/39**, **user_resource + conversation 126/126** (pre-fix round), all with `NODE_ENV=test FRONT_DATABASE_URI=…5433/dust_front_test`.
- Debug iterations (transcript-recorded): fixed wrong import paths (`AgentSkillModel`, `TagAgentModel`, `GroupAgentModel` from their own modules), `AgentMemoryModel` column `agentConfigurationId` (not `agentConfiguration`), `LabsTranscriptsHistoryModel` has no `userId` (delete via `configurationId`).
- `tsgo --noEmit`: clean on all touched files; 10 pre-existing errors in `lib/model_constructors/**` on this dev box only (dual `@anthropic-ai/sdk` installs, root 0.110.0 vs front 0.131.0 — untouched files; **CI's clean install ran tsgo ×4 green on the first commit**).
- `biome check`: clean on all touched files.
- PR #526: two-axis review (parallel Standards + Spec agents) → 11 gaps posted → 10 fixed in `1b8189e2c2`/`0e9391b46c` (+ orphan-comment fix `ec8d6b79b`) → fix replies + summary posted; ledger empty except gap 11 (question, recommendation recorded).
- CI at report time: tsgo ×4, format-check, biome, danger ×2, react-doctor, audit — **pass**; front/connector test shards re-running after the review-fix pushes (self-hosted runner serializes them).

## Continued — 2026-12-03 (shard 6 main-red)

The post-review shard run failed **1 test in shard 6**: `front-api/routes/w/[wId]/cost/index.test.ts` — *not this PR's code* (the PR touches zero front-api files). Attribution run on **pure `origin/main`** (fresh worktree at the merge-base): same single failure, 28 pass / 1 fail — a month-rollover bug live on main since 2026-12-01: the test's default-saved manual entry hardcoded `month: "2026-11-01"`, while the dashboard's default view reports the month of the period end day (`monthStartDay(period.endDay)`, `period.endDay` = today via the already-dynamic `LATEST_DATA_DAY` seeds), so the entry stopped matching (`details.entered: false`). Any PR's shard 6 was red on main.

**Fix (`7a497a28e7`, test-only, committed on this branch to unblock it and labeled unrelated):** derive the default body's month, its PUT-echo expectation, and the DELETE query that targets the default-saved entry from `CURRENT_MONTH_START = \`${LATEST_DATA_DAY.slice(0, 7)}-01\``; the self-consistent November pairs (round-down test, explicit-month queries, aws refusal) unchanged. **Verified:** 29/29 green on the branch (was 1 failing pre-patch, on main and on the branch alike). Attribution + fix documented in a PR comment.

**Reported range extended to `0f249545b8..7a497a28e7`** (5 commits, now +853 / −14 across 9 files — the ninth file is the cost test).
