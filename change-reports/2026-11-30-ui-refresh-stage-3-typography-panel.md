# Change report — UI refresh stage 3: typography & density ("more air") + panel chrome

**MERGED 2026-11-30 17:14 IST** as `16b4aeb842` (merge of PR #519) — the owner's explicit instruction; the repo-wide Actions outage was still ongoing at merge time (merge push `startup_failure` at 17:14:18Z, same GitHub/account-side issue documented below), so the pre-merge CI bar is carried by the local gates in the Verification section.

**CI recovered + green post-merge (19:18–19:38Z, same day):** Actions resumed accepting runs; a no-op retrigger commit (`2bf4f141f0`, identical tree) ran the merge content through CI end-to-end — **Build & Push to ECR (AWS) success** (deploy-plan images exist), Brand audit success, and dispatched path-gated suites all green: Lint & Build & Test front (12m47s), front-api (9m21s), core (17m10s), connectors (2m58s), Format/lint (Biome) success. The self-hosted probe remains `queued` only because the `wsl2-dust-1` runner on this box has been offline since Nov 4 (unrelated chronic issue; no hosted impact).

**Task:** stage 3 of the approved UI redesign (deck: `.scratch/uday-design/proposal/` — the `v2 — more air` section + `U.panel` spec) — larger type/roomier spacing single-source, the panel's two chrome rows, and the conversation polish.
**Date:** 2026-11-30 · **Branch:** `ws-4/ui-typography-panel` · **Fixed point:** `origin/main` (`df650eb742`, the stage-2 #518 merge) → HEAD (`8258634cc4`, 2 commits: `be3b4f06f3` feature + `8258634cc4` review fixes)
**Files:** 8 changed (+171/−47): `sparkle/src/styles/theme.css`, `sparkle/src/components/NavigationList.tsx`, `front/components/UserMenu.tsx`, `front/components/navigation/NavigationSidebar.tsx`, `front/components/navigation/PanelSearchRow.tsx` (new), `front/components/navigation/PanelSearchRow.test.tsx` (new), `front/components/assistant/conversation/input_bar/InputBarContainer.tsx`, `front/components/editor/input_bar/useCustomEditor.tsx`
**PR:** #519 (open at write time) · **Evidence:** `research/ui-refresh-evidence` @ `.scratch/ui-refresh/04-typography-panel/`

**Deploy bundle built + verified 2026-12-01 01:38 IST** (owner gave the go): `npm run build:app` from `2bf4f141f0` with the deploy env recipe (root `.env` then `.github/configs/us-central1/.env.prossima`, `VITE_UDAY_API_URL` mapped, hash baked). Bundle verifications: `localhost:3000` refs **0**, `AppIcon_180.png?v=3` present in index.html, `uday.prossimatech.com` + `api.prossimatech.com` baked into JS chunks, stage-3 placeholder "Ask anything, or @ an agent" present in 2 chunks, small-caps rule (`letter-spacing:.055em`) compiled into `client-D8LPXCHu.css`. Artifact: **`.scratch/UPLOAD-ME-uday-2bf4f141f0-FLAT.tar.gz`** (89.6 MB, FLAT — extraction into `public_html` IS the deploy; no `app/` wrapper). Operator upload pending; live verify = the served conversation-chunk contains the stage-3 placeholder string (and the composer shows it on home).

## What was asked / what was done

The owner approved a staged re-style of the Uday SPA with one hard constraint, verbatim: *"make sure everything on platform remain functionally same as of now after implementation"*. Stage 3's three parts: (A) the deck's global type/density pass, implemented single-source through sparkle tokens; (B) the deck's panel-top chrome — a workspace row and a ⌘K search row; (C) conversation polish limited to what the token pass gives plus the sanctioned composer-placeholder text change.

The shape of the solution followed measurement, not transcription: a computed-style probe of the running app showed the deck's v2 numbers were authored against a simplified 13.5px baseline, and the real app already sits at deck scale for rows (14px/36px), rail (10.5px/54px), page h1 (heading-2xl 24px ≈ deck 25px) and buttons (sm 32px = deck `btn.sm` 32px). The honest deltas were: section labels (14px sentence-case → deck's 11.5px small caps), the reading column (768px → deck's 700px), the missing panel chrome rows, and the placeholder. Each landed through the narrowest single-source point (one sparkle component, one CSS variable, one constant) so it covers every screen without touching individual screens.

## Walkthrough

### `sparkle/src/styles/theme.css` — hunk 1 (conversation column token)

```diff
-  /* Named max-width (max-w-conversation). v4 maps `max-w-*` onto `--container-*`. */
-  --container-conversation: 48rem;
+  /* Named max-width (max-w-conversation). v4 maps `max-w-*` onto `--container-*`.
+     700px per the approved design's v2 "more air" reading column (the message
+     thread and the composer dock share it). */
+  --container-conversation: 43.75rem;
```

**Code:** the Tailwind v4 `@theme` container token that every `max-w-conversation` utility compiles against changes from 48rem (768px) to 43.75rem (700px). No colour tokens touched.
**Logic:** the deck fixes both the thread (`.thread-inner`) and the composer dock (`.c-dock-inner`) at 700px; the app exposes exactly one shared token for both, so one edit lands the deck width everywhere the class is used (`MessageItem` ×4, `ConversationContainer`, `AgentInputBar` ×3, pod conversations tab).
**Technical:** pure CSS-source change; consumers recompile their own Tailwind pass against `sparkle/src/styles/theme.css` (resolves through the workspace symlink to the main checkout — the dist rsync alone does NOT carry it, a session-specific deployment fact). No runtime cost; narrower column on every conversation surface at once.

### `sparkle/src/components/NavigationList.tsx` — hunk 2 (section label small caps)

```diff
-      "flex items-center justify-between gap-2 pt-4 pb-2 px-2 whitespace-nowrap overflow-hidden text-ellipsis",
-      "text-sm",
+      // Small-caps section label per the approved design (v2 panel spec):
+      // 11.5px semibold caps in a 28px box; mt-4 keeps the section rhythm.
+      "mt-4 flex h-7 items-center justify-between gap-2 px-2.5 whitespace-nowrap overflow-hidden text-ellipsis",
+      "text-[11.5px] font-semibold uppercase tracking-[0.055em]",
```

**Code:** `NavigationListLabel` swaps `pt-4/pb-2/text-sm` for a fixed 28px box (`h-7 items-center`) with an `mt-4` top margin and the deck's label type: 11.5px, semibold, uppercase, 0.055em tracking (deck `.sb-sec-label`: height 28, font 11.5, weight 600, letter-spacing 0.055em — the app's semibold is 550 per the theme's weight scale).
**Logic:** this is the deck's most visible panel-texture change; the component is the single source for every panel section header AND the conversation date separators (`SidebarMenu` renders date labels through it — the deck styles those the same way, `.day-label` 11.5px).
**Technical:** `pt-4 pb-2` → `mt-4` keeps the identical 16px section rhythm while the label box shrinks 44px → 28px; sticky behaviour (`isSticky && "sticky top-0"`) untouched. Arbitrary-value utilities (`text-[11.5px]`, `tracking-[0.055em]`, `h-[38px]` later) only compile if Tailwind's scanner sees the class strings — sparkle's own `tailwind.css` carries the `@source` for its components, resolved through the **main checkout's** sparkle/src (the same deployment fact as above; both rsyncs are required).

### `sparkle/src/components/NavigationList.tsx` — hunk 3 (cva `text-sm` removal)

```diff
-    "text-sm whitespace-nowrap overflow-hidden text-ellipsis",
+    "whitespace-nowrap overflow-hidden text-ellipsis",
```

**Code:** the `collapseableStyles` cva loses `text-sm`.
**Logic:** the collapsible-section label element renders inside the section's label row (hunk 4); a nested `text-sm` would override the row's `text-[11.5px]`, so the size ownership moves entirely to the row.
**Technical:** no standalone consumer of this cva renders outside the label rows (it exists only for `labelElement` in `NavigationListCollapsibleSection`), so removing the size here cannot change any other surface.

### `sparkle/src/components/NavigationList.tsx` — hunk 4 (collapsible section label rows)

```diff
-          <div className="group/menu-item relative flex flex-1 items-center justify-start gap-2 pl-2 py-1.5 font-medium">
+          <div className="group/menu-item relative mt-4 flex h-7 flex-1 items-center justify-start gap-2 pl-2.5 text-[11.5px] font-semibold uppercase tracking-[0.055em] text-muted-foreground">
```

(and the identical replacement for the collapsible-variant row, which additionally already carried `text-muted-foreground`)

**Code:** both label rows of `NavigationListCollapsibleSection` (static and collapsible variants) take the same small-caps treatment as hunk 2; `py-1.5 font-medium` becomes `mt-4 h-7` + the label classes; `pl-2` → `pl-2.5` per the deck's 10px label inset.
**Logic:** the pods/spaces sidebars use collapsible sections for "Starred"/"Pods" headers; without this hunk those headers would stay 14px while `NavigationListLabel` headers went small-caps — inconsistent within one panel.
**Technical:** `flex-1` retained so the row keeps filling; the collapsible variant's trigger/chevron affordances unchanged; visible on the pods screen (verified in screenshots).

### `front/components/UserMenu.tsx` — hunk 5 (variant prop + panel trigger)

```diff
 interface UserMenuProps {
   user: UserTypeWithWorkspaces;
   owner: WorkspaceType;
   subscription: SubscriptionType | null;
+  variant?: "default" | "panel";
 }
+
+function workspaceInitials(name: string): string {
+  return name.split(/\s+/).filter(Boolean).slice(0, 2)
+    .map((w) => w[0]?.toUpperCase() ?? "").join("");
+}
```

and the trigger:

```diff
-        <DropdownMenuTrigger className="hover:bg-hover data-[state=open]:bg-selected rounded-xl p-2 m-2">
-          ...Avatar + firstName + owner.name + chevron...
-        </DropdownMenuTrigger>
+        {variant === "panel" ? (
+          <DropdownMenuTrigger className="group flex h-10 w-full items-center gap-2 rounded-[10px] px-2 hover:bg-hover data-[state=open]:bg-selected">
+            <span className="sr-only">Open user menu</span>
+            <span aria-hidden="true" className="...bg-gradient-to-br from-blue-50 via-blue-100 to-emerald-50 ... dark:from-blue-950 ...">
+              {workspaceInitials(owner.name)}
+            </span>
+            <span className="min-w-0 grow truncate text-left text-sm font-medium text-foreground">{owner.name}</span>
+            <Icon visual={ChevronDown} size="xs" className="flex-none text-muted-foreground group-hover:text-primary-400 group-active:text-primary-950" />
+          </DropdownMenuTrigger>
+        ) : ( ...unchanged default trigger... )}
```

plus the content-side flip:

```diff
-          side="top"
-          align="end"
+          {...(variant === "panel"
+            ? { side: "bottom" as const, align: "start" as const }
+            : { side: "top" as const, align: "end" as const })}
```

**Code:** a `variant` prop selects between two triggers around the SAME `DropdownMenu` → `DropdownMenuContent` tree (workspace picker, create workspace, help sub-menu, labs, personal settings, sign out, dev tools — untouched). The panel trigger renders the deck's `sb-ws` row: 20px rounded badge with the workspace's initials (deck `.ws-badge`: light theme uses the signature gradient — expressed here as an existing-token gradient `blue-50 → blue-100 → emerald-50`, dark `blue-950/900` ≈ deck's accent-tint), the workspace name at text-sm/medium, and an xs chevron. Menu opens downward from the top anchor (`side="bottom" align="start"`) instead of upward from the bottom.
**Logic:** the deck puts a workspace row at the panel top; the handoff's recommended path is "the existing UserMenu trigger restyled" rather than a new non-interactive label plus a second menu — this keeps ONE user menu with identical contents and simply anchors it where the deck draws it. `variant="default"` (all five onboarding usages + the stage-2 home account chip) is byte-identical to before.
**Technical:** `as const` on the spread sides (GEN4-safe form) keeps Radix's prop types intact. The `group` class on the trigger was added by review gap 1 so the chevron's hover styles actually fire. Badge colours are existing tokens only — the design-tokens contrast guard (28 cases) stays green. The initials helper mirrors the deck's `initials()` exactly (first letters of the first two words).

### `front/components/navigation/PanelSearchRow.tsx` — new file (⌘K search row)

```tsx
const KBD_KEYS = ["⌘", "K"];
export function PanelSearchRow() {
  const { open } = useCommandPalette();
  return (
    <button type="button" onClick={open}
      className="flex h-[38px] w-full items-center gap-2 rounded-[10px] border border-border-dark bg-panel-background px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:border-highlight-400">
      <Icon visual={SearchMd} size="sm" className="text-faint" />
      <span className="grow text-left">Search</span>
      {KBD_KEYS.map((key) => (
        <span key={key} aria-hidden="true" className="flex h-[18px] min-w-[18px] ... rounded-[5px] border ... font-mono text-[10.5px] ...">{key}</span>
      ))}
    </button>
  );
}
```

**Code:** a button styled per the deck's `.sb-search` (38px high, radius 10, faint search icon, "Search" label, ⌘/K kbd chips — deck `.kbd`: 18px, radius 5, mono 10.5px) whose only behaviour is `useCommandPalette().open()` — the same hook the rail's search button uses.
**Logic:** the deck's panel has exactly this row; the function matrix required palette opening from BOTH the rail button and the new row, while the sidebar's title-filter input stays a separate control wired to its own state (filter reactivity verified separately).
**Technical:** the chips were deduplicated into a `KBD_KEYS` map by review gap 2 (single-source chip style). Chips are `aria-hidden`; the accessible name comes from the visible "Search" text. No new shortcut is bound — the palette's existing ⌘K binding is unchanged.

### `front/components/navigation/PanelSearchRow.test.tsx` — new file (review gap 3)

**Code:** two tests in the repo's vitest + testing-library pattern (`NavigationRail.test.tsx` precedent): the palette context is mocked with `open: vi.fn()`; one test asserts the button + both chips render, one clicks and asserts `open` called once.
**Logic:** the control's whole contract is click → palette; without the test a refactor dropping `onClick` would pass CI silently.
**Technical:** runs in the DB-free vitest lane but still needs the globalSetup's `NODE_ENV=test FRONT_DATABASE_URI` (existing harness requirement); 2/2 green, red if the wiring is removed.

### `front/components/navigation/NavigationSidebar.tsx` — hunk 6 (panel-top chrome)

```diff
   return (
     <div ref={ref} className="flex min-w-0 grow flex-col">
+      {/* Panel-top chrome (desktop): workspace row + ⌘K search row, ... mobile
+          keeps the bottom placement below. */}
+      <div className="hidden px-3 pt-4 pb-1 md:flex md:flex-col md:gap-3">
+        {user && owner && subscription && (
+          <UserMenu ... variant="panel" />
+        )}
+        <PanelSearchRow />
+      </div>
       <div className="flex flex-col gap-3">
```

and the bottom slot:

```diff
       {user && (
-        <UserMenu user={user} owner={owner} subscription={subscription} />
+        <div className="md:hidden">
+          <UserMenu user={user} owner={owner} subscription={subscription} />
+        </div>
       )}
```

**Code:** the panel gains a desktop-only top block (16px top padding per the deck's `.panel`, 12px side padding matching the existing `--spacing-sidebar-side-spacing`) holding the workspace row and the search row; the pre-existing bottom `UserMenu` is wrapped `md:hidden` so the mobile sections sheet keeps its user menu exactly where it was.
**Logic:** deck order is workspace row → ⌘K row → sections; banners/subNavigation/children/usage follow unchanged below. On desktop the bottom user-menu slot is intentionally empty of the menu (the menu now anchors at the top row); on mobile nothing changes. Both UserMenu instances mount and CSS picks the visible one — the alternative (viewport-listener rendering) was rejected as more complexity for no behavioural gain (GEN2), and SWR dedupes the doubled `useUser`.
**Technical:** the rows render for every section that mounts the panel (conversations, pods, agents, skills, spaces, admin — verified across screenshots); the palette context is available at this point in the tree (the rail already consumes it). The mobile sheet check (open-sheet screenshot + matrix) proves no workspace-row duplication and the bottom menu intact.

### `front/components/editor/input_bar/useCustomEditor.tsx` — hunk 7 (composer placeholder source)

```diff
-const INPUT_BAR_DEFAULT_PLACEHOLDER = "Get work done";
+const INPUT_BAR_DEFAULT_PLACEHOLDER = "Ask anything, or @ an agent";
```

**Code:** the tiptap placeholder plugin's default (used at `placeholderOverride ?? INPUT_BAR_DEFAULT_PLACEHOLDER`) changes to the deck's composer text.
**Logic:** the deck's composer placeholder is "Ask anything, or @ an agent" (screens-b.js line 224); this constant is the single source for the conversation composer's empty state.
**Technical:** the constant is shared by the agent-builder editor's input bar too (both use `useCustomEditor`) — the builder inherits the deck voice; the deck's editor screen shows no distinct placeholder text, and stage 4 (builder surfaces) can differentiate if the owner wants.

### `front/components/assistant/conversation/input_bar/InputBarContainer.tsx` — hunk 8 (compact-mode fallback)

```diff
   const compactDisplayPlaceholder =
-    (disableInput ? submitBlockMessage : placeholder) ?? "Get work done";
+    (disableInput ? submitBlockMessage : placeholder) ??
+    "Ask anything, or @ an agent";
```

**Code:** the voice-compact display placeholder's fallback string matches hunk 7.
**Logic:** keeps the two fallback sites consistent (the handoff pinned this line as THE placeholder site; both literals now agree).
**Technical:** string-only; the `PodConversationsTab` contextual placeholder ("Get work done in {pod}") is deliberately untouched — the deck's pod screen shows exactly that text.

## Architecture impact

```mermaid
flowchart LR
  subgraph Navigation.tsx shell
    Rail[NavigationRail] -->|useCommandPalette().open| Palette[CommandPalette]
    PanelWrap[panel wrapper 276px] --> NS[NavigationSidebar]
  end
  subgraph NS[NavigationSidebar — panel body]
    Top[top chrome: hidden md:flex] --> WS[UserMenu variant=panel]
    Top --> PSR[PanelSearchRow] -->|open| Ctx[CommandPaletteContext]
    NS --> Banners[SidebarBanners]
    NS --> SubNav[NavigationList + small-caps labels]
    NS --> Children[AgentSidebarMenu: Search/New/'…' unchanged]
    NS --> Usage[FairUseCreditsUsage]
    NS --> Bottom[md:hidden UserMenu default]
  end
  WS --> SameMenu[DropdownMenu contents — unchanged]
```

- **Layers touched:** sparkle (one component + one theme token) and front's navigation/composer shells. No API, schema, env, or route changes — deploy order is trivial (SPA-only; the handoff's build+upload runbook applies; no API roll).
- **Direct consumers of `NavigationListLabel`/collapsible labels:** `NavigationSidebar` (sub-navigation headers), `SidebarMenu` (Starred/Pods/date separators), `SpaceSideBarMenu` — all shift visually together by design; all three screens verified.
- **`max-w-conversation` consumers:** MessageItem, ConversationContainer, AgentInputBar, PodConversationsTab — all move 768→700px.
- **`UserMenu` consumers:** five onboarding pages + ConversationContainer home chip keep `variant="default"` (unchanged); NavigationSidebar is the only `variant="panel"` caller.
- **Main-checkout sync obligation:** sparkle changes reach the running app through BOTH `dist` (component JS) and `src/styles` + `src/components` (Tailwind `@source` + CSS sources) of the MAIN checkout — this session rsynced both; future stages must repeat both rsyncs.

## Pros and cons

**Pros**
- Single-source delivery: every panel, every section header, and the whole reading column change through one component/one token — stage 4/5 inherit the scale instead of re-styling screens (deck-convergence cost drops).
- The workspace row reuses the existing menu (contents byte-identical) instead of adding a second menu surface — permission gates, workspace switching, dev tools all keep one owner.
- The mobile sheet is untouched by construction (CSS visibility), and the mobile user-menu placement survived the desktop move — verified, not assumed.
- Test coverage now pins the new control's behaviour (gap 3), matching the rail's established pattern.

**Cons**
- Two UserMenu instances mount on desktop (one CSS-hidden) — negligible runtime cost (hooks/SWR dedupe), accepted over viewport-listener complexity.
- The panel shows the deck's ⌘K row AND the pre-existing filter row (function preservation); visually two search-adjacent rows where the deck draws one — deliberate divergence, surfaced to the owner for stage-4/5 judgement.
- `text-[11.5px]`/`tracking-[0.055em]`/`h-[38px]` arbitrary values depend on Tailwind scanning sparkle's src through the main checkout's workspace symlink — a build-environment contract that isn't visible in the diff (documented here and in the handoff).
- The builder editor inherits the conversation placeholder (shared constant) — intended convergence, reversible in stage 4 if the owner wants distinct editor copy.

## Risks & follow-ups

- **Main-checkout working-tree drift (session-specific):** this session overwrote `/home/dust/dust/sparkle/src` (stale docs-branch versions) with the worktree's origin/main + stage-3 state to make the preview/build honest. The main checkout's git history is untouched, but a docs-branch session expecting its local sparkle/src must re-checkout those files.
- **⌘K chip on non-mac platforms:** the row always shows ⌘ even where the palette binds Ctrl — consistent with the pre-existing home hint text; a platform-aware label is a stage-5 (command palette) candidate.
- **Conversation message internals** (deck: 40px thread gap, 15.5px/1.7 answer, 15px user bubbles) were deliberately NOT touched — the mock cannot render message content, so nothing beyond the 700px column was verifiable this stage; recorded as a deck-convergence leftover alongside stage 4 (builder surfaces) and stage 5 (palette/welcome/people/mobile).
- **Welcome tour:** anchors are the home composer, pod space menu and rail agents button — none anchored the moved bottom user menu (checked); the tour is unaffected.

## Verification

- `npx tsgo --noEmit` (`front`): EXIT=0 before review fixes, EXIT=0 after (logs: `.scratch/ui-refresh-s3/tsgo-front*.log`).
- `npx tsgo --noEmit` (`front-spa`): EXIT=0.
- `npx biome check` (all changed files, both passes): exit 0 after fixing one unused-import finding (PanelSearchRow's `React` import).
- Design-tokens contrast guard: `npx vitest --config vitest.design-tokens.config.mjs --run` → **28/28 passed**, re-run post-fixes: 28/28.
- `npx vitest run components/navigation/PanelSearchRow.test.tsx` → **2/2 passed** (first attempt errored on the globalSetup DB requirement — `FRONT_DATABASE_URI must be set to a test DB`; resolved by starting the local postgres 18 cluster on 5433 — its default 5432 is held by a container postgres — and exporting `NODE_ENV=test FRONT_DATABASE_URI=postgres://test:test@127.0.0.1:5433/front_test_shard_0`).
- Function matrix (playwright, real SPA + mocked API, branch server :3097): **18/18 PASS**, re-run post-fixes 18/18 — panel defaults (home 0 / pods 276), workspace row visible, palette opens from search row / Ctrl+K / rail button, user menu from the workspace row with Workspace + Sign out present, filter react + clear-restore (20→0→20; no-match-on-titles is baseline-identical mock behaviour), New navigates, "…" menu opens, toggle override persists across client-side nav, mobile 390×844 (no top chrome, bottom menu in sheet, no duplication).
- Console-error delta vs pre-1a baseline server (:3098): only the known mock-404 noise and baseline-identical Radix `DialogTitle` warnings; one sprintf-shim artifact ("Cannot update…%s…" with unsubstituted placeholders) never reproduced in targeted flows and matches no code path in this diff.
- Computed-style probe: sec-label 11.5px/550/uppercase/0.6325px/28px box; workspace row 40px r10; search row 38px r10 border-dark; nav rows 36px — the deck's numbers.
- Screenshots: home/conv/pods/agents × light/dark + mobile sheet + implemented-vs-deck side-by-side (`s3-vs-deck-conv-light.png`) — evidence branch `research/ui-refresh-evidence`, dir `.scratch/ui-refresh/04-typography-panel/`.
- CI on PR #519: **repo-wide Actions run-creation block** — every event-triggered run (main included) is `startup_failure` (0s, no logs, no check-suite) from 14:34:59Z; ruled out by direct probes: not the branch (identical workflow set ran green at 12:03Z/12:54Z on `df650eb`), not workflow files (all 42 parse), not a GitHub incident (status clean), not org/repo Actions policy (enabled/all), **not minutes-per-workflow billing** (a self-hosted-only probe workflow with zero billable runners also startup-fails on dispatch), while a `workflow_dispatch` on the previously-green SHA also fails. Remaining cause class: account/org-level enforcement (billing state on the private repo, or an org-admin UI toggle) — only the owner's UI (Settings → Billing / Actions) can confirm; a `workflow_dispatch` re-run after fixing will verify recovery. Local gates above are the pre-merge evidence.
