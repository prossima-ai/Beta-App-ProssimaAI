# Change report — prossimatech.com machine-readable identity kit

**Date:** 2026-11-21 · **Task:** fix agents/enrichment tools summarizing
prossimatech.com from stale data (explee's research step returned the old
"AI-powered supply chain platform integrating with ERPs" positioning).
**Outcome:** artifacts authored for operator upload — nothing deployed from
this session; no repo code touched.

## Context (live-diagnosed)

- Live apex serves the current marketing page (title "UDAY — Workspaces for
  your team and its Agents", last-modified 2026-11-16 20:11; verified fresh,
  `x-hcdn-cache-status: DYNAMIC`, no edge/browser cache problem).
- The marketing build's copy exists in **no branch of this repo** (vinext
  static export, built elsewhere) — so the fix must be applied at the
  deployed-site level + handed to the site owner.
- Live gaps proven by probe: `robots.txt` 404, `sitemap.xml` 404, `llms.txt`
  404, no `og:*`/Twitter meta, no JSON-LD, no canonical. Only `title` +
  `meta description` existed. Live routes for the sitemap: `/`,
  `/book-a-demo/`, `/docs/` (+`/docs/learn|tools|changelog/`), `/uday-logo.png`.
- Separate finding: explee.com itself sits behind a Cloudflare bot challenge
  (403 `cf-mitigated: challenge` for non-browser agents) — why its own agent
  layer leans on stale indexes; operator decision: fix only our side.

## Files created (all under `.scratch/prossima-site-meta/`)

| File | Lens: code | Lens: logic | Lens: technical |
|---|---|---|---|
| `robots.txt` | 4 lines, allow-all + `/api/` disallow | tells crawlers everything public is fair game | kills the current 404-fallback (SPA shell w/ `noindex`) |
| `sitemap.xml` | 6 verified URLs only, `lastmod` today | fresh-crawl schedule signal for exactly the pages that exist | no invented routes — every `<loc>` probed 200 first |
| `llms.txt` | plain-text index per the uday-docs pattern | explicitly corrects the stale supply-chain/ERP identity | the entry point AI fetchers read first; links `/docs/llms.txt` |
| `head-snippet.html` | canonical + 7 og: + 4 twitter: + JSON-LD `@graph` (Organization, WebSite, SoftwareApplication) | states name/product/founding/location at the authoritative URL | paste-before-`</head>`; OG mirrors the existing meta description verbatim |
| `APPLY.md` | operator runbook | upload 3 files → patch `index.html` head → verify curls → Search Console resubmit | includes the permanent-fix note: snippet must be baked into the marketing source or the next deploy wipes it |

## Architecture effects

- No application/repo architecture change. Adds a **static metadata layer**
  at the web origin (same pattern the docs site already ships with
  `llms.txt` + per-page `.md`).
- Creates one operational coupling: the File-Manager `index.html` patch is
  **transient** — every future marketing deploy must re-apply or (better)
  carry the snippet in the source build.

## Pros / cons

**Pros:** every consumer class gets a native signal (crawlers: robots+sitemap;
link-preview/summarizers: OG; enrichment/company-research: JSON-LD;
LLM agents: llms.txt). Zero code risk — static files + a head paste.
**Cons:** transient until baked into the marketing source; og:image reuses
the favicon PNG (fine now, 1200×630 art would be better); company facts
(2025, Lucknow) mirror enrichment data — operator should confirm.

## Verification evidence

- Pre-state probes: `curl -o /dev/null -w '%{http_code}'` → robots/sitemap/
  llms all 404; head dump → no og/JSON-LD (this conversation, 2026-11-21).
- Route probes: `/`, `/book-a-demo/`, `/docs/`, `/docs/learn|tools|changelog/`,
  `/uday-logo.png` all 200 → sitemap contents verified.
- Post-deploy verification block is in `APPLY.md` step 4 (four curls).
