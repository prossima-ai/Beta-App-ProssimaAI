# Change report — docs: Learning tracks, For developers, Changelog sections

| | |
|---|---|
| **Task** | Write the "Learning tracks" (13 pages), "For developers" (2 pages), and "Changelog" (1 page) sections for the Uday docs site |
| **Date** | 2026-11-14 |
| **Branch** | worktree default (uncommitted; base 2baf9dea11) |
| **Range** | Uncommitted — 16 new files, all untracked, +710 lines, 0 deletions |
| **Files** | `docs/content/learn/` (index + 12 modules), `docs/content/developers/{index,api}.md`, `docs/content/changelog/index.md` |

## What was asked / what was done

**Asked:** author three docs sections against ground truth: learn pages expanded one-per-module from `user-education/01..12.md` (the module files are the vocabulary source; every lesson links into canonical reference pages); a developers section documenting only code-verified API facts (keys, routes, rate limits, SDK, OpenAPI); a changelog seeded with one honest 2026-11-14 launch entry. Hard rules: no brand-token leaks (build tripwire), no invented endpoints/limits/SDK names, relative extension-less links to canonical slugs only, honest availability note for the Computer sandbox.

**Done:** 16 pages written after code research pinning every developer claim. Build verified: `node docs/build.mjs --wip` → "docs build OK: 77 pages, 12 sections, llms.txt + 77 .md exports, brand-scan clean". The only warnings on these pages are forward references to four canonical agents-section slugs still being written by the concurrent section owner.

## Ground-truth research (what the developers pages claim, and where it's pinned)

| Claim | Page | Pinned in code |
|---|---|---|
| API base `https://api.prossimatech.com`, routes under `/api/v1` | developers/index, api | `front-api/app.ts` (`honoApp.route("/api", apiApp)`; `apiApp.route("/v1", …)`); `front-api/swagger.json` servers |
| Bearer auth, `sk-` key prefix | developers/index | `front-api/middlewares/public_api_auth.ts` (Authorization header required; API-key branch); `front/lib/resources/key_resource.ts` `SECRET_KEY_PREFIX = "sk-"` |
| Rate limits **100 msgs/min, 3,000/hour per actor (user or key)** | developers/index, api | `front/lib/api/assistant/rate_limits.ts:16-19`; applied per actor in `front/lib/api/assistant/conversation.ts:2880-2925` (programmatic/API flows additionally credit-gated, per the comment at 2905) |
| Live OpenAPI spec at `GET /api/doc` | developers/index, api | `front-api/routes/doc.ts` (builds spec live from `@swagger` JSDoc, scans `routes/v1`); shared schemas in `routes/v1/w/[wId]/swagger_schemas.ts` |
| SDK package **`@uday-tt/client`**, description "Client for Uday API", internal/legacy scope, ships with the platform | developers/index | `sdks/js/package.json`; the v1 route layer imports its types (`GetAgentConfigurationsResponseType` etc.) |
| Route groups + methods (GET list agents w/ `view` param; POST/GET conversations; GET/PATCH conversation; POST messages; GET message events SSE; GET search / POST import / GET export-yaml agents; POST/GET/DELETE files; GET members, usage, skills GET/POST, search GET/POST) | developers/api | files under `front-api/routes/v1/w/[wId]/…` (methods grepped per file) |
| `x-api-user-email` system-key impersonation header | developers/api | `public_api_auth.ts:202-212` |

Not found / not claimed: no other public numeric limits were stated (webhook-trigger daily allowances exist as an info box in the product but I found no constant to cite, so the learn page says only "the daily request allowance it consumes"); SDK marketplace availability deliberately not claimed.

## Walkthrough

All hunks are new files; the set is exactly the 16 files in the header. Shared shape: frontmatter (`title`, one-line `description` for llms.txt/search, `order`), then body in the house voice of `start/what-is-uday.md` (direct, second person, concrete) with `:::tip Try it` practice blocks and "Learn more" link rows.

### `docs/content/learn/index.md` (+44) — Learn Uday hub

**Code:** frontmatter order 0; three-track table (Everyone 01–04 / Builder 05–10 / Admin 11–12) mirroring `user-education/README.md`; 12-row module index table linking each lesson; a "How the lessons work" section.
**Logic:** the hub is the section's front door and restates the curriculum's own grouping so a learner picks a track without reading the README.
**Technical:** every module link is a sibling slug (`getting-started` … `billing-usage-analytics`) — resolvable by the build's link checker once the section exists; cross-links to `../start/what-is-uday` and `../support` are canonical.

### `docs/content/learn/{getting-started…billing-usage-analytics}.md` (+416, 12 files, 35–57 lines each)

One file per module 01–12, orders 1–12, titles from the module index table. Pattern per file:

- **Code:** intro line quoting the module's track blurb; H2 per module section (e.g. "The sidebar", "Composing a message"); items rendered as bold-lead compact bullets/paragraphs preserving each feature's exact UI wording from the module file; "Learn more:" row per section linking canonical reference pages; one `:::tip Try it` at the end.
- **Logic:** the module files are one-line feature inventories — the lesson's job is connecting items into a narrative a new user can follow, while each item name stays findable (Ctrl-F matches the UI). Big modules (02: 57 items, 05: 47) group related items into shared bullets to respect the 40–80-line budget without dropping vocabulary.
- **Technical:** link targets constrained to the canonical slug list — e.g. module 02 links `../agents/steering`, `../agents/context-compaction`, `../pods/conversations`; module 12 links `../admin/billing/plans`, `../admin/billing/credit-packs`, `../admin/billing/wallet`. Forward references to still-being-written canonical pages (agents/skills, agents/templates, agents/context-compaction, agents/knowledge/table-queries) warn in `--wip` and resolve when the concurrent agent lands them — observed live: `../pods/conversations` warned on the first build, resolved on the second after that page appeared.
- **Module 10 (`the-computer.md`) special case:** carries the required `:::note Availability` callout near the top — "not enabled on every workspace… ask your admin or @help" — matching the deployment reality that the sandbox is admin-gated; no claim it's live everywhere.
- **Module 12 numbers:** plan figures (Free 500 lifetime credits; Pro $30/seat/mo 8,000 monthly; Max $150/seat/mo 40,000; packs ₹2,499/₹9,999) come verbatim from `user-education/12-billing-usage-analytics.md`, the designated ground truth for learn pages.

### `docs/content/developers/index.md` (+58) — For developers hub

**Code:** frontmatter order 0; sections: Authentication (Bearer + curl example listing agent configurations — generic request, no invented response fields beyond the endpoint's documented `agentConfigurations` purpose), What you can build, the live OpenAPI pointer (`GET /api/doc` as a code block + prose link), Rate limits and spend, the SDK paragraph, First-request checklist, `:::tip` pointing at @help.
**Logic:** the page answers the three questions an integrator has first (how do I authenticate, what can I call, what are the limits) and defers route detail to `api.md` and the live spec.
**Technical:** every number and name is code-pinned (table above); the SDK paragraph names `@uday-tt/client` exactly as `package.json` does and explicitly says its npm scope is an internal legacy name — no registry claims. Rate-limit framing distinguishes the per-actor message limiter (100/min, 3k/hour) from credit-based spend caps (key monthly cap, workspace API limit), mirroring the code's two mechanisms.

### `docs/content/developers/api.md` (+65) — API overview

**Code:** order 1; opening contract (routes under `/api/v1/w/{wId}/…`, Bearer key, `(.)` link back to the hub); the authoritative-spec note; route-group tables (Agents, Conversations and messages) and bullet groups (Data and files, Workspace and usage, Authentication notes); closing `:::note` deferring to `/api/doc`.
**Logic:** a map, not a mirror, of the v1 tree — groups with one-liners and only the HTTP methods verified by grep against the route files; the three-call "minimal agent run" recipe (create conversation → post message with mentions → read/stream events) teaches the integration shape.
**Technical:** methods listed are the verified ones; unverified per-route methods are deliberately absent with the spec named authoritative. The webhook-trigger group notes its separate URL-secret auth (pinned in `front-api/routes/v1/index.ts` mount comments).

### `docs/content/changelog/index.md` (+22) — Changelog

**Code:** order 0; format note (dated `## YYYY-MM-DD — Title` entries, newest first, one-line summary + bullets with links, user-facing scope) inside a `:::note`; the single seed entry **2026-11-14 — Uday Documentation launched** listing what shipped: 46+ pages (per the task brief; the concurrent build already counts 77 — "46+" stays literally true), learning tracks, developer docs, the `llms.txt` + per-page `.md` machine-readable layer, and @help grounding.
**Logic:** future entries copy the seed's shape; the format note is the contract.
**Technical:** links go to `../learn` and `../developers` (both exist now), so this page contributes zero warnings.

## Architecture impact

Pure content addition inside the docs site's content tree; no code paths touched. The pages register through the existing section machinery (`docs/docs.config.mjs` already declared `learn`/`developers`/`changelog` sections; only content was missing) and flow into all three outputs (HTML pages, `.md` exports, `llms.txt`, search index). The learn section is a navigation layer over the reference sections — it adds no facts of its own beyond the user-education curriculum; the developers section is the first docs surface of the public API and deliberately points at the live OpenAPI spec as the single source of truth, so docs and API can't drift silently.

```mermaid
flowchart LR
  subgraph sources["Ground truth"]
    UE[user-education/*.md<br/>12 modules + README]
    FE[front-api routes + middlewares<br/>front/lib rate_limits.ts<br/>sdks/js package.json]
  end
  subgraph written["New docs pages"]
    LI[learn/index + 12 lessons] -->|Learn more links| REF[reference sections<br/>agents/tools/pods/admin/...]
    DI[developers/index] -->|defers to| DA[developers/api]
    DA -->|authoritative| SPEC["GET /api/doc<br/>(live OpenAPI)"]
    CH[changelog/index]
  end
  UE --> LI
  FE --> DI
  DI -.links.-> AK[admin/api-keys]
  build[docs/build.mjs] --> out["dist/: HTML + .md + llms.txt<br/>→ @help grounding"]
  written --> build
```

## Pros and cons

**Pros**
- Every developer-facing number is code-pinned (rate limits, prefix, spec URL, SDK name) — the page can't teach a contract the API doesn't have.
- Learn pages keep the exact UI vocabulary from the modules, so lessons, app screens, and Ctrl-F all agree.
- The Computer carries an honest availability note instead of assuming the sandbox is universally live.
- Changelog format note makes future entries self-consistent without process.

**Cons**
- 7 link warnings remain on learn pages (4 distinct targets) until the concurrent agents-section pages land — `--wip` exists for exactly this, but the strict build would fail if run before they do.
- Three learn pages land slightly under the 40-line guideline (skills, personal-settings, the-computer at 35) — chosen over padding; their modules are small.
- Module 12 restates plan prices from the curriculum; if pricing changes, two places must move (the module file and the lesson) — accepted because the module is the designated vocabulary/ground-truth source for learn pages.
- The developers curl example shows only the request, not a sample response — deliberate (no invented fields), but a reader must run it to see the shape; the OpenAPI pointer is the mitigation.

## Risks & follow-ups

- **Strict-build timing:** the 4 forward-referenced canonical slugs (agents/skills, agents/templates, agents/context-compaction, agents/knowledge/table-queries) must exist before `node docs/build.mjs` (non-wip) is run; they belong to the concurrent agents-section writer.
- **Rate-limit drift:** 100/min and 3,000/hour are constants in `front/lib/api/assistant/rate_limits.ts`; if they change, developers/index and developers/api both need the edit.
- **`/api/doc` dependency:** the developers pages lean on the live spec for per-route truth; if that route is ever gated or moved, the "authoritative reference" framing breaks.
- **Changelog entry count "46+"** is a floor from the launch brief; harmless (77 is current) but a future entry could state the real count once stable.

## Verification

- `node docs/build.mjs --wip` → `docs build OK: 76→77 pages, 12 sections, llms.txt + 77 .md exports, brand-scan clean` (page count moved between runs as concurrent agents landed pages — expected).
- Link warnings scoped to these sections after fixes: exactly 7, all forward refs to the 4 canonical slugs above; the two real defects found (hub links `../agents/index` and `..` that the resolver can't address — hubs are linked as `../agents` / `(.)`) were fixed and re-verified green.
- Brand scan: `grep -rin dust` over the three new sections → empty; the build's own tripwire agrees ("brand-scan clean").
- Line counts: `wc -l` per page — learn 35–57, developers/index 57, developers/api 65, changelog 22.
- Not run: the strict (non-`--wip`) build — blocked on the concurrent section's pages, by design.
