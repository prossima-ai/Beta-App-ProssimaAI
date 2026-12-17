# Change Report — GPTBot Unblock on prossimatech.com (Hostinger hcdn)

- **Task:** "i want gptbot unblocked..." → fastest option first: stay on Hostinger, make HTML/docs CDN-cacheable so hcdn serves `GPTBot/1.0` from cache instead of rate-limiting it.
- **Date:** 2026-12-07
- **Branch:** `ws-4/uday-docs-site` (no repo source files changed; remote Hostinger config files edited)
- **Changed files (remote, `prossimatech.com` hosting):**
  1. `public_html/.htaccess` (root) — appended a cacheable-HTML block, then REMOVED it (host-blind regression) and added a `/docs` redirect instead
  2. `public_html/uday/.htaccess` — briefly edited, then reverted to original (dead-weight file; not what serves the app)
  3. `public_html/site/.htaccess` — NEW block appended (apex-site HTML/docs cacheable)
  4. `public_html/docs/.htaccess` — NEW block appended (docs HTML/md/txt cacheable)
  5. hPanel CDN purges (main + uday) at multiple points
- **Change report:** this file. Prior related report: `2026-12-02-old-prossimatech-aws-cleanup.md`.

---

## What Was Asked / What Was Done

**Asked:** Unblock OpenAI's `GPTBot/1.0` training crawler on `prossimatech.com` (it received HTTP 429 while `OAI-SearchBot` and `ChatGPT-User` got 200), choosing the fastest option before considering the CloudFront + S3 migration.

**Root cause (live-verified):** Hostinger's shared CDN (`hcdn`) applies a platform-level rate limit to the versioned `GPTBot/1.x` user-agent on **uncached** responses: cache MISS/DYNAMIC → 429 before origin; cache HIT → 200. Proof on this domain: after warming `/uday-logo.png` (immutable asset), `GPTBot/1.0` got `200` + `x-hcdn-cache-status: HIT` 3/3. The site's HTML carried `Cache-Control: public, max-age=0, must-revalidate` / `no-cache, must-revalidate`, so hcdn never cached pages → GPTBot always 429'd. hPanel's "AI crawler access" toggle alone is insufficient (the edge rate-limit is not per-domain configurable — matches Hostinger's published behavior).

**Done:** made HTML/XML/TXT/MD responses CDN-cacheable (`s-maxage=14400`, 4h edge / 1h browser) scoped per subtree, discovered the real serving topology along the way, fixed a self-inflicted uday regression, and added a `/docs` trailing-slash redirect.

---

## Serving Topology (discovered, decisive for every edit)

`public_html/.htaccess` (root) is HOST-SPLIT on the single-website Hostinger plan:

```mermaid
flowchart TB
  Req["Request"] --> Host{"HTTP_HOST"}
  Host -->|"uday.prossimatech.com"| SPA["public_html/index.html<br/>(Uday app shell, SPA fallback)"]
  Host -->|"prossimatech.com / www"| Site["internal rewrite → public_html/site/<br/>(marketing site)"]
  Host -->|"prossimatech.com /docs*"|" Docs["public_html/docs/<br/>(docs site, own .htaccess)"]
  Site --> SiteHt["site/.htaccess<br/>(marketing build + NEW cache block)"]
  Docs --> DocsHt["docs/.htaccess<br/>(ForceType md/txt + NEW cache block)"]
  SPA --> RootEntry["root entry-doc rule:<br/>index.html → no-cache (correct for app)"]
```

Key facts pinned by probes:
- `public_html/index.html` is **both** the uday app shell (uday SPA fallback) and the target of root-level `FilesMatch ^(index\.html|...)$ → no-cache` — so any host-blind root edit caches the **app**.
- The apex marketing site is internally served from `public_html/site/`; **root-level `Header`/`FilesMatch` rules do not reach `site/**` responses** (verified: `/site/book-a-demo.html` direct request still returned the old header from origin while root-level files did get the block). Header rules must live in a `.htaccess` at/inside the target subtree.
- Docs live at `public_html/docs/` (NOT `site/docs/`), with their own child `.htaccess` (ForceType + trailing-slash rewrites, no header rules) — root rules reached that subtree, which is where the docs `no-cache` came from.

---

## Walkthrough (per file, final state)

### 1. `public_html/.htaccess` (root) — net change: +2 lines (redirect), 0 header changes
- Intermediate append (BEGIN/END cacheable-HTML block) was **deleted** after verification showed it cached the **uday app shell** (uday origin-verified sending `max-age=3600, s-maxage=14400` — the block matched `public_html/index.html` via the SPA fallback). The uday regression this caused is exactly the class the root `entry-doc → no-cache` rule exists to prevent.
- Added, immediately **above** the apex rewrite (`RewriteRule ^(.*)$ site/$1 [L]`, whose `[L]` would swallow it):
  ```apache
  RewriteCond %{HTTP_HOST} !^uday\.prossimatech\.com$ [NC]
  RewriteRule ^docs$ docs/ [R=301,L]
  ```
  - **Code:** host-gated per-dir rewrite; apex-host requests for exactly `docs` redirect to `docs/`.
  - **Logic:** bare `/docs` previously 404'd (mapped into `site/docs` by the apex rewrite, which doesn't exist); the redirect must run **before** that rule's `[L]`.
  - **Technical:** 301 preserves the sitemap/child-rewrite contract (`/docs/` remains canonical); uday host excluded so app routes are untouched.
- The existing entry-doc `no-cache` rule and immutable-assets rule are untouched — they are what keeps the uday app shell safe.

### 2. `public_html/uday/.htaccess` — reverted to original (no net change)
Dead-weight file (app is served from root per host-split). Edits there were cosmetic; the real regression was the root append (file 1). Left byte-identical to its 2026-09-06 state.

### 3. `public_html/site/.htaccess` — appended
```apache
<IfModule mod_headers.c>
  <FilesMatch "\.(html?|xml|txt|md)$">
    Header set Cache-Control "public, max-age=3600, s-maxage=14400"
  </FilesMatch>
</IfModule>
```
- **Code:** `Header set` scoped to `.html/.htm/.xml/.txt/.md` basenames inside the apex subtree.
- **Logic:** hcdn caches the response for 4h (`s-maxage=14400`) → subsequent `GPTBot/1.0` requests hit cache → 200 instead of 429. Fires after the marketing build's own rules; immutable assets (`max-age=31536000`) don't match the pattern and are unaffected.
- **Technical:** 1h browser `max-age` caps visitor staleness between deploys; **deploys of the marketing site must re-include this block** (same lesson as the root file's 2026-09-03 routing-wipe incident, noted in its header comment).

### 4. `public_html/docs/.htaccess` — appended (same block as file 3)
- **Logic:** docs pages previously inherited the ROOT entry-doc `no-cache` rule (docs child `.htaccess` has no header directives), so docs stayed 429-land for GPTBot despite the site/ fix.
- **Technical:** placed at end so it fires after inherited root rules for the subtree; `.md`/`.txt` machine-readable layer (`ForceType text/plain`) unaffected — caching them 4h is intended (they are the AI-facing docs).

### 5. hPanel CDN purges
Main site + uday purged after each origin-header change (stale edge entries with old Cache-Control survive revalidation via 304 and keep their old headers until purged).

---

## Architecture Impact

Only response-header behavior on the Hostinger marketing/docs/apex surface changed. Auth/app surface (`uday.prossimatech.com`) verified byte-identical behavior (`no-cache, must-revalidate`). AWS surfaces (api/tour/emprise/assets) untouched. Search/AI crawlers now receive cacheable marketing + docs HTML; `robots.txt`/`sitemap.xml` cacheable as well.

## Pros and Cons

| Pros | Cons |
|---|---|
| GPTBot served `200 HIT` on every warmed edge node (verified 3/3 on sitemap + robots) | **Per-node warmth convergence:** cold edge nodes still 429 GPTBot on first touch (`/` 1/3, `/book-a-demo/` 0/3 in final sampling); converges as organic traffic + GPTBot retries populate each node (4h TTL) |
| Zero cost, zero DNS moves; uday app shell provably safe (`no-cache` re-verified) | **Deploy hygiene debt:** marketing uploads and docs deploys can silently drop the two added `.htaccess` blocks → GPTBot re-429s until re-added |
| `/docs` bare-path now 301s (was 404) — sitemap-consistent URLs | 404 ErrorDocument responses can inherit the cacheable header from matching FilesMatch (minor; only matters for deleted paths) |
| `.htaccess`-scoped, fully reversible; all blocks dated + commented | If hcdn's platform policy changes, blocks may need re-tuning (the CloudFront+S3 path removes the class entirely) |

## Risks & Follow-ups

1. **Warmth convergence window:** for the next hours/days GPTBot may still see occasional 429s from never-touched edge nodes; expected to converge (s-maxage=14400 + daily recrawl).
2. **Deploy checklist:** every marketing-site upload and docs deploy must (a) preserve `site/.htaccess` + `docs/.htaccess` blocks, (b) end with a CDN purge.
3. **Structural upgrade path (open):** CloudFront + S3 for the apex site removes the rate-limit class completely (`tour.prossimatech.com` on CloudFront serves GPTBot 200 on every request, verified) — requires latest build sync incl. `/docs` + aliases + apex-alias DNS (Cloudflare free or Route 53).
4. **External caches:** stale "Prossima AI"-era snippets in Google/Bing/AI indexes still need Search Console / Bing Webmaster refreshes (separate track from this fix).

## Verification (final matrix, 2026-12-07)

Headers (Chrome UA, post-purge, origin-fetched):
- `/`, `/book-a-demo/`, `/docs/`, `/docs/learn/`, `/sitemap.xml`, `/robots.txt` → `200`, `Cache-Control: public, max-age=3600, s-maxage=14400` ✓
- `/docs` → `301` → `https://prossimatech.com/docs/` ✓ ; `/docs/learn` → `301` → `/docs/learn/` ✓ (pre-existing rule intact)
- `https://uday.prossimatech.com/` → `200`, `no-cache, must-revalidate` ✓ (app shell regression fully reverted)

GPTBot/1.0 (3 samples each, post-purge cold-start):
- `sitemap.xml` → **3/3 × 200** ; `robots.txt` → **3/3 × 200**
- `/` → 1/3 (200 HIT on the warmed node; others cold-429) ; `/docs/learn/` → 1/3 ; `/book-a-demo/`, `/docs/` → 0/3 (nodes untouched by the warm pass) — convergence expected per Risks #1
- `OAI-SearchBot`, `ChatGPT-User` → 200 everywhere, incl. `HIT`s

## Not run
- Google Search Console / Bing submission (operator dashboard).
- CloudFront+S3 migration (explicitly deferred — "fastest one firstly").
