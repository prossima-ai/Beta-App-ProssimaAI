# Change report — 2026-11-14: P0 "Tools & connections" docs section

## 1. Header

- **Task**: Write the P0 "Tools & connections" section for the new docs site — 8 pages under `docs/content/tools/`, every action/approval claim verified against the server code in `front/lib/api/actions/servers/`.
- **Date**: 2026-11-14
- **Branch**: worktree default (uncommitted; `git status --short` file of record: `?? docs/content/tools/`)
- **Range**: uncommitted, 8 new files, all untracked (pure additions, `+625 / −0`).
- **Files**:
  - `docs/content/tools/index.md` (67 lines)
  - `docs/content/tools/connecting-tools.md` (73)
  - `docs/content/tools/gmail.md` (74)
  - `docs/content/tools/google-drive.md` (92)
  - `docs/content/tools/google-sheets.md` (77)
  - `docs/content/tools/github.md` (106)
  - `docs/content/tools/web-search-and-browse.md` (63)
  - `docs/content/tools/agent-memory.md` (73)

## 2. What was asked / what was done

**Asked**: Write the tools section (index, connection model, Gmail, Drive, Sheets, GitHub, web search & browse, agent memory) in the established house style, with action tables built from the REAL metadata (action names, stakes), relative links to canonical slugs only, no upstream-brand tokens (build tripwire), and honest approval language wherever the repo doesn't state a level.

**Done**: Read the six server metadata files (`gmail`, `google_drive`, `google_sheets`, `github`, `web_search_browse`, `agent_memory`) and wrote every table from them — 9 Gmail actions, 24 Drive actions (9 read + 15 write), 13 Sheets actions, 18 GitHub actions, 2 web tools, 5 memory tools, all with their byte-verified `stake` levels. Approval-level semantics (None/Low/Medium/High) were traced to `front/lib/actions/tool_status.ts`'s switch, not invented. The connection model (personal vs workspace, per-server connections, personal-strict-at-execution) was traced to `mcp_metadata.ts`/`mcp_authentication.ts`/`mcp_server_connection_resource.ts`. The mid-conversation connect UX was traced to the real blocked-action card (`PersonalAuthenticationCard.tsx`: "Your agent is trying to use X — Connect your account to continue", Connect/Skip, run resumes). GitHub's connect-first refusal is quoted byte-exact from `GITHUB_NOT_CONNECTED_ERROR` in `servers/github/tools/index.ts`. Memory scoping (per agent × per user) verified in `agent_memory_resource.ts#retrieveMemory`. Ambient availability (`auto`) for websearch/agent-memory/search verified in `mcp_internal_actions/constants.ts`.

## 3. Walkthrough

All eight files are new; each is one "added-file" hunk. The lens triple per file:

> **`docs/content/tools/index.md`** (order 0)
>
> **Code:** frontmatter `title/description/order: 0`; sections: out-of-the-box tools (web search & browse, agent memory, knowledge search) vs connection tools table; "Adding tools to an agent" (space **Tools** tab → **Add Tools**, builder, admin company-wide — surfaces verified in `spaces/SpaceManagedActionsViewsModal.tsx`, `navigation/config.ts`); the four-level approval table; per-tool page index table.
> **Logic:** the section's front door — establishes the two-axis mental model (needs-connection × approval-level) every other page leans on, so tool pages never re-explain it.
> **Technical:** links only to canonical slugs; the approval table is the only place levels are defined once (single source), other pages link back via `[Tools](.)` which the build resolves to `tools` (verified in `build.mjs` slug normalization).

> **`docs/content/tools/connecting-tools.md`** (order 1)
>
> **Code:** personal vs workspace connection model; "How connecting happens in practice" — 4-step pause-card flow (verified UX), GitHub's refusal-flow called out as the exception with a link; who-can-authorize table; disconnecting; 5-row troubleshooting table (wrong-connection-kind, expired/revoked grant, wrong account, tool not enabled, `@me` surprises).
> **Logic:** the model page — tool-specific setup deliberately lives on each tool's page; this page owns the shared vocabulary ("acts as you" / "one admin consent, everyone uses it").
> **Technical:** claims traced to code: per-server connections (`MCPServerConnectionResource.findByMCPServer` keys on `internalMCPServerId` + `connectionType`), personal-strict at tool execution with workspace otherwise (`mcp_metadata.ts` "Determine which connection type to try"), personal-fallback at listing. The pause-card claim is grounded in `MCPServerPersonalAuthenticationRequired.tsx` + `PersonalAuthenticationCard.tsx`, not in the older "agent relays an error" pattern (initial draft said that; corrected after reading the components — see Verification).

> **`docs/content/tools/gmail.md`** (order 2)
>
> **Code:** 9-action table with exact names (`get_messages`, `get_thread`, `get_attachment`, `get_labels`, `get_drafts`, `create_draft`, `set_message_labels`, `send_mail`, `delete_draft`) and their metadata stakes (None×5, Medium×1, Low×1, High×2); connect section (three Gmail scopes from `GMAIL_SERVER.serverInfo.authorization.scope`); examples (GST-certificate attachment hunt, draft-don't-send, label sweep); caution callout "not for bulk email"; limitations incl. the metadata's own page caps ("50 without attachments, 10 with").
> **Logic:** sending = High ("asks every time") is the page's safety promise — nothing goes out without a per-action approval.
> **Technical:** NO admin-enable gate for sending was found anywhere in the repo — the page claims only the verified High-stake approval, not the task-brief's "admin enable" suggestion (flagged to caller).

> **`docs/content/tools/google-drive.md`** (order 3)
>
> **Code:** two tables — 9 read actions (all None) and 15 write actions (all Low), names byte-exact from `GOOGLE_DRIVE_TOOLS_METADATA` + `GOOGLE_DRIVE_WRITE_TOOLS_METADATA`; Drive-vs-Sheets note steering heavy spreadsheet work to the Sheets tool; limitations carry the code's real bounds (64 MB max file, paginated 32k-char text reads, plain-text export of Docs/Slides).
> **Logic:** read/write split mirrors the metadata's own two-array structure, making the table auditable against the source file 1:1.
> **Technical:** `update_document/spreadsheet/presentation` are described as operation-batch APIs (true to their schemas — operations resolved server-side), which sets accurate expectations vs. per-cell APIs.

> **`docs/content/tools/google-sheets.md`** (order 4)
>
> **Code:** 13-action table (`list_spreadsheets`, `get_spreadsheet`, `get_worksheet` = None; the 10 write/format/tab ops = Low); connecting section: plain Google consent, **no GCP/BYO-client steps** (the old world, deliberately absent per the brief and the in-repo provider-fix comment); examples include the comparative-analysis sheet and append-a-row-per-tender ledger patterns.
> **Logic:** the page's headline truth — fully write-capable — is the product fact the 2026-10 provider fix restored; the docs say it plainly without narrating history.
> **Technical:** scopes (spreadsheets + drive.readonly) and the rides-google_drive-provider fact come from `GOOGLE_SHEETS_SERVER.serverInfo.authorization`; the page describes only what the user sees (consent screen), not the provider wiring.

> **`docs/content/tools/github.md`** (order 5)
>
> **Code:** "Connect first — by design" section with the refusal message quoted byte-exact (`GITHUB_NOT_CONNECTED_ERROR`, `servers/github/tools/index.ts:58`); 18 actions in two tables — reads incl. `search_advanced` with its `@me` semantics (None), writes (Low) and `create_pull_request_review` (High) with a caution callout; search recipes using the schema's own example syntax; workspace-vs-personal `@me` guidance.
> **Logic:** documents the connect-first guard as intended behavior (anonymous-fallback failure mode explained), per the brief.
> **Technical:** the task brief assumed "search code / read files" GitHub tools — the verified server has NEITHER (18 tools are issues/PRs/discussions/projects only). The page documents the real set and the Limitations section says code browsing is out of scope (flagged to caller).

> **`docs/content/tools/web-search-and-browse.md`** (order 6)
>
> **Code:** search (query inferred, `site:` targeting — both from `WebsearchInputSchema`) + browse (≤16 URLs, viewport/fullPage screenshots, outgoing links — from `WebbrowseInputSchema` + `MAX_BROWSE_URLS=16`); a when-web-vs-knowledge table; limitations (paywalls, index lag, text-not-rendering); restrictions note (per-tool disable).
> **Logic:** positions the tool against workspace knowledge so users stop expecting agents to search the web for internal facts.
> **Technical:** engine naming avoided (metadata says Google; deployment search provider is pluggable) — the page says "searches the web", an honest abstraction. References @help (not any other helper name) per coordinator correction.

> **`docs/content/tools/agent-memory.md`** (order 7)
>
> **Code:** ambient claim grounded in `constants.ts` (`agent_memory: availability: "auto"`); 5-action table (`retrieve`, `record_entries`, `edit_entries`, `erase_entries`, `compact_memory`, all quiet/never_ask); "what do you remember" inspection + numbered-entry editing (grounded in `renderMemory`'s `[i]` indexing); the fetched-tenders ledger example with corrigendum-counts-as-new rule; per-user-and-per-agent privacy section.
> **Logic:** carries the one real product pattern the brief asked for (ireps-scout-style dedupe ledger) as the flagship example.
> **Technical:** scoping corrected mid-write after reading `agent_memory_resource.ts#retrieveMemory` (keyed `findByAgentConfigurationAndUser`) — initial draft implied user-global memory; final text says the pair you+agent, and the shared-agent/separate-ledgers note follows.

## 4. Architecture impact

No product code touched — this is a pure addition to the docs content tree, which is itself a build input.

```mermaid
flowchart LR
  subgraph sources [Server ground truth (read-only)]
    M1[servers/*/metadata.ts] --> S1[stake levels per action]
    M2[tool_status.ts] --> S2[approval semantics]
    M3[mcp_metadata.ts + mcp_authentication.ts] --> S3[connection model]
    M4[PersonalAuthenticationCard.tsx] --> S4[connect UX copy]
    M5[github/tools/index.ts] --> S5[not-connected message]
    M6[agent_memory_resource.ts] --> S6[memory scoping]
  end
  subgraph docs [docs pipeline]
    P[docs/content/tools/*.md x8] --> B[docs/build.mjs]
    B --> H[dist HTML + llms.txt + .md exports]
  end
  S1 & S2 & S3 & S4 & S5 & S6 --> P
  B -.brand tripwire + link check.-> P
```

- The tools section joins `start/`, `knowledge/`, `support/` as the fourth populated section; `docs.config.mjs` already listed `tools` so no config change was needed (section auto-renders when non-empty).
- Downstream consumers: `llms.txt` + per-page `.md` exports feed @help's grounding layer — the action tables become model-visible, which is why names/stakes were pinned to metadata byte-for-byte.
- Cross-links to `agents/*` and `admin/connections*` are forward references to canonical slugs other agents own; they warn under `--wip` until those sections land (expected, by design of the concurrent build).

## 5. Pros and cons

**Pros**

- Every action name and stake level in every table is copy-exact from server metadata — the docs can be audited against `servers/*/metadata.ts` mechanically.
- Approval semantics match the runtime switch in `tool_status.ts` (including Medium's per-argument-values nuance), so user expectations align with what the product actually prompts.
- The connect flow documents the real pause-card UX (verified component copy), and GitHub's refusal message is quoted verbatim — support can grep prod errors straight to these pages.
- Engine-agnostic websearch wording survives a search-provider swap without a docs edit.
- Honest-negative findings encoded in-page (no bulk email, no GitHub code search, memory doesn't transfer between agents) instead of marketing overreach.

**Cons**

- Per-drive-server duplication: Drive's table carries spreadsheet actions that overlap the Sheets page; the note disambiguates but two sources of truth now exist for "agent edits a Sheet" (if the servers diverge, both pages need edits).
- `Settings > Tools` inside the quoted GitHub message is not a nav label I could verify in the shipped UI (it's the product's own error string); if the settings path is renamed upstream, this quote ages wrong — accepted because quoting exactly beats paraphrase.
- The troubleshooting rows in connecting-tools (expired grant symptoms, personal/workspace mixups) describe behavior classes, not byte-verified error strings for each provider — the GitHub row is exact, the Google rows are directional.
- Limitations sections cite numeric bounds (64 MB, 16 URLs, page caps) that will silently rot if the constants change; no tripwire links docs numbers to code constants.

## 6. Risks & follow-ups

- **Forward links**: 5 distinct canonical targets (`agents/knowledge`, `agents/create-your-first-agent`, `admin/connections`, `admin/connections/github`, `admin/connections/google-drive`) still warn under `--wip`; the strict build fails until those pages exist. Owner: the agents writing those sections.
- **Unverified-from-code claims to watch**: (1) Gmail "sending needs admin enable" from the brief — NOT documented (no such gate found); if one ships later, gmail.md's approval note needs a sentence. (2) "workspace admins can disable web search per agent/workspace" — grounded in the per-tool enable toggles (`tools_config.tsx` rows) rather than a named admin control; wording kept generic.
- **Docs-number drift**: 64 MB / 32k chars / 16 URLs / 50-and-10 caps are code constants restated in prose (see Cons).
- If the Gmail `documentationUrl` scheme (`/docs/gmail`, no `/tools/` segment) is ever wired into the product UI, it won't hit these pages at `/docs/tools/gmail` — a product↔docs URL alignment decision outside this task.

## 7. Verification

- `node docs/build.mjs --wip` (from repo root, after all 8 pages):
  - `docs build OK: 21 pages` (first run) → `docs build OK: 25 pages` (final run — other agents' concurrent pages landed between runs), `brand-scan clean`.
  - Final tools-page link warnings, complete list: `tools/connecting-tools ../admin/connections` ×3, `tools/github ../admin/connections/github`, `tools/google-drive ../admin/connections/google-drive`, `tools/index ../agents/knowledge`, `../admin/connections`, `../agents/create-your-first-agent` — every one a canonical forward reference; zero non-canonical broken links from my pages. (An earlier run's `tools/gmail`/`tools/index` warnings resolved when `automation/schedules` landed mid-session.)
- `grep -rniE "\bdust" docs/content/tools/` → no matches (brand tripwire manually pre-checked; build's own scan also clean).
- Source-of-truth reads (no modifications): `servers/{gmail,google_drive,google_sheets,github,web_search_browse,agent_memory}/metadata.ts`, `tool_status.ts` (approval switch, lines 37–59), `mcp_metadata.ts` (connection resolution), `mcp_authentication.ts`, `mcp_server_connection_resource.ts#findByMCPServer`, `PersonalAuthenticationCard.tsx` + `MCPServerPersonalAuthenticationRequired.tsx` (connect-card copy), `github/tools/index.ts` (`GITHUB_NOT_CONNECTED_ERROR`), `agent_memory_resource.ts#retrieveMemory`, `constants.ts` availability blocks, `types.ts` (`MAX_BROWSE_URLS=16`, search/browse schemas).
- Two claims corrected during the writing pass (caught by source reads, both fixed before final build): connect UX ("agent relays an error" → pause-card + resume) and memory scoping (user-global → per user × agent).
- Not run: strict (non-`--wip`) build — expected to fail until the forward-referenced sections land; not this task's gate.
