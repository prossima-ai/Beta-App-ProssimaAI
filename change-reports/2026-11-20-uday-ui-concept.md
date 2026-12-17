# Change report — Uday platform UI redesign concept (4 screens × 3 art directions)

**Task (user's words):** "modify UI to look up more professional and different than dust.tt … provide me sample UI's which i can take into consideration, prepare me a html file containing atleast 3 to 4 screens … the update UI feels more confident, exploring and professional"

**Date:** 2026-11-20 · **Branch:** `ws-4/uday-docs-site` (file is untracked scratch; nothing committed) · **Range:** uncommitted / new file
**Files touched:** `.scratch/uday-ui-redesign/index.html` (new), `change-reports/2026-11-20-uday-ui-concept.md` (this report)
**Counts:** +1364 / −0 (single added file, 82.8 KB)

---

## What was asked / what was done

**Asked:** The user wants the Uday platform's UI to stop looking like a dust.tt copy — same product feel, but a distinct, confident, professional identity — and asked for sample UIs to consider, delivered as one HTML file with at least 3–4 screens.

**Done:** A single self-contained, double-clickable HTML concept file. It renders **four full-density screens** modeled on the platform's real domain (tender tracking: IREPS tenders, agents, pods, Gmail collection) in **three switchable art directions**. The `prototype` skill's UI-branch rules were adapted to the standalone-file ask: the question is stated in a top-of-file comment, the artifact is clearly marked THROWAWAY, variants are cycled via a deliberately high-contrast floating pill (arrows + ←/→ keys, per the skill's switcher spec), and screens switch via top tabs / keys 1–4. No app code was touched; this is a decision artifact, not an implementation.

## The three art directions (the actual "sample UIs")

| | A — First Light | B — Graphite | C — Boardroom |
|---|---|---|---|
| **Mood** | Confident, mission-control | Technical, neutral, cold | Executive, premium consulting |
| **Surfaces** | Deep-space navy `#070A12` | Charcoal `#0A0A0E` | Warm paper `#F5F4EF` / white |
| **Accent** | Dawn gold `#F0B24A` (brand story: *Uday* = dawn) + indigo secondary | Violet `#8B7CF6` + sky-blue secondary | Forest green `#1F5E4D` + brass `#B4842B` |
| **Display font** | Space Grotesk | Space Grotesk | **Fraunces (serif)** — reads editorial, zero dust.tt DNA |
| **Best for** | The flagship identity pick; dark-first, demos extremely well | Teams that want dark but brand-muted | Light-mode enterprise buyers; most distant from dust.tt's white+orange |

**Deliberate differentiators from dust.tt baked into all three:** icon rail + contextual topbar (vs dust's text-heavy sidebar), JetBrains Mono micro-labels and tender IDs (data-dense, terminal-confident), structured agent output as data cards with key/value rows (vs prose), tool-call activity as a vertical step timeline, glass topbar over a tinted radial glow, and status color semantics (ok/warn/risk) carried consistently from stat chips through kanban urgency bars.

## Walkthrough

One new file; walked through region by region (all additions — the quoted context is the region, not a diff).

**1. `<head>` + design tokens (`:root[data-theme=…]` blocks, ~lines 20–120)**

```css
:root[data-theme="firstlight"] { --bg:#070A12; --accent:#F0B24A; … }
:root[data-theme="boardroom"]  { --font-display:'Fraunces',Georgia,serif; … }
```

- **Code:** three complete token sets on the `<html data-theme>` attribute — surfaces, borders, three text tiers, accent/secondary/status colors, glow opacities, shadow; Boardroom additionally overrides `--font-display` to Fraunces.
- **Logic:** every component reads only the variables, so switching `data-theme` re-skins all four screens with zero per-screen CSS; Boardroom's serif swap shows direction C is a *typographic* identity change, not just paint.
- **Technical:** needs `color-mix()` (Chrome 111+/FF 113+/Safari 16.2+) and `backdrop-filter` — fine for any 2024+ browser; Google Fonts CDN with system-font fallbacks so the file still renders offline (degraded but not broken).

**2. Viewer chrome + floating switcher (`.viewer`, `.switcher`, ~lines 122–215)**

- **Code:** fixed top bar (brand + 4 screen tabs + theme `<select>` + key hints) and a fixed bottom-centre white pill with prev/next arrows and a label.
- **Logic:** this is the evaluation harness, visually distinct from every theme (always white) so nobody mistakes it for the design being judged — the prototype skill's switcher contract.
- **Technical:** state is JS-memory only (no URL param — unreliable on `file://`); not shareable, which is fine for a local concept file.

**3. App shell (`.rail`, `.topbar`, `.content`, ~lines 217–300)**

- **Code:** 60 px icon rail (logo mark, 6 nav buttons, settings, avatar) with active-item accent bar and notification dot; translucent blurred topbar with breadcrumb + contextual actions.
- **Logic:** the rail is the structural anti-dust.tt move — compact, icon-first navigation that scales; the glass topbar lets the ambient radial glow (in `body::before`) bleed through, giving every theme depth without images.
- **Technical:** the rail markup is duplicated per screen so each screen shows the correct active state with zero JS — a mockup-only trade (a real build would render it once).

**4. Screen 1 — Mission Control (~lines 480–700)**

- **Code:** greeting hero with overnight summary, ⌘K command bar with `@agent` quick-chips, four stat cards (sparkline SVG, sender avatars, EMD-ready chips, wallet), a Priority board of tender rows (mono ID / title+org / ₹ value / due / stage / agent chip) and an Overnight digest feed.
- **Logic:** answers "what does the product DO for me while I sleep" — the platform's actual differentiator (scheduled agents) becomes the homepage's hero content; the command bar makes the product feel explorable.
- **Technical:** the board is a CSS grid row with a `min-width:840px` inner wrapper inside `overflow-x:auto` so narrow windows scroll instead of crushing.

**5. Screen 2 — Assistant (~lines 702–1000)**

- **Code:** conversation sidebar (6 threads with agent mini-icons) + chat column: user bubbles right, agent messages flat editorial blocks with avatar column, a 3-step tool-call timeline (`memory ledger → web session → scan`), two tender data cards with key/value rows, action chips ("Track both in Tender Table"), and a composer with model chip + accent send button.
- **Logic:** shows agent *work* as structure (timeline + cards) rather than narration — the confidence cue; the ledger/`@`-mention/`/`-tools hints mirror real platform mechanics (ireps-scout v6 contract).
- **Technical:** `.tcards` collapses to one column under 1080 px; no JS in the thread — a static snapshot of a finished exchange.

**6. Screen 3 — Agents (~lines 1002–1210)**

- **Code:** filter chips with counts, 7 agent cards (real roster: ireps-scout, doc-collector, tender-ingest, pricing-analyst, bid-desk, daily-standup, Ops-Copilot) with version/model mono line, skill badges, schedule badge, last-run footer, plus a dashed "New agent" card and a 3-card playbook strip.
- **Logic:** treats agents as first-class managed infrastructure (versioned, scheduled, skilled) instead of chat personas — the professional register the user asked for.
- **Technical:** hover lift on cards is transform-only (cheap); `min-height:38px` on descriptions keeps the grid's footers aligned despite varying copy length.

**7. Screen 4 — Tender Pod (~lines 1212–1300)**

- **Code:** pod header with member stack + invite, tab strip, and a 4-column kanban (New / In progress / Review / Submitted) — cards carry a per-card urgency left bar driven by an inline `--kc` custom property, progress bars with mono labels, agent chips, owner initials; the Submitted column shows an ACK-received card and an "awaiting results" dashed placeholder.
- **Logic:** the pod screen demonstrates the identity holds on the most data-dense surface; urgency-as-color (risk <7 days, warn <14) makes the board scannable without reading.
- **Technical:** `--kc` is set inline per card with a neutral CSS fallback (`var(--kc, var(--border-strong))`) — the one "undefined variable" flagged by the checker and confirmed intentional.

**8. Harness `<script>` (~lines 1302–1364)**

- **Code:** `THEMES` array; `applyTheme()` writes `data-theme` + syncs select and pill label; `setScreen(i)` toggles `.on`; `cycleTheme(±1)` wraps; keydown ignores inputs and maps 1–4 / ← / →.
- **Logic:** the prototype skill's "surface the state" rule — the pill label always names the live direction.
- **Technical:** ~30 lines, no dependencies; fails soft (without JS, screen 1 + First Light still render since they're the `.on`/default in markup).

## Architecture impact

None on the product — the file is untracked scratch, imports nothing, is imported by nothing. Its architecture is self-referential:

```mermaid
flowchart LR
  subgraph Harness
    VT[Viewer tabs] -->|setScreen| S0[Screen 1 · Mission Control]
    VT --> S1[Screen 2 · Assistant]
    VT --> S2[Screen 3 · Agents]
    VT --> S3[Screen 4 · Tender Pod]
    SW[Direction pill / select / ←→] -->|data-theme| TOK
  end
  TOK[CSS token sets<br/>firstlight · graphite · boardroom] -->|CSS variables| S0 & S1 & S2 & S3
  S0 & S1 & S2 & S3 -.->|winner folds into| SPA[front SPA components<br/>not touched · future work]
```

If a direction wins, the fold-in path is: tokens → `front/theme` (or equivalent) variables; rail/topbar → shared layout components; tender cards/timeline/kanban → the assistant-rendering and pods surfaces. That work is deliberately out of scope here.

## Pros and cons

**Pros**
- Three genuinely distinct identities, not color tweaks — Boardroom changes typography and tone, First Light changes mood and brand story (*uday* = dawn → gold), so the user is choosing a direction, not a hex.
- Real domain density (RVNL/DFCCIL/MMRDA tenders, ₹ values, EMD, the actual agent roster) — variants are judged against the product's hardest content, per the prototype skill's "no vacuum" rule.
- Zero setup: double-click the file; harness is keyboard-driven and obviously not part of the design.
- Self-contained: inline SVG icons only; CDN fonts degrade gracefully offline.

**Cons**
- Directions B and C share A's layout skeleton — structural variety comes from the four screens, not from layout-disagreeing variants (the skill's stricter reading); if the user wants "same screen, three different layouts", that's a follow-up round.
- No rendered-screenshot verification was possible in this session (browser tooling unavailable) — validated structurally only (see Verification).
- Icon rail duplicated per screen and sidebar/threads are static markup — fine for a mockup, wrong for production; must be rewritten if folded in.
- Fonts require internet on first load; a fully offline presentation would embed subsets.

## Risks & follow-ups

- **Untracked file** — lives only in `.scratch/uday-ui-redesign/`; `/tmp` cleaning has bitten this box before but `.scratch` persists. Commit on a throwaway branch when the direction is chosen (the prototype skill's capture step).
- **Not visually verified** — layout was checked by static analysis only; open it before presenting to anyone else. Any visual fixes belong in a `## Continued` section here.
- **Follow-up 1:** pick a direction (or a mix — "Boardroom's light surfaces with First Light's gold" is a legitimate answer), then a second prototype round can apply that palette pair across one screen in two *structural* variants if still undecided.
- **Follow-up 2:** fold the winner into the real SPA (tokens + rail + topbar first; card/timeline/kanban components into assistant + pods surfaces) — that is a planned implementation task, not a copy-paste.
- **Follow-up 3:** the deep-rebrand debt list on PR #330 (sIds, npm scopes, avatars) is identity-adjacent but orthogonal — a UI direction choice does not unblock #330.

## Verification

Run and results:
- HTML tag-balance parse (python `html.parser`): **unclosed: [] · errors: none · 82,813 bytes / 1,364 lines**.
- CSS var audit: every `var(--x)` defined in a theme block except `--kc` (intentional, inline per-card with fallback — confirmed by reading its usages).
- HTML class audit: every class has a CSS rule except the one dead `bg-gold` token — **removed** (Edit; inline background already covered it).
- JS id audit: `vtabs/themeSel/swLabel/swPrev/swNext` all present; `data-s` 0–3 ↔ section ids `s0–s3` match.
- **Not run:** rendered-browser/screenshot pass — the browser-use plugin's execution tool is unavailable in this session; no layout regression beyond static analysis could be checked.
- **Not run:** anything against the real app — file is standalone by design.

---

## Continued — 2026-11-20, round 2: refined current-UI mockup (`refined.html`)

**Task (user's words):** "This is too lame and cheap design, check out the current UI design and do some research on internet, we do need to change a little bit in the UI, else everything remains same... like the theme and current flow of the website. Go for it again, use your best skills to create one mockup ui"

**Verdict on round 1 taken:** the three-art-direction concept (dark "First Light" etc.) was rejected as generic/cheap and, implicitly, too radical. Round 2 inverts the approach: **study the real UI, keep its theme and flow, and add one disciplined craft layer.**

**Files touched this round:** `.scratch/uday-ui-redesign/refined.html` (new, +849 lines / 48.8 KB) · this report. Round 1's `index.html` left in place for reference.

### Grounding (new this round)

1. **Current UI pinned from the repo** (Explore agent, all claims path'd):
   - Tokens (`sparkle/src/styles/tokens.css`, `theme.css`): canvas `oklch(98.56% 0.0017 67.8)` warm off-white; white floating panel `my-2 mr-2 rounded-xl`; stone grays (border stone-100, muted-foreground stone-600, fg stone-950); accent = **highlight blue-500 ≈ #1C91FF** (primary buttons are dark stone gradients, not blue); fonts **Geist / Geist Mono**, medium=450/semibold=550, 16px base with −0.32px tracking.
   - Flow (`front/components/navigation/*`, `assistant/conversation/*`): w-80 sidebar → Work/Spaces/Admin tab pills → Search + blue "New" → Starred / Pods / Conversations grouped by date (Today/Yesterday/Last week) → fair-usage credits widget + user menu. Chat: max-w-4xl centered thread; user messages right-aligned `rounded-2xl bg-muted` bubbles; agent messages no-bubble with square avatar + name + timestamp; composer `rounded-2xl` with agent pill / model picker / tools / attach / blue send. Agent browser: search + Favorites/All tabs + card grid.
2. **Web research:** Linear's redesign write-up (reduce visual noise, strict alignment, hierarchy+density, negative tracking, 4px grid, micro-detail) + 2026 AI-chat pattern surveys (thread/composer affordances, premium via typography & motion).

### What was built

One mockup, **one** direction: the current UI with a refinement layer. Two views (Conversation / New chat) in the real shell, plus the round's key device — a **Current ⇄ Refined toggle** (bottom pill, key `B`) that flips the *same markup* between a faithful flat rendering of today's UI and the refined layer, so the "little bit of change" is directly visible.

**The refinement layer (what changes when you toggle):**
- Canvas one step deeper (#F6F4F1 vs #FAF9F7) so the white panel actually floats; panel gets layered contact+ambient shadow instead of the single flat shadow.
- Hairline borders switch from gray hexes to low-alpha warm blacks (crisp at 1px).
- Sidebar: tab pills become a segmented control (white active pill + micro-shadow, vs flat `bg-selected`); section headers become 11px uppercase micro-labels; the selected conversation becomes a floating white row (shadow + hairline) vs flat gray; timestamps reveal on hover; New button gains inner highlight + tinted shadow.
- Chat: user bubble gains a 2px hairline; agent header carries mono timestamp + mono model chip; executed actions render as a compact run-strip with green check pills; structured answers render as a rounded hairline table with uppercase mono-numeric columns; action chips are blue-tinted.
- Composer: layered shadow + blue focus ring; send button keeps gradient + gains inner highlight.
- Agent cards: white with hairline + hover lift (−1px + shadow) vs flat tint hover.

**What deliberately does NOT change:** layout geometry (320px sidebar, 8px panel margins, 12px panel radius, 48px titlebar, 768px thread), information architecture (every section/order matches the pinned facts), the blue accent value, Geist/Geist Mono and their weight/tracking scale, stone text ramp, all flows.

### Walkthrough (regions, three lenses)

- **`:root` tokens + `body.mode-current` overrides (top of `<style>`)** — *Code:* two shadow/border/canvas tiers as CSS variables; ~17 `body.mode-current` overrides swap tiers and flatten component states. *Logic:* the before/after toggle is a variable swap, so both modes share markup — the comparison is honest, no redrawing. *Technical:* transitions on `background`/`box-shadow` (150–250ms) make the toggle feel like the real app responding.
- **App shell (`.sidebar`, `.main`, `.titlebar`)** — *Code:* flex row, 320px sidebar, floating panel with `margin: 8px 8px 8px 0` reproducing `my-2 mr-2`. *Logic:* geometry copied from `AppContentLayout.tsx`/`Navigation.tsx` facts so the mockup is arguable as a drop-in reskin. *Technical:* `overflow:hidden` on the panel, inner scrolls — same scroll containment as the app.
- **Sidebar sections (`sec-h`, `row`, `dategroup`, `credits`, `usermenu`)** — *Code:* date-grouped conversation rows with agent mini-avatars, hover-revealed mono timestamps and ⋯ menus; credits widget with 81% hairline progress bar; user menu with name/workspace. *Logic:* exact section order (Starred → Pods → Conversations/Today/Yesterday/Last week) from `SidebarMenu.tsx`. *Technical:* hover states use two alpha tiers (0.03/0.06) matching the app's hover/selected tokens.
- **Conversation view (`m-user`, `m-agent`, `runs`, `dtable`, `actrow`, `composer`)** — *Code:* right-aligned stone bubble vs no-bubble agent block (26px square avatar, name, mono time, `glm-5` chip); run-strip = three completed tool actions; 3-row tender table; blue action chips; composer with agent pill/model/tools/attach/send. *Logic:* mirrors `UserMessage.tsx`/`AgentMessage.tsx`/`InputBar.tsx` anatomy; the run-strip and table show agent *work* as structure — the confidence cue the user asked for. *Technical:* table uses `border-collapse: separate` + radius for the refined look; `mode-current` re-flattens it to plain ruled rows.
- **Agent browser view (`b-head`, `b-tools`, `b-tabs`, `acard`)** — *Code:* centered column, search + dark "Manage agents" (primary = stone gradient, per `Button.tsx`), tabs with underline, 6 real-roster cards with skill chips + hover ⋯. *Logic:* mirrors `WebAgentBrowser.tsx` structure; dark-vs-blue button split preserved so the accent discipline reads correctly. *Technical:* 2-line clamp on descriptions keeps the grid rhythmic.
- **Harness pill + JS** — *Code:* fixed dark pill (views 1/2, mode toggle, key hints); ~35 lines of JS. *Logic:* same evaluation-harness contract as round 1 (clearly not part of the design, state labeled). *Technical:* default is Refined; keyboard skips inputs.

### Architecture impact

None on the product — standalone scratch file, same as round 1. The relevant architecture note: the refined layer maps 1:1 onto the repo's real token names (`--color-app-background`, `--color-panel-background`, `--shadow`, `bg-selected`, `border-border`), so adoption = editing `sparkle/src/styles/tokens.css` + component-level polish, not a rewrite.

```mermaid
flowchart LR
  R1[Round 1 · index.html<br/>3 radical directions] -->|rejected: too far from product| R2
  R2[Round 2 · refined.html<br/>current UI + craft layer] -->|toggle proves| SAME[Same theme · same flow]
  R2 -->|tokens map 1:1| TOKENS[sparkle tokens.css<br/>+ component polish]
  TOKENS -.->|if approved| APP[front SPA reskin]
```

### Pros and cons

**Pros**
- Grounded: every kept element is a repo-pinned fact, every refinement is a named craft move — arguable line-by-line.
- The Current⇄Refined toggle answers the brief literally ("change a little bit, else everything remains same") and makes the delta undeniable.
- Adoption path is real: token-level, no layout rewrite, no rebrand debt.

**Cons**
- Only one direction this round — if the user wants bolder, round 1's artifacts remain the menu.
- "Current" mode is a faithful approximation, not a pixel screenshot of the live app (fonts are Google-hosted Geist vs self-hosted; minor metric drift possible).
- No rendered-screenshot verification (browser tooling still unavailable); static checks only.

### Risks & follow-ups

- Open the file before judging from this report — visual claims are unverified by render.
- If approved: implement as a tokens.css PR (canvas, shadows, hairlines) + small component passes (segmented tabs, floating selected row, run-strip, composer focus ring); the run-strip and refined table are *new* components, the rest are restyles.
- Google Fonts dependency for Geist — offline open falls back to system sans (metrics shift slightly).

### Verification (round 2)

- HTML tag-balance parse: **unclosed: none · errors: none** (849 lines, 48,829 bytes).
- CSS var audit: **used-but-undefined: none**. Class audit: **no CSS rule: none**. JS ids (`mCurrent`/`mRefined`): present.
- **Not run:** rendered screenshot pass (same tooling gap as round 1); side-by-side against the live app in a browser.
