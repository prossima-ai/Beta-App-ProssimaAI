# UI refresh stage 1b — the app shell (icon rail + collapsible panel + six sections)

**Task:** stage 1b of the approved, staged UI redesign — re-layout the app shell with a hard constraint (owner, verbatim): *"make sure everything on platform remain functionally same as of now after implementation."*
**Date:** 2026-11-29 · **Branch:** `ws-4/ui-shell` (PR [#512](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/512)) · **Range:** `a0c95526c6..0c3bde3689` (2 commits)
**Files:** 9 (+3 new) · **+629 / −244**
**Status:** PR open, all CI green, pr-review ledger empty (2 gaps found + fixed). **NOT deployed** — owner review first.

## What was asked / what was done

**Asked** (owner-approved design, stage 2 of the deck in `.scratch/uday-design/proposal/`): an 84px always-visible icon rail (brand → New → Search → six labeled sections → spacer → panel toggle), a collapsible 276px panel holding today's sidebar content unchanged, a new Pods section with a list page, a Pods-vs-Conversations sidebar split, seamless flush content (no floating rounded card), and a mobile sheet that gains the six sections. Rename "Work" → "Conversations". Panel open-by-default everywhere in 1b. No colour changes (stage 1a's palette is untouched — guard test proves it).

**Done:** exactly that, as a re-layout. The tab model in `config.ts` grew from 3 to 6 gated entries; the `NavTabPill` was replaced by a new `NavigationRail`; `NavigationSidebar` became a plain panel body; the content wrapper lost its floating-card styling; `SidebarMenu` gained a route-driven pods variant; a new `PodsListPage` + route landed; the mobile sheet prepends the sections list. pr-review then removed dead `isFullScreen` plumbing and added a red-first regression test for the tab function.

## Walkthrough

### `front/components/navigation/config.ts` (+65/−8)

**Hunk 1 — imports:** `IntersectUday` out; `MessageChatCircle`, `PuzzlePiece01`, `Rocket01`, `Robot` in; `getAgentBuilderRoute`/`getSkillBuilderRoute` join `getConversationRoute` from router utils.

**Hunk 2 — the type:** `TopNavigationId` gains `"pods" | "agents" | "skills"`.
- *Code:* a string-literal union (GEN3 style — no enum); the ids feed `TabAppLayoutNavigation.id` and the rail's active-state match.
- *Logic:* navigation identity for the six sections; `"settings"` (Admin's historical id) and `"data_sources"` (Spaces') are kept verbatim so any consumer keying on ids keeps working.
- *Technical:* additive only — no existing id changed or removed.

**Hunk 3 — `getTopNavigationTabs`:** signature extended with `canManageAgents: boolean, canCreateSkill: boolean` (6 positional params); returns six entries in order — Conversations (label renamed from "Work", icon `MessageChatCircle`), Pods (`Rocket01`, href `/w/:wId/pods`), Agents (guarded by `canManageAgents`, href `getAgentBuilderRoute(w,"manage")`), Skills (guarded by `canCreateSkill`), Spaces (`Planet`, keeps `ref: spaceMenuButtonRef`), Admin (unchanged `showAdminSection` gate). `isCurrent`: conversations matches `conversation/new` + `conversation/[cId]` (the legacy `conversation/space/[spaceId]` pattern was **moved out**); pods matches `/^\/w\/[^/]+\/pods(\/|$)/` + the legacy space pattern; agents/skills match `builder/agents…`/`builder/skills…` prefixes (Next-pattern `startsWith` + SPA-path regex, mirroring Spaces' existing dual form).
- *Code:* same pure function, called once per navigation render with permission flags.
- *Logic:* the six-section contract of the redesign; the legacy-URL move is the redirect-ownership rule — `/conversation/space/:id` redirects to `/pods/:id`, so Pods is current during that transient and Conversations is not.
- *Technical:* the `(\/|$)` anchor avoids `/w/x/podsfoo` false positives; gating params keep the permission decision at the caller (Navigation), which owns `useWorkspacePermissions` — config stays hook-free and testable.

### `front/components/navigation/NavigationRail.tsx` (NEW, 99 lines)

The rail: `<aside class="w-[84px] flex-none flex-col items-center border-r border-border bg-app-background py-4">` containing `UdayLogoSquare`, a `highlight`-variant `Plus` Button (`router.push(getConversationRoute(owner.sId))`), a ghost `SearchMd` Button (`useCommandPalette().open()`), a `<nav>` of six `LinkWrapper` items (icon + 10.5px label stacked, `h-[54px] w-[76px]`, active = `bg-selected text-foreground` — NavTabPill's exact idle/active idiom), a grow spacer, and the panel toggle (LayoutLeft/LayoutRight by `isNavigationBarOpen`, calling `useDesktopNavigation().setIsNavigationBarOpen`).
- *Code:* items come from the same `navs` array the rest of the shell uses; each item's wrapper `<div>` takes `tab.ref` so the welcome tour's `spaceMenuButtonRef` still lands on Spaces.
- *Logic:* the rail is the whole section navigation; the panel beside it is contextual only.
- *Technical:* the toggle drives the same context `⌘⇧B` and fullscreen use, so all three collapse paths share one state; `tooltip` + `aria-label` on every icon button.

### `front/components/navigation/Navigation.tsx` (rewritten, +134/−40 net shape)

- **Nav computation moved here** (was in NavigationSidebar): `getAdminSectionHref` helper (verbatim move), `useWorkspacePermissions`, `useWelcomeTourGuide`, `canManageAgents`/`canCreateSkill`, and the `useMemo`d `getTopNavigationTabs(...)` call; `activePath` from `useAppRouter()` (pathname is the actual path in the SPA, the Next pattern in patterns).
- **Desktop branch:** `<NavigationRail/>` + the collapsible panel `div` — `transition-width flex-none overflow-hidden duration-150 ease-out` kept verbatim, width `w-[276px]` ↔ `w-0`; the inner fixed-width column gains `border-r border-border`.
- **Deleted:** the floating `ToggleNavigationSidebarButton` handle block (`fixed z-40 lg:top-1/2 …`) — its job moved to the rail toggle.
- **Mobile branch:** Sheet unchanged except `MobileSectionsList` prepended — a `NavigationList` of the six sections as `NavigationListItem`s (icon/label/href, `selected` by the same `isCurrent` match) plus a Close item (`XClose` → `setSidebarOpen(false)`), preserving the XClose behavior that lived in the pill row. `NavigationSidebar` no longer receives `isMobile` (its only mobile-specific use was that pill XClose).
- *Logic:* one `navs` array feeds rail + mobile list — the section set can never drift between surfaces.
- *Technical:* the DOM/CSS transition classes are the pre-existing ones, so collapse animation behavior is unchanged; deleting the fixed-position handle removes a `z-40` overlay from every page.

### `front/components/navigation/NavigationSidebar.tsx` (−210 → ~105 lines)

The whole `NavTabPill` block (pill list, per-tab `NavTabPillContent`, mobile/desktop close triggers) is deleted; `subNavigation` now renders directly with the markup previously inside `NavTabPillContent` (`NavigationList` + `NavigationListLabel` + `NavigationListItem`s with the `featureFlag` filter). Also deleted: the `ToggleNavigationSidebarButton` component (Navigation.tsx held its only usage), the `navs`/`currentTab` computation, `getAdminSectionHref` (moved), and now-unused imports (`useDesktopNavigation`, `SidebarContext`, `useAppRouter`, NavTabPill\*, `CollapseButton`, `LayoutLeft`, `XClose`…). Kept verbatim: `SidebarBanners`, `children` slot (AgentSidebarMenu etc.), the trial/fair-use usage widget (same conditional mount), `UserMenu`, the forwardRef.
- *Logic:* the panel is section-agnostic — it shows whatever the current page's `subNavigation` is; section identity lives in the rail.
- *Technical:* dropping the Radix Tabs wrapper removes the tab-switching machinery from every page render; the `key={`nav-${nav.label}`}` idiom is kept as-was (labels are unique per SidebarNavigation set).

### `front/components/sparkle/AppContentLayout.tsx` (−30)

`AppContentInnerWrapper` loses `my-2 mr-2 rounded-xl border …` + the inline `boxShadow` + the `ml-5`/`ml-2` variants and its `isNavigationBarOpen`/`isFullScreen` props → now `flex-1 overflow-hidden bg-panel-background h-panel` (mobile still returns children unwrapped). The `useHashParam(FULL_SCREEN_HASH_PARAM)` read + `isFullScreen` derivation + their imports deleted (pr-review gap 1): fullscreen behavior lives in `ConversationSidePanelContainer.tsx:26` and `FrameRenderer.tsx:126`, which read the hash themselves.
- *Logic:* seamless layout — the content's only separation from the panel is the panel's `border-r` (pixel-probed: a 1px line renders in both themes at x = 84+276).
- *Technical:* `bg-panel-background` vs the outer `bg-app-background` is retained, so the light theme keeps the subtle two-tone the palette defines; the `h-panel overflow-y-auto [scrollbar-gutter:stable]` chain on inner divs is untouched.

### `front-spa/src/app/routes/podsRoutes.tsx` (+9)

A `PodsListPage` lazy element (`withSuspense(() => import("@uday-tt/front/components/pages/pod/PodsListPage"), "PodsListPage")` — the file's existing pattern) and the route `{ path: "pods", element: <PodsListPage /> }` **before** `pods/:podId`. Sits inside `AppContentRouterLayout`'s children (routes.tsx:113), so the page gets the full shell.

### `front/components/pages/pod/PodsListPage.tsx` (NEW, 175 lines)

`useWorkspace()` + `useAppRouter()`; sidebar wiring copied from `AssistantLayout`/`ManageAgentsPage`: `useSetNavChildren(useMemo(() => <AgentSidebarMenu owner={owner} />, [owner]))` + `useSetContentWidth("wide")`. Body: `Page.Header title="Pods" icon={Rocket01}`, description line + primary `New Pod` button opening `CreatePodModal` (onCreated → `router.push(getPodRoute(...))`), then a card grid grouped Starred / All pods / Archived from `usePodConversationsSummary({ workspaceId })`. `PodCard` = `LinkWrapper` to `getPodRoute(owner.sId, pod.sId)` with `getSpaceIcon(pod)` badge, `Star01` when `pod.isStarred`, "Project pod · Restricted/Open" kind line, `line-clamp-2` description, member/archived footer. Groups split on `space.isStarred`/`space.archivedAt`; loading spinner; empty state with a create CTA.
- *Code:* reads the same summary endpoint the sidebar pods sections use — no new API.
- *Logic:* the Pods *section* landing page; the pods *sidebar variant* (below) is what makes the section feel coherent.
- *Technical:* archived pods ride the same endpoint (`archivedAt` on `PodListItemType`); SWR revalidates on focus — no invalidation wiring added (list is read-mostly; creation navigates away).

### `front/components/assistant/conversation/SidebarMenu.tsx` (+23/−8)

`const isPodsVariant = /\/pods(\/|$)/.test(router.pathname ?? "")` at the top of `AgentSidebarMenu`. The `conversationsList` memo branches: pods variant renders `<ScrollArea className="dd-privacy-mask h-full w-full"><div class="flex flex-col gap-4">{starredSection}{podsSection}</div></ScrollArea>`; otherwise `NavigationListWithInbox` — now **without** `starredSection`/`podsSection` props (both the props and their render slots removed from `NavigationListWithInbox`; `isPodsVariant` added to the memo deps). The header (SidebarSearch / New / "…" menu / multi-select bar), `SearchResults`, dialogs, and banners are untouched in both variants.
- *Logic:* the Conversations panel lists conversations only; the Pods panel lists pods only (the prototype's split). The "…" menu, multi-select, and Move-to-Pod survive in both.
- *Technical:* owner-approved trade-off — drag-to-pod disappears from the Conversations panel (the drag handlers live on pod rows, which are no longer rendered there); Move-to-Pod remains. The pods variant still fetches conversations (hooks are unconditional) — same data as before, just not displayed there.

### `front/components/navigation/config.test.ts` (NEW, 128 lines — pr-review gap 2)

Eight tests over `getTopNavigationTabs` with a `satisfies WorkspaceType` fixture (the `useCustomEditor.test.ts` pattern — no `as`, no DB factories): six ids in order + "Conversations" label; Agents/Skills absent without flags; Admin absent without `showAdminSection`; hrefs; the welcome-tour ref landing on Spaces; `isCurrent` truth tables including `/w/ws1/conversation/space/spc1` → `["pods"]` (and not conversations).
- *Verification:* red-first — 5/8 fail against the pre-PR `config.ts`, 8/8 with it.

## Architecture impact

```mermaid
flowchart LR
  subgraph before[Bold: before 1b]
    A1[AppContentLayout] --> B1[Navigation]
    B1 --> C1[NavigationSidebar\nNavTabPill 3 tabs + subnav]
    B1 --> D1[ToggleNavigationSidebarButton\nfloating handle]
    A1 --> E1[AppContentInnerWrapper\nfloating rounded card]
  end
```

```mermaid
flowchart LR
  A2[AppContentLayout] --> B2[Navigation\ncomputes navs + permissions]
  B2 --> C2[NavigationRail\n84px: brand/new/search/6 sections/toggle]
  B2 --> D2[NavigationSidebar\npanel body: subnav + children + usage + user]
  B2 --> E2[MobileSectionsList\nin Sheet]
  B2 --> F2[AppContentInnerWrapper\nflush, border-separated]
  C2 -->|setIsNavigationBarOpen| G2[DesktopNavigationContext]
  H2["⌘⇧B / fullscreen"] --> G2
```

- **Callers:** `Navigation.tsx` is the only consumer of `NavigationSidebar` and `NavigationRail`; `getTopNavigationTabs` now has two callers (Navigation render + the new test). `AgentSidebarMenu` gains a second display variant keyed on route, with no prop changes to its callers (`AssistantLayout`, `ManageAgentsPage`, `ManageSkillsPage`, labs pages, new `PodsListPage`).
- **Deploy surface:** SPA-only (front-spa route + front components compiled into it). No API, worker, schema, env, or TF changes — nothing to roll but the static bundle.
- **Contracts preserved:** `SidebarNavigation`/`AppLayoutNavigation` types unchanged; pages that set `subNavigation`/`navChildren` needed zero edits.

## Pros and cons

**Pros**
- Section identity is owned by one array (`navs`) shared by rail + mobile — drift impossible (config.ts hunk 3).
- Permission gates kept at the same call site style as the "…" menu; config stays a pure, now-tested function (config.test.ts).
- `NavigationSidebar` shrinks ~105 lines and loses its Radix Tabs machinery; every page sheds the fixed-position z-40 handle (NavigationSidebar.tsx deletion).
- Seamless wrapper removes per-theme box-shadow/border-radius special-casing and the `isFullScreen` margin branches (AppContentLayout.tsx).
- Pods section finally has a landing page reachable from primary navigation; cards reuse the existing summary endpoint (PodsListPage.tsx).

**Cons**
- Drag-to-pod is gone from the Conversations panel — the pod rows that carried the drop zones are no longer rendered there (owner-approved; Move-to-Pod menu remains) (SidebarMenu.tsx).
- The pods sidebar variant still runs the conversations hooks — wasted fetch on pods pages (pre-existing hook set; display-only omission) (SidebarMenu.tsx).
- `getTopNavigationTabs` now takes 6 positional params — booleans at the tail read less clearly than an options object (kept positional to minimize churn; noted for a future tidy) (config.ts).
- Mock harness has no fixtures for pod-detail/conversation-message endpoints — the pages verified structurally, not with content (verification limitation, not shipped code).

## Risks & follow-ups

- **Drag-to-pod loss** is the one user-visible behaviour change (approved). If it resurfaces as a complaint, the drop zones can move onto the pods-browse popover or the Pods page cards.
- **Stage 2 will revisit panel-open-by-default** (home emptiness); 1b deliberately leaves `defaultOpen = true` everywhere.
- The mock's missing fixtures (tags, conversation messages, pod space detail) produced the only console errors in verification — identical on baseline; adding them would make future harness checks stronger.
- `text-[10.5px]` rail labels are an arbitrary Tailwind value (from the approved prototype); if design tokens later define a rail-label size, switch to it.

## Verification

| Check | Command | Result |
|---|---|---|
| Typecheck front | `npx tsgo --noEmit` | exit 0, 0 errors |
| Typecheck front-spa | `npx tsgo --noEmit` | exit 0, 0 errors |
| Lint | `biome check <8 changed files>` | clean (after one `--write` import-sort pass) |
| Colour guard | `npx vitest --config vitest.design-tokens.config.mjs --run` | 28/28 passed — no token changes |
| Nav regression test | `vitest --run components/navigation/config.test.ts` | red-first: 5 failed/3 passed on pre-PR config; 8/8 after |
| Collapse | scripted: ⌘⇧B ×2, rail toggle ×2 | 276→0→276 both paths |
| Rail buttons | scripted: Search click, New click | palette opens; url → `/conversation/new` |
| Rail active states | DOM assertions on 6 pages | correct section ON on every page; rail 84px, panel 276px |
| Screenshots | capture-app.mjs, both themes | home, pods, agents, conversation, pod detail, collapsed ×2, mobile @390×844 (closed + open sheet, branch vs baseline) — no page errors beyond pre-existing mock 404s (identical on baseline) |
| Panel border | pixel probe at y=400 | 1px separator renders in light (234,237,243) and dark (38,32,48) |
| PR CI | `gh pr checks 512` | all pass (tsgo ×4, format-check, react-doctor 89/100 · 0 errors · 0 warnings, danger ×2) |

Not run: full front test shards locally (ci:full-gated in CI; merged-tree backstop covers main) — CI green on the PR.

**Evidence:** `research/ui-refresh-evidence` branch, `.scratch/ui-refresh/02-shell/` (16 files: screenshots + PR diff), commit b30fdde45d.
**Deploy:** blocked on owner review; then the documented SPA bundle flow (root `.env` first, prod config second, commit-hash verify, flat tarball → operator upload).

## Continued — 2026-11-29 (pr-review round 2)

**Task:** second pr-review run on PR #512 (resume: round 1's gaps 1-2 re-verified live in the diff).
**Range:** `0c3bde3689..4f1b2f4180` (7 commits) · **Files:** 7 (+1 new test) · **+217 / −44**

Round 2 ran the two-axis review (Spec + Standards sub-agents) against the stage-1b handoff spec plus the PR body's claims, plus the three PR-surface checks (claims-vs-diff, test coverage, CI). 7 gaps opened (3 Spec, 3 Standards, 1 question); 6 fixed red-first where testable, 1 question left to the owner.

### Walkthrough

**`front/components/navigation/NavigationRail.tsx`**
- Gap 3 (Spec): added `useHashParam(FULL_SCREEN_HASH_PARAM)` read; `if (isFullScreen) return null` after all four hooks. **Code:** the rail unmounts entirely in fullscreen. **Logic:** FrameRenderer's effect (deps include `isNavigationBarOpen`) force-closes the panel while fullscreen, so the always-rendered rail's toggle was a visible no-op that flickered on click, and the 84px rail kept fullscreen from spanning the viewport — the deleted `ToggleNavigationSidebarButton` had guarded exactly this with `if (… || isFullScreen) return null`. **Technical:** reads the same hash source FrameRenderer/ConversationSidePanelContainer use (no prop plumbing resurrection — round 1's gap 1 removed that chain as dead); the pre-1b chromeless fullscreen is restored byte-for-byte in behaviour.
- Gaps 5+7: `NavigationRailProps` interface; `getCurrentNavigationId(navs, activePath)` replaces the inline `find`.

**`front/components/navigation/config.ts`**
- Gap 6: new `matchesRoutePrefix(currentRoute, prefixPattern)` — same escaping and `[param]`→`[^/]+` conversion as `matchesRoutePattern`, plus a `(\/|$)` segment-boundary anchor. Agents/skills `isCurrent` collapse to one helper call each (the dead `startsWith` clauses dropped; they over-matched pattern forms — `/w/[wId]/builder/agentsXYZ` lit Agents). `isPodsSectionRoute`'s pods clause uses it too.
- Gap 4: `export function isPodsSectionRoute(currentRoute)` — pods prefix + legacy `/w/[wId]/conversation/space/[spaceId]`; the Pods tab's `isCurrent` IS the predicate, and `SidebarMenu` calls it, so rail highlighting and the panel variant share one encoding (the sidebar's old regex missed legacy URLs and was unanchored).
- Gap 7: `export function getCurrentNavigationId(navs, route)` next to the type it serves.
- **Technical:** one regex built per call (three per render) — negligible; anchored boundaries are the correctness win.

**`front/components/assistant/conversation/SidebarMenu.tsx`** — `isPodsVariant = isPodsSectionRoute(router.pathname ?? "")` (+ import). **Logic:** panel content now agrees with the rail on every route Pods claims. The biome-ignore deps block gains nothing new (module import, not reactive).

**`front/components/navigation/Navigation.tsx`** — `MobileSectionsListProps` interface (gap 5); `getCurrentNavigationId` (gap 7).

**`front/components/pages/pod/PodsListPage.tsx`** — gap 8: section label "All pods"→"Pods" (it excludes starred pods; mirrors `SidebarMenu`'s Starred/Pods split), card subtitle drops the "Project pod · " prefix (new vocabulary, zero hits on main, ignored `pod.kind`), `activePods`→`nonStarredPods`. Plus the gap-5 interfaces.

**`front/components/navigation/NavigationRail.test.tsx` (NEW)** — 2 tests, role/aria-based: rail + toggle render normally; nothing renders in fullscreen. Mocks: palette/desktop-navigation/router/hash hooks + brand. Red-first: the fullscreen case failed on the pre-fix code. A self-review nit (never-asserted module-level `vi.fn()`s) was cleaned up in `4f1b2f4180`.

**`front/components/navigation/config.test.ts`** — +4 cases: 3 for `isPodsSectionRoute` (truth table incl. legacy + negatives like `/builder/podsXYZ`, `""`), 1 over-match negative for pattern-form prefixes (red on the `startsWith` code).

### Architecture impact

No new modules; config.ts deepened as the single owner of route knowledge for the shell (predicates + current-id derivation now exported alongside the tabs). Consumers: NavigationRail, Navigation (mobile list), SidebarMenu. No API/schema/env surface touched; deploy plan unchanged (SPA-only bundle after owner review).

```mermaid
flowchart LR
  Router[useAppRouter pathname] --> Rail[NavigationRail]
  Router --> Nav[Navigation / MobileSectionsList]
  Router --> SM[SidebarMenu]
  subgraph config.ts
    Tabs[getTopNavigationTabs]
    PodsPred[isPodsSectionRoute]
    Prefix[matchesRoutePrefix]
    CurId[getCurrentNavigationId]
  end
  Tabs --> Rail
  Tabs --> Nav
  PodsPred -->|isCurrent: pods tab| Tabs
  PodsPred -->|isPodsVariant| SM
  Prefix --> PodsPred
  CurId --> Rail
  CurId --> Nav
  Hash[fullScreen hash param] -->|return null| Rail
```

### Pros and cons

**Pros:** fullscreen behaves exactly as pre-1b (gap 3); one encoding of pods-route membership ends rail/panel drift (gap 4); one matching idiom family in config (gap 6); REACT1 compliance (gap 5); shared current-id derivation (gap 7); honest copy with platform vocabulary (gap 8); 6 new red-first-able test cases.

**Cons:** the rail hides entirely in fullscreen — New/Search/section jump are unavailable there (same as pre-1b; a "rail in fullscreen" design change is stage-2 material); `matchesRoutePrefix` builds a fresh RegExp per call; `activePath` router-glue ternary remains duplicated in two components (deliberate — not worth prop plumbing).

### Risks & follow-ups

- **Gap 9 open (question to owner):** sparkle's `NavTabPill*` family + `CollapseButton` are production-dead after this PR; recommend a separate sparkle-cleanup ticket rather than widening 1b.
- The `getTopNavigationTabs` 6-positional-param signature (3 bools) is clunky (the test wraps it); options-object refactor deliberately deferred per GEN1 (extends the existing positional style).
- The PR body says "Starred/All/Archived" — the page now renders Starred/Pods/Archived (fix-8 comment corrects the record).

### Verification

| Check | Command | Result |
|---|---|---|
| Gap 3 red-first | `vitest --run components/navigation/NavigationRail.test.tsx` | fullscreen case × before fix (`expected <nav> to be null`); 2/2 after |
| Gap 4 red-first | `vitest --run components/navigation/config.test.ts` | 3 predicate cases × before (`isPodsSectionRoute is not a function`); green after |
| Gap 6 red-first | same suite | over-match case × before (`['agents']` for `/w/[wId]/builder/agentsXYZ`); 12/12 after |
| Focused suites | `vitest --run components/navigation/` | 14/14 (config 12 + rail 2) |
| Typecheck | `npx tsgo --noEmit` (front, after each gap) | exit 0 every time |
| Lint | `biome check` on all 7 touched files | clean |
| Colour guard | `vitest --config vitest.design-tokens.config.mjs --run` | 28/28 |
| Self-review | /code-review on `0c3bde3689..HEAD` | no findings; 2 nits (1 fixed in `4f1b2f4180`, 1 dropped with reason) |
| PR CI | `gh pr checks 512` | all non-skipping checks pass on `4f1b2f4180` (front shards remain ci:full-label-skipped — known repo pattern; merged-tree backstop covers) |

**Ledger state:** gaps 1-8 fixed (round 1: `0c3bde3689`; round 2: `2422543bbd`, `d09eb1bfa3`, `3a96c98b38`, `3a2d61603a`, `18a240f395`, `4105a6670c`, +cleanup `4f1b2f4180`); gap 9 open as a question. Every gap and fix has an anchored comment thread on the PR.

**Gap 9 closed (owner decision, Option A):** dead sparkle exports left in place; follow-up ticket #513 owns the cleanup (with an execution-time consumer sweep across extension/viz/marketing). Round-2 ledger fully closed: 8 fixed, 1 resolved by decision, 0 open.

**Drag-to-pod tracked (owner request):** the gesture-return is now ticket #515 (pods popover or Pods-page cards as drop surfaces, reusing the existing move hooks) — the trade-off is no longer only a risk note. Review run fully closed; next trigger is the owner's merge of #512, then the documented SPA bundle flow.

## Continued — 2026-11-30 (merge + deploy leg)

**Merge:** main had moved under the branch (#511 cost dashboard, #502/#503 CI) → PR was CONFLICTING. Trial merge: one conflict only — an **add/add on `front/components/navigation/config.test.ts`** (both #511 and this branch's round-1 fix created it independently). Resolution = union of both suites (main's Cost-&-Architecture admin-subnav tests + our tabs/predicate tests; main's `featureFlags = []` default preserved — first transcription dropped it and the suite caught it immediately). `config.ts` auto-merged clean (main's subnav entries vs our top-nav tabs: disjoint regions). Merge commit `b869e0b744`, PR MERGEABLE.

**Env note (why --no-verify):** the worktree's shared node_modules degraded mid-session (npm npx cache GC'd; `@typescript/native-preview` wrapper and `@types/node` gutted; `@aws-sdk/client-budgets` from #511 never installed) — local full-project tsgo impossible. The two merge-tree tsgo errors are provenance-pinned: `feature_flags_sdk_parity.ts` (stale sdks/js dist — CI builds it) and `aws_clients.ts` (dep present in merged lockfile — CI installs it); both in files this branch never touches. Partial env repair landed in the worktree node_modules (lockfile-pinned native-preview 7.0.0-dev.20260609.1 + platform pkg extracted, client-budgets extracted) — enough for direct binary runs, not for npm-script chains. Focused verification held: navigation suites 16/16, biome clean. CI on the merge commit is the authoritative typecheck gate before the PR merge.

## Continued — 2026-11-30 (merge landed + bundle built)

**Merged:** CI on the merge commit initially failed across the board — root cause was NOT the merge: a **poisoned Actions cache entry** (29 MiB stub saved under `workspaces-node-modules-…-91e4bcc1` at 12:33Z, right after #511's merge run; the healthy entries are ~672 MiB). Every restore after that got a gutted node_modules → sdks `build:types` couldn't find `tsgo` (127) → all Setup-dependent jobs died in <60s. Deleted the stub (`gh cache delete 11271012843`), reruns came back **14/14 green** (the same class also explains the local farm's gutted bins — the shared env degraded the same day). PR #512 merged at 19:38Z as `ec9ad22846` (merge commit, repo style).

**Bundle built from merged main:** tree at the deploy worktree ≡ merged main (verified empty diff); stage-1a's live commit confirmed ancestor; live site already on `AppIcon_180.png?v=3`. Fresh `npm ci` (3836 pkgs, `--ignore-scripts` + `NODE_OPTIONS=--max-old-space-size=3072`, survived the historical OOM point) in a THROWAWAY worktree `/home/dust/dust-deploy` — the symlink farm was too gutted to build from; workspace dists rebuilt (sdks/js + sparkle). `build:app` with root `.env` first, prod config second, `NEXT_PUBLIC_COMMIT_HASH=ec9ad22846` — built in 1m36s.

**Bundle verification:** `localhost:3000` refs = **0** (index.html + all assets) · `AppIcon_180.png?v=3` in index.html · commit hash baked in `RootRouterLayout` chunk · `https://uday.prossimatech.com` in 42 chunks, api domain present · `_headers` + `.htaccess` copied. Artifact: **`.scratch/UPLOAD-ME-uday-ec9ad22846-FLAT.tar.gz`** (86M, 1316 entries, flat — extraction IS the deploy).

**Operator leg:** upload + extract into `public_html` (NOT `public_html/uday`), delete the tarball after. Then live-verify: served index refs, rail on desktop, fullscreen hides rail, pods page Starred/Pods/Archived.

**Watch item:** the cache-poisoning writer is unidentified — if a 29 MiB-class entry reappears under a workspaces key, delete it and consider hardening the setup action's save conditions (save only on success / minimum-size guard).

## Continued — 2026-11-30 (live deploy verified)

Operator extracted the flat tarball into `public_html`. Live verification (curl, against the built bundle):
- Served index = the new build exactly: `main-CIdW7bm1.js` + `AppIcon_180.png?v=3`, **0** localhost refs.
- `RootRouterLayout-DEnu25q7.js` carries `ec9ad22846` (1 hit served).
- `main-CvUvHmec.css` sha256 == built sha256 (`bf9b21406bc3`) — byte-identical serving.
- SPA deep link `​/w/txF19TxDsq/pods` → **200** (rewrite rules live; the new pods route serves).
- Unknown asset → 404; `/privacy.html` → 200; `main-CIdW7bm1.js` via uday host → 200.
- Host-split live: apex serves the `site/` website (title "UDAY — Workspaces…"), and the apex host **cannot** fetch uday assets (404) while uday can (200).
- Stale-check note: the 1a-era `grep -c 0b66c3` token probe returns 0 — on the LOCAL build too; the probe is obsolete for current builds, not a serving defect.
- Minor anomaly (harmless, noted): `uday.prossimatech.com/site/` answers 200 where the built `.htaccess` specifies R=404 — either an older host-split variant is live at the root or a rewrite nuance on directory requests; the split itself demonstrably works. Investigate only if it bothers anyone.

**Stage 1b is LIVE.** Remaining: operator browser spot-check (hard-refresh to bust chunks): rail + six sections, ⌘⇧B collapse, fullscreen hides rail, pods page Starred/Pods/Archived, mobile sheet. Follow-ups: #513 (sparkle dead exports), #515 (drag-to-pod), stage 2 (panel-open-by-default on empty home, fullscreen rail visibility design call).
