# Change Report — prossimatech.com Migrated to CloudFront + S3 + Route 53

- **Task:** "Cleanest long-term (CloudFront + S3): Sync the latest site + /docs/ to s3://uday-web-266735844563/site/, attach aliases to E1TUFQJFW2914I, and switch DNS via Cloudflare Free or Route 53."
- **Date:** 2026-12-07 (cutover executed by operator in hPanel, verified 13:56 UTC)
- **Branch:** `ws-4/uday-docs-site` (no repo source files changed; AWS infrastructure + operator hPanel action)
- **Prior report:** `2026-12-07-gptbot-unblock-hostinger-cdn.md` (the interim Hostinger fix this migration supersedes)
- **Account:** 266735844563 (member) — nothing in prod account `372303522230` touched.

---

## What Was Done

Marketing site (`prossimatech.com`, `www`) + docs (`/docs/`) moved from Hostinger (`hcdn`) to **CloudFront `E1TUFQJFW2914I` + S3 `uday-web-266735844563/site/`**; DNS moved from Hostinger (`ns1/ns2.dns-parking.com`) to **Route 53** (`Z089057634WD97V91SOER`). Primary motivation: permanently eliminate Hostinger hcdn's platform-level `GPTBot/1.x` rate-limit (HTTP 429 on uncached pages) and remove per-node cache-warmth dependency.

### Payload sourcing (zero rebuilds, fingerprint-verified)
- **Marketing:** `C:\Users\7CIN\Desktop\uday-web\hosting\hostinger\uday-apex-site.zip` — contains exactly the live fingerprints (`_next/static/chunks/index-BGOgB61-.js`, `_next/static/css/index.Bg5IfufA.css`) → the current Nov-21 production build, extracted (30 files, `.htaccess` excluded — Apache-only).
- **Docs:** `/home/dust/dust/docs/dist` (168 files) — `llms.txt` md5 **matches live byte-for-byte** (`b13d3e55ef29b12ac3e083e5362f32a0`).
- Staged at `.scratch/cf-migration/staging/site` (198 files).

### S3 sync (`s3://uday-web-266735844563/site/`)
- Cleared stale Sep-13 prefix, then 6 filtered `s3 sync` passes baking Cache-Control into object metadata (S3 has no `.htaccess`):
  - `_next/*`, `*.png`, `*.woff2` → `public, max-age=31536000, immutable`
  - `*.html`, `*.rsc` (CT `application/json`), `*.md`/`*.txt` (CT `text/plain; charset=utf-8`), `*.xml`, `*.json`, docs `*.css`/`*.js` → `public, max-age=3600, s-maxage=14400`
- 198/198 objects; spot-checks verified CT+CC on `site/index.html`, `site/docs/start/what-is-uday.md`, `site/_next/static/css/*`, `site/docs/llms.txt`.
- Readability unchanged: bucket policy already grants `s3:GetObject` to `cloudfront.amazonaws.com` on `site/*` + `tour/*` (BucketOwnerEnforced — no ACLs involved).

### CloudFront `E1TUFQJFW2914I` changes
1. **Viewer-request function `uday-clean-urls` rewritten (v3)** — old version was flat-only (`/docs/` → `/docs.html` → 404). New logic: `/`→`/index.html`; trailing slash → `/docs/*` gets `+index.html`, everything else gets slash-stripped `+.html` (marketing flat files); extensionless `/docs*` → **301 to trailing slash** (preserves live canonical behavior); other extensionless → `+.html`. Backup of old code: `.scratch/cf-migration/cur-func-code.js`.
2. **Aliases** `prossimatech.com` + `www.prossimatech.com` attached (ACM cert `f6c26d5d-…` already covered all three names incl. `tour`).
3. **New custom cache policy `uday-site-origin-cc`** (`c628aa5b-c9b8-4760-9f35-fe28fb357bb2`): MinTTL 0 / Default 86400 / Max 31536000, gzip+brotli, no cookies/headers/query-strings — **honors origin Cache-Control** (replaces Managed-CachingOptimized, which ignores origin headers).
4. `Compress: true`, `HttpVersion: http2and3` (enum is `http2and3`, not `http2+3` — first update rejected on this).
5. **Invalidation `I7J86UEDECLQUONKHDQGS7JZVD`** for `/docs` + `/docs/*` (v1-era 404 responses were edge-cached — `ErrorCachingMinTTL: 300` on the dist's custom error pages).
- Pre-change config backup: `.scratch/cf-migration/pre-dist-config.json`.

### Route 53 zone `Z089057634WD97V91SOER` (13 record sets)
| Record | Target |
|---|---|
| apex `A` + `AAAA` | **ALIAS → `d34mzthnktnmsq.cloudfront.net`** (native, `Z2FDTNDATAQYW2`) |
| `www` | CNAME → same CloudFront |
| `uday` | CNAME → **`uday.prossimatech.com.cdn.hstgr.net`** — Hostinger's stable per-site CDN hostname; live-tested to host-route the uday app through hcdn's rotating edge IPs (this was the crux: pinning raw hcdn A-records would break on rotation) |
| `api` | CNAME → prod ALB (untouched) |
| `tour`, `emprise`, `staging-emprise` | CNAMEs to their existing CloudFronts (untouched) |
| `_ed430784723f5798d69cd8f29f90b0ae` | CNAME → `acm-validations.aws` (ACM auto-renewal for the web cert **and** the emprise Amplify managed cert) |
| MX | Zoho trio `mx/mx2/mx3.zoho.in` (email continuity) |
| TXT ×6 | SPF, zoho-verification, mistral-domain-verification, 3× google-site-verification |

- Operator flipped registrar nameservers in hPanel (registrar = **HOSTINGER operations, UAB** per Verisign RDAP) from `ns1/ns2.dns-parking.com` to the 4 `awsdns` NS.
- **Rollback path preserved:** Hostinger zone + hosting untouched — flipping NS back restores the previous state in minutes. Do **not** cancel Hostinger hosting (uday app lives there).

---

## The Two Gotchas That Cost Debugging Rounds

1. **CloudFront Functions two-stage lifecycle:** `update-function` writes the **DEVELOPMENT** stage only and reports `Status: DEPLOYED` — the LIVE stage silently kept executing v1 for ~30 minutes of confusing retests (docs 404s that survived an invalidation). Diagnosis: `get-function --stage LIVE` downloaded **v1** while server-side DEVELOPMENT held v3. Fix: **`publish-function --if-match <dev-etag>`**, then LIVE flipped DEPLOYED and all docs paths went green immediately.
2. **Error-response caching masked function fixes:** the distribution caches 404s for 300s (`ErrorCachingMinTTL`), so v1-era 404s kept serving during intermediate tests. Fixed via explicit invalidation.

Also: this awscli build's `get-function` takes `outfile` as a **positional** arg; `change-resource-record-sets` needs explicit `--change-batch` (stdin-position form errors); `HttpVersion` enum is `http2and3`.

## Verification (post-cutover, 13:55–13:56 UTC)

- **Registry delegation:** `.com` RDAP → `NS-*.AWSDNS-*` ✓ (flip propagated to Verisign)
- **Resolution (Google + Cloudflare DoH):** apex → CloudFront IPs; www/uday/api/tour/emprise/ACM-validation → correct targets ✓
- **All 9 surfaces 200:** apex, www, `/docs/`, `/docs/learn/` (titles verified), uday app, tour, emprise, staging-emprise, `api/healthz` ✓
- **HTTP→HTTPS:** `http://` → 301 → `https://` ✓
- **Email:** MX (Zoho trio) + SPF + 6 TXT intact via new zone ✓
- **GPTBot/1.0 pinned to 3 CloudFront edge IPs × 4 paths: 12/12 × 200** (gzip, `X-Amz-Cf-Id` present) — the rate-limit class no longer exists ✓
- **TLS:** served cert SANs = `prossimatech.com, tour.prossimatech.com, www.prossimatech.com`, **notAfter 2027-03-28** (cert auto-renewed post-cutover — proof the ACM validation CNAME works in Route 53) ✓

## Architecture (after)

```mermaid
flowchart LR
  U["Visitors + crawlers"] --> R53["Route 53 Z089057634WD97V91SOER"]
  R53 -->|"apex, www (ALIAS)"| CF["CloudFront E1TUFQJFW2914I<br/>fn: clean-urls v3, cc honored"]
  CF --> S3["S3 uday-web-266735844563/site/<br/>marketing + docs, metadata-baked CC"]
  R53 -->|"uday"| HSTGR["*.cdn.hstgr.net → hcdn edges"] --> H["Hostinger (Uday app, host-split)"]
  R53 -->|"api"| ALB["prod ALB (acct 372303522230)"]
  R53 -->|"tour"| CF2["CloudFront E10WNZJKQ1G7NU"]
  R53 -->|"emprise"| AMP["Amplify d2ndx9y6frfc90"]
  R53 -->|"MX/TXT"| ZOHO["Zoho mail"]
```

## Pros / Cons

| Pros | Cons |
|---|---|
| GPTBot 429 class **eliminated** (12/12 × 200 across edges, no warmth dependency) | Future site deploys = S3 sync + invalidation instead of Hostinger FTP (workflow change; deploy.sh on the Windows repo still targets Hostinger for the **app**, which stays there) |
| Docs machine-layer (.md/.txt/llms.txt) served with correct CT + cacheable | Route 53 adds ~$0.50/mo (chosen over Cloudflare-free for native apex ALIAS + full CLI manageability) |
| Single TLS cert renewed automatically; apex/www/tour share it | Hostinger marketing copy now dormant (kept deliberately as rollback; delete only after a confidence window) |
| HTTP/2+3 + gzip/brotli now on the web surface (hcdn had no brotli evidence) | Visitor resolver caches may briefly show hcdn (TTL 60) — self-heals within the hour |

## Follow-ups
1. Re-submit `https://prossimatech.com/sitemap.xml` in Search Console/Bing to accelerate index refresh on the new infrastructure.
2. When confident (days), optionally remove the dormant marketing copy from Hostinger `public_html/site/` + the apex/www-specific `.htaccess` rules (keep uday app + its host-split intact).
3. hPanel's AI-crawler toggles/`.htaccess` cache blocks for apex are now irrelevant (traffic no longer touches hcdn for apex/www); uday keeps its `no-cache` entry-document rule — unchanged.
4. AWS Activate angle: the public web surface now runs 100% on AWS (CloudFront + S3 + Route 53) alongside the product stack.

## Continued — 2026-12-08: Sandbox outage root-caused to missed DNS records (user-reported sandbox error)

**User report:** "my sandbox raised an error last time … is it due to the dns nameservers i switched from hostinger to aws??"

**Root cause: YES — the NS switch broke it.** Three infrastructure `*.prossimatech.com` hostnames lived as records in the **Hostinger zone** and were **not replicated** into Route 53 (the migration's zone enumeration covered web-facing hostnames only; these are backend/infra names). Post-flip they went **NXDOMAIN**:

| Missed record | Consumer | Correct target | Evidence |
|---|---|---|---|
| `sandbox-egress.prossimatech.com` | E2B sandboxes → egress proxy (`EGRESS_PROXY_HOST`) | NLB per-AZ EIPs `13.211.13.108`, `16.176.213.201` | `infra/aws/egress.tf:421` output doc literally says "A-record values … for sandbox-egress.prossimatech.com **at Hostinger**" |
| `assets.prossimatech.com` | front-api/front-workers (agent-uploaded file URLs) | prod CloudFront `d2vxcmds56nhpd.cloudfront.net` (dist `E2MRBS6TMXJYMD` carries the alias) | prod CF alias list |
| `connectors.prossimatech.com` | connectors/connectors-workers | prod ALB (host-header rule priority-100 → `prossima-prod-connectors` TG) | ALB listener rules |

Discovery method: swept **all 12 live task-def revisions + the front/web-session secret payloads** for every `*.prossimatech.com` reference (5 distinct hostnames), diffed against the new zone. **Lesson (process fix): a DNS-cutover sweep must enumerate hostnames from the CONSUMERS' configs (task defs, secrets, code constants), not from the old provider's dashboard.**

Egress-proxy WARN bursts (`unsupported_protocol_version` / `malformed_handshake`) checked and ruled out as cause: steady 22–57 denials/day since Nov 24 (pre-cutover scanner noise; uncorrelated with the switch — connections REACHED the proxy, so DNS was never the failure there). front-api logs: zero sandbox errors in 48h (the failure was sandbox-side DNS).

**Fix applied (Route 53 `Z089057634WD97V91SOER`):**
- `sandbox-egress` A → both NLB EIPs (TTL 300)
- `assets` A+AAAA → ALIAS prod CloudFront
- `connectors` A+AAAA → ALIAS prod ALB

**Verification:**
- Google DoH: all three resolve to correct targets ✓
- `sandbox-egress:4443`: TLS handshake OK; proxy answered malformed-protocol bytes with its deny response → path alive ✓ (real clients will handshake properly)
- `assets` via pinned CF IP: reaches S3 origin (`server: AmazonS3`, 403 on root key is expected for a file CDN; real keys serve) ✓
- `connectors` via pinned ALB IP: host-rule routing reaches the connectors app (404 app-level response on `/` = routing works) ✓
- E2B `GET /sandboxes`: `[]` (no live sandboxes; failed one already reaped) — end-to-end confirmation = user re-runs their sandbox; E2B-side negative caches expire in minutes.

**Zone is now 17 record sets.** Rollback remains symmetric: Hostinger zone still holds all three records.

## Continued — 2026-12-08 (2): Sandbox verified per-workspace after the DNS fix

Per-workspace verification via the one-off prod-task harness driving the REAL `runSandboxBashTool` path (wake → S3 remount → egress restart → exec → `api.prossimatech.com/api/healthz` through the egress proxy):

| Workspace | Name | Sandbox image | Wake | Egress restart | Exec | api healthz (via proxy) |
|---|---|---|---|---|---|---|
| `HUSJWOfOVI` | ashish | 0.8.62 | ✓ | **healthy** | `sandbox-ok-e2b.local` | **200** |
| `txF19TxDsq` | avanish.upadhyay (Avadhrail) | 0.8.62 | ✓ | **healthy** | `sandbox-ok-e2b.local` | **200** |
| `83Y0v2BA7q` | theycallmeavanish28 | **0.8.61 (old)** | ✓ | **healthy** | `sandbox-ok-e2b.local` | **200** |
| `4FO0I0L0Rg` | theycallmeavanish28 | 0.8.62 | ✓ | **healthy** | `sandbox-ok-e2b.local` | **200** |

- All 4 sandboxes with history pass the full battery on the fixed DNS; `EGRESS_PROXY_HOST=sandbox-egress.prossimatech.com` confirmed live in the front env, now resolving. The 0.8.61 sandbox (old image) wakes and passes too — its egress client remains protocol-compatible with the current proxy.
- Workspace census: 12 workspaces total; the other 8 have **no sandbox history** (never used) and share the same global infra (one E2B template + one egress host + one JWT secret), so the proof carries; first sandbox creation in any of them will ride the identical path.
- Note: the errored parent action on `gkZTkA9pnS` (`act_nWqafMPiDr`, status=errored) matches the user's pre-fix failure; the same conversation path now returns OK.
