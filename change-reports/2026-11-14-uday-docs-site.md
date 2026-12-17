# Change report — Uday docs site P0 (scaffold + 46 pages + @help grounding flip)

**Task:** "Go on, go ahead" — build the Uday platform's docs page per the research brief (`.scratch/docs-page-research/uday-docs-build-brief.md`): scaffold the site, write the P0 pages, wire the in-product help loop.
**Date:** 2026-11-14 · **Branch:** `ws-4/uday-docs-site` (PR **#440**) · **Range:** `38d18c7f..HEAD` (8 commits)
**Files:** 61 — `docs/**` (52 new: content ×46, build ×4, README), `.gitignore`, `package.json`, `AGENTS.md` (carried entry), `front/…` ×7 (helper prompt + 6 metadata)
**+3,899 / −8.** Note: origin/main advanced mid-task (PR #438, ₹9 Razorpay drill price — files untouched here; GitHub's merge-base diff excludes it).
Subagent reports: `change-reports/2026-11-14-uday-docs-p0-{support-automation-knowledge,tools-connections}.md` (waves 2/4 folded in below — their agents left reports; wave 4's agent wrote none per its scope note).

## What was asked / what was done

**Asked:** execute the build brief — a docs/help site for Uday ("pages like help, instructions to setup platform and so on"), using the dust.tt research as structural reference only.
**Done:** a markdown-driven static docs site at `uday.prossimatech.com/docs` with 46 P0 pages across 7 sections, a zero-dependency generator emitting HTML + the machine-readable layer (`llms.txt` + per-page `.md`) that **@help now grounds in** (helper-prompt rule 2 flipped), and 6 tool `documentationUrl` fixes. Content was written by four parallel subagents against repo ground truth; several brief assumptions were corrected by code during writing (below).

## Walkthrough

### 1. `docs/build.mjs` (+454) — the generator

- **Code:** loads `docs/content/**/*.md`, parses frontmatter (`title`/`description`/`order`), renders via the repo-root `marked` (GFM) with a `:::note|tip|warning|caution` callout pre-pass and an h1–h4 anchor slugger; emits `<slug>/index.html` (clean URLs), `<slug>.md` (machine copy — relative links rewritten to `.md` so fetchers chain in markdown space), `llms.txt`, `search-index.json`, theme assets, and a self-contained `.htaccess`.
- **Logic:** `DUST_IDENTIFIER_PATTERN = /\bdust\b|dust[-_]/i` — the same pattern family as `front/lib/api/assistant/branding_guard.ts` — fails the build on upstream-brand leaks (docs are model-visible once @help fetches them; allowlist file `docs/brand-allowlist.json` exists, empty by design). Link check resolves every relative markdown link against emitted pages/assets; strict mode fails, `--wip` warns (authoring mode for forward references).
- **Technical:** zero new dependencies (`marked@14` already at repo root; `npm run docs:build` added to root package.json). Nav/prev-next derive from `docs.config.mjs` section order; sections without pages are skipped. Red-tested: a planted "dust" mention fails with `[brand-guard] tmp/t: upstream-brand identifier "dust" found`; cleanup restores green.

### 2. `docs/docs.config.mjs` (+33), `docs/theme/uday-docs.{css,js}` (+309/+158), `docs/README.md`, `.htaccess` (in build output)

- **Code:** config = site identity + 12-section order; CSS = light/dark via `[data-theme]`, sidebar/callouts/tables/pager; JS = theme toggle (localStorage) + build-time-index substring search (⇧K focus, Enter opens first hit); README = authoring rules, build/preview/deploy runbook.
- **Logic:** the `.htaccess` emitted into `dist/` owns the `/docs` subtree — a child `.htaccess` with `RewriteEngine On` replaces the SPA's fallback rules for that subtree (no root `.htaccess` edit required); `.md`/`llms.txt` forced `text/plain`; extensionless paths 301 to trailing slash → DirectoryIndex.
- **Technical:** deploy = flat tarball extract into `public_html/docs/` on Hostinger (the proven SPA artifact shape); artifact `.scratch/UPLOAD-ME-uday-docs-70383071-FLAT.tar.gz` (160 KB).

### 3. `docs/content/**` (+46 pages) — the P0 content

Start here (6 incl. personal-settings) · Agents (11) · Tools & connections (8) · Automation (2) · Knowledge & data (3) · For admins (14) · Support (2) + docs home. Full per-page specs came from the brief; the four writer-agents verified every feature claim against code. **Corrections the writing made to the brief** (docs follow code, not the brief):

| Assumption in brief | Code truth (source) | How documented |
|---|---|---|
| Support agent "@uday-helper" | `name: "help"` (`global_agent_metadata.ts:74`) | @help everywhere; catalog = @Uday (default), @help, Sidekick, @analyst, deep-dive, model agents |
| Create agent "from a conversation" | No such SPA path (scratch/template/YAML only) | Dropped; three real paths documented |
| "Suggested prompts" builder field | Doesn't exist | AI description/tags + Sidekick suggestions instead |
| Gmail send needs admin enable | No admin gate — High-stake approval only (`tool_status.ts` stakes) | Known-limitations row fixed cross-wave after tools-agent trace |
| GitHub searches code / reads files | Server has neither — 18 tools are issues/PRs/discussions/projects | Real set documented; code browsing out of scope |
| Drive consent read/write | Scopes are read-only trio (`oauth/providers/google_drive.ts`) | Documented as read |
| Admin nav (Connections/Tools/Spaces panels) | They live under Spaces > Administration; agents via Manage agents; billing at Admin > Subscription (Billing nav = `CP_*` plans only) | Real paths documented |
| Packs stack +30 days | Later-window/`max()` semantics; different tier switches tier | `plans.md` table + caution |
| Zero balance stops all runs | API blocked; chat depends on `chat_credit_enforcement` flag | Stated as workspace setting |
| API keys "shown once" | Visible for 10 minutes | Documented |
| Schedule "every 30 min" example | `isTooFrequentCron` rejects sub-hourly (`configuration/triggers.ts`) | Hourly floor documented + known-limitations row; doc-collector re-framed as hourly pattern |
| Featured agents on homepage | No such UI | Hide toggle documented instead |
| support@prossimatech.com | Product's stated channel is ashish@prossimatech.com (helper prompt rule 8) | Email aligned |

- **Technical:** every page frontmatter `description` feeds `llms.txt` (fetchable index — the @help loop contract); internal links all resolve (strict build green); no screenshots yet (written text-first; screenshots are a P1 pass).

### 4. `front/…/helper_prompt.ts` (−1/+1) — the grounding flip

- **Diff:** rule 2: "Perform web searches… Uday has little public documentation… say honestly that no official documentation is available" → "Uday's official documentation lives at https://uday.prossimatech.com/docs. Ground product answers in it: fetch pages there before answering (…llms.txt… appending \".md\" to its URL). Always link the exact documentation page…"
- **Code:** string-only change in the leaf module the branding guard scans; rule 1 (the sanctioned non-affiliation mention) untouched, so the allowlist drift-sync holds.
- **Logic:** closes the loop the research identified as the single most transferable design: @help grounds in and links the docs exactly like the reference product's help agent.
- **Technical:** one iteration bug caught live — backticks in the new text terminated the template literal (suite failed with the string cut at `.md`); fixed to double quotes. Branding-guard suite 7/7 after. **Deploy order is load-bearing: docs must be uploaded before this rolls, or @help links a 404** (noted in PR body).

### 5. Six `metadata.ts` `documentationUrl` fixes (−7/+7)

- gmail/google_drive/google_sheets: earlier sessions had already domain-flipped these to `uday.prossimatech.com/docs/<tool>` — flat paths that never matched the built site; corrected to `/docs/tools/<tool>…`. github/web_search_browse/agent_memory: `null` → their first-ever documentation URLs.
- **Technical:** these render in connect dialogs and the agent-builder tool picker (user-visible "Learn more"); undeployed servers' flat URLs (val_town, vanta, microsoft_*, …) left as-is — pre-existing 404s, deep-rebrand debt, out of scope.

### 6. `package.json` (+`docs:build`, `docs:build:wip`), `.gitignore` (+`docs/dist/`), `AGENTS.md` (carried #415 entry)

Root scripts run the generator without a workspace install; dist ignored; the AGENTS.md entry is another session's uncommitted work-history record that rode the branch carry (committed separately, first commit).

## Architecture impact

```mermaid
flowchart LR
  subgraph static[Hostinger static hosting]
    SPA[SPA public_html]
    DOCS[/docs — 46 pages + llms.txt + .md/]
  end
  subgraph app[app deploy — this PR]
    HELP["@help agent (helper_prompt rule 2)"]
    META["6 × metadata.ts documentationUrl"]
  end
  USER((user)) --> SPA
  USER -->|asks product Q| HELP
  HELP -->|fetch + link| DOCS
  META -->|Learn more links| DOCS
```

No runtime/product behavior changes beyond the helper's instruction text and metadata strings; `tsgo` 0 errors. New artifact class: the docs tarball (out-of-band deploy like the SPA, not the ECS pipeline). The docs become model-visible surface — hence the build-side brand tripwire.

## Pros and cons

**Pros:** zero new dependencies; machine-readable layer generated, not hand-maintained; brand tripwire + link check make bad docs unshippable; content verified against code (14 brief assumptions corrected); deploy rides the proven flat-tarball path; @help loop closes with a one-line product change.
**Cons:** no screenshots yet (text-first P0); search is substring-only (no ranking/index beyond title-weighting); the `--wip` authoring mode can mask genuinely broken links if used carelessly (CI wiring is a follow-up so no workflow enforces the strict build today); undeployed-server metadata URLs still 404 (accepted debt); single build environment (root `marked` — a future lockfile change could break the docs build without CI catching it until wired).

## Risks & follow-ups

1. **Deploy order:** docs upload MUST precede merge+roll (helper/metadata links). Stated in PR body; operator leg.
2. **CI job for `npm run docs:build`** on `docs/**` changes — not wired (follow-up; avoids adding a root-`npm ci` job on the self-hosted runner until sized).
3. P1 waves (Pods, webhooks, IREPS web-sessions page, learning tracks, developer section, changelog) and the 15-row verification ledger from the brief remain open.
4. Support SLA wording ("2 business days", escalation channel) is operational, not code-verified — flag for operator confirmation.
5. Local env note: the failed first `git commit` of the flips exposed a broken checkout (empty `node_modules/@uday-tt/` from the Nov-6 OOM-killed install; stale `sparkle`/`sdks/js` dists). Fixed in-session by recreating the two workspace symlinks + rebuilding both dists — worth knowing the main checkout had this landmine.

## Verification

- `node docs/build.mjs` (strict): **46 pages, 7 sections, llms.txt + 46 .md exports, brand-scan clean, zero broken links.**
- Brand tripwire red test: planted "dust" mention → `[brand-guard] tmp/t: upstream-brand identifier "dust" found` → build fails; removed → green.
- `npx vitest run --config vitest.branding.config.mjs`: **7/7 passed** (after the backtick fix; the failing intermediate run is documented above).
- `npx tsgo --noEmit -p front/tsconfig.json`: **exit 0, 0 errors** (also ran via lefthook on every commit).
- lefthook pre-commit: ggshield ✔, biome ✔, front-typecheck ✔ on all 8 commits.
- `biome check docs/*.mjs docs/theme/*.js`: clean (1 auto-format applied).
- Deploy artifact: `.scratch/UPLOAD-ME-uday-docs-70383071-FLAT.tar.gz` (160 KB, flat, spot-checked contents).
- Not run: live Hostinger upload (operator leg); docs CI job (not wired).

## Continued — 2026-11-14 (live-deploy round + full section fill)

**Trigger:** operator uploaded the first tarball; live probe showed section hubs 403 (`/docs/knowledge/`, `/docs/agents/`, …) while leaf pages 200, and asked for every remaining section to be filled with nothing pointing outside Uday.

**Root cause of the 403s — build bug, not the upload:** `pageUrl()` canonicalized trailing `/index` slugs to the section-root URL, but the file writer didn't — every hub landed at `<section>/index/index.html`, so Apache saw a directory with no index (403). Fix (commit 2baf9dea): `fileSlug` strips the trailing `/index` for BOTH the HTML dir and the `.md` export (`<section>.md`). All 8 hubs verified in dist post-fix.

**Dust-leak audit:** the entire content tree holds exactly ONE external link — a self-link to `https://uday.prossimatech.com/docs` (support page). Zero upstream-domain links, guaranteed forward by the build's brand tripwire.

**Section fill (4 parallel writer-agents, all code-grounded; commits 11a8212..1be501e):**

| Section | Pages | Notable verified facts (source) |
|---|---|---|
| Pods | 6 | Member/Editor matrix from `space_resource.ts`; archive-vs-delete semantics from the soft-delete workflow; scheduled runs land in a Pod only for project-kind spaces (`resolveTriggerSpaceId`) |
| Agents depth | 5 | Table-queries: SELECT-only SQLite dialect, LIMIT 2048, per-worksheet tables (`tables_query/dialect_instructions.ts`, `files/upsert.ts`); extract-data JSON output + CSV-for-requery pattern; skills availability tiers (`skill_resource.ts`); 11 seeded templates (`templates.json`); compaction thresholds 33/82/90% + 8-section summary (`compaction.ts`, `useConversationContextUsage.ts`) |
| Tools depth | 5 | **Web sessions (IREPS)** — 5-tool action table, mobile 8–15 digits, solve auto/human, OTP caps, MAX_CONTENT_CHARS truncation; run-agent background/handoff from `conversation.ts`; files read-only knowledge sources; wake-ups + Computer both ENABLED (E6 flip removed the kill-switch; Computer ships marked *preview* per server `isPreview`) |
| Use cases | 4 | The three tender playbooks (ireps-scout ledger, doc-collector hourly sweep, comparative-analysis Sheets output) written from live production patterns |
| Learn | 13 | 12 modules expanded from `user-education/` with links into reference pages; Computer module carries an availability note |
| Developers | 2 | Rate limits PINNED: 100 msg/min, 3,000/hr per actor (`rate_limits.ts:16-19`); live OpenAPI spec discovered at `GET /api/doc` (JSDoc-built) and linked; SDK named `@uday-tt/client` (legacy scope, documented honestly) |
| Changelog | 1 | Format + the 2026-11-14 docs-launch entry |

**Final state:** strict build **82 pages, 12 sections, llms.txt + 82 .md exports, brand-scan clean, zero broken links**; every section in `docs.config.mjs` now populated. New artifact: `.scratch/UPLOAD-ME-uday-docs-1be501e381-FLAT.tar.gz` (308 KB, 82 index.html files verified in-tarball). Branch pushed to PR #440.

**Verification this round:** live URL probe matrix (found the 403s); strict build green; hub placement verified for all 12 sections; tarball contents spot-checked. **Operator leg: re-upload the new tarball** (extract over `public_html/docs/` — it replaces everything, including fixing the hub files).
