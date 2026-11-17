# Uday Docs

The source for **docs at `https://uday.prossimatech.com/docs`** — the official
documentation for Uday, the AI workspace by Prossima. Static, markdown-driven,
zero-dependency build; also serves the machine-readable layer (`llms.txt` +
per-page `.md`) that [@uday-helper] grounds its answers in.

## Layout

```
docs/
├── content/            ← the markdown pages (source of truth)
│   ├── index.md        ← docs home
│   ├── start/          ← Start here
│   ├── agents/         ← Using & building agents
│   ├── tools/          ← Tools & connections
│   ├── automation/     ← Schedules, webhooks
│   ├── knowledge/      ← Knowledge & data sources
│   ├── pods/           ← Pods
│   ├── admin/          ← For admins
│   ├── support/        ← Support & known limitations
│   ├── use-cases/      ← Playbooks
│   ├── learn/          ← Learning tracks (from user-education/)
│   ├── developers/     ← For developers
│   └── changelog/      ← Changelog
├── theme/              ← CSS + the search/theme client script
├── docs.config.mjs     ← site identity + section order
├── brand-allowlist.json← sanctioned brand-mention exceptions (empty by design)
├── build.mjs           ← the generator (run from the repo root)
└── dist/               ← build output (gitignored)
```

## Writing pages

Every page is markdown with frontmatter:

```markdown
---
title: Page title
description: One line for llms.txt, search, and meta description.
order: 2
---

# Page title

Body in GitHub-flavored markdown. Callouts:

:::note Optional title
Body of the note.
:::

Types: note, tip, warning, caution.
```

Rules:

- **Links** are relative without extension (`../tools/gmail`) and must resolve
  to another page — broken links fail the build (`--wip` downgrades to
  warnings while a section is being written against forward references).
- **Brand tripwire**: content must not contain the upstream brand identifier
  (the build fails; same pattern family as the product's branding guard).
  The docs are model-visible once @uday-helper grounds in them.
- **Never** copy prose from third-party docs. Structure may inspire; text is
  written fresh for Uday, verified against the product.
- Only document features that are **live in the deployment**. Unverified
  features stay out (see the verification ledger in
  `.scratch/docs-page-research/uday-docs-build-brief.md`).

## Build

From the repo root (uses the repo's root `marked`; no install step):

```bash
node docs/build.mjs          # strict — fails on brand leaks + broken links
node docs/build.mjs --wip    # authoring mode — broken links warn
```

Output lands in `docs/dist/`: `<slug>/index.html` pages (clean URLs),
`<slug>.md` machine-readable copies, `llms.txt`, `search-index.json`,
`uday-docs.css`/`.uday-docs.js`, and a self-contained `.htaccess` for the
`/docs` path on shared Apache.

Local preview:

```bash
cd docs/dist && python3 -m http.server 8099
# http://localhost:8099  (extensionless paths redirect with trailing slash)
```

## Deploy (operator)

The docs deploy to Hostinger static hosting next to the SPA, under
`public_html/docs/`. The build's `dist/` content is extracted there as-is;
the shipped `docs/.htaccess` owns the `/docs` subtree (a child .htaccess with
`RewriteEngine On` replaces the SPA fallback rules for this subtree — no root
`.htaccess` change is required; a `/docs` exclusion in the root file is
optional belt-and-suspenders).

Tarball artifact (same shape as the SPA deploys):

```bash
cd docs && tar -czf ../.scratch/UPLOAD-ME-uday-docs-$(git rev-parse --short HEAD)-FLAT.tar.gz -C dist .
```

Extract the FLAT tarball into `public_html/docs/` via hPanel File Manager.

## Machine-readable contract

- `https://uday.prossimatech.com/docs/llms.txt` — index of every page with
  one-line descriptions.
- `https://uday.prossimatech.com/docs/<path>.md` — clean markdown copy of any
  page (relative links in the copy point at `.md` siblings so fetchers chain
  in markdown space).

The @uday-helper agent's grounding rule points at these; if the URL scheme
ever changes, the helper prompt must move with it (see
`front/lib/api/assistant/global_agents/configurations/helper_prompt.ts`).

[@uday-helper]: ../content/support/index.md
