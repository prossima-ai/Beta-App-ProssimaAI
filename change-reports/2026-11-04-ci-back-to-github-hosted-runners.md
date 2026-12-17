# Change report — CI back on GitHub-hosted runners; wsl2 runner stood down

| | |
|---|---|
| **Task** | "right now we are using local runner wsl2, make it off for now and run all the ci checks on github billing and finish them as soon as possible" |
| **Date** | 2026-11-04 |
| **Repo / branch** | prossima-ai/Beta-App-ProssimaAI |
| **Range (main)** | 451d0e35 → a9628cc5, merged as **6865efed** (PR #384, force-pushed over the branch's old direction) |
| **Range (PR #401)** | d7165399 → 488081e2 on `ws-4/open-files-in-side-panel` |
| **Range (PR #402)** | fdfc5fad → 85d64237 on `ws-4/zai-byok` |
| **Files touched** | 11 × `.github/workflows/*` in each of the three commits — **byte-identical resulting content** |
| **Diff** | 11 files changed, +49 / −52 (each commit) |
| **Out-of-git operations** | runner service stopped+disabled; 3 stale runs cancelled; PR #384 retitled/re-bodied via PATCH API |

## What was asked / what was done

**Asked**: stop using the local WSL2 self-hosted runner for CI, put every check on
GitHub-hosted (billed) runners, and drive all pending checks to completion fast.

**Done**:

1. Discovered main had drifted past this session's branch: #383 had already
   reverted #380's split routing to static `[self-hosted, wsl2]` on all 11 suite
   workflows, and stale main-push runs were queued on the single runner. The
   branch `ws-4/gates-on-wsl2` (PR #384, whose original commits moved gates ONTO
   wsl2 — never merged) was reset onto origin/main and repurposed to carry the
   opposite change: all 15 `runs-on` lines flipped to `ubuntu-latest`.
2. PR #384 retitled ("ci: all suite lanes back on GitHub-hosted runners — wsl2
   runner stood down"), checks ran hosted, all green, **merged as 6865efed**.
3. The 3 stale wsl2-queued main-push runs for 451d0e35 cancelled (superseded by
   the merge's fresh hosted runs).
4. Runner `wsl2-dust-1`: `sudo systemctl disable --now
   actions.runner.prossima-ai-Beta-App-ProssimaAI.wsl2-dust-1.service` —
   service inactive + disabled (won't start on boot); GitHub reports the runner
   **offline**.
5. The two active feature PRs (#401 open-files, #402 zai-byok) were based on
   pre-#383 main with the *split-routing expression* still routing PR checks to
   the now-dead runner. The same flip was applied in their worktrees (variant
   handling the expression form), pushed; both PRs **all green** on hosted.
6. Main's post-merge full backstop suite ran hosted, in parallel.

## Walkthrough

The 11 files split into three shapes; every hunk is one of the two forms below.

### Form A — the runs-on flip (15 hunks across all 11 files)

Every suite workflow's job-level runner line:

```diff
-    # $0 CI (#229 follow-up): WSL2 self-hosted runner (label `wsl2`) — zero
-    # billed minutes. One runner serializes the shards; queues while the box
-    # is offline.
-    runs-on: [self-hosted, wsl2]
+    # Hosted again (operator call 2026-11-04): the wsl2 runner is stood
+    # down for now — billed minutes, but nothing queues behind one box.
+    runs-on: ubuntu-latest
```

(on PR #401/#402 the replaced line was the #380 split-routing expression
`runs-on: ${{ github.event_name == 'push' && 'ubuntu-latest' || fromJSON('["self-hosted", "wsl2"]') }}`;
the replacement is identical, so all three branches converge byte-identical)

Per-file hunk counts: connectors ×2 (tests + tsgo), core ×1, front-api ×2
(8-shard matrix + tsgo), front ×2 (3-shard matrix + tsgo), marketing ×1,
cli ×1, extension ×1, spa ×1, sparkle ×1, web-session ×1, viz ×2 (build + test).

- **Code:** the job's runner selection becomes static `ubuntu-latest`; the
  preceding wsl2-rationale comment block is replaced by the hosted note. In the
  two PR branches the ternary expression collapses to the same literal.
- **Logic:** restores the pre-#328/#332-migration hosted execution for every
  suite lane; the runner choice is no longer event-dependent anywhere, so no
  event class (PR / push / dispatch) can land on the stood-down runner.
- **Technical:** shards run in parallel on ephemeral VMs (observed: front's 3
  shards + tsgo simultaneously on `GitHub Actions 1000007xxx` vs one-at-a-time
  on the box); jobs no longer queue when the laptop sleeps; minutes are billed
  again (the accepted trade). `services:` containers (postgres/redis) are
  fully supported on hosted runners — these lanes ran hosted for years.

### Form B — concurrency comment rewording (build-spa.yaml, build-extension.yml)

```diff
-# A newer push to the same branch supersedes the in-flight run — the
-# serial self-hosted runner must not grind through stale pushes a newer
-# commit already replaced (push-heavy stacked-PR sessions queue 15-20 min
+# A newer push to the same branch supersedes the in-flight run — no point
+# paying runner time (billed, since 2026-11-04) for stale pushes a newer
+# commit already replaced (push-heavy stacked-PR sessions queue 15-20 min
 # tsgo jobs; without this, pushes 25 min apart stack duplicate runs —
 # observed on razorpay/3-purchase-rail, 2026-10-27).
```

- **Code:** comment-only; `concurrency.cancel-in-progress: true` unchanged.
- **Logic:** the behavior stays correct (arguably more so — cancelling
  superseded runs now saves *billed* minutes); only the justification is
  re-anchored from "serial runner" to "billed time".
- **Technical:** zero runtime delta.

### Deliberately untouched (reviewed, kept)

- **`cleanup-ci-containers` steps** (front/front-api/connectors) — added for
  the shared box (leaked containers held 5433/5434); on ephemeral hosted VMs
  they are harmless hygiene, kept to minimize churn.
- **25/45-min `timeout-minutes` circuit breakers** — caps sized for the slow
  box; loose but harmless on hosted (~2-min observed lanes).
- **core's "Free runner disk" step** — self-gates on
  `if: runner.environment == 'github-hosted'`; on hosted it now simply always
  runs, exactly as designed.
- **core's `CXXFLAGS: "-include cstdint"`** — sentencepiece/GCC≥13 guard;
  additive no-op on hosted's older GCC.
- **`selfhosted-runner-probe.yml`** — still `runs-on: [self-hosted, wsl2]`
  **by design**: it is the runner's own dispatch-only health probe. With the
  runner off, a dispatched probe queues forever — that queue *is* the
  off-signal.

## Architecture impact

```mermaid
flowchart LR
  subgraph before["Before (main post-#383 / PR branches on #380 split)"]
    direction LR
    ev1[PR / push / dispatch] -->|suite lanes| w[ wsl2-dust-1<br/>ONE box, serialized,<br/>queues when laptop sleeps ]
    ev1 -->|gates + build-aws + deploy| h1[ubuntu-latest]
    prbranches[PR #401 / #402 branches] -->|split expression: PR events| w
    prbranches -->|push events| h1
  end
```

```mermaid
flowchart LR
  subgraph after["After (main 6865efed + both PR branches)"]
    direction LR
    ev2[PR / push / dispatch] -->|ALL lanes incl. gates| h2[GitHub-hosted<br/>ubuntu-latest<br/>parallel, billed]
    probe[selfhosted-runner-probe<br/>dispatch-only] -->|by design| off[wsl2-dust-1 OFFLINE<br/>service disabled]
  end
```

- **Execution layer only** — no application code, no TF, no deploy surface.
- Consumers shifted: every `pull_request`, `push`, and `workflow_dispatch`
  event on main and the two updated PR branches now bills minutes; nothing
  executes on the operator's machine.
- PR-merge order is unconstrained: the three copies are byte-identical, so
  #401/#402 merge into main without workflow conflicts.
- Runner lifecycle: stopped + disabled (won't survive reboot); re-enable =
  `sudo systemctl enable --now actions.runner.prossima-ai-Beta-App-ProssimaAI.wsl2-dust-1.service`
  and flip the 15 lines back.

## Pros and cons

**Pros**
- All checks complete regardless of laptop power/network state; observed
  hosted tsgo lanes ~2 min vs 15-21 min serialized on the box (Form A).
- Shards parallel again — wall-clock for full front-api suite drops from
  ~2 h (8 shards serialized) to a single-shard duration (Form A).
- One routing rule everywhere; the three-way #380/#383/branch divergence that
  caused this session's confusion is collapsed (Form A on all copies).
- The dead-runner hang class (PR checks queueing forever on an offline
  runner) is eliminated on every active branch.

**Cons**
- Billing returns: ~26 billed min per full main-push matrix + ~5 per tsgo-only
  push + PR gates — the cost program's "$0 steady state" is suspended "for
  now" by explicit operator call (Form A).
- Stale-but-open PR branches not updated this session (#330 draft, #331 docs,
  #220) still route to wsl2 — a future push to those branches queues forever
  until they merge/rebase main (gap, accepted).
- The probe workflow can never answer while the runner is off — intentional,
  but a future dispatcher must know the queue-as-signal semantics (kept).
- `cleanup-ci-containers` steps and box-sized timeouts now run where they
  aren't needed — a few wasted seconds per job (kept).

## Risks & follow-ups

- **Runner stays registered-but-offline** in GitHub settings — jobs routed to
  `wsl2` by any missed path wait indefinitely with no error. If the off-state
  becomes permanent, remove the runner registration in repo settings; if
  temporary, leave as-is (this session chose leave-as-is).
- **`selfhosted-runner-probe.yml`** manual dispatch during the off period
  queues forever (cancel it if tripped accidentally).
- **PRs #330/#331/#220**: before any further push to those branches, merge
  main in (or apply the same flip) or their checks will hang on the dead
  runner.
- **Another session's uncommitted WIP** in `/home/dust/dust-zai-byok`
  (GLM-5.3 model-integration files) was left exactly as found — the CI commit
  there was pathspec-scoped to `.github/workflows` only; that WIP still needs
  its own commit by its owning session.
- Re-enable recipe recorded in the PR #384 body and commit message.

## Verification

| Check | Command / evidence | Result |
|---|---|---|
| YAML validity, 11 files × 3 checkouts | `python3 yaml.safe_load` per file | OK (33 loads) |
| Edit assertions | script asserted 15 markers/15 flips + 2 concurrency comments per checkout | all passed |
| Cross-checkout identity | `cmp`/`diff -r` of the 11 files across main-branch copy and both PR worktrees | byte-identical |
| PR #384 checks | `gh pr checks 384` | ALL GREEN hosted (tsgo 1m52s–2m50s, actionlint pass 12s, format-check 57s, viz build+test success) |
| PR #384 merge | `gh pr view 384` | MERGED 2026-11-04T14:01:17Z → 6865efed |
| Hosted-runner proof | jobs API `runner_name` | `GitHub Actions 1000007253/…254/…277/…295-300` (never `wsl2-dust-1`) |
| PR #401 checks | `gh pr checks 401` | no pending/fail — **all green** |
| PR #402 checks | `gh pr checks 402` | **ALL GREEN** (incl. the previously cancelled front-api tsgo lane) |
| Main post-merge backstop | `gh run list --branch main` | **12 success, 0 failures** — all lanes incl. front + front-api full suites (the only non-successes in the window are the 2 deliberately cancelled stale wsl2 runs) |
| Runner stood down | `systemctl is-active/is-enabled` + GitHub runners API | `inactive` / `disabled` / `wsl2-dust-1 offline` |
| Stale runs cancelled | `gh run cancel` ×3 | 41820167807, 41820167226, 41820167565 cancelled |
| zai-byok WIP preserved | `git status` in worktree post-commit | all staged/unstaged WIP files intact, none committed |

Not run: no local test suites — change is workflow-routing only; CI itself is
the test (and it ran, green, on the new routing).
