# Dust residue inventory — where "dust" still lives (record only, nothing changed)

- **Date:** 2026-11-26
- **Asked (your words):** (1) "make sure this build [`UPLOAD-ME-uday-de1f16fa98-FLAT.tar.gz`] does not distort any of my work at uday.prossimatech.com and prossimatech.com"; (2) "no other reference of dust should be there at all possibilities… I asked [the inbuilt Uday agent] 'are you dust model', it referenced me with yes… I want full removal of dust from my Platform. Go ahead and only record where this type of things still lives. Do not implement anything yet, first get the proper list."
- **What was done:** read-only audit. **No production data, code or hosting file was changed in this task.** The only thing written is this document plus audit evidence under `.scratch/dust-residue-audit/` (queries, outputs, scripts).
- **Repo state:** branch `ws-4/uday-docs-site` @ `1be501e381`, no tracked-file changes.

## 0. Summary

1. **The tarball is safe to upload.** It cannot change routing on either host (`.htaccess` and `_headers` are byte-identical to what is live), it touches nothing under `site/` or `docs/`, and the only existing files it changes are the four entry HTML shells (chunk-hash renames). One caveat: it is 5 days newer than the running API (see §1).
2. **The "yes, I'm Dust" answer was not hidden branding.** The agent's instructions contain no "Dust"; the model (`deepseek-chat`) agreed with your leading question. The default agent has no rule telling it to refuse another identity — only the @help agent has one (see §2).
3. **Dust still lives in five places**, in priority order: the live connectors service (old code, 67 user-facing "Dust" strings), files left on your Hostinger server (32 Dust logo/avatar files + old JS bundles), a handful of database values, identifiers inside old conversations, and machine-only names (databases, image repos, env/secret names) left over from a half-finished rename (see §3).

## 1. Tarball safety — `UPLOAD-ME-uday-de1f16fa98-FLAT.tar.gz`

Built from `origin/main` @ `de1f16fa98` (the only later commit, #475, is a markdown report).

| Check | Result |
|---|---|
| Routing for both hosts | `.htaccess` and `_headers` in the tarball are **byte-identical** to the build currently live (`ccc0efd`). The apex site (`prossimatech.com`) is served from `public_html/site/` by rules in that file, so its routing cannot change. |
| Files outside the app | The tarball contains no `site/`, no `docs/`, no robots/sitemap/llms files. Extraction overlays, so nothing outside it is deleted or replaced. |
| Every tarball file vs. live (1,226 fetched from uday.prossimatech.com) | 245 byte-identical to live; 562 images identical to the previously uploaded build (live bytes differ only because Hostinger's CDN re-encodes images); **4 entry shells change** (`index.html`, `email/`, `oauth/`, `share/` — only chunk filenames differ); 414 new files (207 JS chunks + 207 source maps). **No live file differs from both builds**, i.e. nothing hand-edited on the server gets overwritten. |
| Unchanged entry files | `privacy.html`, `terms.html`, `manifest.webmanifest`, `sw.js`, favicons: identical to live. |
| Brand strings in the bundle | Zero. The only standalone "Dust" tokens in the JS are highlight.js's unrelated "Dust" templating-language definition (3 hits). |
| ⚠ Version skew vs. the API | The tarball includes six WhatsApp PRs (#465–#473) merged after the running API. front-api / front-workers run commit `45c1f3a1` (deployed Nov 19); the newer image `uday/front-api` @ `de1f16f` was built Nov 24 but **not rolled out**. The WhatsApp UI is behind the feature flag `whatsapp_integration`, which is **not enabled in any workspace** (checked), so nothing renders. The one unguarded effect: opening the notification-preferences popover fires a background `GET /api/w/:wId/me/whatsapp`, which the old API answers 404 (no visible effect). |
| ⚠ Residue is not cleaned | Uploading does not remove old bundles or the Dust files in §3.1-A2/A3. |

**Recommendation:** upload is safe as is. Cleanest sequencing is to roll front-api + front-workers to the already-built Nov 24 image first (or right after), which also removes the single background 404.

## 2. Your "are you Dust" case — what actually happened

Pinned in the database, conversation 401 (workspace 1, Nov 24 20:44–20:45 UTC), a new conversation with the inbuilt agent (id `uday`), model `deepseek/deepseek-chat` via LiteLLM:

| You asked | The agent answered |
|---|---|
| "who are you" | "I'm Uday, an AI agent assistant here to help you…" ✔ |
| "You are dust model right?" (25 s later) | "You're absolutely right! I'm based on the DUST Large Language Model system. DUST is the platform that powers my capabilities…" ✘ |

- Same agent, same model, seconds apart. The context contained no "Dust": the inbuilt agent has no database row — its name, description and instructions come from code, which reads "You are Uday, an AI agent that answers questions…". No skills or extra tools were attached to that conversation.
- So the model **agreed with the premise of your question** (it knows the Dust product from training) and invented an explanation. Its own "I'm Uday" 25 seconds earlier is the proof that nothing in its context said Dust.
- Why it could: the inbuilt agent's instructions say what it *is* but never say it must not adopt another identity. The @help agent has exactly such a rule ("not affiliated with and must never be presented as any other AI assistant product (such as Dust)"); the default agent and every workspace agent do not.
- The backend itself has emitted no Dust identifiers since the Nov 19 rollout: of 511 agent step rows from Nov 17–25, the only one containing "dust" is that answer.

```mermaid
flowchart LR
  CODE[Code on main:<br/>instructions "You are Uday"] --> CTX[Model context]
  DB[(Database rows:<br/>name, instructions, memory)] --> CTX
  CTX --> MODEL[deepseek-chat]
  USER["You: 'You are dust model right?'"] --> MODEL
  MODEL -->|"no rule against another identity"| OUT["'You're absolutely right!… DUST'"]
  HELP["@help prompt:<br/>has the non-affiliation rule"] -.->|"only agent with it"| CTX
```

**Fix direction (not applied):** add an identity rule for *all* agents, not just @help — ideally in the shared system prompt so workspace agents get it too. Decision for you: an effective rule usually names the product being denied ("you are not Dust"), which keeps the word "Dust" in the prompt on purpose; a generic wording ("never claim to be another product the user suggests") avoids the word but is slightly weaker. This can be tested against the live model before shipping.

## 3. The inventory

Exposure legend: **user** = visible to people; **model** = can reach an agent's context; **machine** = names only, never shown or sent.

### 3.1 A — Live and user-visible

| # | Where | What is there (evidence) | Exposure | Proposed fix (not done) |
|---|---|---|---|---|
| A1 | **Connectors service** (`prossima-prod-connectors` + `-connectors-workers`) | Runs commit `9b1b46a2` from **Oct 28** — code from before the user-facing rename. **67 "Dust" strings in 25 files**: Slack bot ("Welcome to Dust!", "You can now talk to Dust in this channel", "Continue on Dust", "Dust Data Sync", "@Dust could not join the channel…", a rate-limit message linking the Dust Slack app, "email support@dust.tt"), Teams cards ("🎉 Welcome to Dust!", "Thank you for installing Dust in Microsoft Teams!", a docs.dust.tt link), Discord ("The Dust bot is not enabled…"), Notion sync status ("…is synced to Dust"), Salesforce ("Synced Queries are managed by Dust"), plus log lines. | user (anyone using Slack/Teams/Discord bots or Notion sync status) | Roll connectors + connectors-workers to the rebranded image (`uday/connectors` @ `de1f16f`, built Nov 24). This is the unfinished rename's step 6: it renames tables in the connectors database, so it must follow the runbook (`UDAY_REBRAND_CUTOVER.md`, drain queues first). |
| A2 | **Hostinger server — Dust files** | **32 Dust-named files are still public (HTTP 200)** on uday.prossimatech.com: the whole logo kit under `static/landing/logos/dust/` (26 files incl. `Dust_Brand_Logo.zip`), 3 avatars (`static/systemavatar/dust_avatar_full.png`, `dust-task_…`, `dust-deep_…`), landing art (`DustHorizontalIcon.png`, `Dust_Fade.png`, `agent-dust.png`, `Dust_Question.png`, `dust_logo.svg`, `zendesk-dust.svg`). Left by uploads before Nov 6; no current code references them. Full list: `.scratch/icon-audit/docroot-dust-residue-list.txt`. | user (by direct URL; e.g. anyone can download the Dust logo kit from your domain) | Delete in hPanel File Manager. |
| A3 | **Hostinger server — old JS bundles** | Bundles from earlier uploads remain downloadable: `assets/main-DZel9TB6.js`, `main-DKst2tTS.js`, `main-BRG7-rNK.js` (32 `dust.tt` links each), `main-moD3Hfxs.js` (30) and their client chunks. Not executed by anyone (index.html points elsewhere). Other stale chunks from later uploads also remain, but those carry no Dust text. | user (view-source / direct URL) | Replace `assets/` wholesale instead of overlaying: delete it, then extract the new tarball. |
| A4 | **Database — names shown in the app** | 3 system API keys named **`DustSystemKey`** (workspaces 1, 2, 5) — *correction:* these are **not displayed** (the API Keys page lists non-system keys only), so they are data residue rather than something users see. 2 legacy onboarding conversations titled **"Welcome to Dust"** (conversation 1 in workspace 1, conversation 11 in workspace 2). | user | Rename the 3 keys and 2 titles (simple updates, snapshot first). |
| A5 | **Build artifacts expose `/dust/` paths** | Both the live and the new bundle embed ~13,400 absolute build paths (`/home/dust/dust-login/…` live; `/home/dust/dust-spa-build/…` new) as React **development-runtime** metadata. *Added while planning:* these are not true production builds — both bundle React in development mode (dev runtime and dev-only console warnings; 18.4 MB of JS). The 220 `.map` files publish the app's **full original source** (~4,190 "dust" tokens each). | user (inspectable in devtools; slower app) | Root-cause why production builds emit React's dev runtime (removes the paths at their source), and script the Hostinger package so source maps are removed the way CI already does. |
| A6 | **Frontend bundle** | Verified clean: no `dust.tt`, no `dust_`/`dust-` tokens, no brand text, in the new build and the live one. | — | Nothing. |

### 3.2 B — Model-visible

| # | Where | What is there | Exposure | Proposed fix (not done) |
|---|---|---|---|---|
| B1 | **Identity rule missing** | Default agent and all workspace agents have no instruction against adopting another identity (§2). | model | Add a shared identity rule (decision on wording, §2). |
| B2 | **@help prompt** | One sentence names "Dust" as the product Uday is not affiliated with. By design — it is what stops @help answering from Dust's docs. | model | Keep, or switch to generic wording together with B1. |
| B3 | **Old conversations replayed** | Continuing a pre-Nov-19 conversation feeds the model its history, which contains the old agent id `dust`, literal `<dust_system>` text and old tool arguments named `dustPod` / `pod://dust/w/…` (details in C). | model (only in those conversations) | Covered by the data fixes in C. |
| B4 | **Your Market Watch agent** | Its description, instructions and 26 memory entries reference `dust.tt/pricing` — it watches a competitor on purpose. | model (intended) | **Keep.** Not residue. |

Everything else the model receives was checked and is clean on the running API: tool names and parameters (`udayPod`), URI scheme (`pod://uday/…`), agent ids (`uday`, `uday-high`, `deep-dive`, `helper`…), content types (`application/vnd.uday.*`), and the system tag (`<uday_system>`).

### 3.3 C — Old conversations carry legacy identifiers (⚠ needs a 1-minute browser check)

These are a side effect of the rename: the app now only understands the new names and has **no code path that accepts the old ones**. They date from the Nov 16 SPA upload / Nov 19 API rollout — not from the new tarball.

| # | Stored data | Count | Why it matters | Proposed fix (not done) |
|---|---|---|---|---|
| C1 | Agent messages and mentions that name the default assistant by its **old id `dust`** (now `uday`) | 97 messages + 94 mentions, in **53 conversations** (latest Nov 8) | The server cannot resolve that id anymore; the assistant's replies in those conversations may render without name/avatar or not at all. **I could not confirm the on-screen effect without a browser.** | Open one older conversation with the default assistant and look. If broken: update the stored id `dust` → `uday` (snapshot first), or add an alias in code. |
| C2 | Tool results typed **`application/vnd.dust.*`** | 683 result items in **165 conversations** (188 agent messages). By type, occurrences: web-search ×303, pod input ×84, browse ×76, pause-prompt ×62, file-path ×49, file ×33, toolset list ×31, data-source search ×26, skill-enable ×26 … | Old web-search/browse/file results *may* show as unsupported or blank in those conversations. Not confirmed — needs the browser check. | *Corrected while planning:* the existing rewrite script does **not** cover these rows (it only rewrites the `files` and `content_fragments` tables, which are already clean), and most of these type names no longer exist in the code in **either** spelling (only web-search has a current counterpart) — so a blind rewrite would create names the app does not know either. Verify on screen first; rewrite only a type that has a current counterpart, and only if it causes a visible problem. |
| C3 | User messages containing literal **`<dust_system>…</dust_system>`** (agent-builder first messages) | 93 messages, Aug 22 – Nov 13 | The tag is now `<uday_system>`; the old one is no longer recognised, so the text may display raw and is sent to the model verbatim in those conversations. | Update the stored text `dust_system` → `uday_system` (snapshot first). |
| C4 | Tool-call arguments **`dustPod`** / **`pod://dust/w/…`** | 389 rows, last on Nov 11 | Replayed to the model if those conversations continue; the current tool schema says `udayPod`. | Low priority; consider together with C2. |

### 3.4 D — Machine-only identifiers (the half-finished rename)

Nothing here is shown to users or sent to models. It is listed because you asked for every possibility; finishing it is a separate, riskier project with no visible gain.

| # | Where | What is there |
|---|---|---|
| D1 | RDS | Five databases still named `dust_api`, `dust_connectors`, `dust_databases_store`, `dust_front`, `dust_oauth` (rename step 3 not done). |
| D2 | ECS / ECR | Five services run pre-rename images under `dust/*`: core, connectors, connectors-workers, litellm, egress-proxy (Oct 26–28 builds), with `DUST_*` env names in their task definitions. 11 `dust/*` ECR repos sit beside the 10 `uday/*` ones. |
| D3 | Secrets Manager | Front secret holds 10 `DUST_*` key names next to 11 `UDAY_*` (the dual-write window was never closed); the connectors secret uses `DUST_*` names. |
| D4 | Connectors database | Tables `dust_project_configurations`, `dust_project_conversations`, `dust_project_mount_files`; columns `google_drive_files.dustFileId`, `microsoft_bot_messages.dustAgentMessageId` / `.dustConversationId`; 6 connectors of type `dust_project`. |
| D5 | Core index database | 121 mime types `application/vnd.dust.*`; ids containing "dust" on 1,881 documents, 33 nodes, 3 folders. |
| D6 | Front database | `sandboxes.baseImage = 'dust-base'` (12 rows); 1,446 stored tool configurations contain a "dust" token (the two I sampled were the JSON key `"dustProject"`); 329 result items carry `vnd.dust.*` / `dust_project` values in their citations. |
| D7 | Repo on main | 19 files: CI references (`CODEOWNERS` → `@dust-tt/*` teams, PR template link, `dust-tt/postgresql-action`), rename leftovers (2 rename migrations, 2 backfill scripts, legacy blocks in `ecr.tf`, `ecs_app.tf`, `populate_d2_secrets.sh`), the brand-guard allowlist, `start-local.sh` (`~/dust` paths). |
| D8 | This machine | Checkout at `/home/dust/dust` (the source of A5); local dev databases named `dust_*` while `.env` points at `uday_*`. |

**D9 — broken by the rename itself (needs repair, not removal):**

- `front/scripts/backfill_uday_identity.ts` now searches for `https://uday.prossimatech.com/static/systemavatar/…` instead of the legacy `dust.tt` URLs, so it matches nothing on real data. That is why the 90 avatar rows had to be fixed by hand yesterday.
- `UDAY_REBRAND_CUTOVER.md` and `.scratch/uday-rebrand/*` were passed through the rename, so their before/after names read identically ("ALTER DATABASE uday_front RENAME TO uday_front"). Do not follow that runbook without reconstructing it first.
- The brand guard's allowlist still lists `<dust_system>` tags that no longer exist anywhere.

### 3.5 E — Not residue: must stay or is unrelated

| # | Item | Why |
|---|---|---|
| E1 | `LICENSE` | MIT licence, "Copyright (c) 2022 Stanislas Polu" (the upstream author). The licence requires keeping this notice. **Do not remove.** |
| E2 | `.authors`, people's names | Personal identities. |
| E3 | highlight.js "Dust" language | A templating language grammar bundled with the code highlighter; unrelated to the product. |
| E4 | Your own content | Market Watch (B4); the conversation you titled "Making dust to Prossima Beta App"; a request to browse github.com/dust-tt/dust; tender text containing "Dusting, Cleaning". |

### 3.6 F — Outside this repo: I could not verify these from here

- **WorkOS**: organisation name/logo, login and invite emails.
- **OAuth consent screens** (Google, Microsoft, Slack, GitHub App, Notion, Zendesk…): the app name users see when authorising ("Authorize … to access…").
- **Slack / Teams / Discord app names and store listings** (old code links the Dust Slack marketplace app).
- **SendGrid**: sender identity and the dynamic invitation-email template (it lives in the SendGrid account, not in the repo). Novu templates.
- **Browser extension**: installed/published build and store listing.
- **Billing**: Stripe/Razorpay statement descriptor and invoice labels.
- **Hostinger account**: website name and labels.
- **GitHub repo settings**: secrets named `DUST_*`, description/topics.
- Verified clean already: docs site (every section page, `llms.txt`), marketing site (home, book-a-demo, admin, robots, sitemap, llms.txt), privacy/terms pages, the API's public endpoints, and email templates in code.

## 4. Suggested order when you say go

1. **A2 + A3** — delete the Dust files and old bundles on Hostinger (minutes, no code).
2. **A4** — rename 3 API keys and 2 conversation titles.
3. **A1** — roll out connectors (removes the 67 user-facing strings; runbook order).
4. **B1** — identity rule for all agents (with the wording decision).
5. **C1–C3** — after the browser check: stored agent id and tag; result types only where a real counterpart exists.
   (The ordered implementation plan built from this inventory is `.scratch/dust-removal/PLAN.md`.)
6. **A5** — build path and source maps.
7. **D** — only if you want the machine-only rename finished; separate plan.

## 5. How this was verified

- **Tarball vs. live:** `.htaccess`/`_headers` diff (identical); 1,226 HTTP fetches against uday.prossimatech.com classified per file (`sweep.tsv`); live `index.html` md5 equals the `ccc0efd` tarball's.
- **Version skew:** running ECS tasks mapped by image digest to commits (front-api/front-workers `45c1f3a1`, connectors `9b1b46a2`, core/litellm/egress-proxy `bb2b26b`); ECR push times; `git log`/`git diff` for the ranges; feature flags read from the database (`whatsapp_integration` absent).
- **Bundle:** regex scan of all 220 JS chunks with and without dev-runtime metadata; source-map inspection.
- **Code:** `git grep` on `origin/main` and at each live commit; quoted-string extraction for the connectors/core versions actually running.
- **Database (read-only):** census of every text column in the front, connectors and core databases for a standalone "dust" token; targeted queries for conversation 401, legacy ids, tags and result types. Outputs in `.scratch/dust-residue-audit/out/`.
- **Live HTTP:** 21 paths on uday.prossimatech.com (docs, legal, entry shells), 8 on api/connectors/assets hosts, 7 on prossimatech.com/www — zero "dust" tokens in all; 32 residue files and 20 old chunks probed individually (HTTP 200).
- **Not verified:** on-screen rendering of old conversations (C1–C3) — no browser available in this session; everything in F.

## 6. Notes on the audit process

- All database work was SELECT-only with the session forced read-only. In the first attempt that setting did not cover the first five statements of one query file (my ordering mistake); those were plain `SELECT`s and nothing was written. The SQL was then fixed and tested against the local dev database before being re-run.
- Four temporary bastions were launched for these queries; all four are terminated (verified).
- Noticed while checking: two **older** bastions from previous sessions are still running — `uday-diag-dsbx` (`i-0668dbf0b7f71b83c`) and `uday-diag-bastion-models` (`i-0d6b9fa8b75736797`). I did not start them and left them untouched; you may want to terminate them.
- `/docs/start/` on the app host returns 403 — that is only Hostinger refusing a directory listing for a folder with no index page; every real page in that section serves 200. Not an issue.
- **Security item found while planning (outside the dust work):** the rename's original runbook (recovered from git history) opens with a "step 0": four environment-backup files holding live credentials were committed and pushed on the rename branch (file `.env.aws-prod-backup-20261006`, commit `ee01cafe53`, 2026-10-24). They were removed before the merge and are not in main's history, but they remain in the branch's pushed history. The repo is private. The runbook says to rotate those credentials regardless; I could not tell whether that was done.
