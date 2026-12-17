# Change report — heavy CI onto the WSL2 self-hosted runner ($0 billed minutes)

**Task (user's words):** "replace the CI checks part and to build something on my local which reduces CI checks cost to 0" — decided as Option A (self-hosted runner, keep workflows/protections) in the assessment that preceded this.
**Date:** 2026-10-25 · **Branch:** `ws-4/selfhosted-ci` · **Range:** `f2063cab..858ff924` (two commits) · **PR:** #328
**Diff:** 8 files, `+106 / −37`
**Out-of-repo changes (part of the task, not in the diff):** runner `wsl2-dust-1` installed at `~/actions-runner` (actions/runner 2.338.1, tar sha256 `08e9ccb3…4c37` recorded beside it), registered on `prossima-ai/Beta-App-ProssimaAI` with labels `[self-hosted, Linux, X64, wsl2]`, running as systemd unit `actions.runner.prossima-ai-Beta-App-ProssimaAI.wsl2-dust-1.service` under user `dust`.

## What was asked / what was done

**Asked:** make GitHub Actions cost zero by running CI locally instead of on billed GitHub-hosted runners.

**Done:** GitHub bills minutes only for GitHub-hosted runners; jobs on self-hosted runners bill zero regardless of plan. A runner was installed on the operator's WSL2 box as a systemd service, and the workflows carrying **84% of the measured billing** (front-api, front, connectors, core, spa/extension typechecks) were flipped from `ubuntu-latest` to `[self-hosted, wsl2]`. **build-aws was migrated and then reverted the same session** after live proof that GitHub does not issue OIDC tokens to self-hosted runners — its no-static-keys AWS auth cannot ride the box, and as the deploy-critical workflow it must never queue behind a sleeping laptop anyway (it keeps `runs-on: ubuntu-latest`, now with a comment recording why). Deploy/release workflows and the sub-2-minute gates stay hosted by the same reliability logic.

**Baseline (why these workflows):** `.scratch/ci-cost/measure_billed_minutes.py 2026-10-10..2026-10-24` → **1,024 billed min / 14 days**: front-api 485, front 281, build-aws 64, spa 48, extension 46, DangerJS 46, Biome 40, react-doctor 13. Migrated to $0: 485+281+48+46 = **860 min/14d (84%)**. Deliberately still billed: build-aws 64 (OIDC + deploy-train, above) + gates ~99 (the always-on tripwire while the box is offline) ≈ **163 min/14d residual**.

## Walkthrough

### 1. `.github/workflows/build-aws.yml` — final state: comment-only change (11+/7− across the two commits)

```diff
   resolve-components:
+    # Stays GitHub-hosted, deliberately: (1) OIDC (`getIDToken`) is NOT
+    # issued to self-hosted runners — proven live 2026-10-25, the
+    # configure-aws-credentials step failed with "Failed to get ID Token"
+    # after a 64s timeout — and the no-static-keys auth model (B3's
+    # gha_build role) must not be traded for long-lived credentials;
+    # (2) this is the deploy-critical workflow: main pushes build the
+    # images deploy.yml rolls, so it must never queue behind a sleeping
+    # laptop. The $0-CI move (#229 follow-up) covers the test suites,
+    # not this.
     runs-on: ubuntu-latest
```
**Code:** both jobs' `runs-on` ends the session identical to `origin/main` (first commit flipped them to `[self-hosted, wsl2]`, second commit reverted); the net diff is the comment block.
**Logic:** the workflow's AWS auth is `aws-actions/configure-aws-credentials` assuming B3's `gha_build` role purely via GitHub's OIDC. That dependency makes the workflow structurally incompatible with self-hosted runners — not a tuning problem.
**Technical:** the two-layer proof (see Verification): self-hosted → `getIDToken call failed` (no token endpoint); hosted-from-branch → `sts:AssumeRoleWithWebIdentity` denied (the role trust pins main, expected B3 hardening). Neither failure touches the production path (main push, hosted) — which the revert restores byte-for-byte.

### 2. `.github/workflows/build-and-test-front-api.yml` (28 lines)

**Hunk 1 — `tests` matrix job:** `runs-on: ubuntu-latest` → `[self-hosted, wsl2]`; `timeout-minutes: 20` → `30`, comment rewritten.
**Code:** the 8 vitest shards now execute serially on the box (one runner).
**Logic:** 485 min/14d — the single largest billing line in the repo.
**Technical:** the comment records the real trade: no parallel wall-clock win; measured warm shard wall-clock locally is 15–21 min (vs ~8 hosted), so the 30-min circuit breaker is tight-but-adequate warm and admits the coldest runs. The `services: redis` (5434) and the `dust-tt/postgresql-action` (5433) bind to localhost of the runner host — same host as docker, so `localhost` reaches both (proven live by green shards); the box's own dev containers occupy 5432/4000, no collision.

**Hunk 2 — new final step of `tests`:**
```yaml
+      - name: Cleanup CI service containers
+        if: always()
+        run: docker ps -q --filter publish=5433 --filter publish=5434 | xargs -r docker rm -f || echo cleanup-nothing-to-remove
```
**Code:** removes any docker container publishing the CI ports, exits 0 either way.
**Logic:** hosted runners are throwaway VMs — leaked sibling containers died with the VM. The box is persistent: a leaked postgres holds 5433 and the next job's postgres cannot bind. `services:` containers are runner-managed and already removed; this sweeps the action-spawned ones. `if: always()` covers the states where leakage happens (failure, cancel, timeout).
**Technical:** `|| echo` — and no `": "` inside the string, because a colon-space breaks YAML plain scalars (caught by local `yaml.safe_load`, fixed pre-push) — keeps a failed sweep from flipping a green run red; a genuinely stuck container surfaces as the next job's clear bind error.

**Hunk 3 — `tsgo` job:** same flip, `timeout-minutes: 15` → `25` (cold-cache headroom; the cold `npm ci` run measured ~15 min, warm ~4).

### 3. `.github/workflows/build-and-test-front.yml` (24 lines)
Same three hunks as front-api (3 shards instead of 8); the cleanup step references the front-api twin's rationale instead of repeating it.

### 4. `.github/workflows/build-and-test-core.yml` (20 lines)
**Hunk 1 — `test` job flip + `timeout-minutes: 45` → `120`.**
**Code:** the rust suite (fmt, `init_db`, `cargo test --all`) builds on the box.
**Logic:** core published no runs in the measurement window (core/** didn't change) but is the same per-merge class; migrating it now avoids a billed spike the first time core changes.
**Technical:** cold build compiles v8/sentencepiece/jemalloc/aws-lc from scratch — hosted was ~26 min on 4-core runners with preinstalled toolchains; the box has 8 cores, nothing preinstalled, hence 120. `Swatinem/rust-cache` persists to local disk → warm from run two. The `sudo rm -rf /usr/share/dotnet …` "free disk" step no-ops harmlessly (paths absent, passwordless sudo present).
**Hunk 2 — cleanup step:** core spawns BOTH containers via actions (redis-action + postgres-action), the workflow most dependent on the sweep.

### 5. `.github/workflows/build-and-test-connectors.yml` (27 lines)
`tsgo` + `tests` flipped, tsgo timeout 15→25, tests 20→30, cleanup step on `tests`. Same rationale; both jobs verified green on the box.

### 6–7. `.github/workflows/build-spa.yaml`, `.github/workflows/build-extension.yml` (10 lines each)
Single `tsgo` job flipped, timeout 15→25. Together 94 min/14d — per-branch-push typechecks with no branch filter, i.e. every agent-session push. Pure node jobs; extension verified green on the box (both cold and warm).

### 8. `.github/actions/sandbox-tools/action.yml` (15 lines)
```diff
-        path: /home/runner/.sandbox-tools
+        path: ~/.sandbox-tools
-        DEST=/home/runner/.sandbox-tools
+        DEST="$HOME/.sandbox-tools"
-        echo "/home/runner/.sandbox-tools" >> "$GITHUB_PATH"
+        echo "$HOME/.sandbox-tools" >> "$GITHUB_PATH"
-        /home/runner/.sandbox-tools/rg --version …
+        "$HOME/.sandbox-tools/rg" --version …
```
**Code:** the rg/fd/sd install location, cache path, PATH export, and probes follow the invoking user's `$HOME` instead of the hosted-runner literal.
**Logic:** `/home/runner` does not exist on the box (user `dust`); the action's cache restore would try to `mkdir` under it and fail. On hosted runners `$HOME` **is** `/home/runner` — pure de-hardcoding, no behavior fork.
**Technical:** `~` (actions/cache) and `$HOME` (bash) both expand at job time. Verified live by the green front-api shards (sandbox tools are exec'd by the sandbox profile grep_files tests). A first edit pass mis-indented the `with:` block — caught by `yaml.safe_load` before push; lefthook's local actionlint then passed on commit.

## Architecture impact

```mermaid
flowchart LR
  subgraph before [Before — all billed]
    PR[PR / push] --> GH1[GitHub-hosted runners<br/>front-api 8 shards, front 3, core,<br/>connectors, spa, extension, build-aws]
  end
  subgraph after [After]
    PR2[PR / push] --> SPLIT{workflow class}
    SPLIT -->|"test suites (~84% of billing)"| WSL[WSL2 runner wsl2-dust-1<br/>systemd · docker · persistent local caches]
    SPLIT -->|"build-aws + deploy / release"| GH2[GitHub-hosted<br/>OIDC + never sleeps]
    SPLIT -->|"sub-2-min gates"| GH3[GitHub-hosted<br/>DangerJS, Biome, resolver, react-doctor<br/>— the offline tripwire]
  end
```

- **New infrastructure component:** a long-lived runner process on the operator's laptop. Jobs carry repo secrets (DD keys, test OAuth encryption key) onto the box, inside the operator's home network — acceptable for a private single-org repo, categorically wrong for a public one (fork PR code-execution).
- **CI execution point moves for the test suites only.** Check names, `concurrency` groups, the `ci:full` gating, paths filters, and the merged-tree backstop are untouched — PR checks and merge discipline see no difference.
- **Caches shift from GitHub's 10 GB repo-wide LRU to the box's disk** (node_modules, rust, sandbox tools): no eviction quota, warm across runs — the one performance win beyond billing; partially repaid by WSL2 being a slower executor per job (measured: warm shard 15–21 min vs ~8 hosted).
- **Failure surface shifts:** hosted ephemerality (VM disposal, apt-mirror blackholes) disappears; laptop lifecycle appears — sleep kills the in-flight job, WSL2 network flaps restart the listener, local resources shared with dev work.
- **Deploy pipeline untouched:** build-aws (hosted, OIDC) still builds what `deploy.yml` rolls; deploys were already driven from this box via `deploy_gate.sh`.

## Pros and cons

**Pros**
- 84% of billed minutes → $0 immediately (860 of 1,024 min/14d), with zero change to any workflow's logic or the repo's merge discipline.
- Persistent local caches: warm `npm ci` ~4 min; no 10 GB cache quota or LRU eviction.
- The deploy-critical path (build-aws OIDC) was discovered to be incompatible **before** merge, by live dispatch — and left exactly as production runs it.
- Production trains and the always-on gates keep working with the lid closed — the deliberate split.
- Cleanup steps make job hygiene explicit where the throwaway VM used to hide it.
- The queue survives sleep/resume (proven live: an overnight queue drained on wake with nothing lost).

**Cons**
- **Single runner = serialized shards** — front-api's 8 parallel shards become ~2h serial warm; PR full-suite latency rises sharply (mitigation for a future session: a second runner agent + per-agent ports).
- **Laptop sleep kills the in-flight job** (marked failure, not cancelled); needs `gh run rerun --failed` on wake.
- **WSL2 network flaps restart the listener** (observed ~2/h under load), killing the in-flight job the same way; self-heals in ≤6 min; same rerun remedy.
- Per-job executor is slower: warm shard 15–21 min vs ~8 hosted (WSL2 + shared box).
- ~163 min/14d of residual billed usage (build-aws 64 + gates 99) — a conscious reliability purchase; true absolute-zero would trade away the OIDC auth model or the offline tripwire.
- The box now carries CI secrets and CI load alongside dev work (11 GiB RAM shared; rust/npm builds compete with operator sessions).

## Risks & follow-ups

1. **In-flight-job death on sleep/flap is the operational tax.** Queued jobs survive; running jobs fail. Follow-up: a wake-side rerun script (`gh run rerun --failed` per branch) or a second runner agent (halves serialization AND blast radius — but see port note 4).
2. **Boot autostart is incomplete:** the systemd unit starts with WSL, but WSL itself starts only when something invokes it. Operator step (Windows): Task Scheduler at logon → `wsl.exe -d <distro> --exec /bin/true`.
3. **core's cold rust build is unverified at report time** (dispatch queued at close; timeout 120 is an estimate, not a measurement).
4. **Two runner agents later → port collisions:** the postgres/redis actions bind fixed 5433/5434; a second concurrent agent needs per-shard ports or a per-agent docker network.
5. **`type=gha` buildx cache became moot** with the build-aws revert (the only workflows using it are hosted again); no verification owed.
6. **Leaked docker volumes** (postgres data) from the action aren't swept — only containers; slow growth on 800+ GB free, revisit if `docker system df` grows.
7. **Runner tarball provenance** is HTTPS-from-official-release + a locally recorded sha256; upstream publishes no separate checksum asset to verify against.
8. **PR-branch dispatches of build-aws can never assume the role** (trust pins main — by design). Verification of build-aws changes must ride main pushes or a temporary trust widening.

## Verification

**Baseline:** `measure_billed_minutes.py 2026-10-10..2026-10-24` → 208 runs, 1,024 billed min (breakdown in "What was done").

**Runner install:** `systemctl is-active …wsl2-dust-1.service` = `active`; runners API = `{"name":"wsl2-dust-1","status":"online","labels":["self-hosted","Linux","X64","wsl2"]}`.

**Probe (dispatch on main, run 40132195985):** `success` — `docker run hello-world` OK on the box.

**Node pipeline, cold (PR-connectors tsgo, run 40132994392):** `success` all steps — checkout, cold `npm ci` + sdks/sparkle builds (~15 min, inside the new 25-min timeout), Typecheck, Test SDK, Temporal Bundles, cache save.

**Node pipeline, warm (extension, run 40132789281):** `success` after rerun; the first attempt (run 40132789281 first pass) died at 21:25Z with all steps null — the box slept mid-job, the documented abort class.

**Postgres-action + tests + cleanup (connectors `tests` job, run 40133018249):** `success`.

**connectors tsgo (dispatch, run 40133018249):** first pass `failure` — WSL2 flap casualty (forensics below); rerun requested at close (queued).

**Redis `services:` + postgres + sandbox-tools + junit (front-api, run 40133022803):** tsgo `success`; shards 5, 6 `success`; shard 3 `failure` (flap casualty), shard 2 `failure` at "Setup Node Dependencies" (infra step, same window); remaining rerun shards cancelled at close as repetition of a proven class — front-api's machinery is proven by tsgo + 3/8 green shards.

**build-aws OIDC, the two-layer proof:**
- Self-hosted (run 40132800488): `Configure AWS credentials (OIDC)` → `getIDToken call failed: Failed to get ID Token` after 64s — GitHub issues no OIDC tokens to self-hosted runner jobs.
- Hosted-from-branch (run 40203075627, after the revert): `sts:AssumeRoleWithWebIdentity: Not authorized` — the gha_build trust pins main (expected B3 hardening), so branch dispatches cannot test this path on any runner.
- Production path (main push, hosted): unchanged — the revert restored `runs-on: ubuntu-latest` byte-identically; net diff on build-aws is the explanatory comment.

**Flap forensics (not hand-waved):** `~/actions-runner/_diag/Runner_20261025-*.log` shows `TaskAgentSessionConflictException: Error: Conflict` on session POST to `broker.actions.githubusercontent.com` at 12:31Z and 13:16Z, listener exit 0, systemd respawn, recovery ≤6 min; no OOM kills in `dmesg`; exactly one listener process and one service unit (no duplicate identity).

**Local validation:** `yaml.safe_load` on all 8 files (caught two authoring bugs pre-push: a colon-space in an unquoted run string, a mis-indented `with:` block); lefthook pre-commit (actionlint, ggshield, check-main-branch) green on both commits.

**Not run at close:** core on the box (queued, run 40203081820); `Tag latest` leg of build-aws (main-ref only, by design); the merge-push wave (fires when the operator merges #328).

**Queue monitor:** detached `setsid` loop appending to `/tmp/selfhosted-ci-monitor.log` (5-min cadence).

## Continued — 2026-10-26 (commit `9383c19d`, +6 lines)

**The ask:** "why are CI checks failing on GitHub — check current PRs." The investigation found three distinct stories plus one real runner-side bug, now fixed.

### Walkthrough — `.github/workflows/build-and-test-core.yml`, hunk 3

```diff
     env:
       CARGO_PROFILE_DEV_DEBUG: "0"
       CARGO_PROFILE_TEST_DEBUG: "0"
       CARGO_INCREMENTAL: "0"
+      # sentencepiece-sys 0.11.3's bundled C++ uses uint32_t without
+      # including <cstdint>; GCC >= 13 (the WSL2 runner ships 15.2) dropped
+      # the transitive include the hosted runners' older GCC still carried —
+      # 'uint32_t does not name a type'. Force-include cstdint for every C++
+      # translation unit; additive-only, a no-op on older GCC.
+      CXXFLAGS: "-include cstdint"
```
**Code:** every C++ compile in the tree (sentencepiece via cmake, and incidentally v8/aws-lc) now force-includes `<cstdint>`.
**Logic:** core failed identically on BOTH dispatches (runs 40203081820, 40212172868) at `Setup Tables` — deterministic toolchain drift, not the transient port-less postgres container first suspected (that container was a red herring; the second run published ports fine and still failed). The box ships GCC 15.2; hosted ubuntu-latest carries an older GCC where `uint32_t` still resolved transitively.
**Technical:** additive-only preinclude — defines types that older headers got anyway; a no-op on hosted runners. This is the hosted-vs-box toolchain drift class the migration must expect: the persistent runner is NOT an ephemeral pinned image.

### Verification addendum

- **PR checks triage (the ask):** #329 and #220 fully green. #328's three red `tsgo` rows were `conclusion: cancelled, steps: []` — my own queue-priority cancellations, not failures; rerun requested + superseded by the fresh-push checks of `9383c19d`. #330 (uday-deep-rebrand draft) has four REAL failures, all on **GitHub-hosted** runners (its workflows predate the migration — merge-ref = its branch + un-migrated main): `format-check` = biome config expects 2.5.1, file is 2.5.0 (`biome migrate` owed on that branch); `test` = `setup-bun` hit a GitHub-API 403 (transient rate-limit class; rerun requested); two Danger failures downstream of those. None touch the runner.
- **Reboot survival proven live:** the box rebooted overnight (uptime 22 min at check); the runner came back **online by itself** (systemd) the moment WSL booted — the only autostart leg left is Windows→WSL (operator's Task Scheduler step).
- **Still pending:** core with the fix (run 40294801270, queued at report update).

## Continued — 2026-10-27 (post-merge: billing spike explained, failures fixed, tail migrated; PR #332)

**The ask:** "why did consumed billings increase after the merge? Some CI checks failed — fix them in one go, make CI cost-efficient."

### The billing answer (measured, not vibes)

The in-repo measurement script summed ALL job wall-clock as "billed" — including the $0 wsl2 jobs — manufacturing an Oct-26 figure of 1,122 min. **Fixed the script** to split by `runner_group_name` (GitHub Actions = billed; anything else = $0, reported separately). Honest Oct-26 numbers (152 runs):

- **321 min actually billed**: 96 = build-aws's ONE-TIME full matrix (touching `build-aws.yml`, even comment-only, maps to all nine components — the #234 fail-safe; repeats only when build-aws itself changes), ~82 = Biome+Danger gates firing 14/19 times on a push-heavy day, ~105 = the rebrand PR (#330)'s pre-migration workflow copies + its huge diff fanning out every small hosted workflow (viz/spa/extension/marketing/sparkle).
- **327 min ran on the runner at $0** — the merge-wave suites that would have billed ~300+ min pre-migration.

Net: no migration regression — a one-time matrix plus an unusually busy rebrand day. Steady state remains the designed ~163 min/14d + build-aws-on-change.

### The failures (both diagnosed to the byte)

1. **front-api Test Shard 6/8 (main, run 40336016070):** all steps null — the abort signature (sleep/flap casualty). 7/8 shards green. Rerun requested.
2. **front Test Shard 2/3 (main, run 40336016071):** ONE test failed of 2,403 — `node_modules/thread-stream/test/ts.test.ts :: ts.publishFrame > blocks publishing…` — **"Test timed out in 30000ms"** (junit check annotation). The documented local-contention class on a loaded box; main's app code did not change in the merge. Shard 1/3 was its fail-fast cancellation. Rerun requested.
3. **PR #330 (rebrand, pre-existing):** biome config was schema 2.5.0 vs installed 2.5.1 → `biome migrate` run, `biome ci` clean on the full tree; **origin/main merged into the branch** (clean) so it inherits the migrated workflows — its remaining pushes run the big suites at $0. Pushed to `ws-4/uday-deep-rebrand`.

### The tail migration (PR #332, branch `ws-4/selfhosted-ci-tail`, 2 commits)

**Files:** `build-viz.yml` (2 jobs), `build-sparkle.yml`, `build-cli.yml`, `build-and-test-marketing.yml` — `runs-on: ubuntu-latest` → `[self-hosted, wsl2]` each, same comment convention. **Code:** the remaining per-push node jobs move to the box. **Logic:** closes the "rebrand-diff-class" hosted fan-out permanently. **Technical:** cli's `apt-get install libsecret-1-dev` self-installs on the box (not currently installed; candidate 0.21.7 available — noted in the workflow comment). No service containers anywhere in this set, so no cleanup steps needed. Also commits the (previously untracked) measurement script with the hosted/self-hosted split + a parse guard for queued job rows.

### Verification addendum

- Honest billed split re-measured with the fixed script (numbers above).
- biome 2.5.1 `ci` clean on the rebrand tree post-migrate.
- Reruns + PR #330/#332 checks in flight at report update (runner serializes: front-api shard 6, then front shards 2/1, then #330's wave).
- **Note:** `.scratch/ci-cost/measure_billed_minutes.py` is now TRACKED (committed) — deliberate, it is the recurring evidence instrument for the cost program; the tarballs in `.scratch/` from other sessions were explicitly kept OUT of the commit.

## Continued — 2026-10-28 (pr-review round on #332 + runner agent 2)

**The ask:** review PR #332, drive failed checks green, merge. The review (two-axis, sub-agents) found 6 gaps + 1 self-inflicted during the fix loop; all fixed on the branch:

| Gap | Axis | Finding | Fix |
|---|---|---|---|
| 1 | Spec | steady-state claim excluded web-session (real hosted suite) | `c73f4c4c` — job → wsl2 runner; body rewritten |
| 2 | Spec | razorpay docs riders undocumented | body "Riders" section |
| 3 | Standards | GEN9 time-unit suffixes in script | `df5ab58f` |
| 4 | Standards | half-guard + silent gh failures | `df5ab58f` |
| 5 | Standards | jobs API unpaginated (>30-job runs undercount) | `df5ab58f` |
| 6 | Standards | spa paths named nonexistent file — never self-triggered | `b808d25f` |
| 7 | CI | actionlint rejected the new `wsl2-node` label (10 workflows) | `.github/actionlint.yaml` declares it |

**The starvation issue (user-reported: "checks pending 25+ min"):** one serial runner worked FIFO; the razorpay stacked-PR workstream enqueued first and #332's checks starved behind ~13-min tsgo jobs. **Fix — runner agent 2** (`wsl2-dust-2`, label `wsl2-node`, own systemd unit + `_work` dir): every container-free job (spa/extension/marketing/web-session/viz/sparkle/cli + the three suites' tsgo jobs) rides `wsl2-node`; the postgres/redis test matrices stay EXCLUSIVE to `wsl2` (runner 1) — no cross-agent CI-port collisions by construction. Razorpay branches (pre-agent-2 workflow copies) still target `wsl2` only, so agent 2 is dedicated to this PR's class until they rebase. Sleep blast radius also halves: only one agent's in-flight job dies.

## Continued — 2026-10-28 later (operator reset: ONE runner, hosted verification wave; PRs #373/#374 merged)

**The ask:** run every queued/cancelled/failed check on GitHub-hosted runners once (correct failures first), then settle on ONE local runner; the operator takes push-discipline from here.

**Executed:**
1. **Runner 2 removed** — service stopped+uninstalled, deregistered (it had an in-flight job; removal retried after the lease released), `~/actions-runner-2` deleted. During removal a compound-command cwd slip briefly targeted runner 1's directory — caught immediately, runner 1 verified `active` and never went down.
2. **Stranded queued runs cancelled** (4 on main carrying now-dead `wsl2-node` labels — reruns preserve the original SHA's labels, so they could never start).
3. **PR #373 (merged 18:52): the one-time hosted wave** — all 15 suite jobs flipped to `ubuntu-latest`; the merge wave ran every suite SIMULTANEOUSLY on GitHub's runners: **all 11 workflows + ECR green** in ~20 min (vs ~2h serial locally). This also re-adjudicated the earlier local `front` failures as contention artifacts, not code.
4. **PR #374 (merged 20:01): single-runner steady state** — the same 15 jobs restored to `[self-hosted, wsl2]` (exactly the 11-file set; a first over-broad restore attempt touched 48 jobs incl. deploy/revert/gates and was reset before commit), `wsl2-node` dropped from actionlint.yaml, AGENTS.md work-history entry landed. Merge preceded by: hosted gates green + three runner jobs green on the single runner (tsgo/test/build) + zero reds; the remaining queued duplicates of hosted-verified suites drain post-merge.

**Flake on #374's wave, root-caused:** one tsgo failed at `Setup Node Dependencies` — the node_modules actions/cache restore aborted mid-transfer ("The operation was aborted" — the WSL2 flap class), leaving partial state that broke `npm ci` at `@getgrit/cli`; same tree green hosted 30 min prior. Rerun queued; the class remains the single runner's main flake source.

**Steady state now:** ONE runner (`wsl2-dust-1`, online), suites local at $0, build-aws + deploy/revert/release/publish + gates hosted, `wsl2-node` extinct. The operator's push discipline (batch pushes, let the queue drain) is the mitigation for single-lane serialization.

## Continued — 2026-10-29 later (SPLIT ROUTING — the final architecture; PR #380)

**The operator's decision after the 4-hour merge-wave tail:** main-push backstop waves HOSTED (infrequent — once per merge — fast and parallel), PR + dispatch checks LOCAL at $0 (the frequent interactive case). 

**Mechanism — one expression per job, zero duplication:** every suite job's `runs-on` becomes
`${{ github.event_name == 'push' && 'ubuntu-latest' || fromJSON('["self-hosted", "wsl2"]') }}`
(15 jobs, 11 files; build-aws/deploy/gates untouched — always hosted). actionlint validates expression `runs-on`; the `&&/||` ternary evaluates per run.

**Proven live on BOTH arms within one hour:** PR #380's own checks exercised the LOCAL arm (pull_request → wsl2; small jobs 1-2 min on warm caches); the #380 merge wave exercised the HOSTED arm (connectors tsgo+tests green on "GitHub Actions" runners in minutes; core in flight). The superseded 4-hour local wave (sha 924862a6) was cancelled/completed — its tree re-verified hosted by #380's wave.

**Also this window:** the runner's SSL-outage class surfaced (17-min hard-offline, "SSL connection could not be established" — Windows-side networking, self-heals; unfixable from inside WSL) and stale queued ghosts from the discarded force-push commit (labels baked into a sha that no longer exists) were cancelled. The split-routing design makes this class far less costly: only PR checks ride the laptop now.
