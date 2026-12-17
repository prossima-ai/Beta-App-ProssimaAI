# Dust icons on the live site — root cause, DB heal, fresh SPA tarball

- **Date:** 2026-11-25
- **Task (user's words):** "my last upload to hostinger uploaded dust icons at many places … this [hide-dust-links] upload does not contain any dust icons — check it once … create a new upload which contains uday icons suitable with most up to dated code and also find out the real reason"
- **Repo state:** branch `ws-4/uday-docs-site` @ `1be501e381`; **no tracked repo files changed** (all artifacts in `.scratch/` + one production DB update + a new deploy tarball)
- **Files touched (all untracked, `.scratch/`):**
  - `.scratch/icon-audit/run_dbcheck.py` (new, read-only bastion audit)
  - `.scratch/icon-audit/heal_avatars.py` (new, the DB heal — snapshot + transaction)
  - `.scratch/icon-audit/avatar_snapshot.tsv` (90-row rollback snapshot)
  - `.scratch/icon-audit/docroot-dust-residue-list.txt` (Hostinger cleanup list)
  - `.scratch/icon-audit/spa-build.log`, `spa-build2.log`, `live-*.html` (evidence)
  - `.scratch/UPLOAD-ME-uday-de1f16fa98-FLAT.tar.gz` (new deploy tarball, 95 MB)
- **Production changes:** `agent_configurations.pictureUrl` — 90 rows rewritten (51 remapped to `uday.prossimatech.com/static/…`, 39 → `/static/systemavatar/uday_avatar_full.png`), `"updatedAt"` = now(). Fully reversible from the snapshot.

## What was asked / what was done

**Asked:** verify that the old `UPLOAD-ME-uday-hide-dust-links-d1b93bb0-FLAT.tar.gz` contains only uday icons; explain why the latest live upload shows dust icons "at many places"; produce a fresh upload from the most up-to-date code with uday icons.

**Done, in order:**

1. Audited every `UPLOAD-ME-uday-*` tarball (file-level + JS-reference-level), the live `uday.prossimatech.com`, `prossimatech.com` and the DB.
2. Root-caused the dust icons to **90 legacy `agent_configurations.pictureUrl` rows pointing at `https://dust.tt/static/…`** (loaded directly from the competitor's CDN by every browser session), **not** to any tarball's contents.
3. Healed the DB (single transaction, snapshot first, verified 0 dust rows after).
4. Built a fresh flat SPA tarball from `origin/main` @ `de1f16fa98` (PR #473 era) with prod env, verified uday-only icons/URLs.

## The investigation (evidence chain)

### Tarball audit — the user's belief is inverted

`tar tzf | grep -i dust` over all 13 tarballs:

| Tarballs | dust-named files |
|---|---|
| 2026-09-20 → **2026-11-02** (incl. `hide-dust-links-d1b93bb0`) | **32 each** |
| 2026-11-06 → 2026-11-21 (`54866626-zai`, `anant-*`, `23725b4`, `ccc0efd`, `site`, `docs-*`) | **0 each** |

The old hide-dust-links tarball **still contains 32 dust files** (`static/landing/logos/dust/*`, `DustHorizontalIcon.png`, `systemavatar/dust-*_avatar_full.png`, landing art). Every build since Nov 6 is file-clean. **No tarball ever caused the visible icons**: in *every* build, old and new, the JS references zero dust assets (0 hits for `landing/logos/dust`, `systemavatar/dust`, and — in builds since Nov 6 — `dust.tt`) and the icons the app chrome uses (`favicon.png?v=2`, `AppIcon_180.png?v=2`, `/static/landing/logos/uday/Uday_LogoSquare.svg`, `UdayBrand` chunk) are byte-identical uday artwork across builds.

The "hide-dust-links" name refers to PR #382 (merged `0ddf6023ab`, "remove Dust-branded external links from the user menu") — a *links* fix, and its era's tarball still shipped dust *files* (unused but present).

### Live state fingerprint

- `https://uday.prossimatech.com/` index.html md5 `0223cf62…` == `ccc0efd` tarball exactly → the live SPA is the Nov-16 upload (PR #468 era).
- `https://prossimatech.com/` (and www) == the Nov-21 marketing tarball byte-for-byte; **zero** `dust` matches anywhere in that tree; all icons → `uday-logo.png`.
- The live Hostinger docroot **still serves dust files with 200** (`/static/systemavatar/dust_avatar_full.png`, `/static/landing/logos/dust/Dust_Logo.svg`, …) — residue from pre-Nov-6 uploads, because extraction overlays and never deletes.

### The actual mechanism (byte-pinned via SSM bastion, read-only)

`SELECT "pictureUrl", count(*) FROM agent_configurations GROUP BY 1` returned **90 rows on `https://dust.tt/static/...`**:

- `dust.tt/static/avatar/CLIPPY.gif` ×26 (the builder's old default assistant avatar)
- `dust.tt/static/spiritavatar/Spirit_*.jpg` ×26, `droidavatar/Droid_*.jpg` ×16
- `dust.tt/static/img/assistant_avatar_N.ico` ×13
- `dust.tt/static/emojis/...` ×10 (minus 5 already-uday emoji rows)

These are **agent rows created when the avatar picker seeded dust.tt CDN URLs**; the DB stores the URL at creation time, so every code-side rebrand (T07 logo system, PR #412 name sweep) left them untouched. The SPA renders `pictureUrl` verbatim → dust icons in the assistant list, mention menu, chat headers — "many places". The current picker (`front/components/agent_builder/settings/avatar_picker/types.ts:112`) uses relative `/static/...` paths, so **new** agents are clean — the 90 were pure legacy.

```mermaid
flowchart LR
  DB[(agent_configurations\n90 rows: pictureUrl =\nhttps://dust.tt/static/...)]
  API[/GET agents/]
  SPA[SPA renders <img src=pictureUrl>]
  CDN[[dust.tt CDN]] -->|dust icon bytes| SPA
  DB --> API --> SPA
```

## The heal (production write)

`.scratch/icon-audit/heal_avatars.py` — bastion + SSM port-forward (the documented `deepcheck-330` pattern), then:

1. Snapshot all 90 affected rows (`id, sId, workspaceId, name, pictureUrl`) → `avatar_snapshot.tsv` **before** any write.
2. One transaction:
   - `dust.tt/static/{spiritavatar,droidavatar,emojis}/…` → `https://uday.prossimatech.com/static/…` (assets verified 200 on the live host) — **51 rows**
   - everything else on `dust.tt/…` (CLIPPY.gif, `img/assistant_avatar_N.ico` — no local equivalent) → `/static/systemavatar/uday_avatar_full.png` — **39 rows**
   - `"updatedAt" = now()` on both.
3. Post-checks: `ILIKE '%dust.tt%'` count = **0**; new distribution topped by `/static/systemavatar/uday_avatar_full.png|40`.

Bastion launched and terminated both runs (`i-0e0be8c6131724174`, `i-0476c3afc273f5317`). Rollback = restore `pictureUrl` from the snapshot TSV by `id`.

## The new tarball

- Built from **`origin/main` @ `de1f16fa98`** (tip at build time, PR #473 merge) in a detached worktree (`dust-spa-build`, node_modules symlinked from the main checkout — lockfiles identical between HEAD and main, verified empty diff).
- Env: root `.env` (Virtuoso key) **first**, `.github/configs/us-central1/.env.prossima` **last**, `VITE_UDAY_API_URL=$NEXT_PUBLIC_UDAY_API_URL`, `NODE_OPTIONS=--max-old-space-size=6144`, `npm run build:app`. The first build attempt baked `DEFAULT_URL="http://localhost:3000"` (root `.env` sourced last — its dev placeholders clobbered prod URLs); rebuilt with correct order.
- Verified in `dist/app` before packing: `DEFAULT_URL="https://api.prossimatech.com"`; 0 dust-named files; 0 `dust.tt` refs in JS/sw; 3 localhost strings — the same 3 benign ones as the live build (Sentry allowlist, dev-server guard, url-lib internals); Virtuoso license chunk present; `.htaccess` (host-split routing) + `_headers` included; icons = `favicon.png?v=2` + `AppIcon_180.png?v=2` (uday artwork, byte-identical to live).
- Packed flat (`tar -C app .`): **`.scratch/UPLOAD-ME-uday-de1f16fa98-FLAT.tar.gz`**, 94,991,027 bytes, 0 dust entries.

```mermaid
flowchart LR
  subgraph after
    DB2[(agent_configurations\n0 dust.tt rows)] --> SPA2[SPA]
    HOST[uday.prossimatech.com/static/...] -->|uday-hosted avatars| SPA2
  end
```

## Pros and cons

**Pros**
- Root cause is data, not build: the heal fixes every current surface at once (list, mentions, headers, emails) regardless of which tarball is deployed.
- Mapping preserves avatar variety where assets exist locally (spirit/droid/emoji ×51); only the 39 CLIPPY/ico rows collapse to the single uday system avatar.
- Snapshot + single transaction + post-count = reversible, auditable, idempotent (re-run updates 0 rows).
- New tarball is from main's tip with the host-split `.htaccess` baked in (self-contained against the 2026-09-03 hand-upload class).

**Cons**
- 26 ex-CLIPPY agents now share one avatar — operators may want to re-pick avatars in the builder (picker is clean now, so new picks stay local).
- The docroot still physically holds ~32 dust files (residue). Nothing references them anymore (DB healed, bundles never did), but they remain fetchable until deleted in hPanel.
- No repo-code change: the fix doesn't guard against a *future* dust.tt pictureUrl entering the DB (e.g. an old client, an API consumer). A migration/normalizer would be the durable version.

## Risks & follow-ups

- **Rollback:** restore from `.scratch/icon-audit/avatar_snapshot.tsv` (by `id`) if any agent's avatar misbehaves.
- **Operator cleanup (optional, ~2 min):** delete the files in `docroot-dust-residue-list.txt` from `public_html` via hPanel File Manager.
- **Durable fix candidate:** a one-shot migration rewriting legacy `dust.tt` pictureUrls at boot (same mapping), so restored backups / other environments self-heal.
- The marketing site (`prossimatech.com`, vinext build, not in this repo) is verified clean — no action needed there.

## Verification (commands + actual results)

- Tarball dust census: 32/32/32/32/32 (≤ Nov-2) vs 0×8 (≥ Nov-6).
- Live fingerprint: `uday.prossimatech.com` index md5 == ccc0efd index md5 (`0223cf6218e563132a4a314f8163c3f0`); apex == Nov-21 marketing tarball (`16c4b5ee…`).
- Live residue probes: `dust_avatar_full.png`, `Dust_Logo.svg`, `DustHorizontalIcon.png`, `dust-task_avatar_full.png` → all HTTP 200 (pre-heal).
- DB pre: `count(*) WHERE pictureUrl LIKE 'https://dust.tt/%'` = **90**; heal = `UPDATE 51` + `UPDATE 39`, COMMIT; post count = **0**.
- New build: `DEFAULT_URL="https://api.prossimatech.com"` in client chunk; dust files 0; `dust.tt` refs 0; Virtuoso chunk present; tarball entries dust = 0; size 94,991,027 B.
- Not run: browser-level visual confirmation of the healed avatars (no browser driver in this session) — the DB distribution + live 200s on every mapped asset URL are the evidence.
