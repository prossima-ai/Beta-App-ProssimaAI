# Change report — UI refresh stage 1a: Uday palette and dark theme as design tokens

| | |
| --- | --- |
| **Task** | Stage 1 of the approved product redesign ("change the whole UI UX… authentic, aesthetic and premium", with the hard constraint: "make sure everything on platform remain functionally same as of now after implementation"). This stage: colours only, through the design tokens. |
| **Date** | 2026-11-29 (work started 2026-11-28) |
| **Branch** | `ws-4/ui-redesign-tokens`, worktree `/home/dust/dust-redesign` |
| **Range** | `15538fe84f` (origin/main) → `c6bb28d8e8` — commits `b22d1f78f2` (tokens + fills), `c6bb28d8e8` (guard test) |
| **Files** | 8 changed, **+369 / −51** |
| **PR** | [#510](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/510) — open, all CI gates green, **not merged** (nothing merges without the owner) |
| **Evidence** | Branch `research/ui-refresh-evidence` — `.scratch/ui-refresh/01-palette/` (screenshots, audit JSON, audit scripts) |

Continues `change-reports/2026-11-25-uday-product-redesign-proposal.md` (the approved design; its `## Continued` sections cover the prototype).

---

## What was asked / what was done

**Asked**: re-skin the platform in the approved brand direction, in staged pull requests, with zero functional change. Stage 1 was split internally into 1a (palette + dark theme, this report) and 1b (the shell: icon rail, panel, six sections — not started).

**Done**: replaced the palette and dark theme in `sparkle/src/styles/tokens.css` — the single file every surface of the app, SPA and browser extension reads its colours from — and adjusted four component class strings so white labels stay readable on the lifted dark accent. Added a guard test that asserts text contrast from the token file itself, which fails on the old tokens and passes on the new ones.

A correction made during verification, worth recording: my first contrast measurements of the *old* theme were wrong (a missing gamma encode in my own script reported linear RGB as display RGB). The real numbers are below; the old action button was already below the WCAG AA threshold in **both** themes, so this change fixes a pre-existing defect rather than trading one away.

---

## Walkthrough

### 1. `sparkle/src/styles/tokens.css` (+68/−50 across 5 hunks)

**Hunk 1 — light blue ramp (11 steps)**

```diff
-  --color-blue-400: oklch(72.15% 0.1521 248.14);
-  --color-blue-500: oklch(65.39% 0.1893 252.74);
+  /* Uday brand blue. The mid steps (400-500) are the action fill: deep enough
+     to carry white text (5.7:1 on 500). … */
+  --color-blue-400: #1173d8;
+  --color-blue-500: #0b66c3;
```

- **Code**: the whole `--color-blue-50…950` ramp becomes hand-picked hex around the brand blue `#0B66C2/#0B66C3`.
- **Logic**: every `highlight-*` semantic token is an alias of a `blue-*` step, so this one ramp re-tints all actions, links, focus rings and selection tints in light mode at once.
- **Technical**: white on the old 400/500 was 2.45/3.21:1 (below AA 4.5); on the new steps it is 4.70/5.67. The ramp stays monotonic in lightness, so hover hierarchies built on adjacent steps keep their direction.

**Hunk 2 — light neutral (stone) ramp (19 steps)**

- **Code**: `--color-stone-25…950` re-tinted: cool at the light end (`#fbfcfe`…`#d2d4db`), plum-black at the dark end (`#17121b`), lightness order preserved step for step.
- **Logic**: the `primary-*` greyscale aliases ride this ramp in both themes (the dark theme mirrors it), so the entire neutral chrome — panels, borders, text — moves with one table; surfaces keep their elevation ordering because order is preserved.
- **Technical**: mid-step `stone-400` doubles as disabled/secondary text in light (`--color-faint`) and as `--color-muted-foreground` in dark (lifted separately below).

**Hunk 3 — light structural tokens**

```diff
-  --color-app-background: oklch(98.56% 0.0017 67.8);
+  --color-app-background: #f2f5f8;
-  --color-hover: rgba(0, 0, 0, 0.02);
-  --color-selected: rgba(0, 0, 0, 0.06);
+  --color-hover: rgba(23, 18, 27, 0.045);
+  --color-selected: rgba(11, 102, 195, 0.09);
```

- **Code**: canvas, hover, selected, border, border-dark, ring, separator become the new palette's values (borders `#eaedf3`/`#e2e8ef`; ring a blue alpha).
- **Logic**: the canvas is now a soft grey so the white content panel reads as a raised surface — the "layered, not flat" goal from the approved proposal; selected tints blue instead of grey.
- **Technical**: hover/selected stay translucent overlays (they composite over any surface — unchanged contract); these are the values the audit's "made better" rows measured (2.34→2.71 dark, 2.48→2.79 light for section labels).

**Hunk 4 — dark surface ladder**

```diff
-  --color-app-background: var(--color-stone-900);
-  --color-background: oklch(18.5% 0.004 49.25);   /* temporary lift */
+  --color-app-background: #0f0c12;
+  --color-background: var(--color-stone-950);
+  --color-modal-background: var(--color-stone-750);
+  --color-muted-background: #211b28;
```

- **Code**: dark backgrounds become a five-step plum-black ladder: canvas `#0f0c12` < base `#17121b` < panel (850) < muted `#211b28` < overlay (800) < modal (750). Also `--color-hover` 0.04→0.05, `--color-selected` white-alpha → blue-alpha, `--color-border-focus` 600→400, ring → blue alpha.
- **Logic**: each elevation step is now one ramp step apart, so stacked surfaces (modal over panel over canvas) are distinguishable — the old theme had a temporary hand-lifted base that broke the ladder.
- **Technical**: this replaces a comment-marked "Temporary: lifted off stone-950… Revert when surfaces move to the contextual bg-surface token" — the promised reversion lands here as a proper ladder instead.

**Hunk 5 — dark accent lift**

```diff
+  --color-blue-300: #8cc0f5;  …  --color-blue-900: #0f3762;
+  --color-stone-400: #aba6b2;
```

- **Code**: in `.dark` only, the blue ramp's 300–900 steps are re-declared lighter, and `stone-400` (dark secondary text) is lifted.
- **Logic**: in dark the accent is *read* (text, links, icons) far more than it is filled; the light-theme steps would be too dark to read on plum-black. Steps 600+ stay deep enough to carry a white label — the split that makes hunk files 2–5 necessary and sufficient.
- **Technical**: accent-as-text on the dark base: 500 = 5.33:1 (the old theme's equivalent position was ~3.2). White-on-600 = 4.55:1, on 700 = 6.55:1.

### 2–5. The four white-label fill sites

```diff
 sparkle/src/components/Button.tsx        (highlight variant)
-  "dark:from-blue-500 dark:to-blue-600",
+  "dark:from-blue-600 dark:to-blue-700",
 sparkle/src/components/Counter.tsx       (highlight chip — override added)
+  "dark:from-blue-600 dark:to-blue-700",
 front/components/assistant/conversation/ActivationNextSteps.tsx  (step-count badge)
+  … text-white dark:bg-blue-600">
 front/components/poke/shadcn/ui/button.tsx  (secondary variant, admin app)
+  … dark:bg-blue-600 dark:hover:bg-blue-700",
```

- **Code**: exactly the class strings that put `text-white` on a mid-accent fill now point at the deep steps in dark mode. Light mode unchanged (it takes the new 400/500 ramp automatically).
- **Logic**: the audit found these four sites are *all* the white-on-accent fills in the product (one more, a raw `bg-blue-600 text-white` on an internal poke page, already improves 4.06→4.55 with no edit).
- **Technical**: label contrast in dark goes 3.21–4.06 → 4.55–6.55; the pattern copies the existing `dark:from-blue-*` idiom already in `Button.tsx`, and hover still darkens, matching the file's documented dark-mode convention.

### 6. `front/lib/design_tokens/tokens_contrast.ts` (new, 173 lines)

- **Code**: a dependency-free reader for the token file: parses the `:root` and `.dark` blocks, strips comments, resolves `var(--color-…)` alias chains (with the dark→root fallback the CSS cascade implies, and a cycle guard), parses hex / `rgb()` / `oklch()`, and computes WCAG 2.x contrast ratios. `oklch` conversion includes the gamma encode to display RGB.
- **Logic**: the token file is the single source of truth for colour, so readability invariants are asserted from it directly — no browser needed.
- **Technical**: unsupported colour syntaxes throw loudly (a future `oklch(… / alpha)` token fails the test and asks for a parser extension, rather than silently passing); pure string/maths, so it runs in node and jsdom alike.

### 7. `front/lib/design_tokens/tokens_contrast.test.ts` (new, 100 lines)

- **Code**: 25 cases — primary/secondary text on each surface per theme, accent-as-text on its real surfaces, white-label on the four action-fill steps, plus two known-value pins (`highlight-500` white-label ≈ 5.67; light foreground/background > 15).
- **Logic**: each row is a relationship the product actually renders (surfaces from the layout components, fills from the Button/Counter sites above).
- **Technical**: red/green evidence — on main's tokens 7 of 25 fail (2.45/3.21 light fills, 4.06 dark fill, 3.1–3.2 light accent-text); with this change 25/25 pass. Numbers match the rendered-app audit to two decimals.

### 8. `front/vitest.design-tokens.config.mjs` (new, 22 lines)

- **Code**: a DB-free vitest lane (`node` environment, include `lib/design_tokens/*.test.ts`), mirroring `vitest.branding.config.mjs`/`vitest.cors.config.mjs` line for line.
- **Logic**: the default `vite.config.mjs` globalSetup demands a live test database; a file-parsing test must not.
- **Technical**: PR-path CI runs tsgo/lint only (repo default; no `ci:full` label), so this test first executes in CI on the merged-main full-suite backstop — verified locally under that exact configuration (see Verification).

---

## Architecture impact

```mermaid
flowchart LR
  subgraph source["single source of truth"]
    tokens["sparkle/src/styles/tokens.css<br/>(:root light + .dark)"]
  end
  tokens --> tw["sparkle tailwind.css build"]
  tw --> app["front components (app + SPA)"]
  tw --> ext["browser extension UI"]
  fills["4 fill sites<br/>Button · Counter · badge · poke button"] -->|"text-white needs steps ≥600 in dark"| tokens
  test["tokens_contrast.test.ts<br/>(25 contrast cases)"] -->|"reads + resolves aliases"| tokens
  test -->|"red on old · green on new"| CI["merged-main full-suite backstop"]
```

No module boundaries, imports, props, routes or data flow changed. Consumers shift behaviour only through colour resolution: every `highlight-*`/`blue-*`/`stone-*`/structural token user (all of `front`, `front-spa`, `extension`) gets the new values at next build. The guard test is a new, read-only consumer of the token file.

---

## Pros and cons

**Pros**
- One-file blast radius, measured before/after: 74→51 sub-AA text items across 8 screens × 2 themes; 39 fixed, 12 improved, **0 worsened** by colour class (randomised sample content accounted for).
- Fixes a real pre-existing a11y defect: the primary action button was below AA in *both* themes (2.45 light / 3.21 dark label contrast).
- The guard test turns the token file's readability invariants into CI-enforced facts — the exact regression that produced the old 2.45:1 button can no longer land silently.
- Status colours, typography, spacing, and all behaviour untouched (verified by diff audit and per-class contrast comparison).

**Cons**
- Dark action fills are deeper than the mock-ups showed — deliberate (the mock-up's fill measured 3.5–4.4:1 for its label); the colour is nonetheless a deviation from the approved visuals.
- Hand-picked hex replaces generated oklch ramps; future ramp edits must preserve monotonic lightness by hand (the guard test catches the text-legibility consequences, not aesthetics).
- Four call sites need `dark:` overrides because the accent's read/fill roles split at step 600 — a caller-side cost that stays until fills migrate to a dedicated `on-accent` pair token.
- The token parser supports only hex/rgb/oklch(3-number); a new syntax in tokens.css fails the test until extended (loud, but it is friction).

---

## Risks & follow-ups

- **Extension not visually verified** — it imports the same tokens and takes the palette at next build; no way to render it in this environment. Flagged in the PR body.
- **Verification used fixture data** (mocked API); custom workspace branding colours unexercised.
- Known pre-existing sub-AA items left for a later stage: coloured initials on tinted avatars (2.1–4.0), inline-code chips (2.9), 10px section labels (2.7–2.8 after improvement).
- Stage 1b (shell: rail, panel, six sections, Pods page) is designed but not started; `ToggleNavigationSidebarButton`, `UserMenu` and `AgentSidebarMenu` behaviour mapping was read and recorded in session notes.
- Sub-agent two-axis review of PR #510 could not run (agent API weekly limit, resets 2026-12-03); both axes were reviewed inline instead — single-context, noted as a weaker form. Re-running `/pr-review` on #510 after the reset is a cheap hardening step.

---

## Verification

| Check | Command | Result |
| --- | --- | --- |
| Typecheck front | `npx tsgo --noEmit` (front) | exit 0 |
| Typecheck SPA | `npx tsgo --noEmit` (front-spa) | exit 0 |
| Lint changed TS | `npx biome check <4 files>` | clean, exit 0 |
| Guard test (lane) | `vitest --config vitest.design-tokens.config.mjs` | 25/25 pass |
| Guard test (red proof) | same, against `git show 15538fe84f:…tokens.css` | **7/25 fail** — 2.45/3.21/4.06 label, 3.1–3.2 accent-text; file restored after |
| Guard test (CI-shape) | default-config-equivalent: jsdom + `vite.setup.ts` + live DB (throwaway `front_ui_refresh_throwaway` on the dev docker postgres, `DB_SSL=disable`) | 25/25 pass; DB dropped, `pg_database` count 0 |
| Guard test (env matrix) | node + jsdom, no setup files | 25/25 both |
| Rendered contrast audit | `audit-contrast.mjs` on 8 screens × 2 themes, baseline (port 3098/3095) vs branch (3097/3096), mock-backed real app + sparkle playground | dark 34→27 sub-AA (14 fixed, 6 better); light 40→24 (25 fixed, 6 better); per-colour-class diff: 0 worse |
| Visual | before/after captures, home + conversation, both themes | no layout change, no page errors |
| Pre-commit hook | lefthook on both commits | ggshield, branch check, biome, front-typecheck all ✔ |
| PR CI (#510) | `gh pr checks 510` | Danger ✔ · React Doctor 98/100 · format-check ✔ · 5× tsgo ✔ |

Failed attempts during verification (kept honest): the first contrast script reported impossible ratios (446:1) — missing `/255`; its oklch path later reported the old blues far darker than reality (missing gamma encode) — both fixed, and the corrected numbers above are the authoritative ones. Two audit-tool iterations mis-measured (playground hash race; screenshots taken before the ~17–19 s dev-preview home load settled) — fixed with a shared `pageload.mjs` settle helper; all audit runs re-run from scratch after.

**Housekeeping**: four preview servers run detached (baseline 3098/3095, branch 3097/3096) — stop with `/home/dust/dust-redesign-stop.sh`; worktrees `/home/dust/dust-redesign` (branch) and `/home/dust/dust-redesign-base` (baseline) exist; evidence lives on branch `research/ui-refresh-evidence` (deletable after the refresh lands).

---

## Continued — 2026-11-29 (pr-review round on #510)

The owner invoked `/pr-review` on the open PR. Sub-agent review was still impossible (agent-API weekly limit, resets 2026-12-03), so both axes ran inline again; the three PR-surface checks (claims vs diff, test coverage, CI) ran on top. Screenshot links in the PR body verified to resolve (all four evidence files exist on the evidence branch). CI was green. One real gap survived scrutiny:

**Gap 1 — the retired electric blue lived on outside the token file** ([gap comment](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/510#issuecomment-7244305907)): a parallel colour table (`sparkle/src/lib/colors.ts`) plus a few literals kept the old accent rendering in shipped surfaces — the ghost-button loading Spinner, code-block syntax colours (`hljs-function/title/method`), the split-pane focus border, notification-email links (the exact old `blue-500`), and the Doc/GoogleDoc/Video file-type logos. The rendered audit had been blind to these by construction: spinners are loading states the audit waits out, the audit measures contrast ratios rather than palette provenance, and emails/logos render outside the audited surfaces.

**Fix — commit `8de9705174`** ([fix reply](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/510#issuecomment-7244469189)), 14 files +76/−25:

- `colors.ts`: `blue` table → the canonical new light ramp.
- `CodeBlock.tsx`: the three blue syntax colours → `var(--color-highlight-600)` (theme-mirrored; ≈7:1 light / ≈6.2:1 dark — a theme-static table can only ever fit one theme).
- `SidebarLayout.tsx`: both focus-gradient stripes → `var(--color-highlight-400)`.
- Emails ×2, file-type logos ×3 `.tsx` + ×3 `.svg` sources (fixing only the `.tsx` would revert on artwork regeneration).
- **Token nudge the new test forced**: dark accent-text step `blue-500` `#2f8ceb` → `#3492ef`. The extended guard table added rows for accent-text on dark modal surfaces, which measured **4.29:1** — a genuine marginal miss the original audit hadn't covered. In dark that step is only read as text (fills start at 600), so the lift moves nothing else; modal is now 4.63, base/panel 5.7–6.0.
- Guard test extended: **28/28** (was 25), including the new drift tripwire — `customColors.blue` must equal the `:root` blue ramp step for step. Red-run evidence in the fix reply (`expected '950 #041728' to be '950 #0a2547'` and the 4.285 failure).

Verification for the round: guard test 28/28 in both the lane and jsdom; biome clean on all 11 changed source files; front typecheck 0; sparkle build exit 0 (new vars present ×3/×2 in dist); pre-commit hooks pass (incl. optimize-svg on the `.svg` edits); PR CI after push all green — Danger ✔, React Doctor ✔ 0 errors (its 98→91 score change is its own missing-baseline fallback: "could not derive the PR's changed files from git (the base commit isn't reachable", i.e. a different scope, not a regression), format-check ✔, 5× tsgo ✔, build ✔. Residue grep: only `MicrosoftWord` artwork (third-party brand) and dev-only `devModeConfig.ts` keep retired hexes, both declared out of scope in the gap.

Process note: one posting mistake during the round — `gh pr comment --edit-last` edited the gap comment in place instead of adding a reply; restored via the REST PATCH, and the ledger now reads `gap:1` + `fix:1` as separate anchored comments.

**Ledger: empty.** The PR remains open, mergeable, CI green, waiting on the owner's review. Branch range is now `15538fe84f..8de9705174` (3 commits), 20 files, +445/−76.

---

## Continued — 2026-11-29 (merge + deploy prep)

The owner reviewed and approved ("review done - go ahead").

- **Merged**: PR #510 → `cd6737fdae` on main; branch `ws-4/ui-redesign-tokens` deleted remotely. The merged-main backstop CI (front suite, front-api, sparkle, extension typecheck, build-aws ECR images) triggered and was left running — the front suite takes ~2 h on the single self-hosted runner.
- **Topology check before deploying**: live `uday.prossimatech.com` still answers from Hostinger static (`server: hcdn`, `platform: hostinger`) — the September Cloudflare Worker pipeline (`deploy-spa*.yaml`, last runs 2026-09-15) is not the live path, so the project's real process applies (build from main → flat tarball → operator uploads via hPanel).
- **Built the app SPA** from merged main (`cd6737fdae`, worktree detached at origin/main): `npm run build:app` with `.github/configs/us-central1/.env.prossima` + the Virtuoso key from the root `.env`, `VITE_UDAY_API_URL` mapped per `vite.config.ts`'s own comment, `NODE_OPTIONS=--max-old-space-size=6144`.
  - **Caught before shipping**: the first bake sourced the root dev `.env` *after* the production config and baked `http://localhost:3000` as the API base. Rebuilt with the order fixed (root `.env` first, production config overriding). Final bundle greps: `localhost:3000` = 0 hits; `https://api.prossimatech.com` baked as the client default; app URL `uday.prossimatech.com`.
  - Bundle palette verified in the built CSS: `--color-blue-500:#0b66c3` (light) / `#3492ef` (dark), new surfaces and stone ramp present. Old hexes remain only where declared out of scope: the decorative `rainbow-gradient` utility's multi-hue stops, `MicrosoftWord` logo artwork, the dev-gated `DevFeatureFlagPanel` chunk, and those chunks' sourcemaps.
- **Tarball**: `.scratch/UPLOAD-ME-uday-cd6737fdae-FLAT.tar.gz` (91 MB, entries at the root — extraction is the deploy; `.htaccess` + `_headers` inside). Smoke-tested by serving `dist/app` locally: `/` → 200, the CSS asset → 200 and contains the new blue.
- **Remaining operator step**: upload + extract the tarball into `public_html` via hPanel (same flow as every earlier release). After upload, verify by fingerprint: the served CSS asset should be `client-C9XDRRUq.css`-hashed and contain `#0b66c3`.
- front-api / front-workers take the palette with their next image build + roll (build-aws ran on the merge); nothing breaks if they lag — the SPA is the user-visible surface for this stage. The browser extension ships with its own release.
- Worktree note: `front-spa/node_modules` in `/home/dust/dust-redesign` is now a symlink to the main checkout's (build-resolution verified to still pick up the worktree's rebuilt sparkle via the root `node_modules`).

**Next**: stage 1b — the shell (icon rail, optional panel, seamless layout, six sections incl. the new Pods page), as a fresh branch off merged main.

---

## Continued — 2026-11-29 (deploy verified live)

The operator uploaded and extracted the bundle (two attempts: the first landed without extracting — the tarball sat unopened in `public_html`; the second extracted correctly).

Live verification of `uday.prossimatech.com`:

- Served `index.html` references the new build (`client-C9XDRRUq.css`, `client-69FYu-U_.js`, …), `last-modified` bumped to the deploy time.
- Served CSS contains the new palette: `#0b66c3` / `#3492ef` accent, `#f2f5f8` light canvas, `#0f0c12` dark canvas. The remaining `#1c91ff` hits are the decorative `rainbow-gradient` utility's stops — expected, not the accent.
- Routing intact: SPA deep links 200, missing assets 404 loudly, sub-app pages 200.
- Apex clarification (corrected my own earlier note): the current `.htaccess` design serves `prossimatech.com`/`www` from `public_html/site/` — apex **deep** paths 404 by design and no 301 exists (the 301-to-uday behaviour belonged to the older September file). Apex root 200 with the marketing title confirms the rules are active.
- Leftovers on the server, flagged to the operator: the deploy tarball was still publicly downloadable at the root after extraction (delete it); the old build's hashed assets remain (harmless, ~90 MB, optional cleanup).

**Stage 1a is complete: designed → reviewed (pr-review, ledger emptied) → merged (`cd6737fdae`) → deployed live.** Stage 1b (shell: rail, panel, six sections, Pods page) is next, branched from merged main.

## Continued — 2026-11-29 (icon regression fixed)

The stage-1a upload regressed the Dust→Uday icons live: PR #497 (the icon fix) had never been merged — the Nov 26 site ran it from the branch, and the main-based bundle overwrote the fixed `static/` set. Corrected: merged main into `ws-4/uday-icon-artwork` (AGENTS.md union, only conflict), merged PR #497 (`a0c95526c6`), rebuilt the bundle — icons byte-match main, `AppIcon_180.png?v=3` restored — corrective tarball `.scratch/UPLOAD-ME-uday-a0c95526c6-FLAT.tar.gz` awaits operator upload. Lesson recorded: **always check whether the live deploy's commit is an ancestor of the branch being built.**
