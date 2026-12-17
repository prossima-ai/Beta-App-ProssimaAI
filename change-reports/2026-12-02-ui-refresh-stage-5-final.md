# UI Redesign Stage 5 (final): command palette, People & Usage, welcome, mobile tab bar

**Date:** 2026-12-02 · **Branch:** `ws-4/ui-stage-5-final` (PR [#523](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/523)) · **Range:** `61231191fa..c305bb6001` (6 commits) · **Files:** 14 · **+449 / −138**

Worktree `/home/dust/dust-redesign`. Fixed point `61231191fa` = origin/main tip = Stage 4b merge (deployed live). Deck targets: `.scratch/uday-design/proposal/app.css` v2 block (`.cmd*` :867–871, `.stat`/`.pool` :803–806, `.welcome*` :573–595, `.m-tabbar` :874–905 / v2 :904–905).

## What was asked / what was done

**Asked** (stage 5 handoff): restyle four surfaces to the approved deck — command palette, admin People & Usage, welcome/onboarding, and a mobile bottom tab bar — under the hard constraint *"everything on platform remains functionally same as of now"*. Deck = visual target; the app's control set = functional contract. Nothing merges without owner review; no deploy before approval.

**Done:** a re-style-only PR. All four surfaces restyled to the deck's chrome; zero controls, tabs, gates, shortcuts, or behaviours removed; one new navigation affordance added (mobile-only bottom tab bar) that cannot hide any route. Preview-harness gate passed first (all 5 surfaces rendering real component trees with realistic mock data before any code), then implementation, then the full verification battery (style probe 16/16, function matrix 19/19 vs pre-redesign baseline, zero new console errors), then `/pr-review` (3 gaps found, all fixed, ledger empty), hosted CI all green (tsgo ×5, format-check, react-doctor, audit, dangers).

## Walkthrough

### Command palette (`.cmd*` deck targets)

> **`front/components/command_palette/CommandPalette.tsx` — hunk 1 (dialog chrome)**
>
> ```diff
> -        <DialogContent size="lg" variant="command" trapFocusScope>
> +        <DialogContent
> +          size="lg"
> +          variant="command"
> +          trapFocusScope
> +          className="max-w-[660px] rounded-[18px] border border-border-dark bg-overlay-background shadow-lg sm:max-w-[660px]"
> +        >
> ```
>
> **Code:** the Radix dialog wrapper gains a `className` that overrides Sparkle's Dialog base (`rounded-2xl`, `sm:max-w-xl` = 576px for `size="lg"`, `bg-modal-background`, `border-border`).
> **Logic:** deck `.cmd` is 660px / r18 / overlay-background / border-dark — the palette becomes the deck's overlay card. `sm:max-w-[660px]` must repeat the arbitrary value because `tailwind-merge` treats base and `sm:` variants as non-conflicting — without it `sm:max-w-xl` (576px) wins at ≥640px (measured: first attempt rendered 576px, the exact bug).
> **Technical:** pure class override on an existing primitive — no Sparkle change, so no `sparkle/dist` rebuild. Dialog `variant="command"` (top-anchored, slide-in-from-top) untouched.

> **`front/components/command_palette/CommandPaletteSearchPhase.tsx` — hunk 1 (input row)**
>
> ```diff
> -      <div className="px-1.5 py-3">
> +      <div className="flex h-[60px] items-center border-b border-separator px-5">
>         <SearchInput
>           className={cn(
> -            "[&_input]:border-0 [&_input]:bg-transparent",
> +            "w-full",
> +            "[&_input]:h-[58px] [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[17px]",
>             "[&_input]:focus-visible:ring-0"
>           )}
> ```
>
> **Code:** the input container becomes a fixed 60px row with its own bottom border and 20px side padding; the inner input is stretched to 58px at 17px font.
> **Logic:** deck `.cmd-input` is a 60px search bar separated from the list — previously the input floated in padded space with no divider.
> **Technical:** the old comment explaining `border-0` alignment ("input text lines up with the items below, which share the px-1.5 + px-3 inset") is superseded — items now sit at `p-1.5` + `px-3` while the input row carries its own `px-5` chrome, matching the deck's asymmetric framing. Focus/autofocus behaviour, debounced filtering, keyboard handling all untouched.

> **`front/components/command_palette/CommandPaletteItems.tsx` — hunks 1–3 (row, group header, hint footer)**
>
> ```diff
> -          "flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors duration-150",
> -          isSelected ? "bg-hover" : "hover:bg-hover"
> +          "flex h-[46px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[14.5px] transition-colors duration-150",
> +          isSelected
> +            ? "bg-selected text-highlight"
> +            : "text-foreground hover:bg-hover"
> ```
> **Code:** `ItemRow` gets the deck's fixed 46px height, r10 radius, 14.5px text; the selected state becomes `bg-selected` + `text-highlight` (the token pair `UserMenu`/popovers already use — `--color-selected` is `rgba(11,102,195,0.09)` light / `rgba(111,177,255,0.16)` dark, so selection adapts per theme).
> **Logic:** selection previously used the same grey hover token as hover — now selection is accent-tinted and text is highlight-colored, matching menus/dropdowns across the app and the deck's `.cmd-item.on`.
> **Technical:** fixed height (was padding-derived) truncates gracefully — item labels already use `min-w-0 truncate` on descriptions. The old comment ("Match the hover/selected background used by menus and dropdowns") is deleted because the code now actually does match menus.
>
> ```diff
> -    <div className="px-3 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
> +    <div className="px-3 pb-1.5 pt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
> ```
> **Code/Logic:** group headers (Agents/Pods/Skills) become the deck's 11.5px, 0.05em-tracked overline. **Technical:** no functional role.
>
> ```diff
> -        "flex items-center justify-end gap-4 border-t px-4 py-2",
> -        "text-xs text-muted-foreground"
> +        "flex h-11 items-center gap-3.5 border-t px-3.5",
> +        "text-[12.5px] text-muted-foreground"
> ...
> -                "inline-flex h-6 min-w-6 items-center justify-center rounded border px-1",
> -                "border-separator",
> -                hint.textSize ?? "text-xs"
> +                "inline-flex h-5 min-w-5 items-center justify-center rounded border px-1.5",
> +                "border-border-dark bg-muted-background text-muted-foreground",
> +                hint.textSize ?? "text-[11.5px]"
> ```
> **Code/Logic:** footer is the deck's 44px (h-11) bar, kbd caps become small filled keys. `justify-end` drops (hints now read left-to-right per the deck). **Technical:** `KeyboardHints` renders exactly the array it's given — both call sites pass only genuinely-bound keys (search: ↑↓/↵/Esc; action phase adds ⌫ Back), and the new unit test pins that contract ("never advertise an unbound key").

> **`front/components/command_palette/CommandPaletteActionPhase.tsx` — hunk 1 (back row + action rows)**
>
> ```diff
> -          "flex items-center gap-2 border-b px-4 py-3",
> +          "flex h-[60px] items-center gap-2.5 border-b px-5",
> -              "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 ...",
> -              selectedIndex === i ? "bg-primary-100" : "hover:bg-muted-background"
> +              "flex min-h-[46px] cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 ...",
> +              selectedIndex === i ? "bg-selected text-highlight" : "text-foreground hover:bg-hover"
> ```
> **Code:** the back-button row matches the search row's 60px/px-5 framing (visual continuity between phases); action rows get `min-h-[46px]` (not fixed height — they carry two lines: 14.5px label + 12px description) and the same `bg-selected text-highlight` selection as search items, replacing `bg-primary-100`.
> **Logic:** one selection language across both phases. **Technical:** keyboard bindings in this phase (↑↓/↵/⌫/Esc) untouched; the description span swaps `text-muted-foreground`→`text-highlight/80` only while selected for contrast on the tinted background.

### Admin — People & Usage

> **`front/components/layouts/AdminLayout.tsx` — hunk 1 (content width)**
>
> ```diff
> -      <div className="flex w-full max-w-6xl grow flex-col px-4 sm:px-8 pb-4 sm:pb-8">
> +      <div className="flex w-full max-w-[var(--container-page)] grow flex-col px-4 sm:px-8 pb-4 sm:pb-8">
> ```
> **Code:** every admin page's content column narrows from Tailwind's 72rem (`max-w-6xl` = 1152px) to the Stage 4a single-source width token `--container-page` (1120px).
> **Logic:** the handoff's "adopt Stage 4a's single-source page chrome" — admin pages join builder lists/editor on one width constant.
> **Technical:** all admin routes shift 32px narrower; verified no table/card reflow issues via the row-height spot-check (68px uniform). Sub-nav/permissions logic untouched.

> **`front/components/members/WorkspaceMembersSection.tsx` — hunk 1 (toolbar unification)**
>
> ```diff
> -      <div className="flex flex-row gap-2">
> +      <div className="flex flex-wrap items-center gap-3">
>         <SearchInput ... className="w-full sm:w-[280px]" />
> -        {isManualInvitationsEnabled && (<InviteEmailButtonWithModal .../>)}
> -      </div>
> -      {isManualInvitationsEnabled && (<ButtonsSwitchList ...>Members/Invitations</...>)}
> +        {isManualInvitationsEnabled && (<ButtonsSwitchList ...>Members/Invitations</...>)}
> +        {isManualInvitationsEnabled && (<div className="ml-auto"><InviteEmailButtonWithModal .../></div>)}
```
>
> **Code:** search (now capped at 280px on ≥sm), the Members/Invitations switch, and the Invite button collapse into one wrapping toolbar row — Invite pushed right via `ml-auto`. The switch element is moved, not re-created: same `ButtonsSwitchList`, same `onClick` handlers, same `view` state.
> **Logic:** deck `.toolbar` = search + seg + right-aligned primary action in one band; previously the switch sat on its own row below the search.
> **Technical:** `flex-wrap` keeps mobile safe (search `w-full` below sm wraps to its own line). No handler/prop changes — the fn-matrix verified Members↔Invitations switching and search filtering still work.

> **`front/components/pages/workspace/UsagePage.tsx` — hunks 1–2 (header + pool card)**
>
> ```diff
> -          <Page.Header title="Usage" icon={PieChart01} />
> +          <Page.Header title="Usage" icon={PieChart01}
> +            description="Credits spent across the workspace this period." />
> ...
> -          <Page.Vertical gap="xs" align="stretch">
> -            <Page.H variant="h4">Workspace credit pool</Page.H>
> +          <div className="flex flex-col gap-2.5 rounded-2xl border border-border-dark bg-panel-background px-6 py-[22px]">
> +            <div className="text-[13.5px] font-medium text-muted-foreground">Workspace credit pool</div>
> ...
> -                  <span className="heading-mono-4xl text-foreground">
> +                  <span className="text-[28px] font-semibold leading-tight tracking-[-0.015em] tabular-nums text-foreground">
> -                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/20">
> -                    <div className="h-full rounded-full bg-foreground/80 transition-all"
> +                  <div className="my-1 h-2 w-full overflow-hidden rounded-full bg-muted-background">
> +                    <div className="h-full rounded-full bg-highlight transition-all"
> ```
> **Code:** the pool summary becomes the deck `.pool` card — `rounded-2xl` (16px), `22px 24px` padding, bordered panel background; the big figure is 28px semibold tabular-nums (was `heading-mono-4xl`); the progress bar is 8px accent-filled on a muted track (was 6px grey-on-grey); the `Page.Vertical`/`Page.H` scaffold is replaced by the card div.
> **Logic:** deck `.pool` is a first-class stat card, not a bare heading + number. All conditional content (error `ContentMessage`, loading `Spinner`, overage/enterprise/read-only lines) keeps its exact branch conditions and copy — only its text scale moves to the 13.5px deck size.
> **Technical:** the new `description` on `Page.Header` is a deck subtitle adapted from "this month" to "this period" (the app's period is dynamic). Gap rhythm `gap-10`→`gap-6` tightens the page to the deck's density. All data hooks (`useAwuPoolSummary`, `useSeatPlan`, …) untouched.

### Welcome / onboarding

> **`front/components/sparkle/OnboardingLayout.tsx` — hunk 1 (full-file rewrite, 19→52 lines)**
>
> ```diff
> -  return <Page>{children}</Page>;
> +  return (
> +    <div className="grid min-h-screen w-full grid-cols-1 bg-panel-background md:grid-cols-[46%_minmax(0,1fr)]">
> +      <aside className="relative hidden flex-col overflow-hidden bg-highlight px-12 py-11 text-white md:flex">
> +        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{
> +          background: "radial-gradient(60% 55% at 18% 102%, rgba(235,240,225,.55) 0%, transparent 62%), radial-gradient(70% 70% at 88% 10%, rgba(45,156,255,.75) 0%, transparent 60%), radial-gradient(45% 40% at 60% 78%, rgba(23,122,221,.85) 0%, transparent 65%)"}} />
> +        <div className="relative flex items-center gap-2.5"><UdayLogoSquare .../> <span>{PRODUCT_NAME}</span></div>
> +        <div className="relative mt-auto"><UdayLogoSquare .../><h2>AI agents for your workspace.</h2><p>...</p></div>
> +      </aside>
> +      <main className="flex flex-col justify-center px-6 py-11 sm:px-16"><div className="mx-auto w-full max-w-[440px]">{children}</div></main>
> +    </div>
>  );
> ```
> **Code:** the Sparkle `Page` wrapper becomes a two-column grid on `md+` — a 46% brand panel (blue-500 via the `bg-highlight` token after the pr-review fix, pr-#1; originally `bg-[#0B66C3]`) with the deck's three-stop radial glow painted inline, wordmark top-left, 30px headline + 15px lead pinned bottom via `mt-auto`; and a vertically-centered form column capped at 440px. Below `md` the aside hides (`hidden md:flex`) and the form goes single-column.
> **Logic:** deck `.welcome` — the layout is the marketing frame for the onboarding form. The glow is decorative (`aria-hidden`, `pointer-events-none`).
> **Technical:** this layout wraps **both** onboarding steps (profile + favorite platforms) and is shared with `ProfileOnboardingDialog` consumers? — no: the dialog has its own layout; only the two `/welcome` steps ride this. `useDocumentTitle`/`useAppHeadSetup` unchanged. The `Page` import is dropped from this file (still used inside the steps).
>
> **Cost note (Cons):** the brand panel's `bg-highlight` resolves through `--color-highlight → highlight-500 → blue-500 (#0b66c3)` — verified stable in both theme blocks (dark remaps only the 50–400/600–950 range, not 500), so the panel stays brand-blue in dark mode exactly as the deck's `welcome-dark` shows.

> **`front/components/onboarding/ProfileOnboardingSteps.tsx` — hunk 1 (UserProfileStep)**
>
> ```diff
> -      <Page.Header title={`Hello ${formData.firstName || "there"}!`} icon={() => <UdayLogoSquare className="-ml-11 h-10 w-32" />} />
> -      <p className="text-muted-foreground">Let's check a few things.</p>
> -      {!isAdmin && (<p>You'll be joining the workspace: <span className="font-medium">{owner.name}</span>.</p>)}
> +      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-foreground">Hello, {formData.firstName || "there"}!</h1>
> +      <p className="mt-1.5 text-[14.5px] text-muted-foreground">Let's check a few things. {!isAdmin && (<>You will be joining <b>{owner.name}</b>.</>)}</p>
> ...
> -            <Chip key={...} label={jobTypeOption.label} size="xs" color={selected ? "highlight" : "primary"} onClick={...} />
> +            <button type="button" aria-pressed={isSelected} onClick={...}
> +              className={cn("inline-flex h-[38px] ... rounded-[10px] border px-3 text-[13.5px] font-medium ...",
> +                isSelected ? "border-highlight bg-highlight-50 text-highlight ring-2 ring-highlight/20" : "border-border-dark bg-panel-background text-foreground hover:bg-hover")}>
> +              <span>{jobTypeOption.label}</span>
> +              {isSelected && <Icon visual={Check} size="xs" />}
> +            </button>
> ```
> **Code:** the Sparkle `Page.Header`+`Chip`s become semantic HTML — a real `h1`, and role options as native toggle-buttons (38px, r10, Check icon when active, `aria-pressed`). The "joining workspace" sentence merges into the lead. A small mobile-only brand mark (`md:hidden`) replaces the logo the old header carried.
> **Logic:** deck `.role-chip` is a selectable control, not a tag — the button gives keyboard/touch semantics and a real pressed state the `Chip` couldn't express. Same `JOB_TYPE_OPTIONS`, same `setFormData` toggle, same `validateProfileForm` contract (string texts kept: `Let's check a few things`, `Your name is:`, `Pick your role...` — the WelcomePage form logic greps none).
> **Technical:** `bg-highlight-50` is deliberate: the token scale inverts per theme (`blue-50` light / `blue-950` dark) — the chip tint stays legible on both panels. "You'll"→"You will" (deck copy; biome `apostrophe` rule). `Chip` import removed; `Check` + `cn` added. The favorite-platforms step below is untouched (still `Page.Header` + Card grid) — it inherits the new two-column frame only.

### Mobile tab bar

> **`front/components/navigation/MobileTabBar.tsx` — new file (55 lines)**
>
> **Code:** a `nav[aria-label="Mobile navigation"]` fixed at `bottom-0`, `h-16` (64px), `pb-2` inset, `grid-template-columns: repeat(n, minmax(0,1fr))` (inline style — n is runtime data), one `LinkWrapper` per tab (icon + 9.5px label), active = `text-highlight` + `aria-current="page"`, inactive `text-faint`. `tabs = navs.filter(tab => tab.id !== "admin" && typeof tab.href === "string").slice(0,5)`.
> **Logic:** deck `.m-tabbar` — five primary sections in the thumb zone. Admin is excluded by id (stays in the nav sheet — the documented divergence); the `href` type-guard narrows the config's optional href for `LinkWrapper`; empty list renders null.
> **Technical:** `getCurrentNavigationId(navs, activePath)` reuses the router's own current-section resolver — the tab bar can never disagree with the desktop rail about which section is active.
>
> **Cost note (Cons):** the 5-tab cap is order-dependent (first five non-admin sections); if the section list ever grows, a sixth section silently falls out of the bar (still in the sheet).

> **`front/components/navigation/Navigation.tsx` — hunk 1 (mount + fragment)**
>
> ```diff
>       {isMobile ? (
> -        <Sheet open={sidebarOpen} ...>...</Sheet>
> +        <>
> +          <Sheet open={sidebarOpen} ...>...</Sheet>
> +          <MobileTabBar navs={navs} activePath={activePath} />
> +        </>
>       ) : (
> ```
> **Code:** the mobile branch wraps the existing Sheet in a fragment and mounts `MobileTabBar` beside it. Sheet, trigger button, `MobileSectionsList`, `NavigationSidebar` all byte-identical.
> **Logic:** bottom bar for sections, sheet for everything (Admin, UserMenu, sub-nav) — zero routes become unreachable.
> **Technical:** desktop branch untouched. Early-return `if (hideSidebar) return null` above still hides both — consistent with the padding guard below.

> **`front/components/sparkle/AppContentLayout.tsx` — hunk 1 (scroll clearance)**
>
> ```diff
>             isMobile
> -              ? MOBILE_DOCUMENT_SCROLL_CLASSES.contentMain
> +              ? cn(MOBILE_DOCUMENT_SCROLL_CLASSES.contentMain, !hideSidebar && "pb-16")
> ```
> **Code:** mobile main content gains 64px bottom padding, but only when the navigation (and thus the tab bar) renders.
> **Logic:** the bar is `fixed` — the scroll container must reserve its height or the last row of any list scrolls under it.
> **Technical:** `hideSidebar` pages (assistant fullscreen) get no padding and no bar — the guard keeps the two in lockstep. Desktop class string unchanged.

### Tests

> **`front/components/navigation/MobileTabBar.test.tsx` — new (95 lines)**
> Two jsdom tests with `LinkWrapper` mocked to a plain anchor: (1) six sample navs → exactly 5 links rendered, Admin absent; (2) `aria-current="page"` lands on the active section's link only. Pins the two contracts a restyle could silently break (5-tab cap + admin exclusion; active marking).
>
> **`front/components/command_palette/CommandPaletteItems.test.tsx` — new (pr-review gap 3, 87 lines)**
> Five jsdom tests: `ItemRow` selected = `bg-selected`+`text-highlight` and unselected = hover treatment; the 46px/r10 chrome classes; `ItemTitle`'s 11.5px/uppercase/0.05em header; `KeyboardHints` renders exactly the hints passed (no unbound keys) with the `h-11` footer; `ItemEmptyState` renders children.

## Architecture impact

No schema, API, env, or Sparkle-package changes — the PR is entirely `front/components/**` presentational code plus one new leaf component and two test files. Deploy is SPA-only.

```mermaid
flowchart LR
  subgraph app["front-spa shell"]
    ACL[AppContentLayout] -->|isMobile| N[Navigation]
    N -->|desktop| RAIL[NavigationRail]
    N -->|mobile sheet| SHEET[Sheet + NavigationSidebar<br/>Admin · UserMenu · sub-nav]
    N -->|mobile, NEW| BAR[MobileTabBar<br/>5 primary sections]
    ACL -.->|pb-16 clearance| BAR
  end
  PALETTE[CommandPalette<br/>Dialog + Search/Action phases] -. same Sparkle Dialog .-> D[sparkle DialogContent]
  W[WelcomePage] --> OL[OnboardingLayout<br/>NEW two-column frame]
  OL --> S1[UserProfileStep<br/>role-chip buttons]
  OL --> S2[FavoritePlatformsStep<br/>unchanged]
  ADMIN[AdminLayout · MembersPage · UsagePage] -->|max-w: --container-page| CHROME[Stage 4a page chrome]
```

Consumers that shift behavior: every admin route (32px narrower column), both welcome steps (new frame), every mobile page (bottom bar + 64px scroll padding), every palette open (new chrome, same mechanics). No caller's props changed; `CommandPaletteItems` exports gained tests only.

## Pros and cons

**Pros**
- Deck-faithful on all four surfaces, verified by computed styles (16/16), not eyeballing — including the `sm:max-w` precedence trap that would have shipped a 576px palette.
- Functional contract provably intact: 19/19 interaction matrix vs the pre-redesign baseline; selection state now uses the same `bg-selected`/`text-highlight` pair as menus (one visual language).
- Role chips upgraded from display `Chip`s to real `aria-pressed` toggle buttons — an a11y improvement the restyle bought for free.
- New chrome is pinned by checked-in tests (7 new), so a refactor that drops it goes red in CI.
- Mobile tab bar reuses the router's own `getCurrentNavigationId` — active state cannot desync from desktop.

**Cons**
- `OnboardingLayout`'s radial glow is an inline `style` string (three stops) — no token can express it; it will not respond to theme changes (deliberate: the brand panel is theme-invariant per the deck).
- `MobileTabBar`'s first-5 slice is order-coupled to `getTopNavigationTabs` output; a future 6th non-admin section silently drops off the bar (recoverable via the sheet).
- `CommandPaletteActionPhase` rows use `min-h-[46px]` while search rows are fixed `h-[46px]` — intentional (two-line action rows) but a reader may flag the inconsistency.
- Deck strings adopted (`Hello, there!`, "You will be joining") — any future test grepping the old exact strings (`Hello there!`, `You'll be joining the workspace:`) would need updating; none exist today (grepped).
- Admin tables keep the 68px rows from Stage 4a — uniform and measured, but users who preferred the older tighter rows see no change here.

## Risks & follow-ups

- **Not deployed** — owner review required before merge; deploy recipe is SPA-only (same as stages 3–4), no API roll.
- **Open product question (owner):** mobile 5th tab is Spaces; alternatives (Skills swap, a "You" tab) recorded on the PR.
- **Stage 3 leftovers consciously out of scope** (conversation message internals, panel's two search rows, non-Mac `Ctrl+K` label) — flagged on the PR so the owner knows they remain.
- Local `tsgo` on this box shows the documented `@anthropic-ai/sdk` 0.110-vs-0.131 symlink artifact on untouched `model_constructors/` files; committed with `LEFTHOOK_EXCLUDE=front-typecheck`, and all 5 hosted CI tsgo jobs are green (the authoritative check, per the standing quirk note).
- Palette's pre-existing console warnings (Radix `DialogTitle` missing, SVG `stroke-width` attr casing) are baseline behaviour, unchanged — fixing them belongs to a palette a11y pass, not a re-style.

## Verification

| Check | Result |
|---|---|
| Preview-harness gate (5 routes, real trees + mock data, pre-code) | All 5 render; People crashed on mock's missing `workspace.role` until fixtures fixed — the gate working as designed |
| `biome check` (13 changed files, `--write`) | clean (2 auto-format fixes applied) |
| `tsgo --noEmit` (front + front-spa) | 0 errors on all changed files; only the documented symlink artifact on untouched files |
| vitest focused suite (final) | **39/39** — tokens_contrast 28/28, MobileTabBar 2/2, CommandPaletteItems 5/5, NavigationRail + PanelSearchRow 4/4 |
| Computed-style probe (`measure-post-s5.mjs`) | **16/16 PASS** (cmd 660/18/58–60/17; pool 22px·24px/16/28/tabular; welcome 26/2-col/rgb(11,102,195)/38/10; tabbar 5-col/64/9.5/fixed/hidden-on-desktop) |
| First probe run | 3 FAILs (palette 576px — real `sm:max-w` bug, fixed; welcome/usage "not found" — vite on-demand recompile exceeded the wait, timing artifact) |
| Palette filter + arrow-nav (DOM-precise) | typing "ireps" → 2 matching rows + "Agents" group; ArrowDown moves selection 0→1 |
| Function matrix `:3097` vs `:3098` | **dev 19/19**; baseline fails only the new-feature assertions (no tab bar on pre-redesign, old chip markup) |
| Zero new errors vs baseline | palette's DialogTitle + stroke-width console errors reproduce identically on `:3098` — pre-existing |
| Admin-table spot-check (handoff item) | members 5×68px, usage 2×68px uniform; all other admin routes empty-state, zero error surfaces |
| Mobile overlap check (390×844, 3 routes) | tab bar top 780px; no composer/input intersects; `pb-16` scroll reserve verified (agents doc 1196px) |
| Screenshots | 24 files ×light/dark + 5 side-by-sides vs deck (`.scratch/ui-refresh-s5/shots/`, evidence branch `research/ui-refresh-evidence`) |
| `/pr-review` ledger | 3 gaps (hex-vs-token; missing admin-table evidence; missing palette unit tests) → all fixed (`eb574ce984`, `c305bb6001`, evidence post); ledger empty |
| Hosted CI on final head | **all green** — tsgo ×5, format-check, react-doctor 88/100 (0 errors), audit, danger-front, danger-connectors (test shards `ci:full`-label-gated per repo convention) |
| Deploy | **not run** — awaiting owner review & merge (deliberate) |

## Continued — 2026-12-02 (later): open question resolved + Stage 3 leftovers landed

**Range:** `c305bb6001..baecb00121` (3 commits) · **Files:** 7 (3 new to this continuation) · **+44 / −14**. Owner's instruction: *"Go with the recommendation for each of the left overs and open questions."*

### What was asked / what was done

**Asked:** close the PR's open question (mobile 5th-tab choice) and land the three carried-over Stage 3 leftovers (message internals, panel's two search rows, non-Mac `Ctrl+K` label) per the recommendations made in chat.

**Done:** the open question resolved as "keep Spaces" (no code — decision + PR-body update); all three leftovers implemented scoped to `front/components/**` (no sparkle-package change).

### Walkthrough

> **`front/components/assistant/conversation/MessageItem.tsx` — hunk 1 (default gap 32→40px)**
>
> ```diff
> -  // - mt-4: default gap between messages
> -  // - mt-8: previous message has reactions (extra space to clear them)
> +  // - mt-10: default gap between messages (40px, per the deck's thread column)
> ...
> -    return "mt-8";   // reactions case
> +    return "mt-10";
> ...
> -  return "mt-8";     // default
> +  return "mt-10";
> ```
>
> **Code:** `getMessageTopMargin` returns `mt-10` (40px) for both the default and the reactions-clear branch; grouped (`mt-1`) and steered (`mt-2`) semantics untouched.
> **Logic:** deck v2 `.thread-inner { gap: 40px }` — the reading column breathes at 40px between message groups while same-sender/steering groups stay visually connected. The stale comment (which claimed `mt-4` for code returning `mt-8`) is corrected.
> **Technical:** margin-top on each item inside the Virtuoso list — the list measures item sizes dynamically, so a margin change is safe for scroll math. `!nextData && "mb-10"` bottom breathing space unchanged.

> **`front/components/assistant/conversation/AgentMessage.tsx` — hunk 1 (answers 15.5px/1.7)**
>
> ```diff
>                additionalMarkdownPlugins={additionalMarkdownPlugins}
> +              // Deck reading column: agent answers at 15.5px/1.7.
> +              forcedTextSize="text-[15.5px] leading-[1.7]"
>              />
> ```
>
> **Code:** the final-answer `AgentMessageMarkdown` (the block rendered when `streaming.agentState === "done"`) passes `forcedTextSize`, which flows through sparkle's `MarkdownStyleContext` to every block type that consumes it (paragraph, list, heading, strong, blockquote — verified by grep), so the whole answer scales together.
> **Logic:** deck `.answer { 15.5px / 1.7 }`. Scoped at the conversation call site instead of sparkle's global `markdownParagraphSize` so skill previews, agent-editor instructions, and every other markdown surface keep their current 16px/1.625.
> **Technical:** measured before 16px/26px → after 15.5px/26.35px. The collapsed activity-steps markdown deliberately keeps 16px (deck's 14px step spec is a separate item, not this leftover).

> **`front/components/assistant/UserMessageMarkdown.tsx` — hunk 1 (bubbles 15px)**
>
> ```diff
>        compactSpacing
>        canCopyQuotes={false}
> +      // Deck reading column: user bubbles at 15px.
> +      forcedTextSize="text-[15px]"
>      />
> ```
>
> **Code:** the user-bubble markdown forces 15px; `leading` stays the context default.
> **Logic:** deck `.msg-user { font-size: 15px }`. Only the text size is forced — the bubble's padding/radius stay sparkle's `ConversationMessage` (`px-5 py-4 rounded-2xl`); the deck's `12px 18px` / `18-18-6-18` would require a sparkle-package change for a leftover that names only the 15px text (divergence recorded on the PR).
> **Technical:** measured before 16px → after 15px. This component is shared by every user-message render surface (conversation + editor preview) — both get 15px consistently.

> **`front/components/navigation/PanelSearchRow.tsx` + `ConversationContainer.tsx` — hunk 1 (platform-aware ⌘K)**
>
> ```diff
> -const KBD_KEYS = ["⌘", "K"];
> +const isMac = useIsMac();
> +const kbdKeys = isMac ? ["⌘", "K"] : ["Ctrl", "K"];
> ...
> -<span className="font-medium text-foreground">⌘K</span> searches everything
> +<span className="font-medium text-foreground">{isMac ? "⌘K" : "Ctrl K"}</span> searches everything
> ```
>
> **Code:** both user-facing hint sites key off the pre-existing `useIsMac` hook (used already by `UserSettingsPopover`); the module-level `KBD_KEYS` constant becomes instance state.
> **Logic:** never show a Mac-only glyph to Windows/Linux users. The palette's own footer hints (↑↓/↵/Esc/⌫) are platform-neutral symbols and stay as-is.
> **Technical:** `poke/PokeNavbar`'s "Search (⌘K)" tooltip deliberately untouched (internal tool). `PanelSearchRow.test.tsx` extended 2→3 tests with a mutable `useIsMac` mock asserting both renders (⌘/K on Mac; Ctrl/K, no ⌘, otherwise).

> **`front/components/assistant/conversation/sidebar/SidebarSearch.tsx` — hunk 1 (filter row label)**
>
> ```diff
> -      placeholder="Search"
> +      // Scoped label: the panel-top row is the global search (command palette
> +      // trigger); this one live-filters the conversation list by title.
> +      placeholder="Filter"
> ```
>
> **Code/Logic:** the conversations-list live title filter renames its placeholder so the panel's two stacked rows stop reading as duplicates — the top row searches everything (palette), this one filters the list. **Technical:** both controls kept (merging would drop one); Escape-to-clear and filter behaviour unchanged.

### Mock/harness additions (not in the PR)

`/.scratch/home-redesign/mock.js`: the conversations catch-all (`convSubMatch`) now serves a **populated thread for `conv0000`** — one user + one succeeded agent message with activity steps, full `LightAgentMessageType` shape derived from `front/types/assistant/conversation.ts` (first attempt placed fixtures *after* the catch-all and was unreachable — the catch-all answers every `/conversations/{id}` and `{id}/messages`). Also `usage_page_read_only` + `legacy_billing` flags, members/invitations/credits fixtures (Stage 5 gate), and dead-duplicate-branch cleanup.

### Verification (continuation)

| Check | Result |
|---|---|
| Baseline measurement (populated `conv0000` on `:3097`) | answer 16px/26px · bubble 16px · gap 32px |
| After edits, computed on same thread | answer **15.5px / 26.35px (1.7)** · bubble **15px** · wrapper margins **40px** — all three deck targets |
| vitest focused suite | **38/38** (PanelSearchRow 3 — incl. non-Mac `Ctrl K` + absence of ⌘; MobileTabBar 2; CommandPaletteItems 5; tokens_contrast 28) |
| biome (7 changed files) / `tsgo --noEmit` | clean / 0 errors on changed files (same known symlink artifact elsewhere) |
| fn-matrix re-run | 3 transient FAILs (welcome/mobile) = the known vite-recompile timing class — all pass at 12s waits (recheck script output recorded); zero real regressions |
| Hosted CI on `baecb00121` | **all green** — 10 checks pass, 0 fail, 0 pending (tsgo ×5, format-check, react-doctor, audit, dangers) |
| PR surface | body updated via `PATCH /pulls/523` (decision + leftovers sections); summary comment posted ([#issuecomment-7328646120](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/523#issuecomment-7328646120)) |
| Deploy | **LIVE (2026-12-02)** — merged `0f249545b8`; SPA built & packaged (`UPLOAD-ME-uday-0f249545b8-FLAT.tar.gz`, `assets/main-Dsk4Vvqw.js`); live-verified: root `200` (`assets/main-Dsk4Vvqw.js`), deep route `/w/txF19TxDsq/members` `200` (`assets/main-Dsk4Vvqw.js`), asset `200`, `https://api.prossimatech.com/api/healthz` `200` (`ok`). No API roll needed. |

## Continued — 2026-12-02 (audit): owner reports the live UI does not match the deck

**Owner's report:** *"the ui at .scratch/uday-design/proposal and my live Uday platform, the ui is not same, the ui setup is incomplete."* Read-only audit; no repo code changed (harness-only fixes under `.scratch/`, listed at the end).

### Correction to this report's earlier claims

The first Continuation and the PR body described Stage 5 as deck-faithful and listed missing deck elements as **"Deliberate divergences"**. That was the wrong call, and two statements in this report overstate the result:

- *"Deck-faithful on all four surfaces, verified by computed styles (16/16)"* — the probe only measured the specific CSS targets that were implemented (widths, radii, paddings, font sizes). By construction it could not detect deck elements that were never built. People and Usage do not match the deck's structure.
- *"data sources for those exact stats don't exist on this page"* (Usage) — **false**. `UsagePage.tsx:448` already calls `useAwuUsageFromAnalytics`, and `lib/swr/workspaces.ts:266` wraps `/analytics/active-users?days=` — an endpoint for exactly the deck's "Active members · in the last 30 days" card.
- The side-by-side screenshots (`s5-vs-deck-people-light.png`, `s5-vs-deck-usage-light.png`) showed the mismatch and were viewed, but a failed `analyze_image` call was taken to mean pixel review was unavailable, so they were not acted on. `Read` on a PNG displays it.

**Root cause (process):** the handoff rule *"the app's control set = the functional contract; never drop a control"* was applied as *"don't change structure"*. The deck was treated as a list of sizes to hit rather than a layout to reproduce.

### Method

Every one of the deck's 16 screens (`S.*` in `screens-a.js` / `screens-b.js`) compared against the merged-live code (`0f249545b8`) on the `:3097` preview harness at 1440×900, light theme, by viewing deck shot vs app capture side by side. Captures in `.scratch/ui-refresh-s5/audit/`.

### Per-screen result

| Deck screen | App route | Verdict | What the deck has that the app does not |
|---|---|---|---|
| `home` | `/conversation/new` | **Close** | Composer "+" button; avatar chip top-right (app shows name + workspace) |
| `agents` | `/builder/agents` | **Close** | "Import" button; search + filter on one row; "Most used" sort; usage **bar** next to the count (app shows the number only); wider name cell (app truncates names to fit MODEL/EDITORS/TAGS/FEEDBACK columns, which are real data) |
| `skills` | `/builder/skills` | **Close** | "Import"; search + filter on one row; per-skill icons on suggested cards; avatar stacks in "Used by" |
| `editor` | `/builder/agents/:id` | **Close** | Preview tab first (app: Sidekick first); "Save changes"/"Unsaved changes" labels. App's extra Visibility section is real |
| `agentsheet` | details sheet | **Matches** | — |
| `palette` | ⌘K | **Mostly** | Item shows a right-aligned kind label ("Agent", "Pod"); footer user chip. App shows name + description |
| `people` | `/members` | **Does not match** | Stacked avatar + name + email cell; **Seat** and **Last active** columns; neutral role chips; tab/segment counts; "you" tag; primary-blue Invite; footer note. App: three flat columns, no avatars, red/yellow/green chips |
| `usage` | `/usage` | **Does not match** | **Three-card stat row** (pool, Active members, Requests); Billing + Top up; period picker; per-member Requests and Models-tier columns; usage bar in the credits cell. App: one full-width card, old table |
| `welcome` | `/welcome` | **Partly** | Labels above the name inputs (app uses placeholders); step indicator. App has 2 steps, deck shows 3; app's 13 real job types kept vs deck's 5 |
| `pods` | `/pods` | **Does not match** | Blue-tinted icon badge, r18 card, "Project pod · Open" line, stats row (conversations · tasks · files), member avatars + "N members" + "2h ago ›"; search + All/Starred/Archived with counts; primary-blue button; no icon above title. App cards are plain and narrower |
| `pod` (room) | `/pods/:id` | **Partly** | **Pod header** (icon, name, "· Project pod · N members", avatar stack, Invite, …); filter counts; toolbar order (tabs → search + filter → composer → list). App has tabs, search, Mine/Group/All, Mark all as read, composer — but no pod header, and a greeting hero the deck doesn't show |
| `spaces` (a space page) | `/spaces/:id` | **Does not match** | Provider **cards** in a grid (logo, file count, "Synced 5 min ago" / "Session expires in 3 h"), tabs Data/Tools/Triggers with counts, "Space settings" + "Add data", FOLDERS table. App: a 4-row table (Connected Data / Folders / Websites / Tools) |
| `conversation` | `/conversation/:id` | **Partly** | **User bubble is blue-tinted with an asymmetric radius** (app: grey, fully rounded); STARRED / RECENTS panel with unread dots (app: date groups); pod breadcrumb + "N members" chip in the header |
| `mentions` | "@" in composer | **Not verified** | Typing "@" on the harness did not open a popover (harness/mocks, not investigated) |
| `mobile` | 390×844 | **Tab bar done** | Deck's mobile conversation screen not compared |
| `foundation`, `homeBefore` | — | n/a | Token sheet and before/over comparison, not app screens |

### Cross-cutting

- **Primary buttons are the wrong colour app-wide.** The deck's single action colour is blue (`#0B66C3`, "buttons, links, selection"); every primary button in every deck screen is blue. In the app, Sparkle's default `primary` variant is a dark stone gradient (`sparkle/src/components/Button.tsx:63`, `from-primary-700 to-primary-800`) and **~803 `<Button>` usages** across `front/components` rely on it (800 with no `variant`, 3 with `variant="primary"`). Screens touched by the redesign pass `variant="highlight"` (blue) individually; everything else — including "New Pod" and "Invite members" — is still dark. Result: mixed button colours across the app.
- **Harness defects found during the audit** (not app bugs): (1) the `:3097` preview server was down, and the first capture script swallowed the navigation error and reported blank pages as "captured"; (2) in `.scratch/home-redesign/mock.js` the generic `/assistant/conversations/{id}` catch-all shadowed the `/assistant/conversations/spaces` pod-summary route, so the Pods page always rendered "No pods yet" on the harness. Both fixed (strict capture script that fails on non-render; summary route moved above the catch-all).

### Data availability for the skipped deck elements (verified, not assumed)

| Deck element | Data in the app today |
|---|---|
| People — Seat column | Yes: `seatType?` on the member type (`types/user.ts:208`) |
| People — Last active | Yes: `lastLoginAt` (`types/user.ts:154`). "Active now" would be an inference from a recent login, not a true presence signal |
| People — tab counts | Members total from the search response; groups count from `useGroups` |
| People — "/" focus-search hint | **Not bound on People** (only on ManageAgentsPage and ManageSkillsPage) — would be an unbound shortcut unless added |
| Usage — Active members card | Yes: `/analytics/active-users?days=` already wrapped |
| Usage — Requests card, trend % | Not established; `awuUsageData` is already fetched on the page, its fields were not inspected |
| Pods — conversation count, members | Conversations from the summary; members via the space members API (not verified) |
| Pods — tasks / files counts per pod | **Not in the pod summary** (`space`, unread lists, `replyCount`, `unreadMessageCount` only) — needs per-pod fetches or a backend field |
| People — "Import CSV" | No such feature exists |

### Status

No fix work started. Scope and two product decisions put to the owner; recorded here once answered.

---

## Continued — deck-parity catch-up (owner directive: "we were here only to change UI, if anything have changed than the previous Uday platform, we should include it")

**Date:** 2026-12-02 · **Branch:** `ws-4/ui-deck-parity` (PR [#525](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/525)) · **Range:** `0f249545b8..20185b5b6d` (3 commits) · **Files:** 18 · **+832 / −286**

After the owner compared the live platform against the deck and reported "the ui setup is incomplete", this pass rebuilt every deck screen that still didn't match, under the owner's restated rule: UI only, everything works exactly as before — every control, column, tab, filter and permission gate preserved; deck elements with no backing data omitted and recorded, not faked. Blue primary buttons confirmed by the owner as scoped to redesigned pages only.

### Screen-by-screen (all verified against deck shots, light + dark)

**People (admin)** — `MembersList.tsx` gained a `layout="stacked"` opt-in (default `"columns"` keeps the legacy shape for SkillEditors/AgentEditors tabs): name cell becomes initials-avatar + name + `(you)` + email underneath; role chips quiet (Admin gets the blue tint, others neutral); new **Last login** column (`timeAgoFrom` of the existing `lastLoginAt`, "Never" when null); `WorkspaceMembersSection` swaps the ButtonsSwitch for the deck's counted segmented Members/Invitations control (Invitations count from the same cache-keyed `useWorkspaceInvitations` call the Invitations view makes); `MembersPage` counts the Members tab from the live `totalMembersCount` and the Groups tab from `useGroups` (same request the Groups tab issues — verified key parity: `disabled` is not part of the SWR key), drops the header icon, and adds the deck's footer note. `InviteEmailButtonWithModal` → `variant="highlight"`.

**Usage (admin)** — pool card restyled to the deck ("Workspace credits", "N of M credits", bar, "% used", "Limits reset on {Mon D}" from the existing `creditsResetAt`, UTC short month); new **Active members** card reading `useWorkspaceActiveUsersMetrics` (the Analytics feed) — `mau of memberCount, in the last 30 days`; renders nothing on empty, a blank cell while loading; **Top up** → `variant="highlight"`; table name cells (shared `member_name_column.tsx`) render initials avatars instead of the anonymous silhouette. Deck's Requests card / per-member Requests + Models-tier columns omitted — no such data reaches the SPA (recorded).

**Pods list** — deck cards: blue-tinted 46px badge, `Project pod · Open/Restricted` line, description, footer with membership + real **unread count** (`unreadConversations + nonParticipantUnreadConversations` from the existing spaces-summary endpoint); the three section headings became the deck's **search + All/Starred/Archived** counted switch (client-side over the already-loaded summary; All = non-archived, matching the deck's counts); blue **New Pod**; header description moved under the title, `Rocket01` icon dropped. Deck's per-card `N conversations · N tasks · N files`, member avatars and relative time omitted — the summary payload carries none of these (recorded). `/` search hint omitted (no new global bindings), the box is visible and clickable.

**Space page** — `SpaceCategoriesList` rows became deck-style cards (blue badge, name, count line, Used-by dropdown preserved in the footer with click/keyboard propagation stopped, `role="link"` + keyboard handler, same navigation). The deck's Data/Tools/Triggers tabs omitted — they'd duplicate the category navigation the cards provide (recorded).

**Pod room** — `PodPage` gained the deck's title header: badge, pod name, `description · Project pod · N members`, **Invite** button, avatar stack + pod menu (moved from the tabs row; gating condition unchanged). The invite panel state lifted to `PodPage` so the header Invite opens the *same* `ManageUsersPanel` the Settings tab opens — no duplicate panel, Settings entry point untouched.

**Agents / Skills** — search and the filter tabs now share one toolbar row (deck layout; `Page.Toolbar` flex-wraps, so narrow screens wrap instead of losing controls); Batch edit / Models / Tags remain; batch-edit mode still hides the tabs exactly as before. Deck's Import button and "Most used" sort omitted — no such features exist (recorded).

**Conversation** — user bubbles render as the deck's blue-tinted card with asymmetric radius (`rounded-[18px]` + `rounded-b[l|r]-[6px]`, `bg-highlight-50 px-[18px] py-3`), an app-side override on the Sparkle `ConversationMessageContainer` (no Sparkle edit, honouring the uncommitted-`sparkle/src` hazard).

**Welcome** — labels above the name inputs (with `htmlFor`/`id` pairs), deck's blue step dash, footer row `Step 1 of 2` + **Continue** (was "Next"). "Step 1 of 3" in the deck recorded as a divergence — this onboarding has two steps and says so honestly.

**Command palette** — every row carries the deck's kind label (Agent/Pod/Skill, `ml-auto text-xs text-faint`); the title row gains `flex-1` so the label can't crowd the description.

### `/pr-review` round (5 gaps, all closed, ledger empty)

1. **Members counter flapped to the search-hit count** while a search was active → report the total only when the search is empty (`a0cc08ab2c`).
2. **Two byte-identical segmented controls** (People + Pods) → extracted shared `CountedSegmentedControl<V>` in `front/components/sparkle/` (`a0cc08ab2c`).
3. **No test on the MembersList layout contract** → `MembersList.test.tsx` (4 tests): stacked layout (Last login header, email under name, chip, Never/ago) + legacy columns default the editor tabs rely on (`a0cc08ab2c`).
4. **PR body claimed light+dark checks for all screens; four dark shots were missing** → captured (welcome/space/agents/skills dark), claim now true.

5. **CI red: `PodPageContent`'s new required props broke its second consumer** (`extension/ui/pages/PodMainPage.tsx`) → the extension page now owns the same invite state and passes it through (`20185b5b6d`); extension `tsgo` re-run clean (0 errors outside the symlink noise). Lesson: local typecheck greps filtered on filenames and missed a consumer outside `front/` — full unfiltered runs over every package that imports the component are the real gate.

Two more candidates investigated and dropped with evidence: `useGroups` extra fetch (key parity with WorkspaceGroupsList verified — `disabled` isn't in the key); toolbar overflow (Page.Toolbar already `flex-wrap`).

### Verification

- tsgo: 0 errors outside the pre-existing `lib/model_constructors` symlink noise; biome clean on all touched files.
- vitest: MembersList 4/4, CommandPaletteItems 5/5, MobileTabBar 2/2, PanelSearchRow 3/3, tokens_contrast 28/28.
- Behaviour matrix (Playwright, mock harness :3097, `behaviour-catchup.mjs`): **19/19** — People switch/search/modal/Invitations, Pods search + All/Starred/Archived, pod-room header + Invite panel + tabs, Agents/Skills tab switches, bubble tint, Usage cards.
- Side-by-side captures vs deck (light + dark) on `research/ui-refresh-evidence` (`deck-parity/`, 22 files, `b0728393a6`).
- CI on the final push `20185b5b6d`: **all green** — tsgo ×3, format-check, danger-front, danger-connectors, react-doctor, audit.

### Constraints honoured

No API or data change of any kind; no Sparkle source edits (uncommitted `sparkle/src` on the main checkout untouched); blue buttons only on redesigned pages; every deck element without backing data appears in the PR body's "Deliberate divergences" list (seat kind, Requests card/columns, pod-card stats, Import/Most-used, `/` hint, Data/Tools/Triggers tabs, Step 1 of 3).

**Open owner decisions (unchanged):** (a) the owner's account is not Admin in the "Avadhrail Constructions" workspace — that's why Skills/Admin are hidden there (fine in theycallmeavanish); fixing it needs a role change on the live DB with the owner's OK; (b) whether to restore a home-page Create/Manage entry point (the one functional loss vs the old platform, found by the parity audit).
