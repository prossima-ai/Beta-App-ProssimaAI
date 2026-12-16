# Tool-picker freshness — new tools appear in the agent-builder picker only after a hard reload

- **Task (user's words):** "Suppose I create any tool into this page … that takes a lot of time to reflect into my page where I select to add capabilities or tools while creating agent."
- **Date:** 2026-12-16
- **Branch:** `ws-4/tool-picker-freshness` (worktree `/home/dust/dust-pickerfix`)
- **Fixed point:** `f78d7acd4a` (origin/main tip at branch time) — uncommitted work, then committed as a single commit
- **Files touched:**
  - `front/components/shared/tools_picker/MCPServerViewsContext.tsx` (+6/−4)
  - `front/lib/swr/mcp_servers.ts` (+28/−3)
  - `front/lib/swr/mcp_servers.test.ts` (new, 55 lines)
  - `change-reports/2026-12-16-tool-picker-freshness.md` (this report)
- **Totals:** +34/−7 code, +55 new test file

## What was asked / what was done

**Asked:** tools created on the space Tools page (e.g. another Google-Drive variant) take a long time to show up in the tools/capabilities picker used while creating an agent. The screenshot shows the Company Data space Tools page with user-created clones of Gmail/Google Drive servers.

**Diagnosis (code-pinned, client-side only — no server-side delay exists):** two independent faults compound:

1. The agent-builder and skill-builder tools picker (`MCPServerViewsProvider`) fetches the cross-space views listing with `revalidateIfStale: false, revalidateOnFocus: false`. SWR keeps its cache in memory across SPA navigations, so the FIRST fetch in a browser session is served for every later visit to the builder; a tool created after that first fetch is invisible until a hard page reload (which clears the in-memory cache).
2. Tool create/delete/connect flows call `useMutateMCPServersViewsForAdmin().mutate()`, which invalidates the workspace listing key (`/api/w/:wId/mcp`) and the SYSTEM space's `/spaces/:sId/mcp_views` key — but never the cross-space `/api/w/:wId/mcp/views?…` / `/mcp/views/jit?…` keys the pickers read.

**Done:** (a) the provider now uses default SWR revalidation (on mount + on focus), matching the conversation-side pickers (`useSlashCommandCapabilities` and friends pass no options); (b) the admin mutate additionally revalidates every cache key matching the cross-space views listings, so mounted pickers update immediately after any tool change. The key prefix is extracted into exported helpers so the fetch hooks and the invalidator cannot drift apart, and the contract is unit-locked.

## Walkthrough

### `front/components/shared/tools_picker/MCPServerViewsContext.tsx` — hunk 1 (re-enable SWR revalidation)

```diff
+  // Default SWR revalidation (on mount and on focus) is load-bearing here: the
+  // cross-space views listing is cached across navigations by SWR, and with
+  // revalidation disabled a tool created after the first visit of this session
+  // would never show up in the builders' tools pickers.
   const {
     serverViews: mcpServerViews,
     isLoading,
     isError: isMCPServerViewsError,
-  } = useMCPServerViewsFromSpaces(owner, spaces, {
-    revalidateIfStale: false,
-    revalidateOnFocus: false,
-  });
+  } = useMCPServerViewsFromSpaces(owner, spaces);
```

**Code:** the third `swrOptions` argument is dropped; `useMCPServerViewsFromSpaces` → `useSWRWithDefaults` now runs with SWR defaults (`revalidateIfStale: true`, `revalidateOnFocus: true`, 2s dedupe) instead of pinning both off. Destructuring and error surfacing are unchanged.
**Logic:** with `revalidateIfStale: false`, a mount with cached data never refetches — the builder served the session's first fetch forever. Mount + focus revalidation makes the picker converge to the DB state on every visit to the builder (and every window focus while it is open), exactly the behavior the conversation-side JIT pickers already have (they pass no options).
**Technical:** one extra listing GET per builder mount / window focus (the request the builder would make anyway with a cold cache; a DB-backed read with no remote fan-out). Stale-while-revalidate semantics: the cached list renders instantly, fresh data replaces it — no spinner regression. A failed refetch now sets `isMCPServerViewsError` (previously stale data persisted silently) — honest, and identical to how conversation pickers behave.

### `front/lib/swr/mcp_servers.ts` — hunk 2 (imports)

```diff
 import type { Fetcher, SWRConfiguration } from "swr";
+import { useSWRConfig } from "swr";
```

**Code:** adds the `useSWRConfig` value import (biome places the type import first). **Logic:** needed to reach the global `mutate` for cache-key-filter invalidation. **Technical:** none.

### `front/lib/swr/mcp_servers.ts` — hunk 3 (key prefix + filter helpers)

```diff
+/**
+ * Cache-key prefix of the cross-space MCP server views listings (full and JIT
+ * variants). Exported so the invalidation in useMutateMCPServersViewsForAdmin
+ * cannot drift from the hooks that build these keys.
+ */
+export function mcpViewsListCacheKeyPrefix(owner: LightWorkspaceType) {
+  return `/api/w/${owner.sId}/mcp/views`;
+}
+
+export function mcpViewsListCacheKeyFilter(owner: LightWorkspaceType) {
+  const prefix = mcpViewsListCacheKeyPrefix(owner);
+  return (key: unknown): boolean =>
+    typeof key === "string" &&
+    (key.startsWith(`${prefix}?`) || key.startsWith(`${prefix}/`));
+}
```

**Code:** two exported pure functions. The prefix builds the URL both listing hooks use; the filter is a SWR cache-key predicate matching only that prefix followed by `?` (the query-string variants) or `/` (the JIT variant) — a deliberate boundary check so a hypothetical `/mcp/views-lookalike` path would not match.
**Logic:** before this change the URL string was hand-built in two hooks and known (implicitly) to the invalidation code nowhere. Extracting the prefix makes the fetch-key shape and the invalidation predicate one fact, unit-locked in hunk 6.
**Technical:** pure string ops; the workspace sId is embedded in the prefix so cross-workspace cache keys (shared SWR cache, keys carry the workspace id) can never be revalidated by the wrong workspace's mutate.

### `front/lib/swr/mcp_servers.ts` — hunk 4 (invalidate the pickers' keys on tool changes)

```diff
   const { mutateMCPServers } = useMCPServers({
     disabled: true,
     owner,
   });
+  const { mutate: globalMutate } = useSWRConfig();

   return {
     mutate: useCallback(async () => {
       await mutateMCPServerViews();
       await mutateMCPServers();
+      // The cross-space views listings read their own cache keys; without
+      // this, tools created/deleted/connected here leave every mounted picker
+      // (agent builder, skill builder, conversation pickers) stale until a
+      // full page reload.
+      await globalMutate(mcpViewsListCacheKeyFilter(owner), undefined, {
+        revalidate: true,
+      });
-    }, [mutateMCPServerViews, mutateMCPServers]),
+    }, [mutateMCPServerViews, mutateMCPServers, globalMutate, owner]),
```

**Code:** `useMutateMCPServersViewsForAdmin().mutate()` — already invoked by create/delete/sync/connect/tool-settings flows (7 call sites in this file) — now also calls the SWR global `mutate` with the key-filter form (`(key) => boolean, undefined, { revalidate: true }`): mounted subscribers of matching keys refetch immediately; unmounted matching cache entries are marked stale so the next mount refetches.
**Logic:** closes the event-driven leg: even a picker that is OPEN while the tool changes (other tab, or the same tab returning without remount) now converges without waiting for focus/mount.
**Technical:** the filter walks the SWR cache key set (small: in-memory per-tab); `revalidate: true` means one GET per matching mounted key (at most two: full + JIT). Failures of those refetches surface through each picker's existing SWR error handling. No API contract changes; purely client cache behavior.

### `front/lib/swr/mcp_servers.ts` — hunk 5 (fetch hooks build keys from the shared prefix)

```diff
-  const url = `/api/w/${owner.sId}/mcp/views?spaceIds=${spaceIds}&availabilities=${availabilitiesParam}`;
+  const url = `${mcpViewsListCacheKeyPrefix(owner)}?spaceIds=${spaceIds}&availabilities=${availabilitiesParam}`;
```
```diff
-  const url = `/api/w/${owner.sId}/mcp/views/jit?spaceIds=${spaceIds}`;
+  const url = `${mcpViewsListCacheKeyPrefix(owner)}/jit?spaceIds=${spaceIds}`;
```

**Code:** `useMCPServerViewsFromSpacesBase` and `useJITMCPServerViewsFromSpaces` now build their URLs from `mcpViewsListCacheKeyPrefix`. The produced strings are byte-identical to before.
**Logic:** the invalidator's predicate (hunk 3/4) and the producer's keys share one definition — a future key-shape change updates both sides together or the unit test fails.
**Technical:** none beyond the string construction change (identical output).

### `front/lib/swr/mcp_servers.test.ts` — new file (contract lock)

4 unit tests, DB-free, in the `files.test.ts` style (`LightWorkspaceFactory`): the prefix string; the filter matches the full listing key (`…/mcp/views?spaceIds=…&availabilities=…`) and the JIT key (`…/mcp/views/jit?spaceIds=…`); rejects other workspaces' keys; rejects same-workspace unrelated keys (`/mcp`, `/mcp/available`, space-scoped `/spaces/:sId/mcp_views`, a `/mcp/views-lookalike` path) and non-string keys.

**Code/Logic/Technical:** locks the hunk-3 predicate against both under-matching (invalidation misses a picker key → staleness returns) and over-matching (invalidation revalidates unrelated keys → surprise refetches).

## Architecture impact

This change sits entirely in the SPA's client cache layer (`front/lib/swr` + one provider in `front/components/shared/tools_picker`). No API routes, no DB, no worker code. Consumers of the two changed modules:

- `MCPServerViewsProvider` — mounted by `AgentBuilderContext` (agent create/edit pages) and `SkillBuilderContext` (skill builder); its context feeds the capabilities/tools sheets (`MCPServerViewsSheet`, `MCPServerSelectionPage`), `AgentBuilderPreview`, `SidekickSuggestionsContext`, and the skill-builder tool sections.
- `useMCPServerViewsFromSpaces` / `useJITMCPServerViewsFromSpaces` — conversation capabilities picker, slash-command suggestions, `UserToolsTable` (unchanged behavior for consumers that already used defaults; only the builder provider had the pinned-stale flags).
- `useMutateMCPServersViewsForAdmin` — the mutate funnel for create/delete/sync/connect/tool-settings flows; every one of those flows now also converges the pickers.

Deployment surface: **SPA bundle only** (these modules compile into the front-spa build). No front-api/front-workers roll required; ship by rebuilding + uploading the SPA (the Hostinger flat-tarball flow). No schema, env, or contract changes.

Before/after of the cache topology:

```mermaid
flowchart TB
  subgraph Before
    CREATE1[Tool create/delete/connect<br/>useMutateMCPServersViewsForAdmin] -->|mutates| K1["/w/:wId/mcp"]
    CREATE1 -->|mutates| K2["/w/:wId/spaces/system/mcp_views"]
    CREATE1 -. never touched .-> K3["/w/:wId/mcp/views?spaceIds=…<br/>(builder picker)"]
    K3 -->|revalidateIfStale:false| STALE[served stale for the whole browser session]
  end
  subgraph After
    CREATE2[Tool create/delete/connect] -->|mutates| K1a["/w/:wId/mcp"]
    CREATE2 -->|mutates| K2a["/w/:wId/spaces/system/mcp_views"]
    CREATE2 -->|globalMutate filter| K3a["/w/:wId/mcp/views?… + /mcp/views/jit?…"]
    K3a -->|default SWR| FRESH[refetch on mount + focus + create]
  end
```

Request path after the change:

```mermaid
sequenceDiagram
  participant U as Admin
  participant SPA as SPA (SWR cache)
  participant API as front-api
  U->>SPA: create tool on Tools page
  SPA->>API: POST /api/w/:wId/mcp
  API-->>SPA: 200 (row created)
  SPA->>SPA: mutate() → invalidate /mcp/views* keys
  U->>SPA: open agent builder
  SPA-->>U: cached list renders instantly
  SPA->>API: GET /mcp/views?spaceIds=… (mount revalidation, now unblocked)
  API-->>SPA: fresh list incl. new tool
  SPA-->>U: new tool visible
```

## Pros and cons

| | |
|---|---|
| ✅ Builder picker converges to DB truth on every mount — matches the conversation pickers' existing behavior; the reported flow (create → build agent) works without a reload | ⚠️ One listing GET per builder mount/window focus (previously zero on warm cache); cost is a DB-backed read, same request a cold cache makes |
| ✅ Mounted pickers update immediately after create/delete/connect (event-driven leg, hunk 4) — no waiting for navigation | ⚠️ A failed revalidation now surfaces as picker error state where stale data used to persist silently — honest, but a flaky network will be more visible |
| ✅ One shared key-prefix definition + unit-locked predicate; invalidation cannot drift from the fetch hooks | ⚠️ Invalidator covers only the cross-space `/mcp/views` family; space-scoped admin `/spaces/:sId/mcp_views` keys of non-system spaces still rely on mount revalidation (unchanged from before — noted as accepted scope, trivial to extend later since the predicate lives in one function) |
| ✅ No server changes — SPA-only deploy | ⚠️ `revalidateOnFocus` on builder pages adds a GET on every window focus; consistent with SWR defaults used across the app but strictly more traffic than the pinned-stale variant |

## Risks & follow-ups

- **CI is the authoritative typecheck gate.** Local tsgo runs in the symlinked-node_modules worktree carry 11 pre-existing errors from dual `@anthropic-ai/sdk` resolution (environment artifact, byte-identical with and without this change — proven by A/B). CI's clean install decides.
- **Session incident (recovered):** an intermediate `git stash pop` after a failed stash push pulled the repo-global `stash@{0}` (another session's "dsml filter + models" WIP) into this worktree, producing three conflict paths. All foreign paths were restored to HEAD (`git checkout HEAD` + `git rm` for a deleted-on-main file); the other session's stash remains intact in the stash list; final worktree status contains only this change. **Gotcha recorded:** the stash list is shared across all worktrees of this repo — never `git stash pop` blindly in a worktree; name your stashes and pop by id.
- Verification of the actual UI behavior (create tool → open builder → tool visible) is a browser leg for the operator; the code path is verified by tests/typecheck and by the identical-behavior argument with the conversation pickers.

## Verification

| Check | Command | Result |
|---|---|---|
| Unit tests (new) | `npx vitest run lib/swr/mcp_servers.test.ts` (front, test DB env) | **4 passed** |
| Neighbor suite | `npx vitest run lib/swr/mcp_servers.test.ts lib/swr/files.test.ts` | **9 passed** (2 files) |
| Re-run after biome --write | `npx vitest run lib/swr/mcp_servers.test.ts` | **4 passed** |
| tsgo A/B | `npx tsgo --noEmit` on clean `f78d7acd4a` vs with change, same worktree | **error sets byte-identical** (`IDENTICAL_ERROR_SETS_CLEAN_VS_MINE`); 11 errors in both, all pre-existing dual-SDK environment drift in untouched paths (`lib/model_constructors/sdk/anthropic_ai/*`, `types/assistant/models/sdk_drift.test.ts`); zero errors in changed paths |
| Biome | `npx biome check <3 changed files>` | 2 auto-fixable errors found (import order) → fixed via `--write` → **clean re-check** ("No fixes applied") |
| Not run | full front vitest suite; browser-level reproduction | delegated to CI + operator browser check |
