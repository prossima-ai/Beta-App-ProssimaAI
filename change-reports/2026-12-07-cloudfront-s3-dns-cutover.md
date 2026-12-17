# Change Report — `prossimatech.com` Marketing + Docs Migrated to CloudFront + S3, DNS to Route 53

- **Task:** User-approved migration — "Cleanest long-term (CloudFront + S3): Sync the latest site + /docs/ to s3://uday-web-266735844563/site/, attach aliases to E1TUFQJFW2914I, and switch DNS via Cloudflare Free or Route 53." Motivation chain: explee-class stale third-party data → make the live web unanimous + permanent GPTBot unblock (hcdn's platform GPTBot rate-limit class eliminated).
- **Date:** 2026-12-07 (delegation flipped ~13:40 UTC; verified 13:49–13:55 UTC)
- **Branch:** `ws-4/uday-docs-site` (no repo source files changed; AWS infra in member account `266735844563` + one operator action in hPanel)
- **Change report:** this file. Predecessors: `2026-12-07-gptbot-unblock-hostinger-cdn.md` (hcdn cache-TTL mitigation — now superseded for apex/www), `2026-12-02-old-prossimatech-aws-cleanup.md` (old Amplify site deletion).

---

## What Was Asked / What Was Done

**Asked:** Move the apex marketing site + `/docs/` off Hostinger onto CloudFront + S3 (GPTBot and other crawlers always 200), attach the real domain aliases to the existing distribution `E1TUFQJFW2914I`, and move DNS to Route 53 — without touching `uday.prossimatech.com` (Hostinger app), `api`, `tour`, `emprise`, or Zoho email.

**Done:** discovered the marketing source lives on the user's Windows machine (`C:\Users\7CIN\Desktop\uday-web` → `hosting/hostinger/uday-apex-site.zip`, fingerprint-exact match to the live site), staged a 198-object payload (30 marketing + 168 docs) with per-type Cache-Control/Content-Type metadata, replaced the stale Sep-13 `site/` prefix in S3, rewrote the CloudFront Function (v3: flat marketing + directory docs + docs 301), updated the distribution (aliases, compression, origin-CC cache policy, HTTP/2+3), created the complete Route 53 zone (13 record sets), and the operator flipped registrar nameservers in hPanel. Verified end-to-end including GPTBot 200 on the real domain through CloudFront.

---

## Walkthrough

### 1. Payload staging (`.scratch/cf-migration/staging/site`, 198 files)
- Marketing: unzipped `uday-apex-site.zip` (31 entries; skipped `.htaccess` — Apache-only, replaced by the CF Function). Fingerprint-verified as the LIVE build (`_next/static/chunks/index-BGOgB61-.js` + `css/index.Bg5IfufA.css` match).
- Docs: copied `/home/dust/dust/docs/dist` → `site/docs/` (skipped `.htaccess`). Freshness proven: `llms.txt` md5 `b13d3e55…` **identical to the live Hostinger copy**. 82 `index.html` + 82 `.md` + `llms.txt` + `search-index.json` + css/js.
- **Logic:** Hostinger Apache rules (`.htaccess`) don't exist on S3/CloudFront — every behavior they provided had a cloud-native replacement (rewrites → CF Function; caching headers → S3 object metadata; trailing-slash 301s → CF Function 301 responses).
- **Technical:** live content-type contract captured and replicated (`.rsc`→`application/json`, `.md`/`.txt`→`text/plain; charset=utf-8`, `.xml`→`application/xml`, `.json`→`application/json`).

### 2. S3 `uday-web-266735844563` — `site/` prefix replaced (198 objects)
- Cleared the stale Sep-13 build, then 6 filter-passed `s3 sync` uploads so each type got exact metadata: `_next/*|png|woff2` → `public, max-age=31536000, immutable`; `.html|.rsc|.css|.js(non-hashed)|.xml|.json|.md|.txt` → `public, max-age=3600, s-maxage=14400` (the GPTBot-unblock policy).
- **Logic:** `s-maxage=14400` at CloudFront means every edge node serves crawlers from cache; origin metadata (not a cache policy default) controls TTLs.
- **Technical:** bucket policy already granted `cloudfront.amazonaws.com` GetObject on `site/*` + `tour/*` with `BucketOwnerEnforced` — new objects inherit readability automatically (no ACL work). Spot-verified 4 objects post-sync.

### 3. CloudFront Function `uday-clean-urls-uday-web-hosting` — v1 → v3
- v1 (flat-only): trailing-slash → strip+`.html`; extensionless → `+.html` — **broke the directory-style docs tree** (`/docs/` → `/docs.html` → 404).
- v3 (final): `/` → `/index.html`; trailing-slash **under `/docs`** → `+index.html`, trailing-slash elsewhere (marketing flat) → strip+`.html`; extensionless `/docs*` → **301 to trailing slash** (preserves live canonical behavior, also fixes the user-reported bare-`/docs` 404); other extensionless → `+.html`.
- **GOTCHA (root-caused, cost three debug rounds):** this awscli/API writes `update-function` to the **DEVELOPMENT stage only** — the LIVE stage kept executing v1 (marketing passed under both versions, masking it; docs 404s persisted despite "DEPLOYED" status). Fix: `publish-function --if-match <dev-etag>`. Second gotcha: the distribution's `CustomErrorResponses` caches 404s for 300s — v1-era 404s stayed cached at edges until an invalidation for `/docs`, `/docs/*`.
- **Technical:** stored code verified == v3 by byte-diff before proceeding.

### 4. CloudFront distribution `E1TUFQJFW2914I` update
- `Aliases` 0→2: `prossimatech.com`, `www.prossimatech.com` (ACM `f6c26d5d` already attached — SANs cover apex+www+tour).
- `Compress` false→true (gzip/brotli verified on HTML/TXT/JSON).
- `CachePolicyId` Managed-CachingOptimized → **custom `uday-site-origin-cc`** (`c628aa5b-c9b8-4760-9f35-fe28fb357bb2`, Min 0/Default 86400/Max 31536000, gzip+brotli in key) — managed CachingOptimized **ignores origin Cache-Control**; the custom policy honors our per-object metadata.
- `HttpVersion` http1.1→`http2and3` (enum quirk: literal is `http2and3`, not `http2+3`).
- Invalidation `/docs`, `/docs/*` for the cached-404 purge.
- Pre-change config backed up to `.scratch/cf-migration/pre-dist-config.json`.

### 5. Route 53 public zone `Z089057634WD97V91SOER` (`prossimatech.com.`) — created, 13 record sets
- apex `A`+`AAAA` **ALIAS → `d34mzthnktnmsq.cloudfront.net`** (native alias — the reason Route 53 over Cloudflare free); `www` CNAME → same.
- **`uday` CNAME → `uday.prossimatech.com.cdn.hstgr.net`** — the migration's key insight: Hostinger's stable CDN hostname keeps tracking their rotating edges; **live-verified before the flip** that it serves the uday app via host-routing (title "Uday").
- `api` → prod ALB; `tour`/`emprise`/`staging-emprise` → their existing CloudFront/Amplify distributions (all untouched).
- `_ed430784723f5798d69cd8f29f90b0ae` CNAME → ACM validation (keeps cert `f6c26d5d` auto-renewal + emprise Amplify cert renewal alive under the new DNS).
- MX ×3 (Zoho) + TXT ×6 (SPF, Zoho, Mistral, 3× Google) — replicated verbatim from a fresh DoH dump of the Hostinger zone taken at flip time.
- **Technical:** deliberate CNAME-only coexistence choice — the stray short-TTL TXT (`d034e8…`) on the ACM validation name was dropped (Route 53 CNAME-exclusivity; ACM/Amplify validation needs only the CNAME; revisit only if emprise cert renewal ever complains).

### 6. Operator action (hPanel) — registrar nameserver flip
- Registrar confirmed **Hostinger Operations UAB** (Verisign RDAP). Operator replaced `ns1/ns2.dns-parking.com` with the four `awsdns` nameservers; registry delegation verified flipped ~10 minutes later.

---

## Architecture Impact

```mermaid
flowchart TB
  Registry[".com registry<br/>NS: ns-448/1390/663/1948.awsdns"] --> R53["Route 53 zone Z089057634WD97V91SOER"]
  R53 -->|"apex A/AAAA ALIAS"| CF1["CloudFront E1TUFQJFW2914I<br/>+ Function v3 + origin-CC policy"]
  CF1 --> S3["s3://uday-web-266735844563/site/<br/>198 objects, typed metadata"]
  R53 -->|"www CNAME"| CF1
  R53 -->|"uday CNAME"| HCDN["Hostinger hcdn<br/>(uday app shell + SPA)"]
  R53 -->|"api CNAME"| ALB["prod ALB 372303522230"]
  R53 -->|"tour CNAME"| CF2["CloudFront E10WNZJKQ1G7NU → S3 tour/"]
  R53 -->|"emprise CNAMEs"| CF3["Amplify d2ndx9y6frfc90 CF"]
  R53 -->|"ACM CNAME"| ACM["ACM renewal (f6c26d5d + emprise)"]
```

- **Callers/consumers:** all visitors + crawlers of `prossimatech.com`/`www`/`/docs/*` now hit CloudFront (GPTBot unconditionally 200 — the hcdn rate-limit class is structurally gone). `uday.prossimatech.com` unchanged behavior-wise (hcdn via stable hostname). Email (Zoho MX/SPF) verbatim. Untouched: prod account, `tour`, `emprise`, `api`, WorkOS auth (cookie domain `.prossimatech.com` — host-agnostic).
- **Deploy pipeline shift (permanent):** marketing deploys = new `uday-apex-site.zip` → sync to `site/` (+ invalidation) — **no longer Hostinger FTP**; docs deploys = `docs/dist` → `site/docs/` (+ invalidation). The Hostinger apex copy is now a dormant mirror kept only as rollback.

## Pros and Cons

| Pros | Cons |
|---|---|
| GPTBot (and every crawler) 200 **unconditionally** — no per-node warmth dependency | +$0.50/mo Route 53 zone (chosen over Cloudflare-free for native apex alias + CLI ops) |
| Content byte-identical (zip fingerprint + llms.txt md5 proven) — **zero-downtime flip**: cached-tail resolvers kept serving the identical Hostinger mirror during transition | Deploys now have a new required step (S3 sync + invalidation); Hostinger FTP path would silently diverge |
| HTTP/2+3 + compression newly enabled (hcdn era was HTTP/1.1-flavored, no brotli) | Two `s-maxage`-layer caches (S3 metadata + CF edge) — deploys must include invalidation or visitors see up to 4h-old pages |
| Full rollback path: NS flip back to `dns-parking` (zone untouched) in minutes | `/docs`-tree rewrites live in a CF Function — future docs structural changes (new top-level section outside `/docs`) need a function edit |
| Identity-consistency goal served: the live web (site + docs) is now unanimous AWS-hosted UDAY — third-party enrichers (explee-class) refresh against it | Old Hostinger apex copy dormant (housekeeping deferred) |

## Risks & Follow-ups

1. **Resolver tail:** local/ISP resolvers with cached `dns-parking` delegation (NS TTL 172800 worst case) keep hitting the identical Hostinger mirror for up to ~48h — invisible to users; Google + Cloudflare resolvers already CloudFront-verified.
2. **Do NOT cancel Hostinger hosting** — `uday.prossimatech.com` lives there; the apex mirror is the rollback. Any cleanup is a later, separate decision.
3. **Cert renewal:** ACM `f6c26d5d` (notAfter Mar 28 2027) auto-renews via the validation CNAME now living in Route 53; emprise's Amplify cert rides the same record — if emprise ever shows cert trouble, check that CNAME first.
4. **Deploy runbook (write this into the marketing repo README):** build zip → unzip → 6-pass sync with the exact metadata commands → `create-invalidation` → done (commands preserved in `.scratch/cf-migration/`).
5. **Explee-class refresh:** now passive — third-party DBs re-enrich against the unanimous AWS-hosted UDAY presence over their own cycles (weeks); AI-training memory updates at retraining.
6. The repo-local `marketing/` workspace (`@uday-tt/marketing`) is NOT the live-site source — the live source is the Windows `uday-web` repo (`website/` + `make-site-zip.ps1`); noted to avoid future confusion.

## Verification (all green, 2026-12-07 13:49–13:55 UTC)

- Registry: 4 `awsdns` NS at Verisign (flipped ~10 min after save).
- Route 53 authoritative answers (direct NS query): 10/10 OK (apex alias, www, uday, api, tour, emprise ×2, ACM CNAME, MX).
- Public DoH: Google **and** Cloudflare apex A → CloudFront IPs (`13.224.163.x`); MX/TXT (6) verified via proper DoH (raw-UDP 0-answer readout was a parser artifact).
- CloudFront path with real domain (SNI-pinned): apex + www `HTTP 200`, `TLS verify 0`, `server: AmazonS3`, `x-cache: Hit from cloudfront`, `cache-control: public, max-age=3600, s-maxage=14400`, correct UDAY title; cert `CN=prossimatech.com` (Amazon RSA 2048 M01, notAfter 2027-03-28).
- Docs: `/docs` → 301 → `/docs/`; `/docs/learn` → 301 → `/docs/learn/`; `/docs/`, `/docs/learn/`, `/docs/agents/`, `/docs/use-cases/tender-tracking/`, `/docs/changelog/` → 200; `/docs/llms.txt`, `/docs/*.md` → 200 `text/plain`.
- **GPTBot/1.0: 200** on `/`, `/docs/`, `/docs/learn/`, `/sitemap.xml` through the real domain.
- All 8 public surfaces `200` (apex, www, uday, tour, emprise, api healthz, docs, docs llms.txt).

## Not run
- WorkOS/`uday` browser login regression (app untouched; DNS record verified serving).
- explee re-check (third-party DB refresh operates on its own cycle — passive wait).
