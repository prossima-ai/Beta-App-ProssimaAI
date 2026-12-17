# Change report — Uday whole-product redesign: a proposal for review (nothing applied to the app)

## 1. Header

| | |
|---|---|
| **Task** | "Would they be the best pick for our Uday Platform??" (brand colour and font sheets) · "the sidebar and the footer side including Agents - Favorites, Editable by me … gives feeling of dust.tt. Also other screens would also feel the same way" · "the gradient idea at the home screen is too good" · "change the whole UI UX a little bit but … authentic, aesthetic and premium … professional too. Provide me about all the screens now" |
| **Date** | 2026-11-25, evening, IST |
| **Branch** | `ws-4/uday-docs-site` |
| **Range** | Fixed point `1be501e381` = HEAD. **No tracked file changed. Nothing staged or committed.** Standing instruction from the previous task still applies: nothing goes into the app before review. |
| **Status** | Proposal, awaiting review. Interactive prototype + 29 screenshots + a palette test on the real app. |
| **Proposal (untracked)** | `.scratch/uday-design/proposal/` — `index.html`, `app.css`, `core.js`, `screens-a.js`, `screens-b.js`, generated `tokens.css` / `font.css` / `icons.js`, `assets/` (10 avatars, 2 "today" screenshots) |
| **Tooling (untracked)** | `.scratch/uday-design/tools/` — `build-tokens.mjs`, `build.mjs`, `extract-icons.mjs`, `icons.json`, `shot.mjs`, `capture-all.mjs`, `eval.mjs` |
| **Evidence (untracked)** | `.scratch/uday-design/shots/final/` (14 screens × light + dark, plus the deck) · `shots/real-*.png` (5 captures of the real app) |
| **Also touched** | `.scratch/home-redesign/serve.mjs` and `mock.js` (the preview harness from the previous task): one route and one switch added for the palette test |
| **Counts** | About 1,590 lines of prototype source, 393 lines of tooling, 113 lines of preview-only CSS; all outside the app |

## 2. What was asked / what was done

**Asked.** Three things. First, are the colours and type from the marketing site the right choice for the product? Second, the sidebar and the agents area still feel like the competitor, and the other screens will too. Third, rework the whole product a little, keep the home gradient, and show every screen.

**Done.** Built a standalone, clickable prototype of 14 screens in light and dark, using the real Uday logo mark, the real design-system icons and the real Geist font file. Nothing in the app was changed. The palette was also test-fitted onto the real app by swapping colour tokens only.

### Are the sheets the best pick?

**Fonts: yes.** Geist is already the app's font and the marketing site's font, so product and website match. The one change worth making is the weight scale: the sheet lists 480, 510, 560 and 630, and the app's theme defines 450 and 550. The proposal uses three weights only — 400, 500, 600 — which is enough and is simpler to keep consistent.

**Colours: yes as the brand anchor, with three changes.** The numbers below are computed WCAG contrast ratios (AA needs 4.5:1 for text, 3:1 for large text and UI edges).

| Pair from the sheet | Ratio | Verdict |
|---|---|---|
| White text on `#0B66C3` primary blue | 5.67 | Good. This should be the button and link colour. |
| White text on `#177ADD` (CTA gradient top) | 4.32 | Too low for normal-size text. |
| White text on `#2D9CFF` (CTA gradient bottom) | 2.87 | Fails both thresholds. |
| `#5B6170` primary muted on white | 6.20 | Good for secondary text. |
| `#637080` secondary gray on white | 5.05 | Good for labels. |
| `#8B97A6` caption gray on white | 2.97 | Fails both. Placeholders and disabled only. |
| Warning `#E7911F` on `#FDF8EC` | 2.34 | Unreadable. Needs a darker text colour. |
| Error `#A33226` on `#FDF1EF` | 6.25 | Good. |
| `#0B66C3` used as text on the ink colour (dark mode) | 3.25 | Too low. Dark mode needs a lighter blue for text. |

1. **Use the deep blue for actions, not the bright gradient.** White text on the gradient fails. The gradient is still used, as the glow.
2. **Keep caption gray out of running text.** It is fine for placeholders.
3. **The sheet has no dark theme and no complete status set.** The proposal adds a plum-black dark theme, a lighter blue for dark-mode text, and status pairs that all pass (success 5.76, warning 5.14, danger 6.25). The success pair could not be read from the sheet image, so it is my own.

The dark theme is built on the sheet's ink colour `#17121B`, which has a slight plum tint. That is what makes dark mode look different from the competitor's warm gray.

### What the proposal changes, screen by screen

| Screen | Today | Proposed |
|---|---|---|
| **Shell** | Sidebar on a canvas, content in a floating rounded panel | Seamless: tinted sidebar, white content, one hairline. More room, no box inside a box. |
| **Sidebar** | No logo. Three pill tabs (one labelled, two icon-only). Search + blue "New". | Uday mark and name, workspace switcher, search bar with ⌘K and a compact blue "+" button. Five labelled items: Work, Agents, Skills, Spaces, Admin. |
| **Home** | Emoji greeting, composer, "Chat with…" with tabs, search, sort and cards | Date line and a calm greeting, the same composer, a row of agent avatars ("Start with an agent"), then a "Recent" list. Glow in the brand's blue-to-sage gradient. |
| **Conversation** | Warm gray bubbles and cards | User messages in the brand's ice-blue tint, a tidy collapsible step list, brand-coloured source chips, a Files panel with tinted file icons. |
| **Agents** | Dense table with tabs | Title and one-line purpose, one filter control, a table with status chips and usage bars, a simple row menu. |
| **Agent details** | Right sheet | Same sheet, re-styled: identity, one primary action, tabs for Info, Insights, Triggers, Editors, Memory. |
| **Agent editor** | Two panels | Same two panels: form on the left, Preview / Sidekick / Insights on the right. |
| **Skills** | Table | Suggested skills as cards, then the table. |
| **Spaces** | Sidebar list plus tables | Same structure, with connected data shown as cards that carry a sync status. |
| **Pod** | Title bar with tabs | Pod header with member stack, tabs, a composer, conversations grouped by day. |
| **People, Usage** | Admin tables and a credit meter | Same content with the new tokens, segmented filters and a clear credit meter. |
| **⌘K palette** | Search box with three lists | Same three lists (agents, pods, skills), keyboard hints in the footer. |
| **Welcome** | Centred form | Brand panel in blue with the sunrise mark beside the form. |
| **Mobile** | Not captured from the app | Home and conversation at phone width, with a bottom tab bar. |

Every screen keeps the information architecture the app has today (tabs, columns, sections and labels come from the code). What changes is the presentation, plus the two structural moves: the shell, and the home screen.

### How to open it

Open `.scratch/uday-design/proposal/index.html` in a browser. From Windows:
`\\wsl.localhost\Ubuntu\home\dust\dust\.scratch\uday-design\proposal\index.html`.

- Top bar: switch screens, switch Light / Dark, and on Home press **Compare with today** to see the current app.
- Links inside the screens also navigate (sidebar items, "All agents", "New agent").
- Individual images are in `.scratch/uday-design/shots/final/`, named `<screen>-<light|dark>.png`.

## 3. Walkthrough

Everything here is new and untracked. Quoted lines are excerpts; `…` marks code left out.

### `tools/build-tokens.mjs` — single source of truth for colour (new, 217 lines)

```js
const A = "#0B66C3", A_HOVER = "#0959AF", A_PRESSED = "#084F9C", A_DARK_TEXT = "#6FB1FF";
export const tokens = {
  "panel-background": ["#FFFFFF", "#1A1520"],
  foreground: ["#17121B", "#F3F1F5"],
  "muted-foreground": ["#5B6170", "#ABA6B2"],
  "accent-tint": ["#EAF3FF", "#1B2740"],
  "accent-text": [A, A_DARK_TEXT], … };
```

**Code:** defines every token as a light/dark pair, the neutral and blue ramps, the glow gradients, and two emitters: `proposal/tokens.css` and `tokens/brand-override.css`. It also prints contrast ratios for the pairs in §2.
**Logic:** the sheet gives one value per colour. A product needs each colour split by role — a fill that carries white text, a text colour, a tint — and a dark counterpart. Keeping all of it in one file means the prototype and the real-app test cannot drift apart.
**Technical:** the neutral ramp keeps the app's existing lightness ladder and only changes the tint, with key steps pinned to the sheet's hex values. That is what lets the same values be mapped back onto the app's token names without touching components.

### `proposal/tokens.css` (generated, 67 lines) and `tokens/brand-override.css` (generated, 113 lines)

```css
:root, [data-theme="light"] { --ud-panel-background: #FFFFFF; … }
[data-theme="dark"]        { --ud-panel-background: #1A1520; … }
html:root { --color-stone-600: #5B6170; --color-blue-500: #0B66C3; … }
```

**Code:** the first file is what the prototype reads (`--ud-*`). The second re-declares the app's own token names (`--color-stone-*`, `--color-blue-*`, `--color-foreground`, …).
**Logic:** same values, two vocabularies. The override exists only to photograph the real UI in the new palette.
**Technical:** `html:root` and `html.dark` outrank the app's `:root` and `.dark` whatever the order the styles load in. The override is preview-only and is not how the change would ship.

### `proposal/index.html` — the review deck (new, 27 lines)

```html
<header class="deck"> … <button data-before-toggle>Compare with today</button>
  <button data-theme-toggle="light">Light</button> <button data-theme-toggle="dark">Dark</button> …
<div id="sizer"><div id="frame"></div></div>
```

**Code:** a fixed top bar and one 1440×900 frame that the screens render into. Four classic scripts follow; no build step, no server.
**Logic:** the reviewer flips screens and themes without leaving the page. `#bare=1` in the address hides the deck so a screenshot is exactly one screen.
**Technical:** loads from disk by double-click because the font is embedded and everything else is relative. The frame is scaled to fit the window with a CSS transform, so layouts are always computed at 1440px.

### `proposal/core.js` — helpers, shared data, shell, deck logic (new, 170 lines)

```js
const brand = (cls = "") => `<span class="brand ${cls}"><span class="logo-s"><svg viewBox="0 0 1024 1024">…UdayLogoSquare…</svg></span><span class="word">Uday</span></span>`;
const NAV = [["work","Work","IntersectUday","home"], ["agents","Agents","Robot","agents"], ["skills","Skills","PuzzlePiece01","skills"], ["spaces","Spaces","Planet","spaces"], ["admin","Admin","Settings01","people"]];
```

**Code:** small template helpers (icon, avatar, button, chip, keyboard key, avatar stack); the sample data (10 agents, 5 people, 5 recent conversations); `sidebar()` and `shell()`; and the deck's screen/theme state.
**Logic:** one sidebar function for every screen, so the shell is defined once. The data is invented but modelled on the user's own workspace, so the screens look like their real ones.
**Technical:** the mark is the real `UdayLogoSquare` artwork from `sparkle/src/logo/uday/`. **The word "Uday" is typeset in Geist, because the repo has artwork for the mark only and none for the lettering.** The address hash is read on load and on `hashchange`, which is what makes deep links and the capture script work.

### `proposal/screens-a.js` — home, conversation, agents, agent details, editor, skills (new, 312 lines)

Home, the part the user liked least before:

```js
<section class="home-section"><div class="sec-head"><h2>Start with an agent</h2><a class="link" data-go="agents">All agents</a></div>
  <div class="dock">${U.agents.slice(0, 8).map(dockAgent).join("")} <button class="dock-item"><span class="dock-av more">+2</span>…</button></div></section>
<section class="home-section"><div class="sec-head"><h2>Recent</h2> … <div class="recent-list">${U.recent.map(recentRow).join("")}</div></section>
```

**Code:** the hero (date, greeting, composer), a nine-column row of agent tiles, and a five-row recents list with unread dots.
**Logic:** replaces "Chat with…" — heading, search, sort, Create, Manage, three tabs and a card grid — with two things a home screen needs: start with an agent, or pick up where you left off. Search, sort and the full list move to the Agents screen.
**Technical:** the composer markup is shared with the conversation and the editor preview through one `composer()` function. Agent tiles are `<button>`s. This is a different answer from the saved patch in the previous report (a gallery with filter pills); if this direction is approved, that patch's gallery is superseded.

Conversation:

```js
<div class="msg-user">Good morning — what's moved on the tender pipeline since Monday?</div>
<div class="msg-agent">${aHead(a, "glm-5")} ${steps("Completed in 42s", "6 steps", […])} <div class="answer">…<table>…</table>…<span class="cite">IREPS</span>…</div> … ${aFoot(38)}</div>
```

**Code:** user messages as tinted bubbles on the right; agent messages as a header, a collapsible step list, the answer (with a table and source chips), generated-file chips and a quiet action row. A Files panel sits on the right.
**Logic:** keeps every element the real thread has, per the inventory, and changes only how they look.
**Technical:** the thread opens scrolled to its last message (`data-scroll-end` in `core.js`).

Agents, details, editor, skills:

```js
S.agents = agentsPage(true);                         // row menu open, to show the menu design
S.agentsheet = () => { const base = agentsPage(false)(); … };   // same page behind the sheet
```

**Code:** one `agentsPage` builder renders the list, with or without an open row menu; the details sheet is drawn over the version without it.
**Logic:** follows the real page's content — filters, columns (agent, model, status, editors, usage, updated) — in a lighter table.
**Technical:** the editor is a full page with no sidebar, as in the app.

### `proposal/screens-b.js` — spaces, pod, people, usage, ⌘K, welcome, mobile, foundation (new, 281 lines)

```js
S.palette = () => { … return S.home().replace("</main></div>", `${overlay}</main></div>`); };
S.welcome = () => `<div class="welcome"><div class="welcome-brand">${U.brand("on-blue")}<div class="mark"><svg viewBox="0 0 1024 1024">…UdayLogoSquareMonoWhite…</svg></div> <h2>AI agents for your workspace.</h2> …
```

**Code:** six list-style pages built from the same table, tabs and segmented-control styles; the ⌘K palette as an overlay on the home; a two-column welcome page; two phone frames; and a foundation page showing the tokens, the type scale and the components.
**Logic:** the welcome page is the one place the brand is allowed to be loud: blue panel, the sunrise mark at 210px, and the product's real tagline (`PRODUCT_TAGLINE`). "Uday" means dawn, which is also the idea behind the home glow — blue above, sage at the horizon.
**Technical:** the mobile frames are 390×780 boxes inside the same 1440×900 canvas, so the layout is computed at phone width without a separate capture.

### `proposal/app.css` — all styles (new, 719 lines)

```css
.app { display: grid; grid-template-columns: var(--sidebar-w) minmax(0, 1fr); height: 100%; background: var(--ud-panel-background); }
.sidebar { … background: var(--ud-sidebar-background); border-right: 1px solid var(--ud-separator); }
.glow { … width: min(900px, 98%); height: 400px; background: var(--ud-glow); filter: blur(14px); }
```

**Code:** base, deck, shell, sidebar, controls, and one block per screen. A small set of utilities (`row`, `grow`, `g8`, …) keeps the templates short.
**Logic:** every colour comes from `tokens.css`. No colour is written in a component rule except the shadows and the welcome page's fixed blue panel.
**Technical:** heights are percentage-based, not viewport units, so the same CSS works inside the scaled deck frame and in bare full-screen mode.

### Generated by `tools/build.mjs` — `proposal/font.css`, `proposal/icons.js`, `proposal/assets/av/`

**Code:** `build.mjs` embeds `front/public/static/fonts/GeistVariable.woff2` as a data URI, scans the screen files for icon names, writes the used subset of icons to `icons.js`, and copies the referenced avatars from `front/public/static/systemavatar/`.
**Logic:** the prototype uses the product's real font, icons and avatars, so what is reviewed is what the app would render.
**Technical:** the scan also picks up icon names held in data tables (the sidebar navigation list); the first version missed those and the page errored. It exits with a message if a name does not exist.

### `tools/extract-icons.mjs` and `tools/icons.json` — icon export (new)

**Code:** transpiles each file in `sparkle/src/icons/v2-stroke/` and `sparkle/src/logo/uday/` with esbuild, evaluates it against a tiny object factory, and serialises the result to SVG text: 1,200 icons and 14 logo variants.
**Logic:** gives plain SVG without a React runtime.
**Technical:** read-only against the repo. The first attempt used `react-dom/server` and failed on a module-loading clash; this version does not load React at all.

### `tools/shot.mjs`, `tools/capture-all.mjs`, `tools/eval.mjs` — capture (new)

**Code:** `shot.mjs` takes one screenshot with headless Chromium through `playwright-core`, waiting for a selector; `capture-all.mjs` captures all screens in both themes in one browser session; `eval.mjs` evaluates one expression in a page.
**Logic:** capture had to move off Windows Edge: that browser froze the page's timers, clamps its window to about 500px so a phone width was impossible, and its accelerated clock ran out while the dev server was still warming.
**Technical:** uses a Chromium headless shell downloaded into `~/.cache/ms-playwright` (266 MB). See side effects in §7.

### `.scratch/home-redesign/serve.mjs` and `mock.js` — preview harness (edited)

```js
if (url.startsWith("/__brand.css.txt")) { … res.end(fs.readFileSync(file)); }        // serve.mjs
if (params.get("__brand")) { realFetch0("/__brand.css.txt").then(… style.textContent = css …) }   // mock.js
```

**Code:** one new route that serves `brand-override.css`, and one address switch (`__brand=1`) that appends it to the page.
**Logic:** lets the real app be photographed in the proposed palette with no change to app files.
**Technical:** three diagnostic switches and an iframe route added while chasing the Edge freeze were removed again at the end; the harness was restarted and re-tested after the removal.

## 4. Architecture impact

**None on the app.** Nothing is imported, built or deployed from the proposal. If the direction is approved, this is what it would touch, in the order I would do it.

```mermaid
flowchart LR
  T["tokens.css / theme.css<br/>palette + dark theme"] --> SH
  SH["Navigation.tsx · NavigationSidebar.tsx<br/>navigation/config.ts"] --> H
  H["Home screen<br/>(replaces the saved patch's gallery)"] --> C
  C["ConversationViewer · MessageItem · UserMessage"] --> L
  L["ManageAgentsPage · builder layout · ManageSkillsPage<br/>spaces · pod · admin pages · CommandPalette · WelcomePage"]
```

| Step | What | Why this order |
|---|---|---|
| 1 | Palette and dark theme in `sparkle/src/styles/tokens.css` | Reaches every screen at once through the existing token names. The real-app test shows it works. |
| 2 | Shell: sidebar, primary navigation, labels in `navigation/config.ts` | The change the user noticed most. Touches every page but no page content. |
| 3 | Home screen | Depends on 1 and 2. Supersedes the gallery in the previous task's patch. |
| 4 | Per-screen polish | Independent of each other; can land one screen at a time. |

The proposed navigation, as drawn (only items that exist as routes today):

```mermaid
flowchart LR
  SB["Sidebar"] --> W["Work"] --> H["Home · Conversation · Pods"]
  SB --> A["Agents"] --> AL["Agents list · Editor · Details"]
  SB --> K["Skills"] --> SL["Skills list · Skill editor"]
  SB --> P["Spaces"] --> SD["Space detail"]
  SB --> M["Admin"] --> AD["People · Usage · Providers · Settings · Subscription · API"]
```

Agents and Skills exist as routes today (`/builder/agents`, `/builder/skills`) but are only reachable from a sidebar "…" menu. Promoting them to primary navigation is an information-architecture change, not only a visual one.

## 5. Pros and cons

**Pros**

- `core.js` `brand()`: the product finally shows its own identity; today's sidebar has no logo at all.
- `tokens` dark pairs: a plum-black dark theme that does not resemble the competitor's warm gray.
- `screens-a.js` home: nine controls on the old home become two clear actions.
- `screens-a.js` conversation: the brand's ice-blue tint for the user's own messages is a small, recognisable cue.
- `app.css` `.app`: the seamless shell gives back the margins and rounded corners of the floating panel.
- `screens-b.js` welcome: a strong first impression using the real mark and tagline.
- Every screen was drawn from the app's real structure, so nothing in the proposal requires inventing features.

**Cons**

- `core.js` `brand()`: the lettering is a font, not designed artwork. If the marketing site has a real wordmark, it should replace this.
- `screens-b.js` welcome: the blue panel is a fixed colour and ignores the theme.
- `NAV` in `core.js`: five navigation items take more vertical space than three pills; on short screens the sidebar body scrolls sooner.
- `screens-a.js` home: the agent row shows eight agents. Workspaces with many agents will rely on the "All agents" tile or on ⌘K.
- `app.css` `.glow`: a decorative gradient behind text is a risk for legibility and for "design by decoration". It is kept faint and only on the home screen.
- `tokens/brand-override.css`: a token-only swap cannot restyle what the components hard-code (see §6).
- The prototype is about 1,590 hand-written lines with no tests; it is a picture, not production code.

## 6. Risks & follow-ups

**Decisions for the user**

1. **Seamless layout or keep the floating panel?** The proposal removes the panel. Keeping it is possible; the sidebar changes work either way.
2. **Agents and Skills as primary navigation?** Clearer for a product built around agents, but it is a change in information architecture.
3. **Home: the agent row and recents list, or the card gallery from the previous task?** The two cannot both ship.
4. **Dark theme: plum-black or keep warm gray?** Plum-black is the stronger break with the competitor; it also re-tints every dark surface.
5. **Lettering.** Is there an official "Uday" wordmark file?
6. **Copy.** "What are we working on?", the one-line purpose under each page title, and the welcome headline are my wording.

**What a token-only change cannot do** (seen in the real-app test)

- Primary buttons in dark mode stay near-white, because the button style names specific gray steps directly.
- The bright accent button in dark mode carries white text at 3.46:1 unless its colour is changed in the component.
- Blue text in dark mode needs its own token; the single brand blue is 3.25:1 on ink.
- Structure — the tabs, the cards, the "Chat with…" area — is unchanged by a palette swap.

**Not drawn**

- Admin pages other than People and Usage: Model Providers, Analytics, Subscription and Billing, Workspace Settings, Identity & Provisioning, API Keys, Programmatic Usage, Secrets, Computer.
- Pod tabs other than Conversations; Space tabs other than Data; onboarding steps 2 and 3.
- Dialogs and menus except the one row menu and the ⌘K palette; the collapsed sidebar; the browser extension; login.
- Hover, focus and pressed states exist in the CSS but are not shown in any capture.

**Other limits**

- All data is invented. The agent names come from the user's screenshot; everything else is made up.
- "Today" images exist for the home screen only. The other current screens could not be captured because each needs its own set of mocked API responses.
- The real-app palette test covered the home screen and the Admin navigation only.
- Nobody else has reviewed the design.

## 7. Verification

**Run, with results.**

| Check | How | Result |
|---|---|---|
| App tree untouched | `git status --short \| grep -v '^??'`; `git diff --cached --stat`; `git log --oneline -1` | no tracked changes, nothing staged, `1be501e381`, `ws-4/uday-docs-site` |
| Contrast ratios for the sheet and the proposal | `node tools/build-tokens.mjs` | table in §2. The first run printed impossible ratios (up to 446:1) because of a missing divide in my luminance function; fixed, and the corrected numbers match hand calculations. |
| Palette on the real app | harness + `shot.mjs`, home in light and dark, Admin navigation in dark | `shots/real-brand-home-light.png`, `real-brand-home-dark.png`, `real-admin-dark.png` |
| Today's home for comparison | same harness without the override | `shots/real-home-light.png`, `real-home-dark.png` |
| Every screen renders | `node tools/capture-all.mjs` | 14 screens × 2 themes, 28 images, no page errors |
| Deck works as a reviewer would use it | Playwright: click all 14 tabs in both themes, the compare toggle, a sidebar link | 28 of 28 rendered; compare toggle switched to the "today" image and back; sidebar link changed screen; 0 errors |
| Look and feel | I looked at each capture | All 14 in dark. In light: home, conversation, agents, agent details, skills, welcome, mobile. **Seven light screens were captured but not individually looked at:** editor, spaces, pod, people, usage, palette, foundation. |
| Fixes after review | re-captured and looked again | conversation (files panel, scroll position), agents (column wrap), agent details (stray menu), pod and skills (avatars), mobile (tile width) |
| Harness after cleanup | restart, one capture | served the palette, captured the home, stopped |

**Not run**

- Anything in the app: no typecheck, lint, test or build, because no app file changed.
- An accessibility audit of the screens. Only the token pairs in §2 were measured, not every text-on-background combination as drawn.
- Keyboard-only or screen-reader use of the prototype. Navigation by mouse works; nothing else was tried.
- A phone capture of the real app to compare against the mobile proposal.

**Side effects**

- A Chromium headless shell was downloaded to `~/.cache/ms-playwright` (266 MB). It is what the capture tools use. `rm -rf ~/.cache/ms-playwright` removes it.
- The preview server re-optimised `front-spa/.vite` (git-ignored; a normal dev run re-optimises it again).
- A temporary browser profile was created under `C:\Users\Public\uday-shots` and has been removed. The headless browser never used the user's own browser profile.
- No server or browser process is left running.

**To change the proposal.** Edit the screen files or `app.css`, run `node .scratch/uday-design/tools/build.mjs` (after adding an icon or avatar) and `node .scratch/uday-design/tools/capture-all.mjs`, then look in `shots/final/`.

---

## Continued — 2026-11-26: review round 1 ("too congested, home almost empty, interactions unchanged")

### Header

| | |
|---|---|
| **Review** | "I mostly agree with this type of layout, but … The layout feels too much congested, suppressed. I want home screen to be almost empty, only to show the least and minimum required things … it looks compressed. One more thing, everything else like mentioning agents, models, skills etc. works in the same way (if you have got any other better way, you are free to explain it once), chatting also stays same … go ahead and once tick over my reviews" |
| **Date** | 2026-11-26 |
| **Range** | Fixed point `1be501e381` = HEAD. **No tracked file changed. Nothing staged or committed.** Still a proposal; nothing applied to the app. |
| **Changed this round (all untracked)** | `proposal/core.js`, `proposal/screens-a.js`, `proposal/screens-b.js`, `proposal/app.css`, `tokens.css` (regenerated) · `tools/build-tokens.mjs`, `tools/capture-all.mjs` · new `tools/contact.mjs` |
| **Counts** | Prototype source now 1,686 lines (`app.css` 885, `screens-a.js` 317, `screens-b.js` 279, `core.js` 178, `index.html` 27); tooling 417 lines in 7 files |
| **Outputs** | `shots/final/` — 15 screens × light + dark, the deck, and 8 overview sheets (`sheet-light-1..4`, `sheet-dark-1..4`, four screens each) |

### Each review point

| Review point | What changed |
|---|---|
| Home should be almost empty | The home is now a greeting, the composer and one hint line. The agent row and the recents list are gone from it. No date line, no subtitle. |
| Layout feels congested / suppressed / compressed | The sidebar is replaced by a 72px icon rail. The full list (recents, pods, admin sections) is a panel that opens only on screens where it helps. Type is larger and every gutter, row and gap was opened up. |
| Mentions, models, skills and chat work the same way | Not changed. `@` still mentions an agent or a colleague, `/` still adds a skill or tool, the model chip is still in the composer inside a conversation. A new **Mentions** screen shows the `@` picker open. |
| "If you have a better way, explain it once" | One suggestion, drawn but easy to undo: the three small composer icons (attach, tools, knowledge) are merged into a single **+** button. Everything they do is one click away, and the bar shows less. |

### What the shell is now

```mermaid
flowchart LR
  R["Rail · 72px · always visible<br/>mark · new · search<br/>Work · Agents · Skills · Spaces · Admin<br/>account"] --> P
  P["Panel · 276px · optional<br/>workspace · search<br/>recents and pods, or admin sections"]
  R --> M["Main"]
  P -. "closed on Home, Agents, Skills<br/>open on Conversation, Pod, Spaces, Admin" .-> M
```

On the home, Agents and Skills screens only the rail is shown. On the conversation, Pod, Spaces and Admin screens the panel is open beside it. Each rail item has a label under its icon, so no icon has to be guessed.

### Walkthrough

**`proposal/core.js` — shell replaced**

```js
U.rail = (tab, panelOpen) => `<aside class="rail">${brand("mark")} <button class="rail-new" …>${I("Plus", "ic lg")}</button> … <nav class="rail-nav">…</nav> … </aside>`;
U.panel = (body = "") => `<aside class="panel"><div class="panel-top"><button class="sb-ws">…</button></div> <div class="sb-tools">…</div> <div class="sb-body">${body}</div></aside>`;
U.shell = (tab, sbBody, main, { panel = true } = {}) => `<div class="app ${panel ? "with-panel" : ""}">${U.rail(tab, panel)}${panel ? U.panel(sbBody) : ""}<main class="main">${main}</main></div>`;
```

**Code:** `U.sidebar` (brand, workspace, search, new, five nav items, context list, account) became `U.rail` plus `U.panel`. `brand("mark")` returns the mark without the word.
**Logic:** navigation and the context list are separated. Navigation is small and always there; the list is large and optional. That is what lets the home be empty without losing a single destination.
**Technical:** `U.shell` takes `{ panel }`; screens that do not need the list pass `false`. The account row moved from the panel's bottom to the rail's bottom, so the panel is list only. `U.agentsSidebar` was removed (the Agents page no longer opens a panel).

**`proposal/screens-a.js` — home, mentions, composer**

```js
S.home = () => U.shell("work", "", `… <div class="home-block"><h1>Good evening, Avanish</h1> ${composer("", { focus: true, xl: true })}
  <p class="home-hint"><b>@</b> mentions an agent or a colleague<span>·</span><b>⌘K</b> searches everything</p></div> …`, { panel: false });
```

**Code:** the home renders a block (title, extra-large composer, hint) centred in the page, an account chip top-right, and the glow. `S.mentions` renders the same page with text typed and a picker under the composer listing agents and people.
**Logic:** "least and minimum required" — a place to type, and two hints for the actions the user asked to keep.
**Technical:** the picker opens *below* the composer rather than at the caret, because a tall empty composer has no room above; the app's real picker opens at the caret. The composer controls are unchanged except for the merged **+** (`composerBar`): agent chip, optional model chip, **+**, dictate, send.

The Agents table dropped two columns (model, editors) and now shows agent, status, messages and updated.

**`proposal/screens-b.js`**

**Code:** the mobile home lost its agent row and shows greeting, composer and three recents. The pod and mobile composers use the **+** button. Section labels on list pages moved from 18px to 34px above their content. The Usage meter label and chip were shortened so they sit on one line. The Foundation page's display size now reads 27 / 34.
**Logic:** same changes as desktop, applied where the same code is used.
**Technical:** no structure changed in spaces, pod, people, usage, palette, welcome or foundation.

**`proposal/app.css` — 38 rules removed, one new section added**

**Code:** the old sidebar rules (brand row, nav list, account row), the agent-row rules and the old home-section rules are deleted. A second section adds the rail, the panel, the empty home, the picker, a roomier composer, and larger sizes for pages, tables, conversation, editor, sheet and palette.
**Logic:** the sizes changed in one place so every screen moves together: page gutter 36 → 64px, top padding 22 → 44px, table row 52 → 68px, table text 13.5 → 14px, page title 21 → 25px, buttons 32 → 36px, gap between messages 26 → 40px, reading column 768 → 700px.
**Technical:** the new section overrides the old one by coming later with equal specificity, so nothing had to be rewritten in place. The removed rules were checked by name (the script stops if one is missing) and again afterwards (no leftover selector).

**`tools/build-tokens.mjs` — glow**

**Code:** each glow layer gained a mid stop (`0.16 → 0.08 at 36% → transparent at 74%`), and the home glow is blurred more.
**Logic:** the first version of the empty home showed the glow as a visible oval.
**Technical:** affects the prototype only; `tokens/brand-override.css` is regenerated and does not use the glow.

**`tools/capture-all.mjs`, `tools/contact.mjs`**

**Code:** the capture list gained `mentions`. `contact.mjs` puts four screenshots on one image so a whole theme can be reviewed at a glance.
**Logic:** reviewing 15 screens per theme one by one is slow; the sheets make it practical to check all of them.
**Technical:** the first version wrote the sheet with `page.setContent`, and a blank page is not allowed to load local images, so the sheets came out empty. It now writes the sheet as a file next to the images and opens that.

### Architecture impact

None on the app. If approved, the shell change maps to `front/components/navigation/Navigation.tsx` and `NavigationSidebar.tsx`: the app already has an open/collapsed sidebar state and a collapse control, so "rail plus optional panel" is a restyle of that state rather than a new mechanism. The merged **+** would live in `InputBarContainer.tsx`, which owns the composer's buttons.

### Pros and cons

**Pros**

- `core.js` rail: the home's left column went from 264px to 72px, and every list that was competing with the composer moved off it.
- `screens-a.js` home: three elements on screen, each with a job.
- `app.css` v2 sizes: the same content reads calmer on every screen without removing information, except two columns on the Agents table.
- `S.mentions`: shows the user's main worry — that mentioning might change — is answered on screen.
- `tools/contact.mjs`: made it possible to check all 15 light screens this round.

**Cons**

- `U.shell` `{ panel }`: the panel state is fixed per screen in the prototype. A real app would remember the user's choice, which is not shown.
- Rail labels are 10.5px. Small text is a readability risk; the alternative is icon-only rail items with tooltips, which are harder to learn.
- `composerBar` **+**: one more click to attach a file. If the user prefers, the three icons go back with no other change.
- The merged **+** is a change to the composer, which the user asked to keep the same. It is the only one.
- Tables got taller, so fewer rows fit on one screen (nine agent rows instead of ten at 900px).
- The glow is still faintly visible as an oval in dark mode.

### Risks & follow-ups

**Decisions for the user**

1. **Rail with labels, or the previous full sidebar made airier?** Both are in the screenshots: this round's files, and the "today" images on the home screen.
2. **Panel closed on the home only, or closed everywhere until opened?**
3. **Keep the merged + button, or restore the three separate icons?**
4. **Is the home now empty enough, or should the hint line go too?**

**Still open from the first round**

- Lettering: "Uday" is set in Geist; is there an official wordmark file?
- Copy on the welcome page and under page titles is my wording.

**Not drawn**

- The panel opening and closing (animation, where focus goes).
- Rail tooltips and hover states.
- Everything listed as "not drawn" in the first round.

### Verification

| Check | How | Result |
|---|---|---|
| App tree untouched | `git status --short \| grep -v '^??'`; `git log --oneline -1` | no tracked changes; `1be501e381` |
| Every screen renders | `node tools/capture-all.mjs` | 15 screens × 2 themes, no page errors |
| Deck used as a reviewer would | Playwright: all 15 tabs in both themes; the compare toggle; a rail nav item; the rail **+** | 30 of 30 rendered; toggle showed the "today" image and returned; rail nav opened Agents; rail **+** returned Home; conversation has the panel; home is rail only; 0 errors |
| Look and feel, dark | Full-size captures | home, mentions, conversation, agents, agent details, editor, spaces, pod, people, usage, mobile, ⌘K |
| Look and feel, dark, after fixes | Half-size sheet | usage, conversation, skills, foundation |
| Look and feel, light | Half-size sheets of all 15; home at full size | all 15 looked at |
| Fixed after looking | Re-captured and checked | agent avatar drawn at full size in the composer (a size class that was never defined); glow too strong with a visible edge (softened twice); Usage label wrapping onto two lines; long file names wrapping in the Files panel; a stale type size on the Foundation page |

**Not checked**

- The welcome screen in dark mode after this round. It did not change except for button height; it was checked in light.
- Half-size sheets show layout and spacing, not fine typography. Only the home was looked at full size in light.
- No accessibility, keyboard or screen-reader check. No phone capture of the real app.

**Side effects** — none new. No server or browser process left running; no temporary files left behind.

---

## Continued — 2026-11-28: review round 2 ("Pods as its own section, Work → Conversations")

### Header

| | |
|---|---|
| **Review** | "I agree with the UI, the only change i prefer is that right now Conversation and Pods are into one section i.e. Work(sidebar), I want Pods to have a seperate section named Pods and Work section to be renamed as Conversations. Go ahead and proceed.." |
| **Date** | 2026-11-28 |
| **Range** | Fixed point `1be501e381` = HEAD. **No tracked file changed. Nothing staged or committed.** Still a proposal. "Go ahead and proceed" was read as "apply this change to the proposal", because the standing instruction is that nothing goes into the app before an explicit go-ahead. Whether to start implementing was put back to the user at the end of this round. |
| **Changed this round (all untracked)** | `proposal/core.js`, `proposal/screens-a.js`, `proposal/screens-b.js`, `proposal/app.css` · `tools/capture-all.mjs` |
| **New screen** | **Pods** — a pods list page. It did not exist in the proposal or in the app; a Pods section needs one. |
| **Counts** | Prototype source 1,747 lines (`app.css` 906, `screens-a.js` 317, `screens-b.js` 302, `core.js` 195, `index.html` 27); tooling unchanged at 417 lines |
| **Outputs** | `shots/final/` — 16 screens × light + dark, the deck, 8 overview sheets (41 files) |

### What changed

| | Before this round | Now |
|---|---|---|
| Sections in the rail | Work, Agents, Skills, Spaces, Admin | **Conversations, Pods**, Agents, Skills, Spaces, Admin |
| Panel under Work | Starred (a pod), Pods, Recents | — |
| Panel under Conversations | — | Starred conversations, Recents. No pods. |
| Panel under Pods | — | Starred, All pods, Archived. No conversations. |
| Pods list | Only in the Work panel | Its own **Pods** page: six pod cards, search, a three-way filter and "New pod". |
| Pod detail | In the Work section | In the Pods section, with the pods panel beside it. |
| Rail width | 72px | 84px. "Conversations" is 70px wide at the label size and did not fit on one line. |
| Mobile tab bar | Work, Agents, Spaces, You | Conversations, Pods, Agents, Spaces, You |

Each pod card shows: the pod badge, a star for starred or a lock for restricted, the name, "Project pod · Open" or "· Restricted", a description, counts (conversations, tasks, files), the member stack with the member count, and when it was last active.

### Walkthrough

**`proposal/core.js` — navigation and panel contents**

```js
const NAV = [
  ["conversations", "Conversations", "MessageChatCircle", "home"],
  ["pods", "Pods", "Rocket01", "pods"],
  ["agents", "Agents", "Robot", "agents"], … ];
U.conversationsSidebar = (active = "") => `… Starred (conversations with star) … Recents (the rest) …`;
U.podsSidebar = (active = "") => `… Starred … All pods … Archived …`;
```

**Code:** `NAV` gained `pods` and its first entry is now `conversations`. `U.workSidebar` was replaced by `U.conversationsSidebar` and `U.podsSidebar`. New data: `U.pods` (eight pods, two archived) and a `star` flag on conversations, plus one more recent conversation so the list does not get shorter.
**Logic:** each section's panel lists only that section's items. That is the point of the review: conversations and pods are different things and should not share one list.
**Technical:** the Conversations icon changed from the app's `IntersectUday` to `MessageChatCircle`, because a section named Conversations reads better with a speech bubble than with the Work icon. The app's internal id for this tab is already `conversations` (`front/components/navigation/config.ts:192`); only its label says "Work" (`:193`).

**`proposal/screens-b.js` — new `S.pods`, and `S.pod` moved**

```js
S.pods = () => U.shell("pods", U.podsSidebar(), `… <div class="pod-grid">${U.pods.filter((p) => !p.archived).map((p) => `<a href="#" class="pod-card" data-go="pod"> … `).join("")}</div> …`);
S.pod = () => U.shell("pods", U.podsSidebar("Bid Desk"), `…
```

**Code:** `S.pods` is the list page. `S.pod` (pod detail) now uses the `pods` tab and the pods panel with "Bid Desk" active. The mobile tab bar has five tabs.
**Logic:** the Pods page is the landing for the new section, the way Agents has its list page.
**Technical:** archived pods are in the panel and behind the Archived filter, not in the default grid. All numbers on the cards are invented; see §Risks.

**`proposal/screens-a.js`** — the home, mentions and conversation screens now pass `"conversations"` as their tab; the conversation panel is `U.conversationsSidebar(...)`.

**`proposal/app.css`**

```css
.app { grid-template-columns: 84px minmax(0, 1fr); }
.rail-nav a { width: 76px; … }
.pod-card { display: flex; flex-direction: column; gap: 16px; min-height: 250px; padding: 24px; border-radius: 18px; … }
```

**Code:** rail and rail-item widths, the pod card, and a five-column mobile tab bar.
**Logic:** same spacing scale as the other list pages.
**Technical:** the member count and the activity text were wrapping on narrower cards in the first capture; the footer now stays on one line, shows at most three avatars, and the activity text was shortened ("Active 3 days ago" → "3 days ago").

### Architecture impact

None on the app. In the app, this review would be more than a rename:

| In the app | Today | For this change |
|---|---|---|
| `navigation/config.ts` | Tab id `conversations`, label `Work` | Label → `Conversations`. Id already matches. |
| `navigation/config.ts` | `TopNavigationId` has no `pods` | Add `pods` and a sixth tab. |
| `assistant/conversation/SidebarMenu.tsx` | Pods and conversations are both sections of the Work sidebar (`:280`, `:1639`) | Split: the pods section moves to the Pods panel. |
| `front-spa/src/app/routes/podsRoutes.tsx` | Only `pods/:podId` | Add a pods list page at `/w/:wId/pods`. It does not exist today. |

### Pros and cons

**Pros**

- `NAV`: six named sections, each with one kind of thing in its panel.
- `S.pods`: pods get a proper landing page instead of being a collapsed list in another section's sidebar.
- `core.js`: the Work tab's id was already `conversations`, so the rename is small in the app.

**Cons**

- Rail is 12px wider, and six items take more height than five.
- People who jumped to a pod from the Work sidebar now switch section first.
- A Pods list page is a new page to build, test and maintain.
- `S.pods` is new UI the user has not seen before this round.

### Risks & follow-ups

- **The Pods page needs the user's eyes.** It is the one screen added without being asked for.
- **Card data.** Conversations, tasks and files counts per pod are invented. It is not confirmed that the app's pod list API returns them; if it does not, the cards show less or the API changes.
- **Archived pods.** Shown in the panel and behind a filter. The app has an "Archived" chip in the pods popover today; the behaviour should match it.
- Still open from earlier rounds: rail tooltips and hover states are not shown; the lettering is a font; welcome copy is mine.

### Verification

| Check | How | Result |
|---|---|---|
| App tree untouched | `git status --short \| grep -v '^??'`; `git log --oneline -1` | no tracked changes; `1be501e381` |
| Label fits | Measured "Conversations" in the browser at 10, 10.5 and 11px | 70px at 10.5px; rail widened to 84px so it stays on one line |
| Every screen renders | `node tools/capture-all.mjs` | 16 screens × 2 themes, no page errors |
| Deck used as a reviewer would | Playwright: all 17 tabs in both themes, the compare toggle, rail items, a pod card | 34 of 34 rendered; rail reads Conversations, Pods, Agents, Skills, Spaces, Admin; Pods opens the Pods page with Pods active; its panel lists pods only; a pod card opens the pod detail; Conversation shows Conversations active with a panel of conversations only; 0 errors |
| Look and feel, full size | Dark: home, conversation, pods, pod detail. Light: pods, mobile. | All as intended |
| Look and feel, half size | Sheet 1 in each theme: home, conversation, pods, pod detail | Checked. The other 12 screens were not re-checked this round; they did not change except for the wider rail. |
| Fixed after looking | Re-captured and checked | pod card footer wrapping |

**Not checked**

- The other 12 screens with the wider rail (captured on the overview sheets, not looked at one by one).
- Mobile with five tabs was looked at in light only.
- No accessibility, keyboard or screen-reader check.

**Side effects** — none new. No server or browser process left running; no temporary files left behind.
