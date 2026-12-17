# Change report — remove Dust-branded external links from the user menu

**Task (user's words):** "If we click on academy or help, it redirects us to dustt redirected url, can we change it…" → decided: "i just want them to disappear" → "Push and deploy".
**Date:** 2026-11-02
**Branch:** `ws-4/hide-dust-links` (commit `89828cd1`), merged to `main` as PR **#382** (`0ddf6023`). Artifact built from a cherry-pick (`d1b93bb0`) onto `2d996cab` — see "Artifact base" below.
**Files touched:** `front/components/UserMenu.tsx` (22 deletions, 0 additions). Non-git artifacts: `.scratch/UPLOAD-ME-uday-hide-dust-links-d1b93bb0-FLAT.tar.gz` (94 MB), `node_modules/@dust-tt/*` symlinks (env repair), build worktree `/home/dust/dust-spa-links`.

## What was asked / what was done

The Academy and Help entries in the user menu navigate to Dust's own sites (`dust.tt/academy`, `docs.dust.tt`, the dust Slack community). This deployment has no equivalents yet, so the operator chose removal over repointing. The four external-link menu items and their now-empty section label were deleted; the in-app Help items (Ask @help + three sample-question prompts) were kept — they open conversations with the in-app `@help` agent and never redirect.

## Walkthrough

**`front/components/UserMenu.tsx` — hunk 1+2 (imports)**
```diff
-  BookOpen01,
-  SlackLogo,
```
**Code:** two icon imports dropped from the `@dust-tt/sparkle` import list. **Logic:** their only consumers were the removed menu items; keeping them would fail lint (unused imports) and bloat nothing but noise. **Technical:** none — pure dead-weight removal after the JSX hunks below.

**`front/components/UserMenu.tsx` — hunk 3 (Help submenu externals)**
```diff
-                <DropdownMenuLabel label="Learn about Uday" />
-                <DropdownMenuItem label="Guides & Documentation" icon={BookOpen01}
-                  href="https://docs.dust.tt" target="_blank" />
-                <DropdownMenuItem label="Join the Slack Community" icon={SlackLogo}
-                  href="https://dust-community.tightknit.community/join" target="_blank" />
                 <DropdownMenuLabel label="Ask questions" />
```
**Code:** deletes a section label + two `DropdownMenuItem`s whose `href` pointed at external origins, plus the label that headed only them. **Logic:** the "Learn about Uday" section existed solely to link out to Dust properties — with nothing to point at, an empty label header would render a dead heading. The remaining "Ask questions" section is self-contained (all items `onClick` → `handleAskHelp`/`handleHelpSubmit` → `createConversationWithMessage` mentioning `GLOBAL_AGENTS_SID.HELPER`; zero navigation). **Technical:** no route/asset/code-split changes; the strings leave the bundle, shrinking it by a few hundred bytes. Cross-origin navigation targets disappear from the client — marginally smaller external surface.

**`front/components/UserMenu.tsx` — hunk 4 (Academy item)**
```diff
-          <DropdownMenuItem label="Academy" icon={BookOpen01}
-            href="https://dust.tt/academy" target="_blank" />
```
**Code:** deletes the top-level Academy menu item. **Logic:** same rationale; its removal leaves the Help submenu flowing straight into the conditional "Exploratory features" block, whose own trailing `Separator` keeps the visual rhythm (menu items and separators after it are unchanged). **Technical:** `https://dust.tt/academy` — the string the user reported — no longer exists in any served asset (verified below).

## Architecture impact

Frontend-only, presentation layer, one component. `UserMenu` is rendered by the app shell for every authenticated user; no data, API, schema, env, or routing surface changes. The SPA remains statically hosted on Hostinger (`server: hcdn` verified live); deploy remains the manual FLAT-tarball upload — this change ships as one, not through the (dormant) Cloudflare wrangler workflows.

```mermaid
flowchart LR
  subgraph UserMenu dropdown
    A["Workspace / Create workspace"] --> B["Help ▸"]
    B --> C["Ask questions: Ask @help + 3 prompts (in-app)"]
    A --> D["Exploratory features / Account …"]
  end
  C -.->|conversation with| H["@help agent (in-app)"]
  removed1["✗ Guides & Documentation → docs.dust.tt"]:::gone
  removed2["✗ Slack Community → tightknit"]:::gone
  removed3["✗ Academy → dust.tt/academy"]:::gone
  classDef gone fill:#eee,stroke-dasharray: 5 5
```

## Artifact base (deliberate)

The deployable tarball is built from **`2d996cab` + this fix** (cherry-pick `d1b93bb0`), not from `main` HEAD: the SPA-relevant diff `2d996cab..main` includes Razorpay-era lib code and workspace-SWR rewrites whose API contracts may exceed the front-api version deployed to prod. `2d996cab` is the newest previously-prepared SPA base (its tarball sat uploaded-but-never-deployed in `.scratch/`). Consequence: the artifact also carries the **fast-switch (#327)** and **favicon (2d996ca)** improvements that were pending since before the Oct 24 upload.

## Pros and cons

**Pros:** the reported dead-ends are gone; bundle shed of Dust-branded outbound links the deployment can't honor; zero-risk diff (deletions only, verified gates).
**Cons / trade-offs:** (1) discoverability loss — users lose the docs/community/Academy entry points entirely until real destinations exist (re-adding needs another build+upload cycle); (2) the remaining 26 `docs.dust.tt` references elsewhere in the UI (agent-builder help links, connector `documentationUrl`s, subscription banners) are untouched by design — this task was scoped to the user menu; (3) artifact is built from a base behind `main`, so the next SPA deploy decision (base choice) repeats unless prod front-api catches up.

## Risks & follow-ups

- **CI repo-wide `startup_failure` (pre-existing, NOT this change):** every workflow run since ~Oct 30 (all event types: push/PR/schedule/issue_comment, including this PR's own and the post-merge main push) fails at 0s with "workflow file issue"; last healthy runs Oct 29 12:04Z. Local YAML parse of all 41 workflow files is clean (pyyaml), no duplicate keys in the #380 split-routing edits — GitHub-side parse rejection needs actionlint-class diagnosis. All local gates (biome, tsgo, ggshield via lefthook) ran green at commit; the PR merged with `mergeStateStatus: CLEAN` and zero required checks. **This deserves its own ticket/fix — CI has been silently dead for 3 days.**
- The in-app Help items depend on the `@help` global agent (`GLOBAL_AGENTS_SID.HELPER`) existing and being useful in this deployment — not re-verified this session.
- Build worktree `/home/dust/dust-spa-links` kept (node_modules + dist, ~GB) until the upload is confirmed, for fast rebuilds.
- Two older prepared tarballs (`9ccca89`, `2d996ca`) in `.scratch/` are now superseded by this artifact.

## Verification

- `rg`/grep source: `docs.dust.tt`, `tightknit`, `dust.tt/academy` occurrences removed from `UserMenu.tsx`; icons otherwise unused.
- `npx biome check front/components/UserMenu.tsx` → clean. Lefthook at commit: `check-main-branch ✔`, `ggshield-scan ✔`, `biome ✔ (70s)`, `front-typecheck ✔ (44s)` — after repairing the checkout (`node_modules/@dust-tt/{sparkle,client,front,front-spa}` symlinks had been empty since Oct 23; recreated → `tsgo --noEmit` 1,820 errors → **0**).
- Built bundle `assets/main-moD3Hfxs.js` (3.63 MB, sourcemaps on): `dust.tt/academy` **0** (was 1), `tightknit` **0** (was 1), `docs.dust.tt` **26** (was 27 — exactly the UserMenu one), `api.prossimatech.com` in `client-CR0fvi-D.js` shared chunk — same shape as the live bundle (live `main-BRG7-rNK.js` also carries it outside main.js).
- Tarball: 94,285,960 bytes, 1,325 entries, top-level shape identical to the live `674cdec` recipe (`index.html`, `assets/`, `_headers`, `share/`, `oauth/`, `email/`, `sounds/`, `static/`, `.well-known/`, `sw.js`, `manifest.webmanifest`, `favicon.png`) — **`.htaccess` excluded**, so extraction cannot alter the server's routing rules.
- Live probes (read-only): uday served by Hostinger (`platform: hostinger`, `server: hcdn`), last-modified Oct 24; old bundle still fetchable (200) — extraction-over is additive, safe for in-flight sessions.
- Live-site effect of everything in this session: **none** — the only remaining step is the operator's manual hPanel upload.
