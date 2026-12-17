# Change Report — UI Refresh Stage 4a: Builder List Surfaces, Details Sheet, Skills & Spaces

- **Task:** Stage 4a of the staged Uday UI redesign — single-source Sparkle page chrome plus restyling of Agents, Agent Details Sheet, Skills, and Spaces (functional parity preserved; no merge/deploy without owner approval).
- **Date:** 2026-12-01
- **Branch:** `ws-4/ui-builder-lists` (worktree `/home/dust/dust-redesign`)
- **PR:** https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/520
- **Range:** `2bf4f141f0..16dcae7307` (5 commits: `f3218b48b2`, `2700f7e6c3`, `0a083dec0a`, `ea49a81669`, `16dcae7307`)
- **Diff fingerprint:** **30 files changed**, **+845 / -369** lines (2 new files: `front/components/spaces/SpaceSourceCard.tsx`, `front/components/sparkle/PageChrome.test.tsx`; 28 modified files across `sparkle/` and `front/`).
- **Visual evidence branch:** `research/ui-refresh-evidence@380400be3c` under `.scratch/ui-refresh/05-builder-lists/` (light/dark screenshots, 9 side-by-side composites vs deck, `fn-matrix.log`, `measure-post.mjs`).

---

## What was asked / what was done

### What was asked
Execute **Stage 4a** (shippable PR 1 of 2; Stage 4b Agent Editor follows after owner review and merge of 4a) against the approved design deck (`.scratch/uday-design/proposal/app.css` v2 pages/sheet blocks, `screens-a.js`, `screens-b.js`, and `shots/final/{agents,agentsheet,skills,spaces}-{light,dark}.png`):
1. Extend the preview harness (`mock.js`) FIRST so all four 4a surfaces render full real component trees with data in every column and section.
2. Measure baseline computed styles before changing code.
3. Implement single-source shared page chrome in `@uday-tt/sparkle` (1120px / 44/64/72 gutters, `Page.Header` 15px subtitle, 36px/r10 toolbar inputs & buttons, 42px/14px tabs, 42px/11.5px uppercase `th` + 68px/14px `td` card-framed tables, r16 cards, 520px detail sheet).
4. Restyle **Agents** (`ManageAgentsPage` + `AssistantsTable`), **Details Sheet** (`AgentDetailsSheet` + button bar + info tab + `SkillDetailsSheet`), **Skills** (`ManageSkillsPage` + `SuggestedSkillsSection` + `SkillsTable`), and **Spaces** (`SpaceLayout`, `SpacePageHeaders`, `SpaceSearchLayout`, `SpaceCategoriesList`, `SpaceResourcesList`, `SpaceActionsList`).
5. Preserve 100% of existing platform functionality (zero dropped columns, controls, tabs, permission gates, or row menu actions; zero invented deck-only behaviors). Keep Stage 2's navigation-panel route default untouched and raise the panel-on-builder-pages decision as an explicit PR question with side-by-side screenshots.
6. Run `/pr-review` until the ledger is empty, verify CI green, push evidence, and stop for owner review before merging or deploying.

### What was done
- Extended `/home/dust/dust/.scratch/home-redesign/mock.js` (untracked harness) with full TypeScript-shaped fixtures for tags, editors, feedback counts, archived agents, single-agent details (including valid decodable internal MCP server sIds for `gmail`, `web_session`, `agent_memory`, `search`, `google_sheets`), all 5 details-sheet tabs, active/suggested/archived skills, and rich spaces with categories, connected sources, folders, websites, and MCP views.
- Implemented single-source Sparkle chrome (`--container-page: 70rem`, `Page.Header` `actions` + 15px subtitle + `Page.HeaderActions` + `Page.Toolbar`, left-icon `SearchInput`, `42px` underline `Tabs`, card-framed `42px/68px` `DataTable` with `COLUMN_HEIGHT = 68` virtualizer sync, `size="detail"` `520px` `Sheet`, `bg-panel-background border-border-dark` secondary `Card`).
- Restyled all four builder list surfaces in `front/`, rebalanced `AssistantsTable`'s 8 fixed columns (cutting wasted fixed width from 904px to ~688px so the Name column expands ~3× even with the sidebar panel open), and extracted `SpaceSourceCard` for the Spaces Connected Data view (`20px` padding, `40px` logo `r12`, `20px` grid gap).
- Ran two-axis `/pr-review` on PR #520: identified and fixed 4 concrete gaps (GEN4 test cast removal, single-source `Page.HeaderActions` + `<div>` description wrapper, `SpaceSourceCard` keyboard event target guard, and defensive `DataTable.Head` `asChild` wrapper), driving the review ledger to 0 open gaps with red-first regression tests and 12/12 green CI checks.

---

## Walkthrough (all 30 files, hunk by hunk)

### A. Single-source Sparkle Chrome (`sparkle/src/`)

#### 1. `sparkle/src/styles/theme.css`
```diff
-  /* Named max-width (max-w-conversation). v4 maps `max-w-*` onto `--container-*`.
-     700px per the approved design's v2 "more air" reading column (the message
-     thread and the composer dock share it). */
+  /* Named max-widths (max-w-conversation, max-w-page). v4 maps `max-w-*` onto
+     `--container-*`. 700px for the conversation reading column; 1120px for
+     builder/list pages (deck `.page-inner`). */
   --container-conversation: 43.75rem;
+  --container-page: 70rem;
```
- **Code:** Adds Tailwind v4 container token `--container-page: 70rem` (`1120px`), generating the `max-w-page` utility across all apps importing `theme.css`.
- **Logic:** Mirrors Stage 3's `--container-conversation` pattern so the `1120px` deck `.page-inner` width lives in one token instead of scattered `max-w-[1120px]` literals.
- **Technical:** Pure CSS custom property addition; zero runtime or color-token impact (`tokens_contrast.test.ts` untouched at 28/28).

#### 2. `sparkle/src/components/Button.tsx`
```diff
     const innerButton = (
       <Comp
         ref={ref}
+        data-button-size={normalizedSize}
         className={cn(
```
- **Code:** Emits `data-button-size={normalizedSize}` (`"xs" | "sm" | "md"`) on the rendered button/slot root element.
- **Logic:** Allows `Page.Toolbar` and `Page.HeaderActions` to target standard `sm` toolbar buttons (`36px / r10`) without accidentally resizing `xs` compact buttons (such as the clear `X` button inside `SearchInput`) or globally altering `Button size="sm"` (`32px`) outside page toolbars.
- **Technical:** Adds one static DOM attribute with zero runtime allocation; CSS attribute selector `[&_[data-button-size='sm']]:h-9` has specificity `(0, 2, 0)` and cleanly overrides `h-8` `(0, 1, 0)`.

#### 3. `sparkle/src/components/Input.tsx`
```diff
-        <div className={cn(fieldVariants({ size, state }), className)}>
+        <div
+          data-input-field=""
+          className={cn(fieldVariants({ size, state }), className)}
+        >
```
- **Code:** Adds an empty `data-input-field=""` marker attribute to the visual wrapper `<div>` around `<input>`.
- **Logic:** Enables `Page.Toolbar` to promote nested `Input` / `SearchInput` fields to `36px / r10` single-source while leaving sidebar/dialog `Input size="sm"` (`32px`) untouched.
- **Technical:** Avoids expanding `INPUT_SIZES` union (which would churn `Record<InputSizeType, ...>` maps and stories) while keeping styling owned inside `@uday-tt/sparkle`.

#### 4. `sparkle/src/components/SearchInput.tsx`
```diff
-import { Icon } from "@sparkle/components/Icon";
...
         <Input
           id={inputId}
           type="text"
           name={name}
           autoComplete="off"
+          icon={SearchMd}
           placeholder={placeholder}
           value={value}
+          className={cn((isLoading || value) && "pr-8")}
...
-        <div className="absolute inset-y-0 right-0 flex items-center pr-1">
-          {isLoading ? ... : value ? <Button icon={XClose} ... /> : <div><Icon visual={SearchMd} ... /></div>}
-        </div>
+        {(isLoading || value) && (
+          <div className="absolute inset-y-0 right-0 flex items-center pr-1">
+            {isLoading ? (
+              <div className="px-1"><Spinner size="xs" /></div>
+            ) : (
+              <Button icon={XClose} variant="ghost" size="xs" onClick={clearInputField} />
+            )}
+          </div>
+        )}
```
- **Code:** Passes `icon={SearchMd}` to `Input` (which renders the search icon on the left with standard `ml-3` inset), removes the resting right-side magnifying glass and unused `Icon` import, and conditionally mounts the right overlay only when `isLoading` or `value` is truthy, adding `pr-8` to prevent long text colliding with the clear button.
- **Logic:** Matches the deck's left-icon search input across Agents, Skills, and Spaces (and aligns the sidebar filter `SearchInput` visually with Stage 3's left-icon `PanelSearchRow`).
- **Technical:** Clear button remains `size="xs"` (`data-button-size="xs"`), verified in `PageChrome.test.tsx` to survive `Page.Toolbar`'s `36px` `sm`-button rule.

#### 5. `sparkle/src/components/Page.tsx` (initial + PR review Gap 2 fix `2700f7e6c3`)
```diff
 interface PageHeaderProps {
   title: React.ReactNode;
   description?: React.ReactNode;
   icon?: ComponentType<{ className?: string }>;
+  actions?: React.ReactNode;
 }

+const TOOLBAR_CONTROL_CLASSES = cn(
+  "[&_[data-input-field]]:h-9 [&_[data-input-field]]:rounded-[10px]",
+  "[&_[data-button-size='sm']]:h-9 [&_[data-button-size='sm']]:rounded-[10px]"
+);
+
+Page.HeaderActions = function ({ children, className }: PageHeaderActionsProps) { ... };
+Page.Header = function ({ title, description, icon, actions }: PageHeaderProps) {
+  const heading = (
+    <div className="flex min-w-0 flex-col gap-2">
+      {icon && <Icon visual={icon} className="text-primary-400" size="lg" />}
+      {typeof title === "string" ? <Page.H variant="h3">{title}</Page.H> : <>{title}</>}
+      {description && <div className="text-[15px] leading-[1.45] text-muted-foreground">{description}</div>}
+    </div>
+  );
+  if (!actions) return heading;
+  return (
+    <div className="flex flex-wrap items-start justify-between gap-6">
+      {heading}
+      <Page.HeaderActions>{actions}</Page.HeaderActions>
+    </div>
+  );
+};
+Page.Toolbar = function ({ children, className }: PageToolbarProps) { ... };
```
- **Code:** Extends `Page.Header` with an optional `actions` slot, conditional `icon` rendering, `gap-2` spacing, and a `15px` (`text-[15px] leading-[1.45]`) `<div>` description wrapper. Adds two compound primitives — `Page.HeaderActions` and `Page.Toolbar` — both sharing the single private constant `TOOLBAR_CONTROL_CLASSES` (`36px / r10`).
- **Logic:** Centralizes all builder page-head and toolbar geometry in Sparkle so Agents, Skills, Spaces, and future pages move in lockstep; using `<div>` instead of `<p>` for `description: React.ReactNode` prevents invalid `<p><div>` DOM nesting (PR review Gap 2).
- **Technical:** Backwards-compatible for all existing `Page.Header` callers (which omit `actions`); because Sparkle `src/` is scanned by Tailwind `@source`, arbitrary utilities (`text-[15px]`, `rounded-[10px]`) require syncing both `sparkle/dist/` and `sparkle/src/`.

#### 6. `sparkle/src/components/Tabs.tsx`
```diff
 const tabsTriggerVariants = cva(
   [
     "relative",
-    "after:absolute after:bottom-[-10px] after:left-1/2 after:h-[2px]",
-    "after:w-full after:-translate-x-1/2",
-    "after:bg-foreground after:opacity-0 data-[state=active]:after:opacity-100",
+    "after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px]",
+    "after:bg-highlight after:opacity-0 data-[state=active]:after:opacity-100",
   ],
   {
     variants: {
       variant: {
         ghost:
-          "data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:text-primary-900",
+          "h-[42px] rounded-none px-3 text-sm font-medium hover:bg-transparent active:bg-transparent dark:hover:bg-transparent dark:active:bg-transparent data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:text-foreground data-[state=active]:text-foreground",
...
-const tabsListVariants = cva("flex h-11 gap-2 w-full", {
+const tabsListVariants = cva("flex h-[42px] items-stretch gap-1 w-full", {
   variants: {
     border: {
-      true: "border-b border-border",
+      true: "border-b border-separator",
     },
```
- **Code:** Sets `TabsList` to `h-[42px] items-stretch gap-1` with `border-separator`, makes ghost `TabsTrigger` fill the full `42px` height (`rounded-none px-3 text-sm font-medium`) without pill hover backgrounds, and moves the `2px` active indicator flush to `after:bottom-0` in `bg-highlight`.
- **Logic:** Matches deck `.tabs button` (`height: 42px; padding: 0 12px; font-size: 14px; border-bottom-color: var(--ud-accent)`) and eliminates the old `10px` floating gap between the 32px button and the bottom bar.
- **Technical:** Affects all `Tabs` consumers app-wide; non-ghost trigger variants remain untouched. Verified visually on Agents, Skills, `AgentDetailsSheet`, and `CombinedInsightsContent`.

#### 7. `sparkle/src/components/DataTable.tsx` (initial + PR review Gap 4 fix `ea49a81669`)
```diff
-const cellHeight = "h-12";
+const cellHeight = "h-[68px]";
...
-const COLUMN_HEIGHT = 48;
+const COLUMN_HEIGHT = 68;
...
-          <DataTable.Header className="sticky top-0 z-20 bg-background shadow-sm">
-            {table.getHeaderGroups().map((headerGroup) => (
-              <DataTable.Row key={headerGroup.id} widthClassName={widthClassName}>
+          <DataTable.Header className="sticky top-0 z-20 bg-panel-background">
+            {table.getHeaderGroups().map((headerGroup) => (
+              <DataTable.Row key={headerGroup.id} widthClassName={widthClassName} hideBottomBorder>
...
 DataTable.Root = function DataTableRoot({ ... }) {
   return (
-    <div className={cn("@container/table", containerClassName)} {...containerProps}>
-      <table className={cn("w-full table-fixed border-collapse", className)} {...props}>
+    <div
+      className={cn(
+        "@container/table overflow-clip rounded-2xl border border-border-dark bg-panel-background",
+        containerClassName
+      )}
+      {...containerProps}
+    >
+      <table className={cn("w-full table-fixed border-separate border-spacing-0", className)} {...props}>
...
 DataTable.Head = function Head({ ... }) {
   return (
     <th
       className={cn(
-        "heading-xs py-2 px-2 capitalize",
+        "h-[42px] border-b border-separator px-4 first:pl-5 last:pr-3",
+        "text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground",
         ...
       )}
     >
       {column.columnDef.meta?.tooltip ? (
-        <Tooltip label={column.columnDef.meta.tooltip} trigger={children} />
+        <Tooltip
+          tooltipTriggerAsChild
+          label={column.columnDef.meta.tooltip}
+          trigger={
+            React.isValidElement(children) ? (
+              children
+            ) : (
+              <span className="inline-flex items-center">{children}</span>
+            )
+          }
+        />
       ) : (
         children
       )}
     </th>
   );
 };
...
-      <tr className={cn("group/dt-row ... ", !hideBottomBorder && ["border-b", "border-separator"], "... bg-muted-background", ...)}>
+      <tr data-no-divider={hideBottomBorder || undefined} className={cn("group/dt-row ... bg-hover", ...)}>
...
     <td
       className={cn(
         cellHeight,
-        "truncate px-2",
+        "truncate border-b border-border px-4 text-sm first:pl-5 last:pr-3",
+        "group-last/dt-row:border-b-0 group-data-[no-divider=true]/dt-row:border-b-0",
```
- **Code:** Frames `DataTable.Root` in a `rounded-2xl border border-border-dark bg-panel-background overflow-clip` card with `border-separate border-spacing-0`. Updates `th` to `42px / 11.5px uppercase tracking-[0.05em] text-muted-foreground` and `td` to `68px / 14px px-4 first:pl-5 last:pr-3` with `border-b border-border` suppressed on the last row or `data-no-divider="true"`. Syncs `ScrollableDataTable`'s `COLUMN_HEIGHT` to `68` and passes `hideBottomBorder` on header rows. Uses `tooltipTriggerAsChild` with a `React.isValidElement` fallback wrapper on tooltip headers (PR review Gap 4).
- **Logic:** Delivers the deck's card-framed table look (`th 42px/11.5px caps`, `td 68px/14px`, `r16`) single-source across Agents, Skills, Spaces, and detail-sheet tables. Moving dividers from `<tr>` to `<td>` is required under `border-separate`, and `tooltipTriggerAsChild` stops Radix's default `<button>` trigger from resetting `text-transform: uppercase` on `TAGS`/`USAGE`/`FEEDBACK`.
- **Technical:** `overflow-clip` (instead of `overflow-hidden`) preserves `position: sticky` headers in `ScrollableDataTable`; Radix `DropdownMenuContent` portals to `document.body`, so row menus are never clipped. Updating `COLUMN_HEIGHT = 68` keeps `@tanstack/react-virtual` row offsets aligned with `h-[68px]`.

#### 8. `sparkle/src/components/Sheet.tsx`
```diff
-      "bg-muted-foreground/75 dark:bg-muted-background/75",
+      "bg-foreground/20 dark:bg-black/55",
...
-const SHEET_SIZES = ["md", "lg", "xl", "2xl", "3xl"] as const;
+const SHEET_SIZES = ["md", "detail", "lg", "xl", "2xl", "3xl"] as const;
...
 const sizeClasses: Record<SheetSizeType, string> = {
   md: "sm:max-w-md",
+  detail: "sm:max-w-[520px]",
...
-    "bg-modal-background",
+    "bg-modal-background shadow-lg",
... (all four sides border-border -> border-border-dark)
-      "z-50 flex flex-none flex-col p-5 text-left",
+      "z-50 flex flex-none flex-col px-6 pt-6 pb-4 text-left",
...
-    <SheetClose asChild className="absolute right-3 top-4">
+    <SheetClose asChild className="absolute right-4 top-5">
...
-          !isListSelector && "gap-5 px-5 pt-3",
+          !isListSelector && "gap-5 px-6 pt-5 pb-8",
```
- **Code:** Adds additive sheet size `"detail": "sm:max-w-[520px]"`, updates backdrop overlay opacity, adds `shadow-lg` + `border-border-dark`, shifts `SheetHeader` padding to `px-6 pt-6 pb-4` (with close button at `right-4 top-5`), and shifts `SheetContainer` body padding to `px-6 pt-5 pb-8` (`20px 24px 32px`).
- **Logic:** Matches deck `.sheet` (`520px`, head `24/24/0` when caller passes `pb-0`, body `20/24/32`) without breaking callers relying on existing `md`/`lg`/`xl` widths.
- **Technical:** Additive union member in `SHEET_SIZES` preserves backwards compatibility; softened overlay improves readability of background context in light mode.

#### 9. `sparkle/src/components/Card.tsx`
```diff
-  "hover:bg-primary-100",
+  "hover:bg-primary-100 hover:shadow-md",
...
-        secondary: cn("bg-background", "border-border"),
+        secondary: cn("bg-panel-background", "border-border-dark"),
```
- **Code:** Adds subtle elevation (`hover:shadow-md`) to interactive cards and switches `variant="secondary"` onto `bg-panel-background border-border-dark`.
- **Logic:** Matches deck `.card` / `.sug` border contrast and hover lift (default `Card size="md"` already had `rounded-2xl` = 16px).
- **Technical:** Uses existing semantic tokens that auto-flip in `.dark`; no color definitions added.

---

### B. App Layout & Shared Chrome Test (`front/components/sparkle/`)

#### 10. `front/components/sparkle/AppContentLayout.tsx`
```diff
                 {contentWidth ? (
                   <div
                     className={cn(
-                      "flex w-full flex-col items-center",
+                      "@container flex w-full flex-col items-center",
                       isMobile
                         ? MOBILE_DOCUMENT_SCROLL_CLASSES.contentArea
                         : "h-full overflow-y-auto [scrollbar-gutter:stable]",
-                      contentWidth === "centered" ? "pt-4" : "pt-8",
+                      contentWidth === "centered" ? "pt-4" : "pt-11",
                       contentClassName
                     )}
                   >
                     <div
                       className={cn(
-                        "flex w-full grow flex-col px-4 md:px-8",
-                        contentWidth === "centered" && "max-w-4xl"
+                        "flex w-full grow flex-col",
+                        contentWidth === "centered"
+                          ? "max-w-4xl px-4 md:px-8"
+                          : "max-w-page px-4 md:px-10 @[1120px]:px-16 pb-[72px]"
                       )}
                     >
```
*(Same change applied symmetrically to both `!hasTitleBar` and `hasTitleBar` branches.)*
- **Code:** Marks the scroll container `@container`, changes `contentWidth === "wide"` top padding from `pt-8` (`32px`) to `pt-11` (`44px`), caps width at `max-w-page` (`1120px`), adds `pb-[72px]`, and switches horizontal padding from `md:px-10` (`40px`, panel open) to `@[1120px]:px-16` (`64px`, panel closed).
- **Logic:** Only four pages use `contentWidth="wide"` (`ManageAgentsPage`, `ManageSkillsPage`, `SpaceLayout`, `PodsListPage`). Container-responsive horizontal padding hits exact deck `44/64/72` when the navigation panel is closed (`1386px` container) while preserving an extra `48px` of table width when the panel is open (`1070px` container).
- **Technical:** Leaves `contentWidth="centered"` (`max-w-4xl pt-4 px-4 md:px-8`) and full-bleed chat routes (`contentWidth === undefined`) byte-identical.

#### 11. `front/components/sparkle/PageChrome.test.tsx` (new file + PR review Gap 1/2/3/4 tests `16dcae7307`)
- **Code:** 162-line Vitest + React Testing Library test suite covering 5 behaviors:
  1. `Page.Header` renders heading, `15px` `DIV` description, and clickable `data-button-size="sm"` action button.
  2. `Page.HeaderActions` carries the single-source `[&_[data-button-size='sm']]:h-9` rule.
  3. `Page.Toolbar` renders `[data-input-field]`, keeps `SearchInput`'s clear button at `data-button-size="xs"` (using typed generic `querySelector<HTMLButtonElement>` with explicit null throw, zero `as` casts per GEN4), and clears input state.
  4. `SpaceSourceCard` isolates keyboard `{Enter}` on nested buttons (`onNestedClick` called once, `onCardClick` not called) while card-focused `{Enter}` still invokes `onCardClick`.
  5. `DataTable.Head` with a plain string child and `meta.tooltip` renders visibly without Radix `Slot` swallowing children (built with a real `useReactTable` instance, zero `as` casts).
- **Logic:** Locks down the new shared chrome contracts and provides red-first regression tests for PR review Gaps 3 and 4.
- **Technical:** Pure JSDOM unit tests (`526ms` runtime), zero network or DB queries inside the test body.

---

### C. Agents Surface (`front/components/pages/builder/agents/`, `front/components/assistant/`)

#### 12. `front/components/assistant/CreateDropdown.tsx`
```diff
 interface CreateDropdownProps {
   owner: LightWorkspaceType;
   dataGtmLocation: string;
+  variant?: "primary" | "highlight";
 }
...
-          variant="primary"
+          variant={variant}
```
- **Code:** Adds optional `variant` prop defaulting to `"primary"` and passes it to the trigger `Button`.
- **Logic:** Lets `ManageAgentsPage` render the deck's blue (`highlight`) `+ Create` CTA in its page header while keeping `AgentPicker.tsx`'s `"primary"` trigger unchanged.
- **Technical:** Backwards-compatible prop addition; zero changes to dropdown items, GTM attributes, or YAML upload / skill import handlers.

#### 13. `front/components/pages/builder/agents/ManageAgentsPage.tsx`
```diff
-          <div className="flex w-full flex-col gap-8 pb-4">
-            <Page.Header title="Manage Agents" icon={ContactsRobot} />
-            <Page.Vertical gap="md" align="stretch">
-              <div className="flex flex-row gap-2">
+          <div className="flex w-full flex-col gap-8">
+            <Page.Header
+              title="Agents"
+              description="The colleagues you have built. Publish one and your whole team can work with it."
+              actions={
+                canCreateAgent && !isBatchEdit ? (
+                  <CreateDropdown owner={owner} dataGtmLocation="assistantsWorkspace" variant="highlight" />
+                ) : undefined
+              }
+            />
+            <Page.Vertical gap="lg" align="stretch">
+              <Page.Toolbar>
                 <SearchInput
                   ref={searchBarRef}
-                  className="flex-grow"
+                  className="min-w-[240px] max-w-[360px] flex-1"
                   name="search"
-                  placeholder="Search (Name, Editors)"
+                  placeholder="Search agents, editors or tags"
...
                 {!isBatchEdit && (
-                  <div className="flex gap-2">
+                  <div className="ml-auto flex items-center gap-2">
                     {isAdmin(owner) && <Button variant="outline" icon={ListSelect} label="Batch edit" ... />}
                     <ModelsFilterMenu ... />
                     <TagsFilterMenu ... />
-                    {canCreateAgent && <CreateDropdown ... />}
                   </div>
                 )}
-              </div>
+              </Page.Toolbar>
...
-              <div className="flex flex-col pt-3">
+              <div className="flex flex-col gap-5">
```
- **Code:** Replaces stacked icon header with `Page.Header` (`title="Agents"`, deck 15px subtitle, right-aligned blue `CreateDropdown` hidden during `isBatchEdit`), wraps search + filter buttons in `Page.Toolbar` (`36px / r10`), widens spacing to `gap-5` (`20px`) between toolbar/tabs and table, and drops unused `ContactsRobot` import.
- **Logic:** Matches deck page-head and toolbar hierarchy while keeping every existing control (`Batch edit`, `Models`, `Tags`, `Create`, active filter chips, 4 tabs, `/` shortcut, `AgentEditBar`). Verified by repo grep that no test or logic matches `"Manage Agents"`.
- **Technical:** Removing `pb-4` avoids double bottom padding now that `AppContentLayout` applies `pb-[72px]`.

#### 14. `front/components/assistant/manager/AssistantsTable.tsx`
```diff
-          <div className={classNames("flex flex-row items-center gap-2 py-3")}>
-            <div><Avatar visual={info.row.original.pictureUrl} size="sm" /></div>
+          <div className={classNames("flex flex-row items-center gap-4 py-2")}>
+            <div className="shrink-0"><Avatar visual={info.row.original.pictureUrl} size="sm" /></div>
             <div className="flex min-w-0 grow flex-col">
-              <div className="heading-sm overflow-hidden truncate text-foreground">{`@${info.getValue()}`}</div>
-              <div className="overflow-hidden truncate text-sm text-muted-foreground">{info.row.original.description}</div>
+              <div className="truncate text-[15px] font-semibold leading-[1.3] text-foreground">{`@${info.getValue()}`}</div>
+              <div className="mt-0.5 truncate text-[13.5px] leading-[1.35] text-muted-foreground">{info.row.original.description}</div>
             </div>
           </div>
...
-      meta: { className: "w-32 @lg:w-full" },            // Name -> "w-44 @lg:w-full"
-      meta: { className: "hidden @sm:w-48 @sm:table-cell" }, // Model -> "@sm:w-28 ... px-3"
-      meta: { className: "hidden @sm:w-32 @sm:table-cell" }, // Access -> "@sm:w-24 ... px-3"
-      meta: { className: "hidden @sm:w-24 @sm:table-cell" }, // Editors -> "@sm:w-20 ... px-3"
-      meta: { className: "w-24 xl:w-40" },               // Tags -> "w-28 xl:w-32 px-3"
-      meta: { className: "hidden @sm:w-16 @sm:table-cell" }, // Usage -> "... px-3"
-      meta: { className: "hidden @sm:w-20 @sm:table-cell" }, // Feedback -> "... px-3"
-      meta: { className: "hidden @sm:w-32 @sm:table-cell" }, // Last Edited -> "@sm:w-24 ... px-3"
-      meta: { className: "w-14" },                       // Actions -> "w-14 px-2"
```
- **Code:** Updates the name cell to deck typography (`15px` semibold + `13.5px` muted description, `16px` gap) and tightens over-padded fixed widths across the 7 secondary columns (`904px` → `688px` total fixed width) with `px-3` cell padding and `w-14 px-2` on the actions column.
- **Logic:** Fixes the severe 7-char `@bid-de…` truncation even when the sidebar panel is open at 1440px (tripling Name width from ~96px to ~292px) while retaining all 8 columns and all 5 row menu items untouched. Setting `w-14 px-2` on Actions also eliminates a CSS `truncate` ellipsis clip next to the `...` button.
- **Technical:** Pure Tailwind column metadata updates; row click, selection, sorting, pagination, and `DataTable.MoreButton` remain functionally identical.

---

### D. Details Sheet (`front/components/assistant/details/`, `front/components/skills/SkillDetailsSheet.tsx`)

#### 15. `front/components/assistant/details/AgentDetailsSheet.tsx`
```diff
-      <div className="flex flex-col items-center gap-4 pt-4">
-        <Avatar size="xl" /> + floating absolute Chip + centered h2/p
+      <div className="flex flex-col gap-4">
+        <div className="flex items-center gap-3 pr-8">
+          <Avatar size="lg" className="shrink-0" />
+          <div className="flex min-w-0 flex-1 flex-col">
+            <div className="flex flex-wrap items-center gap-2">
+              <h2 className="truncate text-[19px] font-semibold leading-tight tracking-[-0.01em] text-foreground notranslate">...</h2>
+              {agentConfiguration?.status === "active" && <Chip size="xs" ... />}
+            </div>
+            {editedDate && <p className="mt-1 text-xs text-muted-foreground">Last edited: ...</p>}
+          </div>
+        </div>
...
-      <SheetContent size="xl" className="outline-hidden">
+      <SheetContent size="detail" className="outline-hidden">
...
+        ) : hasTabs ? (
+          <Tabs value={selectedTab} className="flex min-h-0 flex-1 flex-col overflow-hidden">
+            <SheetHeader className="flex flex-col gap-0 pb-0 text-sm text-foreground">
+              <DescriptionSection />
+            </SheetHeader>
+            <div className="mt-4 flex-none px-6">
+              <TabsList border>
+                <TabsTrigger value="info" label="Info" ... />
+                {/* Insights, Triggers, Editors, Memory with unchanged visibility gates */}
+              </TabsList>
+            </div>
+            <SheetContainer className="border-t-0">
+              {/* 5 TabsContent panels + not-found ContentMessage */}
+            </SheetContainer>
+          </Tabs>
```
- **Code:** Switches sheet width from `xl` (`768px`) to `detail` (`520px`), restyles `DescriptionSection` from centered stacked layout to a left-aligned horizontal row (`56px` avatar, `19px` title, inline status chip, `pr-8` clearance for the close button), pins the `TabsList` outside the scrollable `SheetContainer` directly beneath `SheetHeader` (`24/24/0` padding), removes tab trigger icons (matching the deck's clean text tabs), and removes now-unused icon imports (`BarChart01`, `Bell01`, `Brain`).
- **Logic:** Matches deck `.sheet` geometry (`520px`, `24/24/0` head, `20/24/32` body, `42px` pinned tabs) while preserving all 5 tabs (`Info`, `Insights`, `Triggers`, `Editors`, `Memory`), visibility gates, restore dialog, trigger edit view, and error handling.
- **Technical:** Wrapping `<Tabs>` as a flex column with `min-h-0 flex-1 overflow-hidden` keeps `SheetContainer`'s `ScrollArea` scrolling independently below the pinned header + tabs without double top borders (`border-t-0`).

#### 16. `front/components/assistant/details/AgentDetailsButtonBar.tsx`
```diff
-    <div className="flex flex-row items-center gap-2 px-1.5">
-      <Button icon={Star...} ... />
-      <Button icon={MessagePlusCircle} variant="outline" tooltip="New conversation" ... />
-      <Button icon={Edit04} variant="outline" tooltip="Edit agent" ... />
-      <AgentDetailsDropdownMenu ... />
-    </div>
+    <div className="flex w-full flex-row items-center gap-2">
+      {canShowAgentConversationActions(agentConfiguration.sId) && (
+        <Button icon={MessagePlusCircle} label="New conversation" size="sm" variant="highlight" className="flex-1" onClick={handleNewConversation} />
+      )}
+      {agentConfiguration.scope !== "global" && (
+        <Button size="sm" label="Edit agent" href={...} disabled={...} variant="outline" icon={Edit04} />
+      )}
+      <Button icon={agentIsFavorite ? StarFilled : Star01} tooltip={...} size="sm" variant="outline" disabled={isFavoriteDisabled} onClick={...} />
+      {agentConfiguration.scope !== "global" && <AgentDetailsDropdownMenu showTrigger ... />}
+    </div>
```
- **Code:** Promotes `New conversation` to a full-width growing `variant="highlight"` button with label and `Edit agent` to a labeled `outline` button, placing the favorite star toggle and `...` dropdown beside them on the same row.
- **Logic:** Matches deck `.sheet-head` action bar while retaining every existing action, favorite toggle, permission check, and dropdown menu item (`Copy agent ID`, `Export to YAML`, `Duplicate (New)`, `Archive`).
- **Technical:** Icon-only favorite button retains its accessibility tooltip; all click/route handlers unchanged.

#### 17. `front/components/assistant/details/tabs/AgentInfoTab/index.tsx`
```diff
-import { Avatar, Chip, cn, Markdown, Page } from "@uday-tt/sparkle";
+import { Avatar, Chip, cn, Markdown } from "@uday-tt/sparkle";
...
-        <div className="text-sm text-foreground">
+        <div className="text-[13.5px] leading-[1.55] text-foreground">
...
-        <div className="dd-privacy-mask flex flex-col gap-4">
-          <div className="heading-lg text-foreground">Instructions</div>
-          <div className={cn("max-h-[400px] overflow-y-auto rounded-lg border border-border bg-muted-background px-3 py-2")}>
+        <div className="dd-privacy-mask flex flex-col gap-2">
+          <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Instructions</h3>
+          <div className={cn("max-h-[400px] overflow-y-auto rounded-xl border border-border bg-muted-background p-4 text-sm leading-[1.6] dark:bg-background")}>
...
-      {model && ( ... heading-lg Model ... )}
+      <dl className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-t border-border pt-4 text-sm">
+        {model && (<><dt className="text-muted-foreground">Model</dt><dd ...>...</dd></>)}
+        <dt className="text-muted-foreground">Agent ID</dt>
+        <dd className="truncate font-mono text-xs text-muted-foreground">{agentConfiguration.sId}</dd>
+      </dl>
```
- **Code:** Restyles description (`13.5px/1.55`), `Instructions` heading (`11.5px` uppercase), instructions container (`p-4 text-sm leading-[1.6] rounded-xl dark:bg-background`), removes redundant `Page.Separator`, and renders `Model` + `Agent ID` in a semantic `<dl>` with `grid-cols-[110px_minmax(0,1fr)]`.
- **Logic:** Matches deck `.block` (`16px` pad, `14px` font, `r12`) and `.kv` (`110px` label column) while surfacing read-only `agentConfiguration.sId` already on the object.
- **Technical:** Read-only TipTap `ReadOnlyInstructionsEditor` and all privacy masks (`dd-privacy-mask`) remain untouched.

#### 18. `front/components/assistant/details/tabs/AgentInfoTab/AssistantSkillsToolsSection.tsx`
```diff
-          <div className="heading-lg text-foreground">Skills</div>
-          <div className="grid grid-cols-2 gap-2">
+          <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Skills</h3>
+          <div className="flex flex-wrap gap-1.5">
...
-                    className="flex flex-row items-center gap-2"
+                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted-background px-2.5 py-1 text-[13px] font-medium text-foreground"
...
-          <div className="heading-lg text-foreground">Tools</div>
-          <div className="grid grid-cols-2 gap-2">
+          <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Tools</h3>
+          <div className="flex flex-col gap-2 text-[13.5px]">
```
- **Code:** Converts `Skills` and `Tools` headings to uppercase `11.5px` labels, displays skills as compact bordered pills in a flex-wrap row, and lays tools out in a single-column vertical list with `min-w-0` truncation protection.
- **Logic:** In a `520px` sheet (down from `768px`), a 2-column tool grid would severely truncate tool names; single-column rows match the deck's `agentsheet` layout cleanly.
- **Technical:** Tooltips and "Show all N tools" expansion behavior remain untouched.

#### 19. `front/components/assistant/details/tabs/AgentInfoTab/AssistantKnowledgeSection.tsx`
```diff
-    <div className="flex flex-col gap-4">
-      <div className="heading-lg text-foreground">Knowledge</div>
+    <div className="flex flex-col gap-2">
+      <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
+        Knowledge
+      </h3>
```
- **Code:** Aligns the `Knowledge` section header with `Instructions`, `Skills`, and `Tools`.
- **Logic:** Uniform section hierarchy inside `AgentInfoTab`.
- **Technical:** Zero change to `Tree`, permission tree fetching, or tag-filter popovers.

#### 20. `front/components/skills/SkillDetailsSheet.tsx`
```diff
-      <SheetContent size="lg" className="pb-4">
+      <SheetContent size="detail" className="pb-4">
```
- **Code:** Uses `size="detail"` (`520px`) instead of `size="lg"` (`576px`).
- **Logic:** Keeps both builder detail sheets (`AgentDetailsSheet` and `SkillDetailsSheet`) visually consistent at `520px`.
- **Technical:** Non-breaking single-prop change; all tabs, editors list, and restore flow untouched.

---

### E. Skills Surface (`front/components/pages/builder/skills/`, `front/components/skills/`)

#### 21. `front/components/pages/builder/skills/ManageSkillsPage.tsx`
```diff
-      <div className="flex w-full flex-col gap-8 pb-4">
+      <div className="flex w-full flex-col gap-8">
         <Page.Header
-          title="Manage Skills"
-          icon={SKILL_ICON}
+          title="Skills"
           description="Reusable packages of instructions and tools that agents can share."
+          actions={<DropdownMenu>...<Button variant="highlight" label="Create skill" icon={Plus} isSelect />...</DropdownMenu>}
         />
-        <Page.Vertical gap="md" align="stretch">
-          <div className="flex flex-row gap-2">
+        <Page.Vertical gap="lg" align="stretch">
+          <Page.Toolbar>
             <SearchInput className="min-w-[240px] max-w-[360px] flex-1" placeholder="Search skills" ... />
             {isBatchEditionAvailable && !isBatchEditing && (
               <div className="ml-auto flex items-center gap-2"><Button variant="outline" label="Batch edit" ... /></div>
             )}
-          </div>
+          </Page.Toolbar>
...
-          <div className="flex flex-col pt-3">
+          <div className="flex flex-col gap-5">
```
- **Code:** Moves the `Create skill` dropdown (with `variant="highlight"`) into `Page.Header` `actions`, changes title to `"Skills"` (verified zero tests match `"Manage Skills"`), wraps search + `Batch edit` in `Page.Toolbar`, and updates tab-to-table spacing to `gap-5`.
- **Logic:** Mirrors `ManageAgentsPage` and the deck's Skills screen using identical single-source Sparkle chrome.
- **Technical:** Keeps `ImportSkillsDialog`, `SkillsBatchEditBar`, `BatchAvailabilityDialog`, `SkillDetailsSheet`, `AgentDetailsSheet`, and `/` shortcut untouched.

#### 22. `front/components/skills/SuggestedSkillsSection.tsx`
```diff
-      <Card variant="primary" ...>
+      <Card variant="secondary" className="p-5" ...>
         <div className="flex h-full w-full flex-col justify-between gap-3">
-          <div className="flex flex-col">
-            <div className="mb-2 flex items-center gap-2"><SkillAvatar size="sm" /><span ...>{skill.name}</span></div>
-            <p className="line-clamp-2 text-sm text-muted-foreground">{skill.userFacingDescription}</p>
+          <div className="flex flex-col gap-3">
+            <SkillAvatar size="sm" />
+            <div>
+              <div className="truncate text-sm font-semibold text-foreground">{skill.name}</div>
+              <p className="mt-1 line-clamp-2 text-[13.5px] leading-[1.45] text-muted-foreground">{skill.userFacingDescription}</p>
+            </div>
           </div>
           <div>
-            <Button size="xs" variant="outline" icon={Plus} label="Add skill" ... />
+            <Button size="sm" variant="outline" icon={Plus} label="Add skill" ... />
...
-    <div className="mt-6 flex flex-col gap-3 pb-6">
-      <h4 className="heading-sm flex items-center gap-1.5 text-foreground">Suggested skills <Stars02 className="h-4 w-4" /></h4>
-      <div className="flex gap-2 overflow-x-auto">
-        {skills.map((skill) => <div key={skill.sId} className="max-w-80 flex-shrink-0"><SuggestedSkillCard ... /></div>)}
+    <div className="flex flex-col gap-3 pb-2">
+      <h4 className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Suggested skills <Stars02 className="h-3.5 w-3.5" /></h4>
+      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
+        {skills.map((skill) => <SuggestedSkillCard key={skill.sId} ... />)}
```
- **Code:** Switches suggested cards from horizontal-scroll `max-w-80` muted tiles to a 3-column `20px`-gap grid of bordered `p-5` (`20px`) `rounded-2xl` secondary cards with stacked icon, bold title, `13.5px` description, and `size="sm"` `Add skill` button beneath an uppercase `11.5px` section label.
- **Logic:** Matches deck `.sug-row` / `.sug` (`gap: 20px; padding: 20px; border-radius: 16px; p: 13.5px`).
- **Technical:** Dismiss (`XClose` → `ArchiveSkillDialog`), card click (`onMoreInfoClick`), and `Add skill` (`updateSkillEditors` + route push) remain functionally identical.

#### 23. `front/components/skills/SkillsTable.tsx`
```diff
-        <div className="flex flex-row items-center gap-2 py-3">
-          <div><SkillAvatar /></div>
+        <div className="flex flex-row items-center gap-4 py-2">
+          <div className="shrink-0"><SkillAvatar /></div>
           <div className="flex min-w-0 grow flex-col">
-            <div className="heading-sm overflow-hidden truncate text-foreground">{info.getValue()}</div>
-            <div className="overflow-hidden truncate text-sm text-muted-foreground">{info.row.original.description}</div>
+            <div className="truncate text-[15px] font-semibold leading-[1.3] text-foreground">{info.getValue()}</div>
+            <div className="mt-0.5 truncate text-[13.5px] leading-[1.35] text-muted-foreground">{info.row.original.description}</div>
...
-    <div className="flex h-12 w-full items-center justify-center">
+    <div className="flex h-[68px] w-full items-center justify-center">
...
-    className: "w-14",
+    className: "w-14 px-2",
```
- **Code:** Aligns name cell typography/spacing with `AssistantsTable` (`15px` + `13.5px`, `16px` gap), updates `usedByColumn` height from `h-12` to `h-[68px]`, and sets `w-14 px-2` on `menuColumn`.
- **Logic:** Matches the `68px` row density and prevents action-button truncation.
- **Technical:** Zero change to sorting, pagination, batch selection, or row menu actions.

---

### F. Spaces Surface (`front/components/spaces/`)

#### 24. `front/components/spaces/SpaceLayout.tsx`
```diff
-        <div className="flex w-full flex-col mb-4">
+        <div className="flex w-full flex-col">
```
- **Code:** Drops redundant `mb-4` margin now that `AppContentLayout` applies `pb-[72px]` for `contentWidth="wide"`.
- **Logic:** Consistent bottom breathing room across all wide builder pages.
- **Technical:** Pure spacing cleanup; sidebar, modals, and non-member warning chip unchanged.

#### 25. `front/components/spaces/SpacePageHeaders.tsx` (initial + PR review Gap 2 fix `2700f7e6c3`)
```diff
+function getSpaceSubtitle(space: SpaceType): string { ... }
...
+  const isRootSpace = !category && space.kind !== "system";
+  const SpaceIcon = getSpaceIcon(space);
...
-    <div className="flex w-full flex-col gap-5">
-      <div className="flex h-9 w-full items-center justify-between gap-2">
-        <SpaceBreadCrumbs ... />
-        <div>
+    <div className="flex w-full flex-col gap-3">
+      <div className="flex min-h-10 w-full flex-wrap items-start justify-between gap-4">
+        {isRootSpace ? (
+          <div className="flex min-w-0 items-center gap-3.5">
+            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-highlight-50 text-highlight-600 dark:bg-muted-background dark:text-highlight-400">
+              <Icon visual={SpaceIcon} size="md" />
+            </span>
+            <div className="min-w-0">
+              <h1 className="heading-2xl truncate text-foreground">{getSpaceName(space)}</h1>
+              <p className="mt-1 text-[15px] leading-[1.45] text-muted-foreground">{getSpaceSubtitle(space)}</p>
+            </div>
+          </div>
+        ) : (
+          <div className="flex min-h-9 items-center"><SpaceBreadCrumbs ... /></div>
+        )}
+        <Page.HeaderActions>
           <div id={ACTION_BUTTONS_CONTAINER_ID} className="flex gap-2" />
           <div id={TRIGGER_BUTTONS_CONTAINER_ID} className="flex gap-2" />
-        </div>
+        </Page.HeaderActions>
       </div>
       {description && (
-        <div className="text-sm text-muted-foreground">{description}</div>
+        <div className="text-[15px] leading-[1.45] text-muted-foreground">{description}</div>
       )}
     </div>
```
- **Code:** Renders a full deck-style page head (40px rounded badge + `heading-2xl` title + `15px` access subtitle) at the root of regular/global spaces, preserves `SpaceBreadCrumbs` on nested category/system views, upgrades system descriptions to `15px`, and wraps the action-button portal targets inside Sparkle's single-source `<Page.HeaderActions>` (PR review Gap 2).
- **Logic:** Replaces the old cramped 14px breadcrumb-only root title with the deck's `.page-head` while keeping `#space-action-buttons-container` and `#space-trigger-buttons-container` portals intact.
- **Technical:** Zero change to `useActionButtonsPortal` DOM IDs or system-space description links.

#### 26. `front/components/spaces/SpaceSearchLayout.tsx`
```diff
-      <SearchInput ... />
-      <div ...>{showSearch ? <SearchLocation ... /> : <SpacePageHeader ... />}</div>
+      <div ...>{showSearch ? <SearchLocation ... /> : <SpacePageHeader ... />}</div>
+      <Page.Toolbar>
+        <SearchInput className="w-full max-w-[360px]" ... />
+      </Page.Toolbar>
```
*(Applied identically to both `BackendSearch` and `FrontendSearch`.)*
- **Code:** Reorders `SpacePageHeader` above `SearchInput` and wraps `SearchInput` (`max-w-[360px]`) inside `<Page.Toolbar>` (`36px / r10`).
- **Logic:** Matches deck page-head → toolbar reading order across Spaces instead of placing a search bar above the page title.
- **Technical:** Preserves `SpaceSearchContext`, debounced search, URL query sync, `SearchResultsTable`, and document/delete modals unchanged.

#### 27. `front/components/spaces/SpaceCategoriesList.tsx`
```diff
-          {info.row.original.name}
+          <span className="text-[15px] font-semibold text-foreground">{info.row.original.name}</span>
...
-          <Button label="Add data" icon={Plus} />
+          <Button variant="highlight" label="Add data" icon={Plus} isSelect />
...
-            "flex h-36 w-full items-center justify-center gap-2 rounded-xl",
+            "flex h-36 w-full items-center justify-center gap-2 rounded-2xl",
```
- **Code:** Elevates category names to `15px` semibold, styles the primary `+ Add data` CTA as `variant="highlight"` with chevron (`isSelect`), and updates the empty-state container radius to `r16`.
- **Logic:** Aligns the space root screen with the deck's primary CTA and card/table visual language.
- **Technical:** Dropdown items, permission disabled flags, and portal placement unchanged.

#### 28. `front/components/spaces/SpaceSourceCard.tsx` (new file, PR review Gap 3 `0a083dec0a`)
- **Code:** Dedicated `SpaceSourceCard` component (`interface SpaceSourceCardProps`, per `REACT1`) rendering a `rounded-2xl border border-border-dark bg-panel-background p-5` card (`20px` padding, `r16`, `14px` gap) with a `40px` `rounded-xl` (`r12`) logo box, source label, managed-by avatar with tooltip, 2-line description, `syncStatus` slot, and `usedBy` slot wrapped in `onClick={(e) => e.stopPropagation()}`. Guards outer `onKeyDown` with `if (e.target !== e.currentTarget) { return; }`.
- **Logic:** Encapsulates the deck's `.src` card design cleanly and guarantees keyboard activation (`Enter`/`Space`) on nested interactive controls (`UsedByButton`) never triggers card navigation (PR review Gap 3, red-first tested in `PageChrome.test.tsx`).
- **Technical:** Isolated pure presentational component; reusable without coupling to `SpaceResourcesList`'s SWR hooks.

#### 29. `front/components/spaces/SpaceResourcesList.tsx` (initial + PR review Gap 3 refactor `0a083dec0a`)
```diff
+        <span className="text-[15px] font-semibold text-foreground">{info.getValue()}</span>
...
+  const sortedCardRows = useMemo(
+    () => [...rows].sort((a, b) => a.label.localeCompare(b.label)),
+    [rows]
+  );
...
+  const showSourceCards = isManagedCategory && !isSystemSpace;
...
+      {rows.length > 0 && showSourceCards && (
+        <div className="dd-privacy-mask grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
+          {sortedCardRows.map((row) => <SpaceSourceCard ... />)}
+        </div>
+      )}
+      {rows.length > 0 && !showSourceCards && (
+        <DataTable<RowData> ... />
+      )}
```
- **Code:** Renders the 3-column `20px`-gap `SpaceSourceCard` grid when viewing Connected Data in a non-system space (`isManagedCategory && !isSystemSpace`), while Folders, Websites, and System Admin Connections continue using the card-framed `DataTable` with `15px` semibold names and `rounded-2xl` empty states. `sortedCardRows` `useMemo` is declared unconditionally above the loading early return (Rules of Hooks).
- **Logic:** Delivers the deck's source cards (`20px` padding, `40px` logo `r12`, `20px` gap) on Connected Data and the card-framed folder table on Folders without breaking the app's two-level category routing or dropping `UsedByButton`, managed-by avatar, or `ConnectorSyncingChip`.
- **Technical:** Uses `sortedCardRows` sorted alphabetically by `label` (matching the default `sorting: [{ id: "name", desc: false }]`). Note: sorting-header clicks are unavailable on the card view (tracked in Cons).

#### 30. `front/components/spaces/SpaceActionsList.tsx`
```diff
-            <div className="flex flex-row items-center gap-2 py-3">
-              <div>{info.row.original.avatar}</div>
-              <div className="flex-grow truncate">{info.getValue()}</div>
+            <div className="flex flex-row items-center gap-4 py-2">
+              <div className="shrink-0">{info.row.original.avatar}</div>
+              <div className="flex-grow truncate text-[15px] font-semibold text-foreground">{info.getValue()}</div>
...
-          className: "w-12",
+          className: "w-14 px-2",
...
-        <div className="flex h-36 w-full items-center justify-center gap-2 rounded-lg bg-muted-background">
+        <div className="flex h-36 w-full items-center justify-center gap-2 rounded-2xl bg-muted-background">
```
- **Code:** Matches deck name-cell styling (`16px` gap, `15px` semibold), prevents `...` button clip (`w-14 px-2`), and updates empty state to `rounded-2xl`.
- **Logic:** Visual consistency across all Space category tables.
- **Technical:** Preserves builder/admin gating (`SpaceManagedActionsViewsModel` vs `RequestActionsModal`) and filtering.

---

## Architecture Impact

All changes sit strictly inside the presentation layer (`@uday-tt/sparkle` primitives + `front/components/` view layer). No API routes, database models, SWR hooks, auth/permission predicates, or routing structures were altered.

### Before vs After — Shared Chrome & Spaces Structure

```mermaid
flowchart LR
  subgraph Before ["Before (Stage 3)"]
    ACL1[AppContentLayout wide<br/>pt-8 px-8 no max-w] --> MAP1[ManageAgentsPage<br/>h3 + icon, 32px toolbar, 44px tabs]
    ACL1 --> MSP1[ManageSkillsPage<br/>h3 + icon, 32px toolbar, h-scroll cards]
    ACL1 --> SL1[SpaceSearchLayout<br/>SearchInput ABOVE breadcrumb header]
    SL1 --> SRL1[SpaceResourcesList<br/>48px borderless DataTable]
    DT1[Sparkle DataTable<br/>33px cap th, 48px td, no frame] --> MAP1 & MSP1 & SRL1
    SH1[AgentDetailsSheet<br/>768px xl, centered header, scrolling tabs]
  end

  subgraph After ["After (Stage 4a)"]
    TKN[theme.css --container-page 1120px] --> ACL2[AppContentLayout wide<br/>@container pt-11 max-w-page 40/64px pb-72px]
    PG[Sparkle Page.Header / HeaderActions / Toolbar<br/>15px sub, 36px/r10 via data-attrs] --> MAP2[ManageAgentsPage] & MSP2[ManageSkillsPage] & SPH2[SpacePageHeaders] & SSL2[SpaceSearchLayout<br/>Header ABOVE Toolbar]
    DT2[Sparkle DataTable<br/>r16 card, 42px/11.5px CAPS th, 68px td] --> MAP2 & MSP2 & SSL2
    SSL2 --> SSC[SpaceSourceCard<br/>20px pad, 40px r12 logo, 20px grid]
    SH2[Sparkle Sheet size=detail 520px<br/>pinned 42px Tabs, 24/24/0 head, 20/24/32 body] --> ADS2[AgentDetailsSheet] & SDS2[SkillDetailsSheet]
  end
```

### Consumers Affected Beyond Stage 4a Pages
- **`DataTable` / `ScrollableDataTable` consumers** (e.g., `MembersList`, `InvitationsList`, `AdminTriggersList`, `PodMembersTable`, `SpaceDataSourceViewContentList`): automatically inherit the `rounded-2xl` card frame, `42px` uppercase headers, and `68px` row height (`COLUMN_HEIGHT = 68`).
- **`Tabs` consumers**: automatically inherit `42px` height and flush `2px` `bg-highlight` underline.
- **`SearchInput` consumers** (including sidebar filter): magnifying glass moves from right to left.
- **`PodsListPage`** (the only non-4a `contentWidth="wide"` caller): inherits `max-w-page` (`1120px`) and `44/40..64/72` gutters cleanly.

---

## Pros and Cons

| Pros | Cons / Trade-offs |
|---|---|
| **Single-source Sparkle chrome (`Page.tsx`, `DataTable.tsx`, `Tabs.tsx`, `Sheet.tsx`)**: All builder lists (and upcoming Stage 5 admin/people pages) share exact deck dimensions (`1120px`, `36px/r10`, `42px`, `68px`, `520px`) from one source. | **Global blast radius on `DataTable`, `Tabs`, `SearchInput`**: Non-4a tables (e.g., Admin Members/Usage/Poke) also grow from `48px` to `68px` rows and gain the `r16` card border — desirable for Stage 5 convergence, but wider than builder-only changes. |
| **Non-invasive `36px/r10` toolbar promotion (`data-input-field`, `data-button-size='sm'`)**: Avoids churning `BUTTON_SIZES`/`INPUT_SIZES` union types across the monorepo and preserves `32px` compact buttons in sidebars/sheets/dialogs and `24px` clear buttons inside `SearchInput`. | **Attribute-selector coupling within Sparkle**: Relies on Tailwind descendant arbitrary selectors (`[&_[data-button-size='sm']]:h-9`) inside `Page.tsx`; if a new custom button bypasses Sparkle `Button`, it won't automatically lift to `36px`. |
| **Rebalanced `AssistantsTable` widths**: Triples the Name column width at 1440px even with the sidebar panel open while keeping all 8 columns intact. | **Long agent names still ellipsize slightly when panel is open** (`@IREPS_Ten…`, `@pricing-ana…`), because 8 columns share `980px`. Resolving that fully depends on the owner's call on the open panel-default PR question. |
| **Deck source cards (`SpaceSourceCard`) on Connected Data**: Matches the deck's `20px` pad / `40px` r12 logo / `20px` grid gap while preserving `UsedByButton`, managed-by avatar, and `ConnectorSyncingChip`. | **Loses column-header click sorting on Space Connected Data**: The card grid sorts alphabetically by source name (`label.localeCompare`) rather than exposing clickable `Used by` / `Last sync` sort headers. |
| **Pinned `TabsList` in `AgentDetailsSheet`**: Keeps all 5 tabs visible while scrolling long instructions/knowledge/memories. | **Slightly less vertical scroll viewport inside the sheet** (~42px pinned for tabs), a standard trade-off matching the deck. |

---

## Risks & Follow-ups

1. **Open Owner Decision (raised on PR #520, not decided here):** Whether `Agents` and `Skills` should default to navigation panel closed (`{ panel: false }` per the deck) or stay open (Stage 2's `isHomeConversationRoute` predicate). Side-by-side evidence is linked directly in PR #520.
2. **Sparkle build + dual-rsync workflow:** Any follow-up edits to Sparkle classes in this worktree must rebuild Sparkle and rsync both `dist/` and `src/` to `/home/dust/dust/sparkle/` for Tailwind `@source` compilation.
3. **Spaces root vs category UX:** Kept the app's two-level Space → Category drill-down (documented under Deliberate Divergences on PR #520). If the owner ever wants Connected Data cards + Folders table combined on the root Space screen, that is a separate functional redesign (new multi-query composition), not a restyle.
4. **Stage 4b (next, after 4a review + merge):** Branch `ws-4/ui-builder-editor` from merged `main` for `AgentBuilderLayout` and its editor panels (extending `mock.js` first with `/api/templates` and full editor endpoints).
5. **Deploy (only after owner approval + merge):** SPA-only Hostinger flat-tarball deploy (`front-spa` `npm run build:app` with root `.env` first + `.github/configs/us-central1/.env.prossima` second, verified by served `assets/main-<hash>.js` fingerprint). No API roll needed.

---

## Verification Evidence

### 1. Computed-Style Probe (`measure-post.mjs` on Playwright @ `1440×900`, `:3097`)
- **Zero 404 misses, zero console errors, zero page errors** (`misses: []`, `errors: []`).
- **Page gutters:** `max-w: 1120px`, top `44px`, bottom `72px`, horizontal `64px` (panel closed) / `40px` (panel open).
- **`Page.Header`:** `24px` title (`h: 30px`), `15px` subtitle (`h: 22px`).
- **`Page.Toolbar` & Header actions:** `SearchInput` `36px / r10`, `Batch edit` `36px / r10`, `+ Create` `36px / r10`.
- **`Tabs`:** `42px` height, `14px` font, `0 12px` padding.
- **`DataTable`:** `r16` (`16px`) outer card, all 9 `th`s `42px / 11.5px / uppercase` (including tooltip-backed `TAGS`, `USAGE`, `FEEDBACK`), `td` `68px` (`69px` w/ 1px border) / `14px` / `0 16px` (`20px` first-child).
- **`AgentDetailsSheet`:** `520px` wide, head `24px 24px 0px`, body `20px 24px 32px`, title `19px`, tabs `42px`, instructions box `16px` pad / `14px` font / `12px` radius, metadata `<dl>` `110px 349px`.
- **`SpaceResourcesList` (`categories/managed`):** 4 source cards, grid `gap: 20px`, card `pad: 20px` / `r16` / `gap: 14px`, logo `40×40` / `r12`. Folders table: `th 42px`, `td 68px`.

### 2. Unit & Guard Tests (`vitest`, `front_test_shard_4a`)
- **Red-first (before Gap 3 & Gap 4 fixes):** `2 failed | 2 passed (4)` — `SpaceSourceCard` nested `{Enter}` swallowed (`onNestedClick` 0 calls); `DataTable.Head` with plain string + tooltip rendered empty `<th />`.
- **Final (after all fixes):** **35/35 passed** (`3/3` test files, `30.60s`):
  - `front/lib/design_tokens/tokens_contrast.test.ts`: **28/28 passed**
  - `front/components/navigation/PanelSearchRow.test.tsx`: **2/2 passed**
  - `front/components/sparkle/PageChrome.test.tsx`: **5/5 passed**

### 3. Functional Equivalence Matrix (`fn-matrix.mjs` on Playwright, `:3097` dev vs `:3098` baseline)
- **`[dev]`:** **27/27 passed** (Agents tabs/search/toolbar/5 row-menu actions/Archive dialog/More info → `AgentDetailsSheet` with all 5 tabs; Skills tabs/Suggested cards/Create dropdown/`SkillDetailsSheet`; Spaces root/Space settings/Add data/Connected Data source cards + `UsedByButton` click isolation/Folders/Tools).
- **`[base]`:** **26/26 passed** (identical functional surface).
- **Errors:** `dev=0, base=0` page errors; `dev=[], base=[]` console errors on route loads (3 pre-existing `validateDOMNesting` warnings inside Archive/Space-settings modals verified identical on both dev and baseline).

### 4. Build, Lint, Typecheck & CI (PR #520 tip `16dcae7307`)
- `npm run build -w sparkle`: **exit 0** (both `dist/` and `src/` rsynced to `/home/dust/dust/sparkle/`).
- `biome check` (local + lefthook + CI `format-check`): **0 errors** across all 30 files.
- Local `tsgo` note: 0 errors in all 30 changed files (`front` and `front-spa` ran cleanly at 03:26 before an unrelated root-checkout `@anthropic-ai/sdk` 0.110.0 vs 0.131.0 symlink skew surfaced on 3 untouched `front/lib/model_constructors/` files). Clean CI verified all workspaces independently.
- **GitHub Actions CI (`gh pr checks 520` on `16dcae7307`):** **12/12 passing** — `tsgo` (×5), `build`, `format-check`, `react-doctor` (`React Doctor` 84/100 · 0 errors · 0 warnings), `danger-front`, `danger-connectors`, `audit`.
- **Not run:** Full sharded `front` / `front-api` DB test matrix (CI-label gated `ci:full`, skipped on non-labeled PRs per repo config; covered by main backstop on merge).

---

## Continued — 2026-12-01 (Owner decision: panel default closed on Agents & Skills)

- **Range extension:** `16dcae7307..64f6121d31` (1 commit: `64f6121d31`, 3 files changed, `+63 / -5`).
- **Cumulative PR #520 fingerprint:** `2bf4f141f0..64f6121d31` — **33 files changed, +908 / -374**.
- **Owner instruction:** Proceed with the recommended default for the open decision — collapse the desktop navigation panel by default on `/builder/agents` and `/builder/skills` (matching the deck's `{ panel: false }`) while keeping it open on Spaces, Pods, conversations, and Admin routes, with explicit rail/shortcut toggles still persisting across navigation.

### Walkthrough (commit `64f6121d31`)

#### 31. `front/components/navigation/config.ts`
```diff
+export function isPanelCollapsedByDefaultRoute(currentRoute: string): boolean {
+  return (
+    isHomeConversationRoute(currentRoute) ||
+    matchesRoutePattern(currentRoute, [
+      "/w/[wId]/builder/agents",
+      "/w/[wId]/builder/skills",
+    ])
+  );
+}
```
- **Code:** Exports `isPanelCollapsedByDefaultRoute`, composing `isHomeConversationRoute` with exact pattern matches for `/w/[wId]/builder/agents` and `/w/[wId]/builder/skills` (handles both concrete SPA paths and Next.js bracketed patterns).
- **Logic:** Keeps `isHomeConversationRoute` pure to its semantic name while giving `DesktopNavigationContext` a single predicate expressing which routes collapse the panel by default.
- **Technical:** Exact `matchesRoutePattern` prevents over-matching subroutes or suffix typos (e.g., `/builder/agentsXYZ`).

#### 32. `front/components/navigation/DesktopNavigationContext.tsx`
```diff
-import { isHomeConversationRoute } from "@app/components/navigation/config";
+import { isPanelCollapsedByDefaultRoute } from "@app/components/navigation/config";
...
-  const routeDefaultOpen = isHomeConversationRoute(router.pathname ?? "")
+  const routeDefaultOpen = isPanelCollapsedByDefaultRoute(router.pathname ?? "")
     ? false
     : defaultOpen;
```
- **Code:** Switches `routeDefaultOpen` from `isHomeConversationRoute` to `isPanelCollapsedByDefaultRoute`.
- **Logic:** Collapses the desktop navigation panel by default on Agents and Skills (freeing 276px so `AppContentLayout` engages `1120px / 64px` gutters and full table breathing room), while keeping `hasUserToggledRef` semantics unchanged so manual rail/`⌘⇧B` toggles still stick across routes.
- **Technical:** Zero change to `NoOpDesktopNavigationProvider`, `setIsNavigationBarOpen`, or `toggleNavigationBar`.

#### 33. `front/components/navigation/config.test.ts`
```diff
+describe("isPanelCollapsedByDefaultRoute", () => {
+  it("collapses panel by default on home, agents list, and skills list (concrete and pattern forms)", () => { ... });
+  it("keeps panel open on conversations, pods, spaces, admin, and non-list subroutes", () => { ... });
+});
```
- **Code:** Adds 2 test cases (13 assertions) pinning both concrete and pattern forms for home/agents/skills (`true`) and conversations/pods/spaces/admin/suffixes (`false`).
- **Logic:** Guards against future route-predicate regressions while keeping all existing `isHomeConversationRoute` assertions intact.
- **Technical:** Runs in `196ms` as part of `config.test.ts`.

### Verification (`64f6121d31`)
- **Unit tests (`vitest`):** **55/55 passed** across 5 files (`config.test.ts` 18/18, `NavigationRail.test.tsx` 2/2, `PanelSearchRow.test.tsx` 2/2, `PageChrome.test.tsx` 5/5, `tokens_contrast.test.ts` 28/28).
- **Live Playwright verification (`:3097` @ `1440×900`):** `wAgents: 0` (`max-w-page` = `1120px`, `pad: 0px 64px 72px`), `wSkills: 0`, `wSpaces: 276`, client nav Spaces→Agents collapses to `0`, explicit rail toggle opens to `276` and persists across Agents→Skills (`276`).
- **PR #520 updated:** Description updated via REST PATCH and decision comment posted (`issuecomment-7319017232`).
- **GitHub Actions CI (`gh pr checks 520` on `64f6121d31`):** **11/11 passing** (`tsgo` ×5, `format-check`, `react-doctor`, `React Doctor` 84/100 · 0 errors · 0 warnings, `danger-front`, `danger-connectors`, `audit`).

