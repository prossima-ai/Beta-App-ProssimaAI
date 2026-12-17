# Change report — dust.tt docs research + Uday docs-site build brief

**Task:** "building docs page … research on all official dust.tt related docs page and collect a brief description of what to build for our Uday platform… Pages like help, instructions to setup platform and so on."
**Date:** 2026-11-13 · **Branch:** ws-4/sbx-sts-chaining-fix (unrelated; all work landed untracked, no commits)
**Files created (all new, untracked, under `.scratch/docs-page-research/`):**

| File | Size | What it is |
|---|---|---|
| `dust-docs-inventory.md` | 226 lines | **The deliverable** — full docs inventory + Uday build brief |
| `dust-llms.txt` | 332 lines | Raw capture of `docs.dust.tt/llms.txt` (the docs' own page index with one-line descriptions) |
| `pages/` (40 files) | ~670 KB | Raw Markdown captures of key docs pages (each a `.md` export from the Mintlify site) |

`+558` authored/captured lines in the two main files, plus 40 fetched captures. **No tracked source file was touched.**

## What was asked / what was done

Research the official dust.tt documentation surfaces end-to-end and produce a brief describing what to build for Uday's docs/help site. Delivered as a single cited inventory: dust's full docs tree (~230 pages across 8 sections), the docs platform facts, cross-cutting observations, the in-repo foundations we already own, a prioritized Uday information architecture (P0/P1/P2), a per-section adaptation map, and the integration tasks that must ride the docs launch.

Process note: the first attempt (background research agent per the research skill) failed with a provider authentication error before doing any work; the research was then executed directly in-session with the web reader + curl. Nothing was lost to the failure.

## Walkthrough (lens-adapted for a research artifact — no code changed)

**`.scratch/docs-page-research/dust-docs-inventory.md`**
- **Code:** pure Markdown document, six sections: (1) platform facts table (Mintlify, llms.txt, .md exports, sitemap ~230 URLs, OpenAPI at dust.tt/api/doc, auxiliary surfaces); (2) full inventory — per-section tables covering Getting started (~48), Agents (~100 incl. 47 tool pages + 16 integration pages), Data sources (~15), Pods (~14), Admins (~45), Analytics/Developers/Deprecated (~7), Developer platform + API reference (~78), changelog + outer surfaces; (3) cross-cutting observations (audience split, page templates, the @help↔docs grounding loop, credit-framing, dust's docs gaps); (4) in-repo foundations table; (5) Uday IA + P0/P1/P2 + adaptation map + integration tasks + four Uday-only pages; (6) source list.
- **Logic:** every claim carries its source URL and an access date; descriptions were verified against fetched page bodies, not inferred from titles — the brief's adaptation decisions are grounded in what our fork actually deploys (LiteLLM models, Razorpay billing, no sandboxes, IREPS web sessions), pulled from AGENTS.md work history.
- **Technical:** saved under `.scratch/` (repo convention for research notes, untracked); raw captures kept alongside so any claim can be re-verified without re-crawling.

**`dust-llms.txt` + `pages/`** — mechanical captures (curl/web-reader output), one line each: the llms.txt index (332 lines) and 38 page exports named by path with `/`→`_` (2 further attempted URLs 404'd — `analytics-support.md` (guessed, doesn't exist) and `api-reference/introduction.md` (wrong path — the API reference intro lives at `dust.tt/api/doc`); their capture stubs were deleted and they are not real pages, so they appear nowhere in the deliverable).

## Architecture impact

None — no code, schema, config, or deploy surface changed. The report *proposes* integration points that a future docs implementation would touch:

```mermaid
flowchart LR
  docs["Uday docs site (proposed, static)"] -->|llms.txt + .md routes| helper["@uday-helper grounding rule\n(helper_prompt.ts — currently says 'docs unavailable')"]
  docs -->|replaces ~35 documentationUrl links| meta["front/lib/api/actions/servers/*/metadata.ts\n(36 documentationUrl + 16 guideLink values,\ntoday → docs.dust.tt, rendered in connect dialogs)"]
  ue["user-education/ (12 Uday-branded modules,\ngrep-clean of dust)"] -->|content seed| docs
  docs -->|must pass| guard["front/lib/api/assistant/branding_guard.ts tripwire"]
```

All four edges are recorded as integration tasks in §5 of the inventory; nothing executes today.

## Pros and cons

| Pros | Cons |
|---|---|
| Complete tree coverage from the site's own machine-readable index (llms.txt) — not a sampled crawl | Dust's docs change daily (changelog shows same-day updates); inventory is a 2026-11-13 snapshot — re-pull llms.txt before implementation |
| Raw captures preserved → every claim re-verifiable offline | ~670 KB of third-party content parked in `.scratch/` (untracked, per convention — it must never be committed or fed to model-visible surfaces; dust text in-repo is a brand-guard hazard if reused verbatim) |
| The Uday brief is grounded in verified deployment facts, not assumed parity | Feature-parity claims for Pods/Frames/triggers carry "needs verification" flags — the brief states them as unverified where unverified |
| surfacing 4 Uday-only pages + the @uday-helper flip as launch-blocking integration tasks | Hosting recommendation (static, option b) is a judgment call — flagged as the operator's decision, alternatives documented |

## Risks & follow-ups

1. **Snapshot decay** — the docs move fast; re-fetch `docs.dust.tt/llms.txt` when implementation starts and diff.
2. **The 35 `documentationUrl` fields still point at dust docs** — user-visible "learn more" links inside Uday land on the competitor's site today; fixing them rides the docs launch (inventory §5, task 2).
3. **`@uday-helper` still tells users "official documentation is unavailable"** — correct today, wrong the day docs ship; the flip is written into the brief as a launch-blocking step so it can't be forgotten.

## Verification

- Live crawl executed 2026-11-13: sitemap.xml fetched and counted (324 URLs, saved); llms.txt downloaded (332 lines, 325 page links, curl exit 0); 38/40 attempted curl downloads returned HTTP 200 (2×404 were bad guessed paths — captures deleted); 6 further pages read in full via web reader (44 pages total).
- Web reader hit one rate limit (-429) mid-crawl; switched to curl on Mintlify's `.md` exports — all subsequent fetches succeeded.
- Repo scan: `ls` (top-level dirs), `find` for docs dirs (found `marketing/`; `user-education/` surfaced via ls), `git grep -l 'docs\.dust\.tt'` → 86 tracked files (30 under actions/servers; 36 `documentationUrl` + 16 `guideLink` values; rendering surfaces grep-verified in `front/components`), `git grep -n -i dust user-education/*.md` → **zero matches** (the earlier per-file counts were `uday` mentions), `git ls-files` path checks for branding_guard.ts / helper_prompt.ts, `gh api` against `dust-tt` org (`dust-tt/dust` → 404; `glittery-helmet-docs` = demo crawl docs, not the real docs source), helper-prompt rule text read directly from the file, SPA docs/help route grep → none found.
- No builds/tests run — none applicable (no code changed).
