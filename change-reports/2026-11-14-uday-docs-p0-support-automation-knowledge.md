# Change report — Uday docs P0: Support, Automation, Knowledge & data, Personal settings

- **Task:** "Write the P0 Support, Automation, Knowledge & data, and the remaining Start here pages for the new docs site in /home/dust/dust."
- **Date:** 2026-11-14
- **Branch:** worktree `/home/dust/dust` (shared with concurrent docs-writing sessions; not committed per instructions)
- **Range:** uncommitted, untracked new files only — 8 files, **+284 / −0**
- **Files (all mine):**
  - `docs/content/support/index.md` (53 lines, new)
  - `docs/content/support/known-limitations.md` (23 lines, new)
  - `docs/content/automation/index.md` (18 lines, new)
  - `docs/content/automation/schedules.md` (57 lines, new)
  - `docs/content/knowledge/index.md` (26 lines, new)
  - `docs/content/knowledge/connections.md` (33 lines, new)
  - `docs/content/knowledge/conversation-files.md` (29 lines, new)
  - `docs/content/start/personal-settings.md` (45 lines, new)
- **Explicitly NOT mine (concurrent sessions, untouched):** `docs/content/index.md`, `docs/content/start/faq.md`, `docs/content/start/what-is-uday.md` (modified by the coordinator), untracked `docs/content/agents/`, `docs/content/tools/`, `docs/dist/` (build output, gitignored).

## What was asked / what was done

**Asked:** write 8 markdown pages for the new docs site (`docs/content/`), following the house style of the existing Start-here pages and the docs README rules (frontmatter `title`/`description`/`order`; relative extensionless links only to canonical slugs; brand tripwire — no upstream-brand tokens; only claims verifiable in this deployment). Ground truth was to be verified in the repo before claiming.

**Done:** all 8 pages written after a verification pass over `front/` (trigger rate limits, schedule generation constraints, file size limits, global-agent names, trigger lifecycle). Three coordinator course-corrections were applied mid-task: the support agent's user-visible name is **@help** (not @uday-helper); the doc-collector example is presented as an **hourly** business-hours sweep (the builder's plain-language generator rejects sub-hourly); and **no daily run cap is stated** for schedules because none is enforced on the schedule path in code. Build verified green: `node docs/build.mjs --wip` → "docs build OK: 21 pages, 5 sections, llms.txt + 21 .md exports, brand-scan clean".

## Walkthrough

All files are new; each entry covers one file. "Lens" notes are condensed per file rather than per hunk since every file is a single added-file hunk.

### 1. `docs/content/support/index.md` — the support loop (order 0)

**Code:** four ordered sections — (1) ask **@help** in the app with example questions and a tip drawing the line at workspace-internal questions; (2) check known limitations (links `known-limitations`); (3) email support@prossimatech.com with an include-list (workspace name, conversation link, what you tried, screenshots) and the "within 2 business days" expectation; (4) admins' escalation path via Prossima.
**Logic:** the page is the terminal node of the support loop the docs README §9 designs: @help grounds in these docs → known-limitations catches known limits → email catches the rest. The @help description (searches the official docs at https://uday.prossimatech.com/docs, always links the exact page, can't be deactivated) matches `front/lib/api/assistant/global_agents/global_agent_metadata.ts` line 74 (`name: "help"`) and the docs index's own wording, keeping one voice across pages.
**Technical:** the absolute URL is an https link, which the build's link checker skips (`checkLinks` in `docs/build.mjs` only validates relative targets); no `mailto:` is used, avoiding a second skipped class — everything the checker can see on this page resolves.

### 2. `docs/content/support/known-limitations.md` — the registry (order 1)

**Code:** "maintained by the Uday team — last updated 2026-11-14" preamble, then a 7-row table (limitation / what you'll see / workaround / status). Six rows seeded per the task brief; one added from my own code verification (hourly floor). Rows: portal session expiry; scheduled runs land in editor history unless the Pod is a project Pod; agent memory is per-user; Gmail sending gated (explicit approval + admin enable, not bulk email); tool connections may need re-consent when the provider revokes a token; Go Deep slower and costlier (links `../agents/go-deep`); plain-language schedules at least hourly.
**Logic:** a registry, not a changelog — every row names a *user-visible symptom* so @help can link here when a question hits a wall, which is the brief's §9 contract ("the helper links here when a question hits a known limit").
**Technical:** each row is justifiable — the hourly-floor row cites the code behavior below (§ schedules.md); the Pod-landing row matches the trigger activity's fallback logic (`front/temporal/triggers/activities.ts` falls back to the editor's conversations when the Pod is inaccessible); the memory row matches per-user memory (`front/lib/api/actions/servers/agent_memory/`). The link `[Support](../support)` was changed from `..` after the build flagged it: the checker normalizes `support/..` to `.` but the docs-home slug is `""`, so a bare `..` can never validate (`docs/build.mjs` `checkLinks`).

### 3. `docs/content/automation/index.md` — the hub (order 0)

**Code:** short hub (per the brief: "keep short"): scheduled runs (links `schedules`) + webhook triggers noted as working in the product with docs coming; then three invariants — every run is a real conversation, where runs land, and each run spends credits (links `../admin/billing/wallet`).
**Logic:** the hub's only child today is schedules; the webhook sentence is honest about the docs gap without promising a date, and matches `user-education/09-automation.md` items 7–13 (webhook triggers exist in the product).
**Technical:** three links, two relative (`schedules` ✓ resolves, `../admin/billing/wallet` — canonical slug, forward ref to the admin wave, warns in `--wip` by design).

### 4. `docs/content/automation/schedules.md` — the how-to (order 1)

**Code:** 7-step creation walkthrough (builder → Triggers → describe frequency in plain language → generated rule + timezone + next five occurrences shown back → name + per-run message → optional Pod → save/publish); "where runs appear"; per-editor ownership; edit/pause/remove; limits and cost; two callouts (cost warning; the doc-collector pattern).
**Logic:** the flow documents exactly what the builder enforces, because every step was verified in code: the natural-language scheduler debounces and calls `text_as_cron_rule` (`front/components/agent_builder/triggers/schedule/ScheduleEditionScheduler.tsx`), shows `NEXT_OCCURRENCES_COUNT = 5`, and defaults the timezone to `Intl.DateTimeFormat().resolvedOptions().timeZone` (user's device); the form carries `customPrompt`, `name`, `status`, `spaceId` (`scheduleEditionFormSchema.ts`); the Pod selector offers landing "inside a Pod instead" (`ScheduleEditionSheet.tsx`).
**Technical — the two deliberate content decisions:**
- **Hourly minimum, documented as a note:** `generateScheduleRule` in `front/lib/api/assistant/configuration/triggers.ts` rejects any generated cron whose minute field isn't a plain number (`isTooFrequentCron`), with the user-facing message "it can't be more frequent than hourly". The page therefore never presents sub-hourly as creatable, and the doc-collector callout describes an **hourly** 9:00–18:00 Mon–Sat sweep (the historical `*/30` schedule was armed out-of-band, per the repo work history, and is off since 2026-10-13 — not documented as a user path).
- **No daily cap invented:** `DEFAULT_SINGLE_TRIGGER_EXECUTION_PER_DAY_LIMIT = 42` (`front/types/assistant/triggers.ts:80`) is enforced only on the webhook path (`checkTriggerForExecutionPerDayLimit`, called solely from `front/lib/triggers/webhook.ts:355`). Nothing caps scheduled executions, so the page says "there is no fixed daily cap on runs — but every run ... consumes credits". The one hard number found — "20 schedule creations per user per day" — lives in the `schedules_management` *agent-tool* metadata, not the builder, and was deliberately omitted as unverified for the UI.
- Editor-removal claim grounded: `TriggerResource.deleteAllForUser` is invoked from membership deletion (`front/lib/api/membership.ts:391`), supporting "Removing the editor's membership ... removes their triggers, and the runs stop."

### 5. `docs/content/knowledge/index.md` — kinds of knowledge (order 0)

**Code:** a 4-row table (Connections / Folders / Conversation files / Websites, each a one-liner), then "how agents reach knowledge" deferring retrieval methods to `../agents/knowledge`, then a who-does-what list (admins connect, builders attach, anyone attaches conversation files).
**Logic:** the hub separates *where knowledge lives* (this section) from *how agents retrieve it* (the agents section), matching the brief's split; folders and websites rows carry no links because their pages are P1 and not in the canonical P0 slug list — mentioned, never promised.
**Technical:** only canonical links used (`connections`, `conversation-files`, `../agents/knowledge` ×2, `../admin/connections`).

### 6. `docs/content/knowledge/connections.md` — the two-step model (order 1)

**Code:** Step 1 admin connects & syncs (OAuth, "tokens, never passwords", granular selection, minutes-level freshness); Step 2 data shared into Pods; a `:::warning` callout "Synced is not shared" naming the classic failure ("I connected Drive but the agent finds nothing"); day-to-day notes (granular selection changes, health, re-consent linking to `../support/known-limitations`); closing pointers to `../admin/connections`, `../admin/connections/google-drive`, and `../tools/google-drive`.
**Logic:** the page exists to prevent the single most common confusion in the product's model — sync ≠ share — and puts it in a warning callout rather than prose so it survives skimming.
**Technical:** the re-consent bullet deliberately cross-links my own known-limitations row instead of restating, keeping one source of truth for limitations; freshness ("minutes level") and the granular-selection claim come from the task's verified ground-truth list (connector sync behavior), not re-derived this session — flagged in the parent report.

### 7. `docs/content/knowledge/conversation-files.md` — per-conversation knowledge (order 2)

**Code:** attach via composer drop or attachment icon; files become *that conversation's* knowledge; scope section (not visible to other conversations unless the agent has the document through a data source, deferring to `../agents/knowledge`); supported types with a size table — documents/code/spreadsheets/CSVs 50 MB, images 20 MB, audio 100 MB — and the honest line "Very large files may be truncated in processing".
**Logic:** mirrors the guidance already in `first-conversation.md` §5 (attach files → per-conversation knowledge) and extends it with the hard limits, so the two pages agree.
**Technical:** the size table is byte-pinned to `front/types/files.ts` `MAX_FILE_SIZES_DEFAULT` (data 50MB, code 50MB, delimited 50MB, image 20MB, audio 100MB). The 350MB large-delimited tier was deliberately omitted: it requires sandbox tools (`allowsSandboxRawUpload`, `MAX_FILE_SIZES_LARGE_DELIMITED`) and the sandbox is gated in this deployment. The truncation line is hedged ("may be") because no truncation constant was located in code this session — flagged, not invented.

### 8. `docs/content/start/personal-settings.md` — the user's corner (order 5)

**Code:** opens from the user menu → Personal Settings; sections: Profile (name, avatar, email read-only), Look & feel (theme Light/Dark/System; send-message key Enter vs Cmd/Ctrl+Enter), Notifications (inbox prefs with delay, sounds, other channels "such as email digests"), Your usage (seat plan, credit balance with monthly reset, 30-day chart, most-expensive-conversations ranking, invoices shortcut, link `../admin/billing/wallet`), Your connections (personal tools with Connect/Disconnect, link `../tools/connecting-tools`; personal trigger subscriptions), Pending invitations.
**Logic:** structure and vocabulary follow `user-education/04-personal-settings.md` items 1–13, per the task ("use its vocabulary"); the page adds the two canonical cross-links the module doesn't carry (wallet, connecting-tools).
**Technical:** one deliberate vocabulary drop — module item 8 says "additional channels such as Slack or email digests"; the page keeps only "email digests" because Slack is not in this deployment's live tool set, and the docs README forbids documenting what isn't live.

## Architecture impact

The pages slot into the docs site's section machinery (`docs/docs.config.mjs` SECTIONS: `support`, `automation`, `knowledge` now render — they had zero pages before; `start` gains its order-5 child). Three sections of the site went from absent to present in the sidebar, and `start/faq.md`'s pre-existing `../support` link (plus `first-conversation.md`'s `../knowledge/connections`) now resolve. The machine-readable layer (`llms.txt` + per-page `.md`) is emitted by the build for all 8 pages, which is what @help's grounding loop will fetch.

```mermaid
flowchart LR
  User[User with a question] -->|mention| Help["@help agent"]
  Help -->|searches + fetches| Docs["docs site (llms.txt + .md exports)"]
  Docs --> Support["support/index.md (the loop)"]
  Docs --> Known["support/known-limitations.md (registry)"]
  Support -->|step 2| Known
  Support -->|step 3| Email["support@prossimatech.com"]
  Docs --> Sched["automation/schedules.md"]
  Sched -->|cost| Wallet["admin/billing/wallet (admin wave)"]
  Docs --> Conn["knowledge/connections.md"]
  Conn -->|setup| AdminConn["admin/connections (admin wave)"]
```

Dashed-in-reality edges (to `admin/billing/wallet`, `admin/connections*`, `agents/knowledge`, `agents/go-deep`, `agents/create-your-first-agent`) are forward references to pages the concurrent admin/agents waves own; they warn under `--wip` and validate when those land.

## Pros and cons

**Pros**
- Every load-bearing claim is code-pinned or brief-pinned: names from `global_agent_metadata.ts`, hourly floor from `triggers.ts`, no-cap finding from the rate-limit call graph, sizes from `types/files.ts`, editor-removal from `membership.ts` — the page set can survive an audit.
- The two user-confusion magnets got designed treatment, not prose: "synced ≠ shared" is a warning callout; the support loop is a numbered order of operations.
- Known-limitations as a *registry with symptoms* gives @help a link target per known wall, which the old FAQ-scatter approach never had.
- Vocabulary consistency: @help/@Uday/Pods/wallet terms match the coordinator-corrected start pages; no page invents a term.

**Cons**
- 13 forward-reference warnings remain on my pages in `--wip` (all to canonical slugs owned by concurrent writers) — they turn the strict build red until the admin/agents waves land; unavoidable given the canonical-slug linking rule, and exactly what `--wip` mode exists for.
- `support@prossimatech.com`, the 2-business-day expectation, and the admin escalation channel are operational facts taken from the task brief — not derivable from the repo; if the channel changes, this page is the only place they're stated.
- The "minutes-level freshness" and "truncated in processing" lines are hedged rather than numbered; a future pass could pin both (connector schedule config; text-extraction cap).
- Webhook triggers get one sentence; if their docs slip, the automation hub slightly oversells ("documented soon" has no date).

## Risks & follow-ups

- **Forward refs must be re-checked at strict-build time:** after the admin/agents waves land, `node docs/build.mjs` (strict) should be run once for the whole tree; my 13 warnings are expected to vanish, any that remain are a real broken link.
- **Known-limitations needs an owner and a cadence** — the "last updated 2026-11-14" line goes stale silently; suggest the date bumps with every registry edit (one-line discipline, no tooling).
- **The hourly-floor registry row and the schedules note must move together** if the generator ever loosens (e.g., sub-hourly support) — two files state the same constraint.
- **Omitted-but-found number:** "20 schedule creations per user per day" (agent-tool path) is not stated anywhere; if the builder turns out to share the limit, the schedules page should say so.

## Verification

- `node docs/build.mjs --wip` → `docs build OK: 21 pages, 5 sections, llms.txt + 21 .md exports, brand-scan clean` (brand tripwire `/\bdust\b|dust[-_]/i` over all 21 pages: zero hits; an independent `grep -inE "\bdust\b|dust[-_]"` over my 8 files also returned nothing).
- Link warnings scoped to my pages after the one fix (`..` → `../support`): 13 remaining, every one resolving to an exact canonical slug (`admin/billing/wallet`, `admin/connections`, `admin/connections/google-drive`, `agents/knowledge`, `agents/create-your-first-agent`, `agents/go-deep`) — all forward references to concurrent writers' pages; zero malformed targets, zero non-canonical targets.
- `llms.txt` spot-check: all 8 pages present with correct titles/descriptions.
- Line counts (`wc -l`): 53 / 23 / 18 / 57 / 26 / 33 / 29 / 45 = 284 total added lines.
- Not run: strict build (blocked by other waves' missing pages by design); live UI walkthrough of the builder flow (claims derived from component code instead).
