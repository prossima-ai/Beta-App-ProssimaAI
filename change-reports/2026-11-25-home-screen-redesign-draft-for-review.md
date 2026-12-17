# Change report — Home screen redesign: draft for review (removed from the app at the user's instruction)

## 1. Header

| | |
|---|---|
| **Task** | "find a more simple, attractive, professional and aesthetic way for my this screen … My UI UX seems exactly familiar with my competitor … Go ahead and create the screen" — then, mid-task: "do not implement it into my web app yet, i will review it then we will think on it" |
| **Date** | Work 2026-11-24 evening, ended 23:36 IST; report 2026-11-25 |
| **Branch** | `ws-4/uday-docs-site` |
| **Range** | Fixed point `1be501e381` = HEAD. **Nothing committed. No tracked file differs from HEAD.** The redesign was written into the app, previewed, then taken back out. |
| **Status** | **DRAFT — awaiting the user's review. Not apply-ready** (see §6, D1–D6). |
| **App files touched and restored (12)** | `front/components/assistant/CreateDropdown.tsx` · `ManageDropdownMenu.tsx` · `conversation/AgentBrowserContainer.tsx` · `conversation/ConversationContainer.tsx` · `conversation/agent_browser/AgentBrowser.tsx` · `agent_browser/MobileOrExtensionAgentBrowser.tsx` · `agent_browser/WebAgentBrowser.tsx` · `agent_browser/shared.tsx` · `conversation/input_bar/InputBar.tsx` · `helpers/agents.ts` · `front/hooks/usePersistedAgentBrowserSelection.ts` · `front/lib/client/greetings.ts` |
| **Draft (17 files, +909 / −1483)** | Saved as `.scratch/home-redesign/home-redesign.patch`. The 12 files above plus 5 new files that exist only inside the patch: `front/components/assistant/home/{AgentGallery,AgentTile,HomeGreeting,HomeScreen}.tsx` and `front/lib/client/greetings.test.ts`. |
| **Kept on disk (untracked)** | `.scratch/home-redesign/home-redesign.patch` · `serve.mjs` · `mock.js` · `shot.sh` · `screenshots/{before-dark,v1-dark,v1-light,v1-dark-wide,v1-light-wide}.png` · this report |
| **Created and removed** | The 5 new source files (now only in the patch) · `C:\Users\Public\uday-shots\` on the Windows side (working screenshots + a throwaway Edge profile, 168 MB) · three scratch logs |

## 2. What was asked / what was done

**Asked.** The home screen (the "new conversation" page: greeting, composer, "Chat with…" agent list, and the sidebar around them) reads as a copy of the competitor. Make it simpler, more attractive and more professional. Then, part-way through: do not put it in the web app yet; it will be reviewed first.

**Done.**

1. Mapped the screen. It is `/w/:wId/conversation/new`, rendered by `ConversationContainerVirtuoso` (greeting + `InputBar`) and `AgentBrowserContainer` → `agent_browser/*` (search, Create/Manage, three tabs, sort, card grid), inside the shared shell. The same container is reused by the browser extension.
2. Built a local preview that runs the **real** app with a mocked API, and captured the current screen as a baseline. It reproduced the structure of the user's screenshot.
3. Wrote a redesign and previewed it in dark, light and wide modes.
4. On the user's instruction: stopped, saved all of it as one patch, restored the 12 app files, deleted the 5 new ones, and confirmed the tree is clean.

**What the draft changes, for review.**

| Area | Now (before) | Draft (after) |
|---|---|---|
| Greeting | One of 40 random lines with an emoji ("What's happening, Avanish? 🎈") | Date line, then a time-based greeting with no emoji ("Working late, Avanish"), then "What are we working on?" |
| Composer | Inset well, 16px radius, same tone as the panel | Raised card, 24px radius, soft shadow, lighter than the panel in dark mode |
| Backdrop | Flat panel | One soft blue/violet glow behind the greeting and composer |
| Agents header | "Chat with…" + full-width search + Create + Manage | "Agents" + count, a compact search, a sort menu, Create, and a quieter Manage |
| Tabs | Favorites (default) · All agents · Editable by me, underlined | All (default) · Favorites · Can edit, as a small segmented control; shown only when something exists to filter |
| Default list | One favorite card, rest of the team hidden | Up to 8 tiles, favorites first, then most-used; "Show all N agents" below |
| Tags | "All agents" tab grouped by Most popular / custom tags / Others | Custom tags as chips that filter the one grid; the Most popular and Others groups are gone |
| Search | Typed query opened a dropdown of results | Typing filters the grid live; Enter picks the first match |
| Tile | Small card, 36px avatar, author line, 2-line description | Wider card, 40px avatar, name + star, 2-line description; author line dropped |
| Loading | Centred spinner | Eight skeleton tiles |
| Sidebar | — | **Not changed.** Still identical to the current app. |

Look at `screenshots/before-dark.png` next to `screenshots/v1-dark.png` for the shortest version of this.

## 3. Walkthrough

Everything below describes the **saved patch**, not the working tree. Quoted lines are from `.scratch/home-redesign/home-redesign.patch`; they are excerpts, and `…` marks code left out.

### `front/lib/client/greetings.ts` — hunk 1 (+17)

```diff
+export function getGreetingForName(firstName: string, now = new Date()) {
+  const hour = now.getHours();
+  let salutation: string;
+  if (hour < 5 || hour >= 21) { salutation = "Working late"; }
+  else if (hour < 12) { salutation = "Good morning"; }
+  else if (hour < 17) { salutation = "Good afternoon"; }
+  else { salutation = "Good evening"; }
+  return `${salutation}, ${firstName}`;
+}
```
(The patch has each branch on its own lines; collapsed here.)

**Code:** a pure function from a first name and a date to a string. The existing `getRandomGreetingForName` and its 40-line list are untouched.
**Logic:** the home greeting becomes stable within a day part instead of changing on every load. The random one stays because `PodConversationsTab` still uses it.
**Technical:** `now` is a parameter so the test can pin hours. Hours are local time, so the boundaries follow the member's clock. No callers besides `HomeGreeting` and the test.

### `front/lib/client/greetings.test.ts` — new (+27)

```ts
const atHour = (hour: number) => new Date(2026, 10, 24, hour, 30, 0, 0);
// nine boundary assertions + a loop asserting no hour's output matches /\p{Extended_Pictographic}/u
```

**Code:** two `vitest` cases: one assertion at each side of every boundary (0, 5, 11, 12, 16, 17, 20, 21, 23), and a 24-hour loop asserting the output never contains a pictographic character.
**Logic:** locks the two properties the design relies on — correct time window, no emoji.
**Technical:** **never executed** (see §7). Uses local-time `Date` construction, so it is timezone-independent.

### `front/components/assistant/home/HomeGreeting.tsx` — new (+31)

```tsx
const dateLineFormatter = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
export function HomeGreeting({ firstName }: HomeGreetingProps) {
  const now = new Date();
  return (
    <div className="flex flex-col items-center text-center">
      <span className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{dateLineFormatter.format(now)}</span>
      <h1 className="… text-[30px] … md:text-[34px] …">{getGreetingForName(firstName, now)}</h1>
      <p className="mt-2 text-lg text-muted-foreground">What are we working on?</p>
    </div>
  );
}
```

**Code:** three stacked centred lines: a small uppercase date, an `h1` greeting at 30/34px, and a fixed subline.
**Logic:** replaces `Page.Header`, which rendered the greeting at 24px. The `h1` gives the page a real heading; the document title is still set by the layout.
**Technical:** the formatter is pinned to `"en"` so the line stays English on a non-English browser (precedent: `TaskSubComponents.tsx`). `new Date()` runs on every render; the component re-renders only when `firstName` changes. The subline is new product copy.

### `front/components/assistant/conversation/input_bar/InputBar.tsx` — hunks 1–5 (+24 / −2)

```diff
+const RAISED_INPUT_BAR_SURFACE_CLASSES = classNames(
+  "rounded-3xl border border-border-dark/70 bg-background",
+  "shadow-[0_1px_2px_rgba(25,23,20,0.04),0_8px_24px_-8px_rgba(25,23,20,0.16)]",
+  "has-[.tiptap:focus]:border-highlight-300",
+  "has-[.tiptap:focus]:ring-4 has-[.tiptap:focus]:ring-highlight/10",
+  "dark:border-white/[0.06] dark:bg-overlay-background",
+  "dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04),0_8px_24px_-8px_rgba(0,0,0,0.5)]"
+);
-export interface InputBarProps {
+export interface InputBarProps {
+  surface?: "well" | "raised";
+  surface = "well",
-            : classNames(
+            : surface === "raised"
+              ? classNames("w-full flex-1 self-stretch", RAISED_INPUT_BAR_SURFACE_CLASSES)
+              : classNames(
                 "w-full rounded-2xl",
                 "bg-muted-background",
```

**Code:** a new optional `surface` prop, defaulting to `"well"`, which is the existing class string unchanged. `"raised"` swaps in the new constant. `InputBarProps` is exported so `HomeScreen` can borrow the `onSubmit` type.
**Logic:** the composer is the focal point of the home screen, so it lifts off the panel there. Inside conversations nothing changes, because every other caller omits the prop.
**Technical:** only the outer shell's classes change; the editor, toolbar, buttons, draft handling and submit path are untouched. `dark:bg-overlay-background` (stone-800) sits one step above the panel (stone-850). The shadow colours are literal rgba values, the same approach the design system's `Button` uses. Redundant `"w-full flex-1 self-stretch"` is already applied two lines above (D5).

### `front/components/assistant/CreateDropdown.tsx` (+4 / −1) and `ManageDropdownMenu.tsx` (+7 / −2)

```diff
+  variant?: ButtonVariantType;
   variant = "primary",
-          variant="primary"
+          variant={variant}
```

**Code:** both components accept an optional button `variant` and default to `"primary"`, their previous hard-coded value.
**Logic:** lets the home gallery show "Manage" as a quiet ghost button next to a single primary "Create", instead of two equally heavy buttons.
**Technical:** `CreateDropdown` has two other callers (`ManageAgentsPage`, `AgentPicker`) and `ManageDropdownMenu` had one (`WebAgentBrowser`, deleted). None passes the prop, so they render as before.

### `front/components/assistant/conversation/ConversationContainer.tsx` — hunks 1–5 (+13 / −90)

```diff
-import { ActivationNextSteps } from "…/ActivationNextSteps";
-import { AgentBrowserContainer } from "…/AgentBrowserContainer";
-import { useWelcomeTourGuide } from "…/WelcomeTourGuideProvider";
-import { useFeatureFlags } from "@app/lib/auth/AuthContext";
-import { getRandomGreetingForName } from "@app/lib/client/greetings";
-import { getWorkspaceDefaultAgentId, isAdmin } from "@app/types/user";
-import { Button, Card, Lightbulb04, Page, ScrollArea, XClose } from "@uday-tt/sparkle";
+import { isAdmin } from "@app/types/user";
+import { ScrollArea } from "@uday-tt/sparkle";
+import { HomeScreen } from "@app/components/assistant/home/HomeScreen";
 import { useCallback, useContext, useEffect, useState } from "react";   // unchanged line
-  const [greeting, setGreeting] = useState<string>("");
-  useEffect(() => { setGreeting(getRandomGreetingForName(user.firstName)); }, [user]);
-  const { startConversationRef } = useWelcomeTourGuide();
-        <>{/* header div, sticky InputBar wrapper, suggestion card, AgentBrowserContainer */}</>
+        <HomeScreen owner={owner} user={user} suggestion={suggestion}
+          onDismissSuggestion={onDismissSuggestion} onSubmit={handleConversationCreation}
+          onAgentSelect={(agent) => { setSelectedSingleAgent(toRichAgentMentionType(agent)); }} />
```

**Code:** the empty-conversation branch of `body` becomes one `<HomeScreen>`. Everything that branch rendered by hand — activation banner, greeting, `InputBar`, the extension's suggestion card, the agent browser — moves into `HomeScreen`. The greeting state and its effect, the `workspaceDefaultAgentId` lookup, and the tour ref are removed from this file.
**Logic:** this file keeps what it is responsible for (creating the conversation, the limit popup, the viewer-vs-home switch, the scroll wrapper) and stops owning home layout. The submit handler is passed down unchanged.
**Technical:** the conversation branch, the outer `ScrollArea` / mobile wrapper, `DropzoneContainer` and `ReachedLimitPopup` are untouched. **`useEffect` is still imported and no longer used** — the greeting effect was its only use (D3). `HomeScreen`'s import is out of the sorted order (D4).

### `front/components/assistant/home/HomeScreen.tsx` — new (+123)

```tsx
function HomeSuggestion({ suggestion, onDismiss }) { /* the old highlight Card, dismiss button made focus-visible */ }
const HOME_GLOW_CLASSES = classNames(
  "pointer-events-none absolute top-[7vh] left-1/2 h-[560px] w-full max-w-5xl -translate-x-1/2",
  "[--home-glow-strength:10%] dark:[--home-glow-strength:22%]");
const HOME_GLOW_BACKGROUND = "radial-gradient(56% 50% at 50% 42%, color-mix(in oklch, var(--color-highlight) var(--home-glow-strength), transparent), transparent 72%), radial-gradient(30% 38% at 72% 38%, …violet-400… )";
export function HomeScreen({ owner, user, suggestion, onDismissSuggestion, onSubmit, onAgentSelect }) {
  const workspaceDefaultAgentId = hasFeature("workspace_default_agent") ? getWorkspaceDefaultAgentId(owner) : null;
  const { startConversationRef } = useWelcomeTourGuide();
  return (
    <div className="relative mx-auto flex w-full flex-col items-center pb-16">
      <div aria-hidden className={HOME_GLOW_CLASSES} style={{ background: HOME_GLOW_BACKGROUND }} />
      <div id="agent-input-header" ref={startConversationRef} className="relative flex w-full max-w-conversation flex-col items-center gap-5 pt-10 md:pt-[11vh]">
        <ActivationNextSteps owner={owner} />
        <HomeGreeting firstName={user.firstName} />
        <InputBar … draftKey="home-new-conversation" disableAutoFocus={false} defaultAgentId={workspaceDefaultAgentId} surface="raised" />
        {suggestion && <HomeSuggestion … />}
      </div>
      <section className="relative mt-12 w-full max-w-5xl md:mt-16"><AgentGallery owner={owner} onAgentSelect={onAgentSelect} /></section>
    </div>);
}
```

**Code:** a centred column with two parts. The hero (max 768px) holds the activation banner, greeting, composer and suggestion card. The gallery below is allowed up to 1024px. An absolutely positioned `aria-hidden` div paints the glow first.
**Logic:** keeps every element the old branch rendered and the two welcome-tour anchors (`#agent-input-header` with `startConversationRef`, and the create button ref inside the gallery). The gallery is wider than the composer so wide screens are not mostly margin.
**Technical:** the glow is a DOM element before its siblings, so no `z-index` is involved. Strength is 10% in light mode and 22% in dark. The gradient fades before the top edge so the panel does not cut it. The old wrapper around `InputBar` (`sticky bottom-0 z-20 … max-h-dvh`) is not carried over; by reading, sticky-bottom would not have engaged for an element that starts inside the first screen, but this is not verified on a phone. `onAgentSelect` only sets the selected agent — **it does not scroll to the composer** (D2). The comment on `AgentGalleryProps.onAgentSelect` says it does; that is wrong.

### `front/components/assistant/home/AgentTile.tsx` — new (+101)

```tsx
interface AgentTileProps { agent; onSelect: (agent) => void; onMoreClick: (agentId: string) => void; onContextMenu: (agent, position) => void; showMore: boolean; }
<button type="button" onClick={() => onSelect(agent)} onContextMenu={…}
  className={classNames("flex h-full w-full flex-row items-start gap-3 rounded-2xl border border-border-dark/60 p-3.5 text-left", "hover:border-highlight/40 hover:bg-hover active:bg-selected", "@md:flex-col @md:gap-3.5 @md:p-4")}>
  <Avatar visual={agent.pictureUrl} size="md" className="h-10 w-10 shrink-0 rounded-[10px]" />
  <div className={classNames("min-w-0 flex-1", "@md:min-h-[72px]", showMore && "pr-7 @md:pr-0")}>
    <h3 className="notranslate truncate …">{agent.name}</h3>{agent.userFavorite && <Icon visual={StarFilled} … />}
    {agent.description && <p className="mt-1 line-clamp-1 … @md:line-clamp-2">{agent.description}</p>}
  </div>
</button>
{showMore && <div className="absolute right-1.5 top-1.5 … group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0">
  <Button variant="ghost-secondary" size="xs" icon={DotsHorizontal} onClick={() => onMoreClick(agent.sId)} … /></div>}
export function AgentTileSkeleton() { /* same box, pulsing blocks */ }
```

**Code:** a real `<button>` with the avatar on top and name, star and description below. Below the gallery's 768px container width the same markup lays out as a row (avatar left, text right, one description line). A sibling "⋯" button sits top-right, hidden until hover or focus on pointer devices.
**Logic:** one tile for every width, instead of separate web and mobile components. The whole tile is one keyboard target.
**Technical:** `@md:` variants resolve against the gallery's `@container`. The "⋯" button is outside the tile's `<button>`, so there is no button inside a button. **`onMoreClick` takes an `agentId: string`, but the gallery hands it a function that expects the agent object** (D1). The `showMore` comment is inaccurate (D5).

### `front/components/assistant/home/AgentGallery.tsx` — new (+562)

Constants and helpers:

```ts
const AGENT_FILTERS = [{ id: "all", label: "All" }, { id: "favorites", label: "Favorites" }, { id: "editable_by_me", label: "Can edit" }] as const;
const AGENT_SORTS = [{ id: "usage", label: "Most used" }, { id: "updated", label: "Recently updated" }, { id: "alphabetical", label: "A to Z" }] as const;
const CONTROLS_THRESHOLD = 6;   const VISIBLE_AGENT_COUNT = 8;
function sortAgents(agents, sort) { /* decorate with lowercase name, messageCount, versionCreatedAtMs, isLeading; sort; undecorate */ }
function trackAgentEvent({ action, agent, source }) { trackEvent({ area: ASSISTANT, object: action === OPEN ? "agent_browser_agent_details" : "agent_browser_agent", action, extra: { source, agent_id, agent_scope, is_global_agent, is_favorite, can_edit, tag_count, has_template } }); }
```

**Code:** the filter values keep the old ids, including `editable_by_me`, because the filter lives in the URL hash (`#selectedTab=`). `sortAgents` computes each sort key once, sorts, and returns the agents. `trackAgentEvent` emits the same event objects and extra keys as the old `trackAgentBrowserEvent`.
**Logic:** "Most used" orders by `usage.messageCount`, and under that ordering favorites are moved to the front. The other two sorts are pure.
**Technical:** O(n log n) with cheap comparisons. Sorting mutates the array returned by `.map`, never a caller's array (GEN5). Exhaustive `switch` + `assertNeverAndIgnore` (GEN6, REACT5). Analytics names are unchanged; the `source` value `"grid"` is kept and `"search_dropdown"` now means "picked from the search field".

`AgentGrid`:

```tsx
function AgentGrid({ agents, emptyState, showMore, onSelect, onMoreClick, onContextMenu }) {
  const [isShowingAll, setIsShowingAll] = useState(false);
  if (agents.length === 0) return emptyState;
  const visibleAgents = isShowingAll ? agents : agents.slice(0, VISIBLE_AGENT_COUNT);
  return (<> <div className="grid grid-cols-1 gap-3 @xs:grid-cols-2 @md:grid-cols-3 @lg:grid-cols-4"> {tiles…} </div>
            {agents.length > VISIBLE_AGENT_COUNT && <Button variant="ghost-secondary" label={isShowingAll ? "Show less" : `Show all ${agents.length} agents`} … />} </>);
}
```

**Code:** a responsive grid (1 / 2 / 3 / 4 columns by container width) and one Show all / Show less toggle.
**Logic:** replaces the old "9 at a time, load more when the last row scrolls into view" behaviour with an explicit toggle.
**Technical:** the parent keys this component by `filter-tag-query-sort`, so the expanded state resets when any of those change. The cost is a remount of the grid on every search keystroke.

`AgentGallery` data:

```tsx
const [selectedTab, setSelectedTab] = useHashParam("selectedTab", "all");
const filter: AgentFilter = isAgentFilter(selectedTab) ? selectedTab : "all";
const tags = useMemo(() => Array.from(new Map(activeAgents.flatMap((a) => a.tags).map((t) => [t.sId, t])).values()).sort(tagsSorter), [activeAgents]);
const selectedTag = tags.find((tag) => tag.sId === selectedTagId);
const query = search.trim().toLowerCase().replace(/^@/, "");
const filteredAgents = useMemo(() => sortAgents(activeAgents.filter((agent) => matchesFilter && matchesTag && matchesQuery), sort), …);
//   matchesQuery = query === "" || subFilter(query, `${getAgentSearchString(agent)} ${agent.description.toLowerCase()}`)
```

**Code:** active agents only; filter from the hash with "all" as the default and the fallback; tags deduplicated by id; a live `filteredAgents` list.
**Logic:** the default view is the whole team instead of favorites only. Tag selection is plain component state.
**Technical:** the search haystack extends the shared `getAgentSearchString` (name + editors) with the description, so the home search finds words in descriptions; elsewhere in the app it does not. The hash default changes from `favorites` to `all`; an old `#selectedTab=favorites` link still works.

Header, filter row, grid, context menu:

```tsx
<h2 className="heading-lg text-foreground">Agents</h2> {!isLoading && <span>{filteredAgents.length}</span>}
{showControls && <SearchInput name="agent-search" placeholder="Search agents" value={search} onChange={setSearch} onKeyDown={handleSearchKeyDown} className="w-full @md:w-52" />}
{showControls && <DropdownMenu>… <Button variant="outline" size="sm" icon={Sliders01} label={sortLabel} isSelect /> …</DropdownMenu>}
{showBuilderActions && canCreateAgent && <div ref={createAgentButtonRef}><CreateDropdown owner={owner} dataGtmLocation="homepage" /></div>}
{showBuilderActions && (canManageAgents && canCreateSkill ? <ManageDropdownMenu owner={owner} variant="ghost-secondary" /> : canManageAgents ? <Button … "Manage agents" /> : canCreateSkill ? <Button … "Manage skills" /> : null)}
{showFilters && <div role="group" aria-label="Filter agents">… <button aria-pressed={option.id === filter} onClick={() => setSelectedTab(option.id)}> … </div>}
{tags.map((tag) => <Button size="xs" variant={selectedTag?.sId === tag.sId ? "primary" : "outline"} label={tag.name} onClick={toggle} />)}
{isLoading ? <div role="status" aria-label="Loading agents" className="grid …">{8 × <AgentTileSkeleton />}</div> : <AgentGrid key={…} … showMore={showBuilderActions} onMoreClick={handleMoreClick} onContextMenu={setContextMenu} />}
<AgentDetailsDropdownMenu agentConfiguration={contextMenu?.agent} owner={owner} showEditOption contextMenuPosition={contextMenu?.position} … />
```

with `const showBuilderActions = !isMobile && clientType !== "extension"; const showControls = activeAgents.length > CONTROLS_THRESHOLD;`

**Code:** a two-row header (title + count, then controls aligned right), an optional filter row, then the grid or eight skeletons, plus the right-click menu.
**Logic:** the Create/Manage permission ladder is copied from `WebAgentBrowser`. Builder actions are hidden on phones and in the extension, where the old mobile browser also had none. Search and sort appear only when there are more than six agents.
**Technical:** "⋯" goes through `handleMoreClick(agent)` → `setQueryParam(router, "agentDetails", …)`, i.e. the URL-driven details sheet that `AssistantLayout` already mounts, instead of a second state-driven `AgentDetailsSheet`. Because of D1 the gallery passes that handler where a string handler is expected. Enter in the search field selects the first match and clears the field. Empty states: no agents (with a Create button when permitted), no search match, no favorites, none editable, nothing with the selected tag.

### Deleted: `conversation/AgentBrowserContainer.tsx` (−73)

**What it did:** fetched agents, rendered the "Chat with…" heading, and on card click scrolled to `#agent-input-header` and then selected the agent.
**Who relied on it:** `ConversationContainer.tsx` only.
**Where that went:** fetching and rendering → `AgentGallery`; selecting → `HomeScreen.onAgentSelect`. **The scroll step was not carried over** (D2).

```diff
-      await smoothScrollIntoView({ element: scrollContainerElement });
-      onAgentConfigurationClick(agent);
```

### Deleted: `conversation/agent_browser/AgentBrowser.tsx` (−239)

**What it did:** held tab state (`useHashParam("selectedTab", "favorites")`), sort, search, the persisted tag selection, filtering and fuzzy ordering, the tag lists with the "Most popular" / "All" / "Others" pseudo-tags, the state-driven details sheet, and picked web vs mobile/extension.
**Who relied on it:** `AgentBrowserContainer.tsx`.
**Where that went:** tab/sort/search/filtering → `AgentGallery`. The mobile/web split → container queries. The pseudo-tags and the details-sheet state → dropped (no replacement).

### Deleted: `conversation/agent_browser/WebAgentBrowser.tsx` (−218)

**What it did:** the desktop layout — search dropdown, Create / Manage ladder, underlined tabs, sort menu, `AllTabContent` or `AgentGrid`.
**Who relied on it:** `AgentBrowser.tsx`.
**Where that went:** `AgentGallery`'s header and grid; the search dropdown itself has no replacement.

### Deleted: `conversation/agent_browser/MobileOrExtensionAgentBrowser.tsx` (−117)

**What it did:** the narrow layout — tab and sort as dropdown menus, the same search dropdown, tiles without a "⋯" button.
**Who relied on it:** `AgentBrowser.tsx`.
**Where that went:** `AgentGallery`, which wraps instead and hides builder actions and "⋯" on the same surfaces.

### Deleted: `conversation/agent_browser/shared.tsx` (−501)

**What it did:** `AGENTS_TABS` and tab types, the three pseudo-tag constants, `AgentsByTab`, `trackAgentBrowserEvent` + `getAgentTrackingExtra`, the paged `AgentGrid` (9 per page, intersection observer, right-click menu), `SearchDropdownContent`, `useTagClick`, `AllTabContent`, `AgentBrowserSearchDropdown`.
**Who relied on it:** the three files above. No importer outside that folder (searched `front`, `front-spa/src`, `extension`).
**Where that went:** tracking → `trackAgentEvent`; grid → `AgentGrid` + `AgentTile`; tag clicks → tag chips; tab constants → `AGENT_FILTERS`; search dropdown, `useTagClick`, `AllTabContent` and the paging → no replacement.

### Deleted: `components/assistant/helpers/agents.ts` (−194)

**What it did:** `rankAgentsByPopularity` and its scoring helpers (normalised daily message/conversation/user counts, feedback multiplier, "latest agent per author" grouping), used to build the "Most popular" list.
**Who relied on it:** `AgentBrowser.tsx` only.
**Where that went:** no replacement. "Most used" is plain `messageCount`.

### Deleted: `hooks/usePersistedAgentBrowserSelection.ts` (−46)

**What it did:** stored the selected tag per workspace in `localStorage` under `agentBrowserSelection` and restored it on load.
**Who relied on it:** `AgentBrowser.tsx` only.
**Where that went:** no replacement. The tag filter now resets on reload. Stale `localStorage` entries are left in members' browsers and are harmless.

### The 12 restored app files

`git restore` returned each to its HEAD content and `rm` removed the five new files from the tree; they live on only inside the patch. `git status` shows no tracked change and nothing staged.

## 4. Architecture impact

**Nothing is deployed or committed.** If the patch is applied later, this is where it sits.

```mermaid
flowchart LR
  subgraph before["Before (HEAD)"]
    CP1[ConversationPage] --> CC1[ConversationContainerVirtuoso]
    EXT1[extension ConversationContainer] --> CC1
    CC1 --> CV1[ConversationViewer]
    CC1 --> H1[header + InputBar + suggestion card]
    CC1 --> ABC[AgentBrowserContainer]
    ABC --> AB[AgentBrowser]
    AB --> WEB[WebAgentBrowser]
    AB --> MOB[MobileOrExtensionAgentBrowser]
    WEB --> SH[agent_browser/shared]
    MOB --> SH
    AB --> PH[helpers/agents.ts]
    AB --> PS[usePersistedAgentBrowserSelection]
  end
```

```mermaid
flowchart LR
  subgraph after["After (draft patch)"]
    CP2[ConversationPage] --> CC2[ConversationContainerVirtuoso]
    EXT2[extension ConversationContainer] --> CC2
    CC2 --> CV2[ConversationViewer]
    CC2 --> HS[HomeScreen]
    HS --> ANS[ActivationNextSteps]
    HS --> HG[HomeGreeting]
    HS --> IB[InputBar surface=raised]
    HS --> AG[AgentGallery]
    AG --> AT[AgentTile]
    AG --> CD[CreateDropdown]
    AG --> MD[ManageDropdownMenu]
    AG --> ADM[AgentDetailsDropdownMenu]
    AG -->|?agentDetails=| SHEET[AssistantLayout AgentDetailsSheet]
    HG --> GR[greetings.getGreetingForName]
  end
```

- **Layers.** Presentation only, inside `front/components`. No API route, type contract, migration, env var or config changes. One new exported symbol on a shared component (`InputBarProps`, `surface`) and one optional prop on two dropdowns.
- **Direct callers.** `ConversationContainerVirtuoso` is used by `ConversationPage` (SPA) and by the extension's `ConversationContainer`, which passes `suggestion` / `onDismissSuggestion`. Both props are still accepted and rendered.
- **Shared component.** `InputBar` is used across the app; the default path is byte-for-byte the old class string.
- **Contracts kept.** Hash key `selectedTab` and its values; `#agent-input-header` element id; the welcome-tour refs; analytics object names and extra keys; `draftKey="home-new-conversation"`.
- **Contracts changed.** Hash default `favorites` → `all`. `#selectedTab=` with an unknown value now falls back to `all` instead of the first non-empty tab.
- **Code removed.** Seven pre-existing files (1,388 lines). See §6 for the merge consequence.
- **Not in the patch.** The sidebar, the top navigation pills and the shell are untouched.

## 5. Pros and cons

**Pros**

- `HomeScreen.tsx`: the empty-conversation branch drops from ~70 lines of inline JSX in `ConversationContainer` to one element with six props.
- `HomeGreeting.tsx` + `greetings.ts`: the first line of the home screen no longer changes on every load and no longer leads with an emoji.
- `AgentGallery.tsx` `AGENT_FILTERS` default: a workspace with one favorite no longer opens on a single card; the team is visible.
- `sortAgents`: favorites lead the default ordering, so starring an agent still puts it first.
- `AgentTile.tsx`: one component replaces `AssistantCard`-in-`CardGrid` plus a separate mobile layout; the tile is a real `<button>`.
- `AgentGallery.tsx` loading branch: skeletons instead of a spinner, with a `role="status"` label.
- `InputBar.tsx` `surface`: the raised composer is opt-in and leaves every conversation view alone.
- Empty states now say why a list is empty (no favorites, no match, nothing editable).

**Cons**

- `AgentGallery.tsx` `AgentGrid` key: the grid remounts on each search keystroke; fine for dozens of agents, wasteful for hundreds.
- `sortAgents`: `rankAgentsByPopularity` (usage over time, feedback) is replaced by raw `messageCount`, which favours old agents.
- Deleting `shared.tsx`: tag browsing by group ("Most popular", "Others") is gone; custom tags still filter.
- Deleting `usePersistedAgentBrowserSelection.ts`: a chosen tag filter no longer survives a reload.
- `AgentTile.tsx`: the author line (`lastAuthors`) is no longer shown on the home screen; it remains in the details sheet.
- `AgentGallery.tsx` search: a subsequence match on name + editors + description can return loose matches, and search behaviour now differs from agent search elsewhere in the app.
- `HomeGreeting.tsx`: new copy ("What are we working on?", "Working late") is a product-voice decision nobody has made yet.
- `HomeScreen.tsx` glow: a second decorative colour (violet) enters a palette that is otherwise stone + one accent; it is also the only place in the app with a gradient backdrop.
- Seven pre-existing files deleted: any upstream merge that still modifies them will stop on a modify/delete conflict.
- The global agents ("Uday", the helper) appear as tiles in "All" once expanded, next to a composer that already has Uday selected.

## 6. Risks & follow-ups

**Status: do not apply the patch as saved.** The re-read in §3 found the following. They are left unfixed on purpose, because the user asked that nothing go into the app before review.

| # | Where | Problem | Fix when re-applying |
|---|---|---|---|
| **D1** | `AgentGallery.tsx` → `AgentTile.tsx` | **Bug.** The tile's "⋯" calls `onMoreClick(agent.sId)` (a string), but the gallery's `handleMoreClick` expects the agent object. Clicking "⋯" would track an empty event and set `?agentDetails=undefined`. This is also a type error (`tsgo` should report it). Never exercised in the preview. | Make the tile prop `onMoreClick: (agent) => void` and pass `agent`. |
| **D2** | `HomeScreen.tsx` / `ConversationContainer.tsx` | **Regression.** Picking a tile no longer scrolls back to the composer. The old `AgentBrowserContainer.handleAgentClick` called `smoothScrollIntoView` on `#agent-input-header` first. Visible on short screens, after scrolling, and on phones. | Scroll to `#agent-input-header` before `setSelectedSingleAgent`. Correct the comment on `AgentGalleryProps`. |
| **D3** | `ConversationContainer.tsx` | Unused `useEffect` import. Fails biome and possibly `tsgo`. | Remove it. |
| **D4** | `ConversationContainer.tsx`, `AgentTile.tsx`, `HomeScreen.tsx`, `greetings.test.ts` | Never formatted; `HomeScreen` import out of order; several lines over 80 columns. | `npm run format:changed`. |
| **D5** | `InputBar.tsx`, `AgentTile.tsx` | Duplicate `"w-full flex-1 self-stretch"` in the raised branch; inaccurate `showMore` comment. | Tidy. |
| **D6** | `HomeScreen.tsx` | The glow position was changed after every screenshot was taken. The five "after" images show the earlier glow (sitting higher, with a faint flat edge at the top of the panel). | Re-capture. |

Other risks, if the direction is approved:

- **Unverified by machine.** No typecheck, lint, test or build has run on this code. D1 shows there are likely more findings.
- **Unverified by interaction.** Only the default, freshly-loaded state was captured. Not exercised: clicking a tile, search, sort, filters, tag chips, Show all, right-click menu, Create / Manage, the extension's suggestion card, the activation banner, every empty state, the loading skeletons.
- **Mobile.** Headless Edge clamps its window to 496px and the attempts to emulate 390px did not render. At 496px the page rendered with row-style tiles and no errors, but horizontal fit could not be judged. The extension panel was never rendered.
- **Accessibility.** No keyboard-only or screen-reader pass; contrast of the muted date line and the `bg-selected` pill was not measured.
- **Sidebar.** Deliberately unchanged in this pass, so the left fifth of the screen still looks like the competitor's. That is the next design question if the main area is approved.
- **Date formats.** The eyebrow uses `Intl` with `"en"`; the sidebar's date groups come from `moment`. They may format differently on some locales.
- **Upstream merges.** If the seven deleted files are still modified upstream, the next absorb will stop on modify/delete conflicts; resolve by keeping the deletion.

Suggested order after a review that approves the direction: fix D1–D5 → `format:changed` → `npx tsgo --noEmit` in `front` → run `greetings.test.ts` → re-apply the preview harness and click through the list above → capture phone and extension → then review the sidebar.

## 7. Verification

**Run, with results.**

| Check | Command | Result |
|---|---|---|
| App tree is clean | `git status --short \| grep -v '^??'` | no output |
| Nothing staged | `git diff --cached --stat` | no output |
| Patch matches the tree it came from | `git apply --check .scratch/home-redesign/home-redesign.patch` | passed |
| Branch and commit unchanged | `git log --oneline -1`, `git branch --show-current` | `1be501e381`, `ws-4/uday-docs-site` |
| Draft renders, dark, 1600×900 | preview harness, request/error log grep | 0 misses, 0 page errors, 0 console errors |
| Draft renders, light 1600×900, dark and light 1920×1080 | same harness | screenshots captured; the error log was **not** read for these three |
| Narrow viewport, 496px | headless Edge with console logging | page rendered; one pre-existing tiptap warning ("BubbleMenu component is not rendered inside an editor…", from untouched `InputBarContainer`); no page errors |
| Baseline matches the user's screenshot | `screenshots/before-dark.png` | same structure: greeting, composer, "Chat with…", search + Create + Manage, tabs, one favorite card |

The harness: the real `front-spa` Vite dev server on `127.0.0.1:3099` with one module injected before the app that answers `/api/*` from fixtures and passes everything else through; screenshots taken with headless Edge through WSL interop. Fixture data: 10 agents (one favorite, two tags, two global), 20 conversations (3 titled), 4 spaces, an admin with full permissions on an unlimited plan. The "Introducing Pods" card at the bottom-left of every screenshot is the app's real new-user banner triggered by that fixture state, not part of the design. The agent names are borrowed from the screenshot; everything else is invented.

**Not run.**

- `npx tsgo --noEmit` — and D1 means it would fail.
- `npm run format:changed` / biome — and D3, D4 mean it would fail.
- Any test, including the new `greetings.test.ts`.
- `front-spa` production build; the extension build (it compiles the same components with its own CSS entry).
- Any click, key press or hover in the preview.
- A true phone-width capture; the extension panel.
- Any accessibility check.

**Side effects.** The preview server re-optimised `front-spa/.vite` (git-ignored; a normal dev run re-optimises again). The preview server and a short-lived static server are stopped. `C:\Users\Public\uday-shots\` was created for screenshots and a throwaway browser profile and has been removed; the headless browser never used the user's own browser profile.

**To preview again after a review.** Apply the patch to a scratch checkout, fix D1–D5, then `node .scratch/home-redesign/serve.mjs` from the repo root and open `http://127.0.0.1:3099/w/<any-id>/conversation/new?__theme=dark` (`__theme=light` for light). `shot.sh <url> <name> [w] [h]` writes a PNG through headless Edge.
