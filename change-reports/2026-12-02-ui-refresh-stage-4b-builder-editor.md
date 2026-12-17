# Change Report — UI Refresh Stage 4b: Agent Editor Chrome & Typography

- **Task:** Stage 4b of the staged Uday UI redesign — chrome and typography restyle of the Agent Editor (`AgentBuilderLayout`, panels, top bar, form gutters, section heads, instruction editor, capability/space chips, trigger & setting rows, field labels, preview tabs) with zero functional regressions.
- **Date:** 2026-12-02
- **Branch:** `ws-4/ui-builder-editor` (worktree `/home/dust/dust-redesign`, branched off merged Stage 4a `main` `d3db929b7a`)
- **PR:** https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/521
- **Range:** `d3db929b7a..746e4ec945` (4 commits: `5221e55545`, `dcfaa7fc35`, `f9e62c1b1b`, `746e4ec945`)
- **Diff fingerprint:** **21 files changed**, **+700 / -231** lines (3 new files: `AgentBuilderTopBar.tsx`, `AgentBuilderTopBar.test.tsx`, `TriggerCard.test.tsx`; 18 modified files across `front/` and `sparkle/`).
- **Visual evidence branch:** `research/ui-refresh-evidence@851fb5a99f` under `.scratch/ui-refresh/06-builder-editor/` (light/dark screenshots, 3 side-by-side composites vs deck, `fn-matrix-4b.log`, `measure-post-4b.mjs`).

---

## What was asked / what was done

### What was asked
After merging Stage 4a (#520), branch `ws-4/ui-builder-editor` from `main` and restyle the **Agent Editor** against the approved design deck (`.scratch/uday-design/proposal/app.css` `.ed-*` block, `screens-a.js` `S.editor`, `shots/final/editor-{light,dark}.png`):
- **4b gate first:** extend `mock.js` so `/builder/agents/:aId` renders the full editor (left panel, preview/sidekick, save bar) and `/builder/agents/create` renders the template picker with zero error states.
- **Deck targets:** `56px` top bar (breadcrumb, unsaved indicator, Cancel / Save), form gutters `32/40`, section heads `15px + 13.5px`, instruction editor `min-height: 200 / 14.5px / 1.7 / r12`, capability chips `34px / 14px / r9`, setting rows `68px`, field labels `13.5px`, preview tabs `46px`.
- **Hard constraint:** Chrome and typography only — panel structure, contexts, preview + sidekick behaviour, save/unsaved/discard flow, template flow, and validation stay untouched. Do not merge or deploy without owner approval.

### What was done
- Extended `/home/dust/dust/.scratch/home-redesign/mock.js` (untracked preview harness) with TypeScript-derived fixtures for `/api/templates`, `/api/w/:wId/models` (with `regionalAvailability` + `supportedReasoningEfforts`), `/builder/assistants/:aId/actions` (with `udayProject: null` + `_jsonSchemaString: null`), `/mcp/views`, `/history`, `/suggestions`, `/slack/channels_linked_with_agent`, `/sidekick/prompt/*`, `/mcp/register`, `/assistant/conversations` (with `contentFragments: []` + sub-routes), `/members/lookup`, and `PATCH` handlers for agent + batch trigger saves.
- Restyled the Agent Editor across 21 files: added full-width `56px` `AgentBuilderTopBar` above `ResizablePanelGroup`, restyled form gutters (`32/40/96`) + agent identity head, `15px/13.5px` section containers, `200px / 14.5px / 1.7 / r12` TipTap instruction editor, `34px / 14px / r9` capability and space chips, `68px` trigger and setting rows, `13.5px` field labels, and `46px` preview/sidekick/insights tabs on `bg-sidebar-background`.
- Verified **34/34** Playwright functional checks (dev vs baseline, 0 page errors, 0 new console errors), **37/37** unit/guard tests, ran two-axis `/pr-review` to an empty ledger (3/3 gaps fixed with red-first tests), and verified **11/11** green GitHub Actions CI checks (`React Doctor 91/100 · 0 errors · 0 warnings`).

---

## Walkthrough (all 21 files, hunk by hunk)

### A. Sparkle Prompt Surface (`sparkle/src/`)

#### 1. `sparkle/src/components/ContainerWithTopBar.tsx`
```diff
-        "rounded-xl border bg-muted-background transition-all duration-200",
-        "border-border",
+        "rounded-xl border bg-muted-background dark:bg-background transition-all duration-200",
+        "border-border-dark",
```
- **Code:** Updates the bordered container used by `AgentBuilderInstructionsEditor` to `border-border-dark` and `dark:bg-background` while preserving `rounded-xl` (`12px`), focus ring, and sticky topBar.
- **Logic:** Matches deck `.prompt` (`border: 1px solid var(--ud-border-dark); background: var(--ud-muted-background)` in light and `var(--ud-background)` in dark).
- **Technical:** `ContainerWithTopBar` is consumed exclusively by `AgentBuilderInstructionsEditor.tsx`; Sparkle `dist/` and `src/` rebuilt and synced to `/home/dust/dust/sparkle/`.

---

### B. Editor Top Bar, Layout & Panels (`front/components/agent_builder/`)

#### 2. `front/components/agent_builder/AgentBuilderTopBar.tsx` (new file)
- **Code:** 96-line presentational component (`interface AgentBuilderTopBarProps`, `REACT1`) rendering a full-width `h-14` (`56px`) `pl-[22px] pr-5` `<header data-editor-topbar="">` with `border-b border-separator bg-panel-background`. Uses `useWatch` on `agentSettings.name` and `agentSettings.scope` to display `UdayLogoSquare` + `PRODUCT_NAME` + `Agents` back button (`onCancel`) + `ChevronRight` + live agent name + `SCOPE_INFO[scope]` `Chip`. Right side displays `{isDirty && <span data-unsaved-indicator="">Unsaved changes</span>}`, ghost `Cancel` button (`onCancel`), and highlight `Save` button (`saveButtonProps`).
- **Logic:** Delivers the exact deck `.ed-top` bar (`56px`, breadcrumb, unsaved indicator, Cancel / Save) wired directly to existing React Hook Form `formState.isDirty`, `handleCancel`, and `handleSaveWithValidation` without introducing any new state or discard flow.
- **Technical:** `useWatch` scopes name/scope re-renders to the top bar instead of re-rendering `AgentBuilderContent` on every keystroke.

#### 3. `front/components/agent_builder/AgentBuilderTopBar.test.tsx` (new file)
- **Code:** 99-line Vitest + React Testing Library test suite using a real `FormProvider`/`useForm` harness verifying breadcrumb rendering, status chip (`Published` vs `Not published`), `Cancel` and `Save` callbacks, and `Unsaved changes` visibility toggling with `isDirty`.
- **Logic:** Locks down the new top bar's interactive and dirty-state contracts.
- **Technical:** Pure JSDOM unit test (`304ms`).

#### 4. `front/components/agent_builder/AgentBuilderLayout.tsx`
```diff
 interface AgentBuilderLayoutProps {
+  topBar?: React.ReactNode;
   leftPanel: React.ReactNode;
   rightPanel: React.ReactNode;
 }
...
-    <div className="flex h-dvh flex-row">
+    <div className="flex h-dvh flex-col bg-panel-background text-foreground">
+      {topBar}
       <div className={cn("relative flex min-h-0 w-full flex-1 flex-col overflow-hidden", "bg-panel-background text-foreground")}>
...
-                    <div className="h-full w-full overflow-y-auto">
+                    <div className="h-full w-full overflow-y-auto bg-panel-background">
                       {leftPanel}
                     </div>
...
-                    <div className="h-full w-full overflow-y-auto">
+                    <div className="h-full w-full overflow-y-auto border-l border-separator bg-sidebar-background">
                       {rightPanel}
                     </div>
```
- **Code:** Adds optional `topBar` rendered above the flex-1 body, adds `min-h-0` along the flex chain so inner panels scroll cleanly within `h-dvh`, sets the left panel to `bg-panel-background`, and sets the right panel to `border-l border-separator bg-sidebar-background`.
- **Logic:** Matches deck `.editor` (`flex-direction: column` → `.ed-top` → `.ed-body`) while preserving `ResizablePanelGroup`, `PreviewPanelContext`, collapse/expand behavior, and mobile single-panel rendering untouched.
- **Technical:** Optional `topBar` prop keeps `AgentBuilderLayout` backwards-compatible if called without one.

#### 5. `front/components/agent_builder/AgentBuilder.tsx`
```diff
+import { AgentBuilderTopBar } from "@app/components/agent_builder/AgentBuilderTopBar";
...
             saveLabel={saveLabel}
             handleSave={handleSave}
+            isDirty={isDirty}
             isSaveDisabled={isSaveDisabled}
...
       <AgentBuilderLayout
+        topBar={
+          <AgentBuilderTopBar
+            fallbackTitle={title}
+            isDirty={isDirty}
+            onCancel={handleCancel}
+            saveButtonProps={{
+              size: "sm",
+              label: saveLabel,
+              variant: "highlight",
+              onClick: handleSaveWithValidation,
+              disabled: isSaveDisabled,
+            }}
+          />
+        }
         leftPanel={
           <AgentBuilderLeftPanel
             title={title}
```
- **Code:** Threads existing `isDirty` (already destructured from `form.formState`) into `AgentBuilderContent` and renders `<AgentBuilderTopBar>` in `AgentBuilderLayout`'s `topBar` slot with the unchanged `handleCancel` and `saveButtonProps`.
- **Logic:** Moves Cancel/Save to the deck's full-width top bar without touching `handleSubmit`, `handleSaveWithValidation`, `useNavigationLock`, or any context provider.
- **Technical:** Zero change to form lifecycle, validation, pending agent creation, or `AgentCreatedDialog`.

#### 6. `front/components/agent_builder/AgentBuilderLeftPanel.tsx`
```diff
-      <BarHeader title={title} rightActions={<Button icon={XClose} ... />} />
       <ScrollArea className="flex-1">
-        <div className="mx-auto space-y-10 p-8 2xl:max-w-5xl">
+        <div data-editor-form="" className="mx-auto max-w-[760px] px-5 pb-24 pt-8 sm:px-10">
+          <div className="flex items-center gap-3">
+            <Avatar name={displayName} visual={watchedPictureUrl} size="md" className="h-11 w-11 shrink-0" />
+            <div className="min-w-0">
+              <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.01em] text-foreground notranslate">{displayName}</h1>
+              <p className="mt-0.5 text-[13px] text-muted-foreground">{scopeSubtitle}</p>
+            </div>
+          </div>
+          <div className="mt-8 space-y-8">
             {/* editorGateMessage, Instructions, Spaces, Capabilities, Triggers, Settings */}
+          </div>
         </div>
       </ScrollArea>
-      <BarFooter leftActions={Cancel} rightActions={Save} />
```
- **Code:** Removes the now-redundant left-panel `BarHeader` and bottom `BarFooter`, applies deck `.ed-form` gutters (`pt-8 px-10 pb-24`, `max-w-[760px]`), and renders the agent identity header (`44px` avatar, `22px` title, workspace visibility line) fed via `useWatch`.
- **Logic:** Matches deck `.ed-form` (`padding: 32px 40px 96px`, `h1: 22px`) and clears the bottom viewport of redundant action chrome now that Cancel/Save sit in the top bar.
- **Technical:** Responsive horizontal padding (`px-5 sm:px-10`) keeps mobile viewports comfortable while desktop hits exact `32px 40px 96px`.

#### 7. `front/components/agent_builder/AgentBuilderRightPanel.tsx` (initial + PR review Gap 2 fix `f9e62c1b1b`)
```diff
-    <div className="flex h-14 items-end">
+    <div className="flex h-[46px] flex-none items-center border-b border-separator px-4">
       {isPreviewPanelOpen ? (
-        <div className="flex w-full items-center">
-          <ScrollArea ...><Tabs ...><TabsList><Button icon={LayoutRight} ... /> ...</TabsList></Tabs></ScrollArea>
+        <div className="flex h-full w-full items-center gap-2">
+          <ScrollArea aria-orientation="horizontal" className="min-w-0 flex-1">
+            <Tabs value={selectedTab} className="w-full">
+              <TabsList border={false} className="h-[46px] [&_[role='tab']]:h-[46px]">
+                {/* Sidekick, Preview, Insights triggers */}
+              </TabsList>
+            </Tabs>
+          </ScrollArea>
+          <Button icon={LayoutRight} size="sm" variant="ghost-secondary" aria-label="Hide preview" tooltip="Hide preview" onClick={onTogglePanel} />
         </div>
       ) : (
-        <div className="flex h-full w-full items-end justify-center pb-3.5">
-          <Button icon={LayoutRight} ... tooltip="Open preview" ... />
+        <div className="flex h-full w-full items-center justify-center">
+          <Button icon={LayoutRight} size="sm" variant="ghost-secondary" aria-label="Open preview" tooltip="Open preview" onClick={onTogglePanel} />
         </div>
       )}
     </div>
...
-    <div className="flex h-full flex-col">
-      <div className="mx-4"><PanelHeader ... /></div>
+    <div className="flex h-full flex-col bg-sidebar-background">
+      <PanelHeader ... />
```
- **Code:** Sets panel surface to `bg-sidebar-background`, sizes the full-bleed tab header to `h-[46px]` with `border-b border-separator`, overrides tab triggers inside it to `h-[46px]`, moves `LayoutRight` to the right edge of the tab bar (outside `TabsList`), and adds explicit `aria-label` on both Hide/Open toggle buttons (PR review Gap 2).
- **Logic:** Matches deck `.ed-preview .tabs button { height: 46px }` and right-aligned hide button (`editor-light.png`) without changing Sidekick/Preview/Insights tab state or collapse callbacks.
- **Technical:** Removing the old `mx-4` inset makes the tab header's `border-b border-separator` span edge-to-edge cleanly across the right panel.

#### 8. `front/components/agent_builder/AgentBuilderPreview.tsx`
```diff
-            <div className="flex h-full items-center justify-center px-6 text-center">
-              <div className="text-base font-medium text-muted-foreground">
+            <div className="flex h-full items-center justify-center p-6 text-center">
+              <div className="text-sm font-medium text-muted-foreground">
                 Preview your agent here
               </div>
             </div>
...
-          <div className="flex-shrink-0 px-5 py-4">
+          <div className="flex-shrink-0 px-4 pb-[18px] pt-3">
```
- **Code:** Aligns empty preview body padding (`p-6` = `24px`) and composer dock padding (`px-4 pb-[18px] pt-3` = `12px 16px 18px`) with deck `.ed-preview-body` and `.ed-preview-foot`.
- **Logic:** Restyles preview container chrome while leaving `ConversationViewer`, `InputBar`, and deferred message typography (`15.5px/1.7`) untouched.
- **Technical:** Zero change to `useDraftAgent` or `useDraftConversation`.

---

### C. Editor Form Sections, Chips, Triggers & Settings

#### 9. `front/components/agent_builder/AgentBuilderSectionContainer.tsx` (initial + PR review Gap 3 fix `746e4ec945`)
```diff
-    <section className="flex flex-col gap-3">
-      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
-        <div>
-          <div className="flex flex-row items-center gap-2"><h2 className="heading-lg text-foreground">{title}</h2></div>
-          {description && <p className="text-sm text-muted-foreground">{description}</p>}
+    <section className="flex flex-col gap-3 border-t border-separator pt-7">
+      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-baseline">
+        <div className="min-w-0">
+          <h2 className="text-[15px] font-semibold leading-snug text-foreground">{title}</h2>
+          {description && <div className="mt-0.5 text-[13.5px] leading-[1.45] text-muted-foreground">{description}</div>}
         </div>
```
- **Code:** Single-source section container for Instructions, Capabilities, Triggers, and Settings: top divider `border-t border-separator pt-7`, `15px` semibold `h2`, `13.5px` muted `<div>` description (PR review Gap 3).
- **Logic:** Matches deck `.ed-sec` (`padding-top: 28px`) and `.ed-sec-head` (`15px` + `13.5px`).
- **Technical:** Using `<div>` for `description?: ReactNode` avoids invalid `<p>` nesting when callers pass JSX fragments or links.

#### 10. `front/components/agent_builder/instructions/AgentBuilderInstructionsEditor.tsx`
```diff
 const editorVariants = cva(
   [
-    "overflow-auto p-2 resize-y min-h-60 max-h-[2048px]",
+    "overflow-auto px-[18px] py-4 resize-y min-h-[200px] max-h-[2048px]",
+    "text-[14.5px] leading-[1.7]",
     "transition-all duration-200",
   ],
```
- **Code:** Sets the TipTap ProseMirror editable surface to `min-h-[200px] px-[18px] py-4 text-[14.5px] leading-[1.7]`.
- **Logic:** Matches deck `.prompt` (`min-height: 200px; padding: 16px 18px; font-size: 14.5px; line-height: 1.7`).
- **Technical:** Preserves `resize-y`, `max-h-[2048px]`, debounced form sync, diff mode, suggestions, and keyboard shortcuts untouched.

#### 11. `front/components/agent_builder/AgentBuilderSpacesBlock.tsx`
```diff
-    <div className="space-y-3">
-      <div className="flex items-start justify-between">
-        <div>
-          <h2 className="heading-lg text-foreground">Visibility control and available data</h2>
-          <p className="text-sm text-muted-foreground">...</p>
+    <section className="space-y-3 border-t border-separator pt-7">
+      <div className="flex items-start justify-between gap-3">
+        <div className="min-w-0">
+          <h2 className="text-[15px] font-semibold leading-snug text-foreground">Visibility control and available data</h2>
+          <p className="mt-0.5 text-[13.5px] leading-[1.45] text-muted-foreground">...</p>
         </div>
-        <Button label="Manage" icon={Planet} variant="outline" onClick={handleOpenSheet} />
+        <Button label="Manage" icon={Planet} variant="outline" size="sm" onClick={handleOpenSheet} />
```
- **Code:** Aligns the Spaces block heading/description/divider with `AgentBuilderSectionContainer` (`15px` / `13.5px`, `border-t border-separator pt-7`).
- **Logic:** Keeps the app's space restriction banner, `Manage` sheet, and chips intact while matching surrounding editor sections.
- **Technical:** Semantic `<section>` element; zero logic change.

#### 12. `front/components/shared/SpaceChips.tsx`
```diff
-      {spaces.map((space) => (
-        <Chip size="xs" key={space.sId} label={getSpaceName(space)} icon={getSpaceIcon(space)} onRemove={...} />
-      ))}
+      {spaces.map((space) => {
+        const SpaceIcon = getSpaceIcon(space);
+        const canRemove = space.kind !== "global" && Boolean(onRemoveSpace);
+        return (
+          <span key={space.sId} data-cap-chip="" className="inline-flex h-[34px] items-center gap-2 rounded-[9px] border border-border-dark bg-panel-background px-2.5 text-sm font-medium text-foreground shadow-xs">
+            <Icon visual={SpaceIcon} size="xs" className="shrink-0 text-muted-foreground" />
+            <span className="truncate">{getSpaceName(space)}</span>
+            {canRemove && onRemoveSpace && (
+              <button type="button" aria-label={`Remove ${getSpaceName(space)}`} onClick={() => onRemoveSpace(space)} ...>
+                <Icon visual={XClose} size="xs" />
+              </button>
+            )}
+          </span>
+        );
+      })}
```
- **Code:** Restyles space chips to deck `.cap` dimensions (`34px / 14px / r9`, `border-border-dark bg-panel-background shadow-xs`) with accessible remove buttons for non-global spaces.
- **Logic:** Unifies chip chrome across Spaces and Capabilities (and Skill Builder's `SkillBuilderRequestedSpacesSection`).
- **Technical:** Preserves global-space non-removable invariant (`space.kind !== "global"`).

#### 13. `front/components/agent_builder/skills/AgentBuilderCapabilitiesBlock.tsx` (initial + PR review Gap 3 fix `746e4ec945`)
```diff
+function CapabilityChip({ icon, label, description, onClick, onRemove }: CapabilityChipProps) { ... }
+function AddCapabilityChip({ label, onClick }: AddCapabilityChipProps) { ... }
+function ToolCapabilityChip({ action, onClick, onRemove }: ToolCapabilityChipProps) {
+  const { icon, displayName, description } = useActionDisplay(action);
+  return <CapabilityChip icon={icon} label={displayName} description={description} onClick={onClick} onRemove={onRemove} />;
+}
...
-      headerActions={hasCapabilitiesConfigured && <ActionButtons ... />}
...
-          <CardGrid>{skillFields...}{actionFields...}</CardGrid>
+          <div className="flex flex-col gap-3">
+            <div className="flex flex-wrap items-center gap-2">
+              {actionFields.map((field, index) => <ToolCapabilityChip ... />)}
+              <AddCapabilityChip label="Add knowledge" onClick={handleClickKnowledge} />
+            </div>
+            <div className="flex flex-wrap items-center gap-2">
+              {skillFields.map((field, index) => <SkillCard ... />)}
+              <AddCapabilityChip label="Add capabilities" onClick={handleClickCapability} />
+            </div>
+          </div>
```
- **Code:** Replaces `112px`-tall `ActionCard` grid tiles with compact deck `.cap` chips (`34px / 14px / r9`) in two flex-wrap rows (tools/knowledge + skills), each ending with a dashed `AddCapabilityChip` (`+ Add knowledge`, `+ Add capabilities`), removing the duplicate dark header buttons when configured. Every chip shows its full description in a `Tooltip`, opens its edit/details sheet on click/Enter/Space (with `e.target !== e.currentTarget` guard), and removes via an `aria-label="Remove <label>"` button with `e.stopPropagation()`.
- **Logic:** Matches deck `S.editor` capability chip rows (`screens-a.js:239-250`) while preserving `EmptyCTA`, `KnowledgeConfigurationSheet`, `CapabilitiesSheet`, `SkillDetailsSheet`, and preset action handling.
- **Technical:** Reuses `useActionDisplay(action)` directly so icons and display names stay 100% consistent with `BuilderToolCard`.

#### 14. `front/components/agent_builder/triggers/TriggerCard.tsx` (initial + PR review Gap 1 & 2 fix `dcfaa7fc35`)
```diff
-    <ActionCard icon={resolvedIcon} label={trigger.name} description={description} canAdd={false} disabled={trigger.status !== "enabled"} onClick={onEdit} onRemove={isEditor || isAdmin ? onRemove : undefined} ... />
+    <div role={onEdit ? "button" : undefined} tabIndex={onEdit ? 0 : undefined} data-setting-row="" onClick={onEdit} onKeyDown={...} className={cn("flex min-h-[68px] items-center gap-4 border-b border-border py-2.5 last:border-b-0", ...)}>
+      <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-highlight-50 text-highlight-600 dark:bg-muted-background dark:text-highlight-400">
+        <Icon visual={resolvedIcon} size="sm" />
+      </span>
+      <div className="min-w-0 flex-1">
+        <div className="truncate text-sm font-medium text-foreground">{trigger.name}</div>
+        {(description || trigger.editorName) && (
+          <div className="mt-0.5 truncate text-[13px] text-muted-foreground">
+            {description}{description && trigger.editorName && " · "}
+            {trigger.editorName && <span>Managed by {trigger.editorName}</span>}
+          </div>
+        )}
+      </div>
+      {canRemove && <Button type="button" icon={XClose} variant="ghost-secondary" size="xs" aria-label={`Remove ${trigger.name}`} tooltip="Remove trigger" onClick={(e) => { e.stopPropagation(); onRemove(); }} />}
+    </div>
```
- **Code:** Converts trigger cards into deck `.setting-row` horizontal rows (`min-h-[68px]`), preserving icon, name, schedule/webhook description, `Managed by` attribution (even when description is empty — PR review Gap 1), disabled styling, edit click/keyboard (guarded `e.target === e.currentTarget`), and accessible `Remove <name>` button (PR review Gap 2).
- **Logic:** Matches deck `S.editor` trigger row (`screens-a.js:253`).
- **Technical:** Zero change to schedule description formatting or editor/admin removal permissions.

#### 15. `front/components/agent_builder/triggers/TriggerCard.test.tsx` (new file, PR review Gaps 1 & 2 `dcfaa7fc35`)
- **Code:** 64-line red-first Vitest test asserting `Managed by Avanish Upadhyay` renders when `cron` is invalid (`description === ""`), `Remove Nightly sweep` button is found by accessible role+name, keyboard `{Enter}` on remove calls `onRemove` without triggering `onEdit`, and keyboard `{Enter}` on the row invokes `onEdit`.
- **Logic:** Regression-locks PR review Gaps 1 and 2.
- **Technical:** Pure JSDOM unit test (`482ms`).

#### 16. `front/components/agent_builder/triggers/AgentBuilderTriggersBlock.tsx`
```diff
-  CardGrid,
...
-          <Button label="Add triggers" type="button" icon={Zap} onClick={handleAddTrigger} />
+          <Button label="Add triggers" type="button" variant="outline" size="sm" icon={Zap} onClick={handleAddTrigger} />
...
-              <CardGrid>{renderTriggerCards(myTriggers)}</CardGrid>
+              <div className="flex flex-col">{renderTriggerCards(myTriggers)}</div>
...
-                  <CardGrid>{renderTriggerCards(otherTriggers)}</CardGrid>
+                  <div className="flex flex-col">{renderTriggerCards(otherTriggers)}</div>
```
- **Code:** Replaces `CardGrid` with vertical stack containers for the new `68px` trigger rows and switches the header `Add triggers` button to `variant="outline" size="sm"` (consistent with `Advanced` and `Manage`).
- **Logic:** Matches deck trigger list layout and restrained header button styling.
- **Technical:** Removes unused `CardGrid` import; `EmptyCTA`, `Collapsible`, and `TriggerViewsSheet` untouched.

#### 17. `front/components/agent_builder/settings/AgentBuilderSettingsBlock.tsx`
```diff
-    <AgentBuilderSectionContainer title="Settings">
-      <div className="space-y-5">
-        <div className="flex items-end gap-8">
+    <AgentBuilderSectionContainer title="Settings" description="Identity, access and tags.">
+      <div className="space-y-4">
+        <div className="flex items-end gap-6">
           <div className="flex-grow"><AgentBuilderNameSection isCreatingNew={isCreatingNew} /></div>
           <AgentBuilderAvatarSection isCreatingNew={isCreatingNew} />
         </div>
         <AgentBuilderDescriptionSection isCreatingNew={isCreatingNew} />
-        <AccessSection ... />
-        <TagsSection />
+        <div className="border-t border-border pt-1">
+          <AccessSection ... />
+          <TagsSection />
+        </div>
       </div>
     </AgentBuilderSectionContainer>
```
- **Code:** Adds deck section subtitle `"Identity, access and tags."` and groups `AccessSection` + `TagsSection` beneath a `border-t border-border` divider.
- **Logic:** Separates form fields (`Name`, `Avatar`, `Description`) cleanly from the `68px` setting rows (`Editors & Access`, `Tags`).
- **Technical:** Pure layout wrapper.

#### 18. `front/components/agent_builder/settings/AccessSection.tsx`
```diff
-    <SettingSectionContainer title="Editors & Access">
-      <div className="mt-2 flex w-full flex-row flex-wrap items-center gap-2">
+    <div data-setting-row="" className="flex min-h-[68px] flex-wrap items-center justify-between gap-4 border-b border-border py-2.5">
+      <div className="min-w-0">
+        <div data-field-label="" className="text-[13.5px] font-medium text-foreground">Editors & Access</div>
+        <div className="mt-0.5 text-[13px] text-muted-foreground">
+          {scope.value === "visible" ? "Everyone in the workspace can start a conversation with this agent." : "Only editors can see and use this agent."}
+        </div>
+      </div>
+      <div className="flex flex-row flex-wrap items-center gap-2">
         {/* BecomeEditorButton / ManageUsersPanel / Published dropdown / SlackSettingsSheet */}
       </div>
-    </SettingSectionContainer>
+    </div>
```
- **Code:** Converts Editors & Access into a horizontal `min-h-[68px]` `.setting-row` with `13.5px` label + scope-aware helper text on the left and all existing controls (`BecomeEditorButton`, `2 editors`, `Published v`, `Slack preferences`) on the right.
- **Logic:** Matches deck `.setting-row` (`min-height: 68px`) while retaining every access/editor/Slack control.
- **Technical:** Drops unused `SettingSectionContainer` import; zero changes to `ManageUsersPanel`, `SlackSettingsSheet`, or `canPublishAgent` gating.

#### 19. `front/components/agent_builder/settings/TagsSection.tsx`
```diff
-    <SettingSectionContainer title="Tags" className="h-full">
-      <TagsSelector ... />
-    </SettingSectionContainer>
+    <div data-setting-row="" className="flex min-h-[68px] flex-wrap items-center justify-between gap-4 py-2.5">
+      <div className="min-w-0">
+        <div data-field-label="" className="text-[13.5px] font-medium text-foreground">Tags</div>
+        <div className="mt-0.5 text-[13px] text-muted-foreground">Organize agents for easier discovery across your workspace.</div>
+      </div>
+      <div className="flex flex-wrap items-center gap-2">
+        <TagsSelector ... />
+      </div>
+    </div>
```
- **Code:** Converts Tags into the matching `min-h-[68px]` `.setting-row` beneath Editors & Access.
- **Logic:** Uniform `68px` setting row rhythm in Settings.
- **Technical:** Preserves `TagsSelector`, `useFieldArray`, protected-tag checks, and AI tag suggestions verbatim.

#### 20. `front/components/shared/BaseFormFieldSection.tsx`
```diff
-    <div className="space-y-4">
...
-              <h3 className={cn("heading-base font-semibold text-foreground", titleClassName)}>{title}</h3>
+              <h3 data-field-label="" className={cn("text-[13.5px] font-medium text-foreground", titleClassName)}>{title}</h3>
...
-              <p className="text-sm text-muted-foreground">{description}</p>
+              <p className="text-[13.5px] text-muted-foreground">{description}</p>
```
- **Code:** Tightens label-to-input gap (`space-y-4` → `space-y-2`) and sets field labels & descriptions to `13.5px` (`text-[13.5px] font-medium`).
- **Logic:** Matches deck `.field label, .field .hint { font-size: 13.5px }` single-source for Name, Description, Skill Builder fields, and API key dialogs.
- **Technical:** `titleClassName` override remains supported.

#### 21. `front/components/agent_builder/shared/SettingSectionContainer.tsx`
```diff
-      <Label className="text-base font-semibold text-foreground">{title}</Label>
+      <Label data-field-label="" className="text-[13.5px] font-medium text-foreground">{title}</Label>
```
- **Code:** Aligns `SettingSectionContainer`'s label size with `BaseFormFieldSection` (`13.5px font-medium`).
- **Logic:** Keeps any remaining consumers of `SettingSectionContainer` at the `13.5px` field-label scale.
- **Technical:** Single-line styling update.

---

## Architecture Impact

All changes are confined to the presentation chrome of `front/components/agent_builder/`, two shared builder helpers (`BaseFormFieldSection`, `SpaceChips`), and `sparkle/src/components/ContainerWithTopBar.tsx`. Form state (`AgentBuilderFormContext`), Zod validation, `submitAgentBuilderForm`, `PreviewPanelContext`, `SidekickPanelContext`, `useNavigationLock`, and routing are untouched.

```mermaid
flowchart TB
  subgraph Before ["Before (Stage 4a)"]
    AB1[AgentBuilder] --> ABL1[AgentBuilderLayout<br/>flex-row ResizablePanelGroup]
    ABL1 --> LP1[AgentBuilderLeftPanel<br/>BarHeader + p-8 form + BarFooter]
    ABL1 --> RP1[AgentBuilderRightPanel<br/>bg-background, h-14 header w/ 42px Tabs]
    LP1 --> CAP1[Capabilities: h-28 ActionCard grid]
    LP1 --> TRG1[Triggers: min-h-28 ActionCard grid]
    LP1 --> SET1[Settings: 16px labels, stacked blocks]
  end

  subgraph After ["After (Stage 4b)"]
    AB2[AgentBuilder] --> ABL2[AgentBuilderLayout<br/>flex-col: topBar + ResizablePanelGroup]
    ABL2 --> TB[AgentBuilderTopBar<br/>56px full-width: breadcrumb, Chip, Unsaved, Cancel/Save]
    ABL2 --> LP2[AgentBuilderLeftPanel<br/>32/40/96 gutters, 44px avatar + 22px h1]
    ABL2 --> RP2[AgentBuilderRightPanel<br/>bg-sidebar-background, 46px Tabs + right toggle]
    LP2 --> INS2[InstructionsEditor + ContainerWithTopBar<br/>min-h 200, 14.5px/1.7, r12]
    LP2 --> CAP2[CapabilityChip & SpaceChips<br/>34px / 14px / r9 + AddCapabilityChip]
    LP2 --> TRG2[TriggerCard & Access/Tags<br/>68px setting rows + 13.5px labels]
  end
```

### Shared Consumers Outside `agent_builder/`
- `BaseFormFieldSection`: also used by Skill Builder (`SkillBuilderNameSection`, `SkillBuilderUserFacingDescriptionSection`) and API Key dialogs (`NewAPIKeyDialog`, `EditKeyCapDialog`, `EditKeyCreditCapDialog`) — receives `13.5px` labels and `space-y-2` spacing.
- `SpaceChips`: also used by `SkillBuilderRequestedSpacesSection` — receives `34px / 14px / r9` chip chrome.

---

## Pros and Cons

| Pros | Cons / Trade-offs |
|---|---|
| **Full-width `56px` `AgentBuilderTopBar` (`Cancel` / `Save` / live `Unsaved changes`)**: Matches the deck immediately, removes the bottom footer chrome obstructing the form, and surfaces `formState.isDirty` clearly. | **Mobile top bar density**: On narrow screens (`<640px`), `"Uday"` wordmark and `"Unsaved changes"` text hide via `hidden sm:inline` so breadcrumb + Cancel + Save fit on one `56px` bar. |
| **Compact `34px / r9` capability & space chips**: Removes vertical bloat from `112px` `ActionCard` grids so Capabilities, Triggers, and Settings are scannable with far less scrolling. | **Descriptions move to hover `Tooltip`**: Users now hover a capability chip (or click to open its sheet) to read its description rather than seeing a 2-line preview inline. |
| **`68px` horizontal setting rows (`TriggerCard`, `AccessSection`, `TagsSection`)**: Brings Triggers and Settings directly in line with the deck's `.setting-row` cadence. | **Tight horizontal packing on `AccessSection` when narrow**: Wrapping (`flex-wrap`) ensures `2 editors` / `Published` / `Slack preferences` wrap cleanly onto a second line at narrow panel splits (`30%` left panel). |
| **Chrome & typography strictly isolated**: Zero changes to contexts, Sidekick/Preview hooks, Zod validation, or discard lock. | **Preview message typography (`15.5px / 1.7`) deferred**: Remains in shared conversation components deferred since Stage 3 (explicitly out of scope for 4b). |

---

## Risks & Follow-ups

1. **Mobile viewport spot-check:** Top bar (`h-14`) hides `PRODUCT_NAME` and `Unsaved changes` below `sm` (`640px`) to prevent wrapping; worth a quick visual check on mobile if users edit agents on phones.
2. **Skill Builder alignment:** `BaseFormFieldSection` and `SpaceChips` already lift Skill Builder's labels and space chips; a full Skill Editor pass (if desired) can follow the same `AgentBuilderTopBar` / `AgentBuilderLayout` pattern later.
3. **Production SPA deploy (only after owner approves & merges PR #521):** Single SPA-only Hostinger flat tarball build from merged `main` will ship BOTH Stage 4a (#520) and Stage 4b (#521) together (verified by served `assets/main-<hash>.js` fingerprint).
4. **Stage 5 (next after Stage 4 deploys):** Command palette (`660px`, `60px` input), welcome screen, People/Usage admin surfaces, mobile tab bar.

---

## Verification Evidence

### 1. Computed-Style Probe (`measure-post-4b.mjs` on Playwright @ `1440×900`, `:3097`)
- **`topBar`:** `w: 1440`, `h: 56px`, `pad: 0px 20px 0px 22px`; `unsavedBefore: false` → type into instructions → `unsavedAfterType: true`; `hasErrorToast: false`.
- **`formWrap`:** `pad: 32px 40px 96px`; identity `h1`: `22px`.
- **Section heads:** `secH2`: `15px` (`fw: 550`), `secDesc`: `13.5px`.
- **Instruction editor:** `promptContainer`: `br: 12px`; `proseMirror`: `minH: 200px`, `pad: 16px 18px`, `fs: 14.5px`, `lh: 24.65px (= 1.7 × 14.5px)`.
- **Capability chips:** `h: 34px`, `fs: 14px`, `br: 9px`.
- **Setting rows:** `h: 68px`, `minH: 68px`; **Field labels:** `fs: 13.5px`.
- **Preview tabs:** `h: 46px`, `fs: 14px`.

### 2. Unit & Guard Tests (`vitest`, `front_test_shard_4a`)
- **Red-first (before Gap 1 fix):** `TriggerCard.test.tsx` failed (`Unable to find /Managed by Avanish Upadhyay/` when cron description empty).
- **Final (after all fixes):** **37/37 passed** (`5/5` files, `34.39s`):
  - `front/lib/design_tokens/tokens_contrast.test.ts`: **28/28 passed**
  - `front/components/sparkle/PageChrome.test.tsx`: **5/5 passed**
  - `front/components/agent_builder/AgentBuilderTopBar.test.tsx`: **2/2 passed**
  - `front/components/agent_builder/instructions/ModelSelectionSubmenu.test.tsx`: **1/1 passed**
  - `front/components/agent_builder/triggers/TriggerCard.test.tsx`: **1/1 passed**

### 3. Functional Equivalence Matrix (`fn-matrix-4b.mjs` on Playwright, `:3097` dev vs `:3098` baseline)
- **34/34 passed** (`FN_MATRIX_4B_EXIT=0`):
  - Dev (`17/17`): editor render, typing in instruction editor, `Unsaved changes` shown, `Save` (`PATCH` + success toast), `Unsaved changes` cleared, `Preview`/`Insights`/`Sidekick` tab switching, right panel collapse (`720 → 43`) & re-expand (`720`), `Advanced` dropdown, `Manage` spaces sheet, `Add capabilities` sheet, `Add triggers` sheet, dirty `Cancel` → in-app discard confirmation dialog (`dialog=true`) → leaves editor, `/builder/agents/create` template picker + `Finance` tag filter.
  - Baseline (`15/15`): identical functional suite.
  - Errors (`2/2`): `dev=0, base=0` page errors; `dev=1, base=1, new=0` console errors (0 new console errors vs baseline).

### 4. Build, Lint & CI (PR #521 tip `746e4ec945`)
- `npm run build -w sparkle`: **exit 0** (`dist/` + `src/` synced).
- `biome check` (local + lefthook + CI `format-check`): **0 errors** across all 21 files.
- **GitHub Actions CI (`gh pr checks 521` on `746e4ec945`):** **11/11 passing** — `tsgo` (×5), `format-check`, `react-doctor` (`React Doctor` **91/100 · 0 errors · 0 warnings**), `danger-front`, `danger-connectors`, `audit`.
- **Not run:** Sharded DB test suites (`ci:full` label-gated, skipped on non-labeled PRs per repo config; covered by main backstop on merge).

### 5. Production SPA Deploy Verification (`61231191fa`, 2026-12-02)
- PR #521 merged into `main` at `61231191fa` (including 4 concurrent review-round cleanups `81044175bc..62cd7b81db`).
- Built flat SPA tarball `/home/dust/dust/.scratch/UPLOAD-ME-uday-61231191-FLAT.tar.gz` (`86M`, `localhost:3000` count `0`, `AppIcon_180.png?v=3`, Stage 4a + 4b strings verified, `sparkle/src` byte-identical to `61231191fa`).
- Live-verified after Hostinger `public_html` extraction: `https://uday.prossimatech.com/` serves `assets/main-BXumjlk1.js` (HTTP `200`, `AppIcon_180.png?v=3`), deep-route fallback `/w/txF19TxDsq/builder/agents` serves `assets/main-BXumjlk1.js`, and `https://api.prossimatech.com/api/healthz` returns `200`.

