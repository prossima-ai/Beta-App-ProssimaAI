# Change report — uday-web meta kit bake-in + prossimatech.com restore artifact

**Date:** 2026-11-21 · **Repo changed:** `C:\Users\7CIN\Desktop\uday-web` (the
prossimatech.com website repo; edits made via WSL `/mnt/c/Users/7CIN/Desktop/uday-web`)
**Context:** operator accidentally deleted `public_html/site/` (the marketing
site) from Hostinger; docs/app/tour/lambda survived. Task: verify the local
build was current, rebuild with the machine-readable identity kit baked in,
and produce a complete re-upload artifact.

## Diagnosis before changes (live-probed)

- `website/dist/client/index.html` (Nov 16 build) md5 `b5283aa0…` **exactly
  matched** the pre-deletion live page → local repo was up to date, git clean
  at `2333be4`.
- Routing (from `hosting/hostinger/root.htaccess`): apex+www → `/site/`
  (internal rewrite), uday host → SPA rules; live root .htaccess additionally
  carries a `/docs` exclusion (proved by apex `/docs/` staying 200 after the
  deletion). The deleted scope was exactly `public_html/site/`.
- Backend Lambda (`ft70jcx44b.execute-api.us-east-1.amazonaws.com`) alive:
  bare GET → `401 {"ok":false,"error":"Unauthorized."}` (expected auth gate).
  `tour.prossimatech.com` 200. `uday.prossimatech.com` 200.

## Files changed (uday-web repo)

| File | Lens: code | Lens: logic | Lens: technical |
|---|---|---|---|
| `website/app/layout.tsx` | root `Metadata` extended: `metadataBase`, `alternates.canonical`, full `openGraph` + `twitter` blocks; added `organizationJsonLd` const + `<script type="application/ld+json">` rendered first in `<body>` | states company identity (Prossima / UDAY / 2025 / Lucknow IN) at the authoritative URL for enrichment + AI agents | Next-Metadata-API native — vinext emits og:/twitter:/canonical into every page head; JSON-LD in body is valid for consumers |
| `website/public/robots.txt` | new; allow-all, `Disallow: /api/ /admin/`, sitemap pointer | crawler guidance + hides the unauthenticated admin panel | public/ files are copied verbatim to `dist/client` by the build → served at apex root via the root rewrite |
| `website/public/sitemap.xml` | new; 6 URLs, all probe-verified 200 | fresh-crawl schedule signal | routes limited to what actually exists (/, /book-a-demo/, /docs tree) |
| `website/public/llms.txt` | new; plain-text agent entry point | explicitly corrects the stale "supply chain / ERP" identity explee surfaced | same pattern as the uday docs machine-readable layer |
| `website/dist/**` | rebuilt on Linux (WSL node 24, `npm ci` + `vinext build`, 31 output files) and synced back to Windows | parity verified: title/h1/links identical to the live copy; delta = meta tags + static files | Windows node_modules can't run under WSL → build done in `/home/dust/uday-web-build` then copied back |
| `hosting/hostinger/uday-apex-site.zip` | repacked (flat, 31 files, 408 KB) replacing the stale Nov 16 zip | single complete upload artifact | mirrors `make-site-zip.ps1` layout (files at zip root → extract into `public_html/site/`) |

## Verification evidence

- Build: `vinext build` OK — 4 routes prerendered.
- `dist/client/index.html`: `og:title`/`og:description`/`rel=canonical` present,
  1× `application/ld+json` containing `Prossima`; `robots.txt`, `sitemap.xml`,
  `llms.txt`, `.htaccess` (1478 B, unchanged) all present; `book-a-demo.html`,
  `admin.html`, `404.html`, `_next/` chunks present.
- Parity: title + h1 + book-a-demo/tour links byte-identical to the recovered
  live copy; size delta 63,886 → 68,770 B entirely attributable to meta/JSON-LD.
- Form wiring: Lambda URL bundled in `config-CIcXWOcy.js` chunk.
- Known PRE-EXISTING quirks (not regressions — identical in the old build):
  book-a-demo/admin export root title in the static HTML; `admin` metadata
  `robots:noindex` doesn't emit (now covered by robots.txt `Disallow: /admin/`).

## Architecture effects / risks

- Meta is now part of the source of truth — future `deploy.sh site` builds
  carry it automatically (no more File-Manager head patching).
- uday-web working tree is dirty (uncommitted layout.tsx + public/*) — commit
  recommended: `feat(site): machine-readable identity (OG/JSON-LD/robots/sitemap/llms)`.
- No changes to routing, backend, tour, app, or docs.

## Operator steps (restore)

1. hPanel → File Manager → `public_html/` → ensure folder `site` exists →
   upload `uday-apex-site.zip` INTO `site/` → extract → delete the zip.
2. Do NOT touch `public_html/.htaccess` (root router) or `docs/`.
3. Verify: `curl -sI https://prossimatech.com/` → 200; `/book-a-demo/` → 200;
   `/robots.txt`, `/sitemap.xml`, `/llms.txt` → content; homepage contains `og:title`.
