# Change report — Uday docs-site research completion (dust docs captures + per-page catalog + build brief)

**Task:** "complete the research on ALL official dust.tt documentation pages and produce the build brief for the Uday platform's docs site" (research continuation of the 2026-11-13 docs inventory).
**Date:** 2026-11-14 · **Branch:** none (scratch work, uncommitted) · **Fixed point:** n/a — all output is new untracked files; the only tracked-file edit is none (the catalog is appended to an untracked scratch file).
**Files touched (all new unless noted):**
- `.scratch/docs-page-research/pages/` — **96 new raw Markdown captures** (38 → 134 files)
- `.scratch/docs-page-research/fetch_pages.sh` — the fetch script (96-URL list, retry-without-`.md` fallback, per-URL log)
- `.scratch/docs-page-research/fetch_log.txt` — fetch ledger: `DONE ok=96 fail=0`
- `.scratch/docs-page-research/all-pages-headings-digest.txt` — per-page heading digests for all 134 captures
- `.scratch/docs-page-research/dust-docs-inventory.md` — **modified**: appended `## 7. Complete per-page catalog (v2, 2026-11-14)` (~192 catalog rows covering all 325 `llms.txt` pages, each with a Uday verdict)
- `.scratch/docs-page-research/uday-docs-build-brief.md` — **new**, the main deliverable (~300 lines: hosting/machine-readable layer, source-of-truth map, ~115-page build spec, support loop, do-not-copy list, writing standards, build order, verification ledger)
- `change-reports/2026-11-14-uday-docs-research.md` — this report

`+N / −M`: ~1,900 lines added, 0 removed (no tracked source files touched).

## What was asked / what was done

**Asked:** (1) complete the raw capture set with targeted fetches of pages that matter for help + platform-setup docs; (2) write the complete per-page catalog (every `llms.txt` page, grouped by dust's tree, with ADAPT/REPLACE/DROP/NEEDS-VERIFY verdicts); (3) write `uday-docs-build-brief.md` — the page-by-page build spec for docs.uday (path, title, purpose, outline, content source, P0/P1/P2), grounded in Uday's real models/billing/agents/tools, including the support loop, setup path, do-not-copy list, and writing standards.

**Done:** fetched all 96 targeted pages (zero failures; Mintlify `.md` export), full-read or heading-digested every capture; verified the grounding facts live in the repo (models lists, Razorpay pack catalog, helper prompt rule 2, global agent names, 28 metadata.ts files carrying docs.dust.tt URLs, user-education modules, branding guard); cataloged all 325 indexed dust pages; wrote the brief.

## Walkthrough

**1. `.scratch/docs-page-research/fetch_pages.sh` + `fetch_log.txt` (new)**
- **Code:** bash array of 96 `docs.dust.tt` paths; loop curls `<path>.md` into `pages/<path with / → _>.md`, checks HTTP 200 + ≥200 bytes, retries without `.md` on failure, sleeps 200 ms between fetches, writes an OK/FAIL ledger.
- **Logic:** the `.md` suffix is Mintlify's clean-Markdown export (established 2026-11-13) — fetching raw Markdown avoids HTML scraping entirely; the size floor catches soft-200 error pages.
- **Technical:** read-only GETs against a third-party public docs site at ~5 req/s; the log pins every capture's provenance. One known wart: a digest-generation one-liner mangled filenames once (`new-pages-headings-digest.txt`) — deleted and regenerated correctly as `all-pages-headings-digest.txt`; the captures themselves were never affected.

**2. `pages/` — 96 new captures (grouped entry)**
- **Code:** raw Markdown files, flat names, underscores for slashes (existing convention), covering: the full FAQ tree (28 pages), agents core how-tos + all 5 LLM-best-practices + knowledge children + skills remainder + 3 unsaved default agents + triggers children + 9 tool pages (gmail, google-drive, google-sheets-deprecated, github, google-calendar, image-generation, wake-ups, run-agent, jit-tools), all 6 unsaved Pods children, and 19 admin pages (access controls, group managers, SSO ×2, SCIM, account merging, agents management, connections children ×3, usage/credits ×4, tools-management ×2, audit events reference, admin troubleshooting ×2) plus `pods/overview` and `intro-to-dust` (previously read but unsaved).
- **Logic:** mission's priority rule — capture what the help/setup brief depends on and whatever `llms.txt` one-liners were too vague to spec from.
- **Technical:** captures are evidence, not product content; they must never be copied verbatim into Uday docs (brand guard + do-not-copy list both say so).

**3. `dust-docs-inventory.md` — appended §7 catalog**
- **Code:** a markdown appendix: verdict legend (ADAPT / REPLACE / DROP / VERIFY / VERIFY-then-ADAPT), then per-tree tables (getting-started 50, agents core + defaults + best-practices + knowledge + skills + 49 tools + triggers + frames + integrations, data-sources 14, pods 15, admins 45, analytics/developers/deprecated, developer platform + 73-endpoint API reference), each row: page → 1–2 line description → verdict (+priority).
- **Logic:** delivers yesterday's §2 section-level inventory down to per-page granularity, with per-page actions consistent with yesterday's §5 adaptation map (billing/models/SSO/default-agents = REPLACE; undeployed connectors/integrations = DROP; code-present-unverified = VERIFY).
- **Technical:** the verdicts are the input contract for the brief's page list; the two documents cross-reference rather than duplicate.

**4. `uday-docs-build-brief.md` (new, main deliverable)**
- **Code:** 12 sections: mission; hosting + machine-readable layer (`/docs` path on the existing Hostinger static site — subdomain docroots are not editable on this plan per the 2026-09-20 cutover record; `llms.txt` + per-page `.md` emission; brand-guard coverage of the docs tree); a source-of-truth map citing exact repo files (models.ts fast/small/large lists, credit_packs.ts ₹2,499/₹9,999 pack catalog, helper_prompt.ts rule 2, global_agents names, servers/ live set, 28 metadata.ts dust-doc-URL files, user-education 12 modules); the full IA + ~115-page build spec with P0=44; support/help architecture (helper grounds in docs + known-limitations registry + /support, mirroring dust's @help↔docs↔support-portal loop); DO-NOT-COPY list (10 items: Stripe/seat/credit tiers, auto models + model-access tiers, SAML/SCIM, EU models, dust agent names, ~35 undeployed tool pages, integrations, frames white-label/legacy apps/CLI, dust pricing numbers, any "Dust" mention); writing standards extracted from the captures (overview→numbered how-to→per-item table template, callout usage, cost-framing-near-features → our wallet framing, admin-labeled sections, per-item reference pages, llms.txt pointer, screenshots re-captured); build order in 8 waves; a 15-row verification ledger of claims needing a live check before publishing.
- **Logic:** the brief is executable by a writer who has never seen dust's docs: every page names its source (dust capture to adapt, or repo file to write from) and its priority; every Uday-specific divergence is pinned to code.
- **Technical:** deliberately keeps Computer/wake-ups/templates/JIT/extract-data behind VERIFY gates so the docs never promise unexecuted features; P0 excludes anything unverified ("Computer never ships P0").

## Architecture impact

None on the product: no tracked source file changed; docs research only. The brief *defines* future integration work (helper prompt flip, metadata URL rewrite, brand-guard scope, docs build pipeline) — recorded as brief §9/§10, not implemented here.

```mermaid
flowchart LR
  subgraph research[this change - scratch only]
    A[docs.dust.tt pages] -->|96x .md fetch| B[pages/ 134 captures]
    B --> C[dust-docs-inventory.md §7 catalog 325 verdicts]
    C + R[repo facts: models.ts / credit_packs.ts / helper_prompt.ts / servers/ metadata] --> D[uday-docs-build-brief.md]
  end
  subgraph future[defined by the brief - NOT built here]
    D --> E[docs site: /docs static + llms.txt + .md]
    E --> F[helper_prompt rule-2 flip]
    E --> G[28 metadata.ts documentationUrl rewrites]
    E --> H[branding_guard docs-tree scan]
  end
```

## Pros and cons

| Pros | Cons |
|---|---|
| Evidence-doubled: every brief claim carries a dust URL or repo path; 134 raw captures make later writing independent of this session | Captures age — dust's docs change under us (e.g. model-tier tables dated Sep 24 2026); verdicts need re-validation when dust ships |
| Per-page verdicts turn a 325-page mirror problem into ~115 specified pages with explicit drops | ~40 VERIFY-gated pages mean the docs launch depends on live checks (§11 ledger) — a coordination cost the P0 wave must respect |
| The brief pins divergences to code (packs ₹2,499/₹9,999, no auto-model tiers, AuthKit, Sheets-live) so writers cannot silently reintroduce dust's billing/model story | Hosting recommendation (`/docs` path + .htaccess carve-out) is based on the cutover-era Hostinger behavior — re-confirm the plan still behaves that way before build week 0 |
| The support-loop spec (§9) closes the known gap: helper_prompt currently tells users docs don't exist | The brief is a plan, not a site — llms.txt/.md emission, search, and brand-guard CI are still to be built |

## Risks & follow-ups

1. **Stale-claim risk:** dust-side facts (tier tables, deprecations) drift; the brief's verification ledger covers only OUR side. Follow-up: re-crawl `llms.txt` quarterly while the adaptation waves run.
2. **In-product link debt remains live:** 28 `metadata.ts` files still point users at docs.dust.tt until the §9 rewrite lands — the brief records it; nothing in this change shortens that exposure.
3. **Hostinger `/docs` carve-out unproven:** the `.htaccess` exception for `/docs` needs a real deploy test before wave 1 commits to it (fallback: plan change for a `docs.` subdomain).

## Verification

- Fetch run: `bash fetch_pages.sh` → `DONE ok=96 fail=0` (log: `fetch_log.txt`, every line OK with byte sizes).
- Capture census: `ls pages | wc -l` → **134** (38 prior + 96 new).
- Catalog completeness: catalog rows enumerate every `llms.txt` entry (family rows cover the 49 tool pages + 73 API-reference endpoints as grouped verdicts); count of catalog table rows: 192.
- Repo fact checks (grep/read, this session): `ORDERED_FAST_MODEL_CONFIGS` = GLM47FLASH, NOVALITE, MISTRAL_SMALL, GEMINI_3_5_FLASH (`front/lib/api/assistant/models.ts:167`); `CREDIT_PACKS` = PRO_PACK_30 `amountInrPaise: 249_900`, MAX_PACK_120 `999_900` (`front/lib/plans/credit_packs.ts`); helper rule 2 "no official documentation is available" (`front/lib/api/assistant/global_agents/configurations/helper_prompt.ts:13`); `grep -rl docs.dust.tt front/lib/api/actions/servers/*/metadata.ts | wc -l` → 28; repo-wide `git grep -l docs.dust.tt -- 'front/**'` → 64; `user-education/` = 12 modules + README; `servers/wakeups`, `servers/web_session`, `servers/agent_templates`, `servers/schedules_management` exist; `web_session/metadata.ts` `documentationUrl: null`.
- Brief internal consistency: P0 recount → 44 (two stale "34/~100" figures found and corrected in the same session).
- Not run (per mission constraints): any npm/build/test command; the brief's claims about UIs (group managers, analytics, audit surface) are explicitly ledger-gated, not asserted.
