# UI refresh stage 2 — home-emptiness (route-aware panel default + deck-faithful home)

**Task:** stage 2 of the approved redesign — the deferred item from 1b: the navigation panel opens only where it helps (closed on the near-empty home), and the home itself converges to the approved deck (greeting + composer + hint + account chip + glow; agent grid removed).
**Date:** 2026-11-30 · **Branch:** `ws-4/ui-home` (PR [#518](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/518), rebased on `origin/main` `b662591822`) · **Range:** `b662591822..0146e9713b` (1 commit)
**Files:** 10 (4 modified, 6 deleted) · **+103 / −1,218**
**Status:** MERGED `df650eb742` (owner-authorized, 2026-11-30) — CI green, pr-review ledger emptied and summary posted. **DEPLOYED + LIVE-VERIFIED:** operator uploaded `.scratch/UPLOAD-ME-uday-df650eb-FLAT.tar.gz`; served `main-BMAtRu5Q.js` / `ConversationPage-DvtU9kLf.js` / `PostHogTracker` / `client` / `index` chunks all byte-match the local build (md5), `AppIcon_180.png?v=3` intact, stage-2 hint line present in the served ConversationPage chunk, routes 200. One verification gotcha recorded: the first "truncated chunk" reading was our own curl `--max-time 30` cutting the 4 MB download — always size-compare via full GET (or md5), never a timed-out fetch.

## What was asked / what was done

**Asked:** the owner approved the deck's home ("a greeting, the composer, and nothing else", panel closed on home — `U.shell("conversations", "", …, { panel: false })` in the prototype) and set the convergence contract: "make sure the ending is same as we discussed."

**Done:** the route-aware panel default, the deck-faithful home body, the dead agent-browser layer removed with its last consumer, and a red-first unit seam for the home predicate. The deck-convergence map (all 16 screens → stages) ships in the PR so the remaining path to the approved ending is explicit.

## Walkthrough

### `front/components/navigation/config.ts`

`isHomeConversationRoute(currentRoute)` — `matchesRoutePattern(currentRoute, ["/w/[wId]/conversation/new"])`, exported next to `isPodsSectionRoute` (same helper pattern).
- **Code:** pure predicate; concrete SPA paths and the Next.js pattern form both match (matchesRoutePattern handles both).
- **Logic:** the workspace index redirects to `conversation/new` — that page is "home". One source of truth so the provider and any future consumer agree.
- **Technical:** exact-pattern match (`$`-anchored) — `conversation/newXYZ` and deeper paths don't match; `conversation/conv123` doesn't either.

### `front/components/navigation/DesktopNavigationContext.tsx`

`DesktopNavigationProvider` becomes route-aware: `routeDefaultOpen = isHomeConversationRoute(router.pathname ?? "") ? false : defaultOpen`; state initialises from it; an effect re-applies it on route change **unless** `hasUserToggledRef.current` — set by `setIsNavigationBarOpen` and `toggleNavigationBar`.
- **Code:** `useAppRouter` for the pathname (SPA actual path; the provider sits above the router layout so pathname is available by render time), ref guard, memo'd context value unchanged in shape.
- **Logic:** the deck's rule "the panel opens only where it helps and is closed on the home screen"; user intent (rail toggle / ⌘⇧B) takes precedence for the rest of the session — the app never fights the user.
- **Technical:** the escape hatch makes the change non-hostile: a user who wants the panel open on home gets it, persistently, with zero persistence machinery. NoOp provider (share/auth surfaces) untouched.

### `front/components/assistant/conversation/ConversationContainer.tsx` (home branch only)

The no-conversation branch: `<>` → `relative isolate` wrapper; glow div (two token-driven radial washes, `color-mix(in srgb, var(--color-blue-400) 16%, transparent)` + green at 13%, `blur(14px)`, `-z-10`, `aria-hidden`); `UserMenu` chip anchored `absolute right-0 top-0 z-30 hidden md:block` (fed by `useUser()` for the full `UserTypeWithWorkspaces` shape); hint line `p` (`@ mentions an agent or a colleague · ⌘K searches everything`) after the composer; `AgentBrowserContainer` removed with its `onAgentConfigurationClick` wiring (`setSelectedSingleAgent`/`InputBarContext`/`toRichAgentMentionType` imports dropped as orphaned).
- **Code:** the wrapper's `isolate` creates the stacking context that lets the glow sit at `-z-10` above the page background but below the content.
- **Logic:** the deck home: greeting, composer, hint, account chip, glow. Agent selection moves to @-mentions (deck's mentions screen) and ⌘K — the hint line teaches both.
- **Technical:** `UserMenu` on mobile stays hidden (`hidden md:block`) — the mobile sheet already hosts the user menu; glow uses only token vars with alpha in `color-mix`, so both themes follow their ramps (deck parity: deck's glow blue rgba(45,156,255) ≈ the dark-theme `--color-blue-500` #3492ef).

### Deleted: `AgentBrowserContainer.tsx`, `agent_browser/{AgentBrowser,WebAgentBrowser,MobileOrExtensionAgentBrowser,shared}.tsx`, `hooks/usePersistedAgentBrowserSelection.ts`

Home was the only consumer of each (repo-wide grep, including each other). `shared.tsx`'s only external reference was a bundler test fixture path (checked).
- **Technical:** −~1000 lines of dead UI reachable only from a screen that no longer renders it.

### `front/components/navigation/config.test.ts`

New `isHomeConversationRoute` describe block (2 tests, 9 assertions).
- **Verification:** red-first — tests fail on main (export absent), green with the change.

## Architecture impact

```mermaid
flowchart LR
  R[Route change] --> P[DesktopNavigationProvider]
  P -->|isHomeConversationRoute| D{routeDefaultOpen}
  D -->|user has not toggled| S[isNavigationBarOpen := route default]
  D -->|user toggled once| K[keep user choice]
  S --> N[Navigation rail+panel]
  K --> N
```

- **Callers:** only `Navigation.tsx` consumes the context value; its interface is unchanged (same three fields), so no consumer edits.
- **Deploy surface:** SPA-only. No API/worker/schema/env changes.
- **Behaviour matrix:** home → closed (until toggled); every other section → open (until toggled); any manual toggle → sticky for the session.

## Pros and cons

**Pros**
- Home matches the approved deck exactly in structure; the panel reappears contextually (deck rule) instead of always.
- Toggle-wins escape hatch: zero persistence, zero fighting-the-user edge cases.
- ~1000 lines of dead agent-browser UI removed with proof of orphanhood.
- Pure predicate + tests: the home definition is now executable spec.

**Cons**
- Home no longer surfaces agent discovery (grid) — by deck design; discovery = @ mention/⌘K/Agents section. If the owner misses it, the deck's mentions screen is the stage-3 answer, not a grid restore.
- The route default re-applies on every home↔section navigation until first toggle (intended, but worth knowing in review).
- Glow is an inline-style gradient (deck parity) rather than a utility class — fine, but if a third glow appears, extract a `home-glow` utility.

## Risks & follow-ups

- The node_modules incident (docs-branch lockfile reconciliation gutting the shared tree) is an environment repair, not shipped code — recorded here because future sessions must know the shared checkout now matches **origin/main's** dep set (docs branch will need its own reinstall when resumed).
- Stage 3 (typography/density + panel chrome) is the next convergence step per the map in the PR.

## Verification

| Check | Command / method | Result |
|---|---|---|
| Typecheck front | `npx tsgo --noEmit` (log to file, true exit echoed) | exit 0, 0 errors |
| Typecheck front-spa | same | exit 0, 0 errors |
| Lint | `biome check` on the 4 modified files | clean (one import-sort/`--write` pass; 2 stale biome-ignore suppressions removed after the fix rework made deps exhaustive) |
| Nav unit tests | `vitest --run components/navigation/` | 18/18 (16 config incl. the 2 new `isHomeConversationRoute` tests + 2 NavigationRail from the #505 merge) |
| Red-first | same test with `config.ts` stashed | exactly the 2 new tests fail (export absent), 16 pass otherwise; restored → 16/16 |
| Colour guard | `vitest --config vitest.design-tokens.config.mjs --run` | 28/28 — glow uses token vars via `color-mix`, no new colours |
| Harness — route defaults | scripted (playwright, real app + mock): home → conversation → home | panel width 0 → 276 → 0 |
| Harness — user override | rail-button open on home, then client-side nav Pods → Conversations | 276 → 276 → 276 (override sticks both directions) |
| Harness — keyboard | ⌘⇧B on home | 0 → 276 |
| Harness — home content | DOM asserts | chip present, hint line verbatim, "Chat with…" absent, glow div present |
| Deck fidelity | side-by-side compose (`s2-vs-deck-light2.png`) | rail/empty canvas/glow/centered greeting+composer/hint/chip all match; composer interior kept (functional constraint) |
| Mobile @390×844 | capture | home renders, rail hidden, no horizontal overflow |

**Environment incident (not shipped code):** the shared `/home/dust/dust` node_modules had been reconciled to the docs branch's older lockfile (partially — leaving `@types/*` and friends missing → 6,468 phantom tsgo errors), and the worktree's own root `node_modules` was a stale symlink-shadow dir. Repair: `npm ci` from origin/main's manifest pair over the docs checkout (manifests auto-restored after), worktree root `node_modules` → symlink to the rebuilt tree, `sdks/js` dist rebuilt from main content and rsynced into the docs checkout's gitignored `dist/` (docs' own `sdks/js` source lacks `whatsapp`/`cost_dashboard` entries that main's front needs). Session note for whoever resumes the docs branch: its `node_modules` now matches **main**, not its own lockfile.

**pr-review:** 2 gaps (both found by independent sub-agent reviews, usage-limit recovered) — programmatic fullscreen pin (fixed: only `toggleNavigationBar` arms the override), welcome-tour anchor orphan (fixed: re-anchored to the Agents rail item). Fixes in `dd723b9f0d`; ledger posted on the PR.

**CI incident, root-caused:** the `Typecheck (extension)` leg went red on `dd723b9f0d` (`window.DD_RUM does not exist` at `UserMenu.tsx:387/388`), rerun-confirmed deterministic. Root cause: stage 2 added `import { UserMenu }` to `ConversationContainer`, which the extension imports directly — pulling UserMenu into the extension's typecheck program for the first time; the extension's narrow tsconfig include (unlike spa's whole-`../front`) never had `front/global.d.ts`, so the `Window.DD_RUM` augmentation was missing. Main itself was green only because on main UserMenu wasn't yet in the extension program — a latent gap my import exposed. Fix `37e08cc809`: one line, `"../front/global.d.ts"` added to the extension include; red-first verified locally (reverting the line reproduces the exact CI errors).

**Evidence:** `research/ui-refresh-evidence` @ `7d223c97a7`, `.scratch/ui-refresh/03-home/` (9 screenshots incl. deck side-by-sides + PR diff).
**Deploy:** blocked on owner review; then the documented SPA bundle flow (no API roll needed).
