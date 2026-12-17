# Change report — WSL2 disk cleanup: 18 worktree removals, branch backup push, cache purge

**Task (user's words):** "is it safe to delete files under wsl2, is it safe for the project data, database or anything that can affect company/organization data" → safety audit, then the operator-supplied 5-step plan executed after explicit go ("push it, create a pr" + "You execute now").
**Date:** 2026-10-25 · **Repo state:** no commits made by this task; branch at session start `ws-4/docs-ireps-scout-email` (a concurrent session later switched the checkout to `ws-4/selfhosted-ci` — not this task's doing).
**Fixed point:** n/a — no git-tracked file changed. Changes are filesystem-level (untracked additions + directory deletions) and remote-ref-level (origin branch creation).
**Files/dirs touched:** `+39 files` (259 MB) added under `.scratch/pre-cleanup-rescue/`; `18` worktree directories deleted (~79 GB); `4` cache dirs deleted (~9 GB); `12` new remote branches on origin; PRs #329, #330 created; 0 tracked repo files modified.

## What was asked / what was done

**Asked:** confirm that deleting the `dust-*` folders under WSL2 cannot damage project data, the database, or company data; then execute the operator's reviewed plan (rescue → push safety net → delete 18 worktrees + caches → trim/compact).

**Done:** live audit first (worktree classification, per-worktree push/dirty state, secret locations, DB/Docker paths) proving production lives entirely in AWS (RDS/S3/ECS/remote TF state) and the local Postgres cluster + Docker live under `/var/lib`, outside the deletion path. Then: all unique untracked work rescued into the main repo, all 34 local-only commits pushed to origin (zero local-only commits remain), two PRs opened (one docs, one draft for the unmerged rebrand), 18 worktrees removed via `git worktree remove`, four cache directories purged, `fstrim` executed. **88 GB freed inside WSL (200 GB → 112 GB used); 882.3 GiB trimmed.** Windows-side compaction (`wsl --shutdown` + `--set-sparse`/Optimize-VHD, stale `swap.vhdx`, optional `powercfg /h off`) remains operator-side — needs elevated PowerShell, unreachable from inside WSL.

## Walkthrough

### 1. Rescue — `.scratch/pre-cleanup-rescue/` (new, untracked, 259 MB)

Every item the operator's audit listed, copied `cp -a` from the live worktrees before any deletion:

| Rescue path | Source | What it is |
|---|---|---|
| `e6/e6-qdrant-pin.patch` (38 patch-lines) | dust-e6 `git diff infra/aws/qdrant.tf` | **regenerated live**, not copied from a saved file — the only copy of the uncommitted qdrant AMI-pin change |
| `e6/e6_battery_c.ts` | dust-e6 `front/scripts/` | E6 battery harness (next phase's prep) |
| `e6/e6-egress/` (5 issue files) | dust-e6 `.scratch/` | E6 egress ticket drafts incl. `04-live-deploy-battery.md` |
| `e5/e5_podstate_battery.ts` | dust-e5 `front/scripts/` | E5 podstate battery harness (was untracked anywhere else) |
| `e4/e4_sandbox_mount_battery.ts` | dust-e4 `front/scripts/` | E4 mount battery harness |
| `e2/pr280-review/` | dust-e2 `.scratch/` | PR #280 review round-2 findings/solution |
| `d2/PHASE2_PLAN.md` | dust-d2 `.scratch/uday-rebrand/` | uday phase-2 rebrand plan |
| `d2/{spa,uday}-hostinger-deploy.tar.gz` | dust-d2 repo root | deploy tarballs (rebuildable; copied anyway per plan) |
| `uday/spa-app-prod-…-uday-hostname.tar.gz` + `uday/uday-hostname/` | dust-uday `.scratch/` | the deployed-SPA artifact + legal pages |
| `browserless/browserless-browse/` | dust-browserless `.scratch/` | browse-provider spec/issues |

**Code:** plain `cp -a` copies + one `git diff > file` capture; **Logic:** everything git cannot recover (untracked files die with `worktree remove --force`) lands inside the one repo we never delete; **Technical:** 259 MB added to a repo whose `.scratch` already holds 1.5 GB — cost is disk only; rescue happened strictly before the first removal.

### 2. Push safety net — `git push origin --all`

Pre-push: **34 local-only commits** (`git log --branches --not --remotes`), including `ee01cafe` (uday phase-2 deep rebrand — verified **not** contained in `origin/main`: 1 commit ahead, 4077-file diff) and the pre-squash originals of the cost-wave PRs. Post-push: **0**. New remote branches included `ws-4/cost-wave{,2,3}{,-docs}`, `ws-4/docs-ireps-scout-email`, `ws-4/uday-deep-rebrand`, `ws-4/qdrant-ami-pin`, `ws-4/web-session-ci-fix`, `ws-4/pod-task-deadlines`, plus older ws-1/2/3 heads. One **benign rejection**: local `main` is behind `origin/main` (stale checkout, formerly at dust-d2) — non-fast-forward refused, origin stays authoritative, deliberately left alone.

**PRs created (no merges — operator instruction):** [#329](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/329) `ws-4/docs-ireps-scout-email` → main (AGENTS.md +240 lines, 2 commits, docs-only); [#330](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/330) **draft** `ws-4/uday-deep-rebrand` → main (review the commit, not the base-drift cumulative diff).

### 3. Worktree removals — 18 directories, ~79 GB

Order per plan. First batch, plain (no `--force`): `cost, ci-speed, datadog, dbm, ext, filecreate, llm, schedgen, sheets-fix, ws-captcha, wsswitch` — all eleven succeeded plain, which is git itself re-certifying zero uncommitted/untracked content. Second batch, `--force` (untracked files already rescued): `browserless, uday, e2, e4, e5, e6`, then `d2` last (held the `main` checkout; the branch survives in the shared refs — verified `main → 82c2ac0d` after removal). `git worktree prune` ran; final `git worktree list` = `/home/dust/dust` only; `ls dust-*` = none; 172 local branches intact.

**Code:** `git worktree remove [--force]` deletes the working dir + `.git/worktrees/<name>` admin metadata; **Logic:** branches/objects were never in the worktrees — they live in `/home/dust/dust/.git`, untouched; **Technical:** ~4 GB of duplicated `node_modules` per worktree was the bulk; removing d2 leaves `main` checked out nowhere (a concurrent session's `ws-4/selfhosted-ci` checkout occupies the main dir — coexists fine).

### 4. Cache purge + trim

`rm -rf ~/.npm ~/.cargo ~/.rustup ~/.vscode-server` (~9.3 GB). `~/.cargo`+`~/.rustup` deletion breaks `cargo` until rustup is reinstalled (operator-accepted, noted in their plan). `fstrim -v /` via passwordless sudo: **882.3 GiB trimmed** — freed ext4 blocks are punched out of the VHDX so Windows compaction can reclaim them.

## Architecture impact

```mermaid
flowchart LR
  subgraph before["Before: 1 repo + 18 worktrees (~199 GB vhdx)"]
    M1["/home/dust/dust\n(full clone, secrets, .scratch)"] --- W1["dust-d2 … dust-wsswitch\n(18 × working dir + node_modules)"]
  end
  subgraph after["After: 1 repo (~112 GB used)"]
    M2["/home/dust/dust\n+ .scratch/pre-cleanup-rescue/"] --- G["GitHub origin\n34 commits, 12 branches, PRs #329 #330"]
  end
  before ==>|"rescue → push → remove → trim"| after
```

Production coupling: **none.** AWS RDS/S3/ECS/TF-state are the system of record; deploys flow from GitHub, which now holds every commit that previously existed only on this machine. Local dev surface shrinks to one checkout; the only local-only assets remaining are the untracked `.env*` secrets and `.scratch` evidence inside `/home/dust/dust` (explicitly untouched).

## Pros and cons

**Pros:** 88 GB freed inside WSL; single-copy risk eliminated (0 local-only commits); E6 prep + battery harnesses preserved in-repo; `main` never modified; git's own dirty-check double-confirmed the eleven "clean" worktrees.
**Cons:** `main` now checked out nowhere (must `git checkout main` somewhere before next main-based work); re-created remote branches add clutter to origin (private repo, cosmetic); cargo broken until rustup reinstall; `~/.vscode-server` removal forces a reinstall on next VS Code connect; disk inside the VHDX is freed but Windows space returns only after the operator's compaction step.

## Risks & follow-ups

- **Windows-side steps pending (operator):** `wsl --shutdown` → `wsl --manage Ubuntu --set-sparse true` (or Optimize-VHD/diskpart compact), delete stale `AppData\Local\Temp` `swap.vhdx` (420 MB), optional `powercfg /h off` (6.2 GB). Without compaction, C: stays full despite the freed 88 GB.
- **Concurrent session active** in `/home/dust/dust` on `ws-4/selfhosted-ci` (branch switched mid-task; one transient `rev-parse` race observed). Its untracked files were never touched, but coordinate before any future main-checkout games.
- **PR #330 (draft)** carries the unreviewed 4077-file rebrand — do not merge without full review; the phase-2 plan doc now lives only in `.scratch/pre-cleanup-rescue/d2/`.
- **qdrant AMI pin** exists only as a patch in the rescue dir — re-apply to a fresh branch before the next infra apply that touches qdrant.

## Verification

| Check | Result |
|---|---|
| `git log --branches --not --remotes` | 34 commits before push → **0 after** |
| `git worktree list` | 19 entries before → **1** (`/home/dust/dust`) after |
| `ls -d /home/dust/dust-*` | **none** |
| branch sanity | `main→82c2ac0d`, `docs-ireps-scout-email→27e5a247`, `uday-deep-rebrand→ee01cafe` all OK; no lock files; 172 branches |
| rescue | 39 files / 259 MB under `.scratch/pre-cleanup-rescue/`; patch = 38 lines |
| `df -h /` | 200G used / 756G free → **112G used / 844G free** (88 GB freed) |
| `fstrim -v /` | **882.3 GiB trimmed** |
| PRs | #329 and #330 created (gh output URLs above) |
| Not run | Windows-side compaction, `swap.vhdx` deletion, hiberfil off — outside WSL reach |

## Continued — 2026-10-25 (C: still full)

**Symptom:** after the cleanup, C: remained full. **Diagnosis (expected, not a failure):** the in-WSL deletions freed space *inside* the VM only — `ext4.vhdx` measured at **204 GB (219,336,933,376 bytes)** while WSL's internal usage is 117 GB; a vhdx never shrinks on NTFS until compacted while WSL is stopped. No stale `swap.vhdx` in Temp (already gone). Interop facts pinned via full-path calls: WSL **2.6.2.0**, single distro **Ubuntu**, vhdx at `C:\Users\7CIN\AppData\Local\wsl\{18420b1c-1fa4-4732-9ac0-dca5d9988182}\ext4.vhdx`, Desktop = `C:\Users\7CIN\Desktop` (no OneDrive redirect). Note: bare `wsl.exe` on PATH produced no output from this shell — full `/mnt/c/Windows/System32/` paths were required.

**Change:** one new file outside the repo — `C:\Users\7CIN\Desktop\reclaim-wsl-disk.bat` (ASCII, CRLF). **Code:** self-elevates via `net session` check + `Start-Process -Verb RunAs`; then `wsl --shutdown` + 15 s settle; diskpart `select vdisk → attach readonly → compact vdisk → detach`; then `wsl --manage Ubuntu --set-sparse true` (WSL 2.6 supports it) so future deletes auto-reclaim; guarded `swap.vhdx` cleanup; prints resulting vhdx size and C: free space. Compact runs **before** set-sparse deliberately — diskpart errors on already-sparse vhdxs. **Logic:** the 882 GiB fstrim'd ranges are what compact releases; expected vhdx ≈ 204 → ~120–125 GB (~80 GB back to C:). **Technical:** running it terminates every WSL session including agent sessions (all repo work is committed/pushed; the concurrent `ws-4/selfhosted-ci` session's in-memory state would be lost — save first); the optional `powercfg /h off` for the 6.2 GB hiberfil is mentioned in-script, not executed.

**Verification:** script type-checked by `file` (DOS batch, CRLF) after `sed` CRLF conversion; all embedded paths taken from live probes above. The script itself was **not executed** — it requires Windows elevation and WSL shutdown, i.e. it must be run by the operator; outcome is reported by the script's own final two prints.
