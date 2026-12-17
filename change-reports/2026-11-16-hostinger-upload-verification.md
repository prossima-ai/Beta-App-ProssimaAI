# Hostinger upload verification — uday.prossimatech.com, /docs/, apex

**Date:** 2026-11-16 · **Branch:** ws-4/uday-docs-site (diagnostic; no source changes) · **Scope:** live-site audit, read-only
**Task (user's words):** "Check the hostinger file uploads, i think the files there are some how not correctly uploaded"
**Artifacts:** `.scratch/hostinger-check/` (sweeps + extracted tarballs for comparison). No repo code changed.

## Verdict

**The uploads are correct.** Every code, doc, and HTML file on the live site is
byte-identical to the newest build artifacts. What looked like a bad upload is
**Hostinger's image optimizer transforming every `static/` image at serve time** —
561 images total: 66 large marketing images **downscaled to exactly 1600px wide**
(and re-encoded), 495 re-encoded at original dimensions, plus WebP content
negotiation. The transform is **origin-side, not just edge cache**: a fresh
cache-key fetch (`x-hcdn-cache-status: MISS`) still returns transformed bytes.

## What was asked / what was done

Asked: verify the Hostinger uploads. Done: fingerprinted the live site against
the newest local build artifacts — `UPLOAD-ME-uday-ccc0efd-FLAT.tar.gz` (app,
Nov 15) and `UPLOAD-ME-uday-docs-1be501e381-FLAT.tar.gz` (docs, Nov 14) — with
exhaustive per-file sweeps, then root-caused every difference.

## Evidence chain

### 1. App at `uday.prossimatech.com` — correct

- `index.html` identical to ccc0efd build; `last-modified: Sun, 15 Nov 2026 20:06:03 GMT` (the upload happened).
- Core assets sha256-match (`main-Ds19kyA2.js` 4,186,236 B; `client-AmvgWtEA.css`; `main-CvUvHmec.css`).
- **Full GET+sha256 sweep of all 1,224 files in the tarball: 663 non-image files all IDENTICAL** — JS, CSS, source maps, HTML shells (`share/`, `oauth/`, `email/`), `sw.js`, `manifest.webmanifest`, sounds, `favicon.png`. Zero misses, zero diffs.

### 2. Docs at `/docs/` — correct, newest build

- `/docs/index.html` identical to the 1be501e381 build ("Uday Documentation · Uday Docs").
- **All 168 files byte-identical** (252 tarball entries minus dirs and `.htaccess`).
- Docs `.htaccess` live and working: `/docs/support.md` → 200 `text/plain` (ForceType), `/docs/learn` → 301 → `/docs/learn/` (slash rule), `/docs/bogus-path` → 301 → slash → **404** (no SPA-fallback masking inside the subtree). `search-index.json`, `llms.txt`, `uday-docs.js/css` all hash-match.
- Internal links are root-absolute `/docs/...` — consistent with the `/docs` mount.
- Root-level docs paths (`/support.md`, `/learn/`, `/uday-docs.js` outside `/docs/`) serve the app shell via SPA fallback — **expected**: the docs tarball is mounted at `public_html/docs/`, not root (no root pollution from the flat extract; verified by the `-f` rule serving app index for those paths).

### 3. Apex at `prossimatech.com` — correct per current design

- Apex serves 200 with the marketing site (Next.js build, `/_next/` assets) from `public_html/site/` — this is the **host-split design** in the current app `.htaccess` (newer than the Sep-20 apex→uday 301 canonicalization recorded in AGENTS.md; that record is superseded).
- All 11 `/_next` + css refs from the apex index reachable (200).

### 4. The 561 image differences — Hostinger image optimizer, not a bad upload

Distribution: **all 561 flagged files are `static/` images** (341 png, 217 jpg, 3 jpeg) — nothing else differs.

| Probe | Result |
|---|---|
| Stale check (live vs Nov-14 and Nov-15 builds) | matches **neither** — not an old build left behind |
| `static/AppIcon.png` | re-encoded 15,160 → 15,100 B, **pixel-identical** (PSNR ∞) |
| `static/droidavatar/Droid_Black_1.jpg` | re-encoded, PSNR **44.8 dB** (visually near-identical) |
| `static/Skills_Banner.jpg` | **downscaled 3736×1303 → 1600×558**, 95,570 → 37,614 B |
| `Accept: image/webp` request | served `image/webp` 8,246 B — CDN content-negotiates |
| Fresh cache key (`?freshprobe=…`, `x-hcdn-cache-status: MISS`) | **still transformed** → origin-side, not purgeable edge cache |

Dimension sweep across all 561: **66 resized** (every wide image capped at
exactly 1600px — `static/landing/**`, banners) and **495 re-encoded only**
(avatars, icons — original dimensions kept). The uniform 1600px cap is the
fingerprint of the Hostinger/LiteSpeed image-optimization feature.

## Architecture impact — where the transform sits

```mermaid
flowchart LR
  b[Browser] -->|no Accept-webp| e[hcdn edge cache]
  b -->|"Accept: image/webp"| e
  e -->|HIT| b
  e -->|MISS /docs/*.md text/plain| o[LiteSpeed origin<br/>public_html/]
  o --> ht1[root .htaccess<br/>host-split: uday→SPA, apex→site/]
  o --> ht2[docs/.htaccess<br/>owns /docs subtree]
  o -->|images pass through<br/>IMAGE OPTIMIZER| sw[static/* rewritten:<br/>re-encode + ≥1600w downscale + WebP]
  sw --> e
```

Consumers affected: the SPA's landing/marketing pages (retina softness on the
66 downscaled images), agent-picker avatars (negligible — re-encode only). No
effect on JS/CSS/HTML — the optimizer only touches images.

## Pros and cons of the current state

**Pros:** ~60% smaller image payloads on the heaviest marketing images; automatic
WebP for capable clients; app/docs/apex all verified serving the newest builds.

**Cons:** the 1600px cap is a silent quality ceiling — `Skills_Banner` at 2.3×
reduction and `landing/about/*.png` (5388→1600) will look soft on high-DPI
screens; build artifacts and live bytes permanently diverge, so byte-parity
checks (like this one) will always flag 561 files; if any image is ever
referenced with integrity-hash expectations, they'd break.

## Risks & follow-ups (operator decision)

1. **Decide: keep or disable the optimizer.** Keep = faster pages, slight retina
   softness. Disable (hPanel → website speed/optimizer or CDN image-optimization
   setting, then purge cache) = full-res images served.
2. **After disabling, verify disk state:** if hPanel File Manager shows e.g.
   `static/landing/about/1.png` at its original multi-MB size, origin files are
   intact and disabling restores originals. If it shows ~42 KB/1600px, the
   optimizer rewrote files on disk → re-extract `static/` from
   `UPLOAD-ME-uday-ccc0efd-FLAT.tar.gz` (DELETE-then-upload per the known
   .htaccess-409-class overwrite gotchas).
3. **Re-verify:** `curl -s https://uday.prossimatech.com/static/AppIcon.png | sha256sum`
   should read `9c539f9898d7…` once originals serve.
4. AGENTS.md's Sep-20 "apex 301→uday" note is stale — current design is the
   host-split (`site/` folder). Worth a line in the next AGENTS.md update.

## Verification (commands and actual numbers)

- App sweep: `sweeps/app_sweep2.sh` — `total=1224 flagged=561`, all 561 under `static/`, all images; 663 non-image all byte-identical.
- Docs sweep: `sweeps/docs_sweep.sh` — `OK=168 DIFFER=0 MISS=0`.
- Apex refs: `checked=11 bad=0`.
- Dimension audit (PIL): `dims-changed=66 dims-same=495 errors=0`.
- WebP probe: `image/webp 8246B` vs png `15100B`; MISS-probe still transformed (`15100B`, dims `1600x872` for about/1.png).
- HEAD-based length comparison is useless on hcdn (no `content-length` on HEAD) — first sweep's 1,118 "mismatches" were that artifact, resolved by GET+hash.

## Gotchas (new)

- hcdn HEAD responses carry **no Content-Length** — size audits must GET.
- hcdn cache keys ignore/normalize query strings only partially: unique query → `MISS` → **a clean probe for origin-side vs edge-only transformations**.
- The uniform **1600px width cap** across all resized images identifies the Hostinger image optimizer without any panel access.
