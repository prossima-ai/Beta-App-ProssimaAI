# Change Report — 2026-10-26 — Open-PR review sweep (matt-pocock two-axis flow)

**Task (user's words):** "There are numerous pr's still open, Review each pr one by one… Point out the gaps… comment into pr's — implement it and post the solution into it and move to next gap. Perform these using matt-pocock skills. Make no mistakes."

**Date:** 2026-10-26 · **Operator:** review session over 4 open PRs · **Method:** `code-review` skill — per PR, a Standards sub-agent + a Spec sub-agent run in parallel, findings aggregated, then fixes implemented, pushed to the PR branch, and a review comment posted.

## Fingerprint

Three branches received code; one PR was closed with evidence only (no code).

| PR | Branch | Commit(s) by this session | Files | +/− |
|---|---|---|---|---|
| #328 self-hosted CI | `ws-4/selfhosted-ci` (main checkout) | `592f7359` | 5 | +61/−35 |
| #220 Slack deploy app | `ws-4/slack-deploy-app` (worktree `dust-slack220`) | `bd1cd381` (fixes) + `c4426121` (merge of main — resolution delta only; the 261-file stat is main's content arriving, not authored here) | 3 (+ AGENTS.md resolution in the merge) | +207/−65 |
| #330 uday deep rebrand (draft) | `ws-4/uday-deep-rebrand` (worktree `dust-cifix`) | `876d90c5` | 77 | +394/−61,284 |
| #329 AGENTS.md docs | — | none (closed as superseded) | 0 | 0 |

Fixed points: #328 `9383c19d`; #220 `6abe0450` (branch) with `origin/main` merged; #330 `90fc8acc`.

---

## What was asked / what was done

**Asked:** review every open PR as a reviewer, find gaps and improvements, implement the fixes, post solutions on the PRs.

**Done:** all four open PRs (#328, #329, #220, #330) ran through the two-axis review. #328: spec PASS, 4 standards findings, all fixed in `592f7359`. #329: verdict *superseded* — its entire payload (4 AGENTS.md entries) is already on main byte-identical; closed with programmatic evidence. #220: spec PASS against current main, 5 standards findings fixed in `bd1cd381` plus the branch de-conflicted (`c4426121`, chronological AGENTS.md resolution). #330 (draft): 15 findings across both axes; the 7 mechanical/security ones fixed in `876d90c5`; the 8 architectural ones posted as CHANGES REQUESTED with a remediation sequence (they need operator decisions the plan itself gates behind N1–N5 sign-offs).

---

## Walkthrough

### A. PR #328 — `ws-4/selfhosted-ci`, commit `592f7359` (5 files, +61/−35)

**`.github/actions/cleanup-ci-containers/action.yml` — NEW (27 lines)**

```yaml
runs:
  using: "composite"
  steps:
    - name: Sweep CI ports 5433/5434
      shell: bash
      run: |
        set -o pipefail
        if ! docker ps -q --filter publish=5433 --filter publish=5434 | xargs -r docker rm -f; then
          echo "::error::Failed to remove CI service containers …" >&2
          exit 1
        fi
```

**Code:** composite action wrapping the port-sweep pipeline; `if: always()` lives on the *calling* step in each workflow, so the sweep runs after both green and red jobs.
**Logic:** replaces 4 copy-pasted inline steps whose `|| echo cleanup-nothing-to-remove` fallback could never fire in the nothing-to-remove case (`xargs -r` already exits 0 on empty) — it only fired when `docker rm -f` *failed on a real container*, converting a persistent port leak into a green step with a false message. The repo's documented convention (same PR's sandbox-tools PATH probe) is fail-closed; this matches it.
**Technical:** `pipefail` makes a dead docker daemon (`docker ps` fails → empty pipe) fail loudly instead of exiting 0 via xargs; `::error::` surfaces the consequence (next job's binds break) in the GH UI summary; the rationale comment now lives once, not 4× with drift. Empty sweep remains a plain success.

**`build-and-test-{connectors,core,front,front-api}.yml` — cleanup call sites (4 files)**

```yaml
      # Rationale + fail-closed contract live in the action (single source).
      - name: Cleanup CI service containers
        if: always()
        uses: ./.github/actions/cleanup-ci-containers
```

**Code:** the inline `run:` one-liner replaced by the composite `uses:`; behavior identical when the sweep succeeds, failure now propagates.
**Logic:** single source of truth for load-bearing self-hosted hygiene; the divergence risk between the 4 copies (three different comment variants already existed) is gone.
**Technical:** the composite pattern is the repo's existing convention (`setup-node-deps`, `sandbox-tools`, `slack-notify`); no new mechanism introduced.

**`build-and-test-core.yml` — "Free runner disk" gated hosted-only**

```yaml
        if: runner.environment == 'github-hosted'
        run: |
          sudo rm -rf /usr/share/dotnet /usr/local/lib/android /opt/ghc …
```

**Code:** the step (hosted-runner bloat removal) is skipped entirely on the self-hosted WSL2 box.
**Logic:** on the persistent operator-owned box there is nothing to free (no hosted preinstalls) and `sudo rm -rf` against system dirs on someone's machine is never acceptable CI hygiene; the step was hosted-calibrated and the core job had not yet run green on the box when the PR was written.
**Technical:** `runner.environment` is step-`if`-valid; no behavior change where the step was load-bearing (SIGBUS no-space class, 2026-08-25).

**Timeout recalibration — `connectors` tests 30→45, `front`/`front-api` tests 30→45; comments rewritten**

**Code:** `timeout-minutes` bumps with comments now citing the PR's own measurements.
**Logic:** the prior comments claimed warm "steady state comparable" to hosted ~8 min, but the PR's live measurement is 15–21 min warm per shard on the box; a cold first shard = one-time ~15 min node_modules seeding + suite ≈ 36 min > the old 30-min cap — the first cold shard would time out.
**Technical:** self-hosted minutes bill $0, so the circuit breaker only guards hangs there; generosity is free, tightness costs false failures. tsgo jobs keep 25 (cold ~15 min measured, verified green).

**`paths:` triggers — `.github/actions/cleanup-ci-containers/**` added to all four workflows (PR + push)**

**Code:** new path entry beside the existing `setup-node-deps/**` entries (core: beside its self-file entry).
**Logic:** without it, an edit to the cleanup action triggers none of its consumers — the stale-action blindspot class the resolver-harness tripwire exists to catch.
**Technical:** follows the file's documented convention exactly; no trigger storms (additive path).

### B. PR #220 — `ws-4/slack-deploy-app`, commits `c4426121` (merge) + `bd1cd381` (3 files, +207/−65)

**`c4426121` — merge of origin/main into the Sep-15 branch**

**Code:** plain merge; the only authored delta is the AGENTS.md conflict resolution — the branch's `## SPA NOTIFY GATE ROOT-CAUSED…(added 2026-09-15)` entry (42 lines) inserted at its chronological slot directly above the `WEB-SESSION "CAPTCHA ALWAYS WRONG"…(added 2026-09-15, final)` entry, instead of the branch's original top-of-file position (which would have inverted chronology under October's entries).
**Logic:** the work-history file is ordered newest-first; late-merged old work belongs with its date peers.
**Technical:** `.gitignore`'s `.env.slack.local` line auto-merged cleanly; post-merge `check_slack_manifest.py` OK and `bash -n` clean against the merged tree.

**`scripts/check_slack_manifest.py` — rewritten inventory (82 lines changed)**

```python
METHOD_CALL_RE = re.compile(r"method:[ =]*[\"']?([A-Za-z_.]+)")
API_URL_RE = re.compile(r"slack\.com/api/([A-Za-z_.]+)")

def scan_method_usage() -> tuple[dict[str, list[str]], list[str]]:
    …  # walks .github/workflows + .github/actions, yml/yaml only
```

**Code:** the manifest check no longer trusts a hardcoded `METHOD_TO_SCOPE` dict for *what is called* — it scans CI files for `method:` inputs and `slack.com/api/<method>` URLs. The map survives only as method→required-scopes knowledge (`conversations.info` → both `channels:read` and `groups:read`).
**Logic:** the PR body and README claim validation "against the scopes the workflows actually use"; the hardcoded version would silently pass when a future workflow calls `reactions.add` or when a scope is dropped. Four failure arms now: unknown method → FAIL; missing scope → FAIL (names the calling file); unused scope → FAIL (the body's 1:1 promise); zero usage → FAIL.
**Technical:** stdlib + PyYAML only; `import yaml` now guarded with an actionable message (sibling-script pattern). All four arms negative-tested red/green (see Verification).

**`scripts/setup_slack_deploy_app.sh` — jq removed, hygiene (139 lines changed)**

```bash
cd "$REPO_ROOT"                          # ENV_FILE + gh secret set repo-detection
BOT_DISPLAY_NAME=$(python3 -c '…["features"]["bot_user"]["display_name"]…')
slack_api() { … curl --config <(printf 'header = "Authorization: Bearer …' …}
jget()    { python3 -c '…dotted paths, bool→"true"/"false", non-JSON tolerant…' "$@"; }
```

**Code:** stage 6's three copy-pasted curl blocks extracted into `slack_api()`; all `jq -r` reads replaced by `jget()`; dead `set_var()` deleted; `jq` dropped from the required-tools preflight; the mention-test email now resolved via `gh api user --jq .login` → `.authors` instead of a hardcoded `grep -iE avanish`.
**Logic:** the wizard required `jq`, which this host does not have (AGENTS.md, repeatedly) — it exited 1 in preflight on the machine it was written for. The hardcoded operator identity was wrong for any other operator.
**Technical:** token still never reaches argv/ps (`curl --config` process substitution, printf is a builtin); `jget` handles `"$RESP"`-shaped failures by returning "" (non-JSON → `{}`), so `set -e` can't die on an HTML error page; `cd "$REPO_ROOT`" makes `gh secret set` target THIS repo regardless of caller cwd (previously: run from another repo and the secret landed on the wrong one).

**`.github/workflows/test-slack-manifest.yml` — NEW (51 lines)**

**Code:** path-gated (~5 s) hosted job running the check on touches of the manifest, slack actions, or deploy workflows.
**Logic:** a validator nothing runs rots; this converts manifest↔workflow drift from "operator round-trip at app-creation time" into a red X.
**Technical:** the `test-build-component-resolver` pattern; deliberately `ubuntu-latest` per #328's offline-tripwire principle (must run while the self-hosted box sleeps); concurrency group + 5-min breaker follow house style; self-verifying — the PR's own push triggers it.

### C. PR #330 — `ws-4/uday-deep-rebrand`, commit `876d90c5` (77 files, +394/−61,284)

**Secrets + junk removals (12 files, −61,209 lines, the bulk of the deletions)**

**Code:** `git rm` of `.env.bak-pre-uday`, `.env.aws-prod-backup-20261006`, `.env.aws-prod-d2.local.bak-pre-uday`, `.env.aws-prod-rds.local.bak-pre-uday` (live prod credentials — 63/22/9/63 sensitive-looking lines each), `package-lock.json.backup` (58,698 lines — the lockfile-sync hook's own artifact, accidentally committed), `PROJECT_SUMMARY.md`, `design_docs/ERP_APP_INTEGRATION_PLAN.md`, root `udaya-app-icon*(1).svg` ×2 + their `:Zone.Identifier` ADS files.
**Logic:** none of these belong in a rebrand PR; the env backups are a secrets incident (they were pushed to the remote — rotation flagged to the operator in the PR comment).
**Technical:** `.gitignore` gained `.env*.bak*`, `.env.aws-prod-backup*`, `package-lock.json.backup` so the classes can't recur (the hook artifact one is now structurally ignored).

**The `inudayry` mangle repair (57 files, 361 changed lines)**

```diff
-  INUDAYRY: "inudayry",
+  INDUSTRY: "industry",
```

**Code:** reverse-mapped `inuday→indust` / `Inuday→Indust` / `INUDAY→INDUST` case-preserving across every file; the blind `dust→uday` rename had hit the substring inside `industry`/`industrial`/`industries` (433 occurrences: analytics enum `front/lib/tracking.ts`, exa/hubspot/salesforce tool descriptions, sparkle storybook configs, `.authors`).
**Logic:** every English word containing "dust" was collateral; `inuday` cannot be a legitimate token of the new scheme, so the reverse map is exact, not heuristic.
**Technical:** line lengths shrank by one char — biome's formatter passed on all touched files (pre-commit hook, 246 s) and the full front typecheck passed (508 s), so no reflow fallout.

**`.authors` — handles restored**

```diff
-gina-uday: gina@prossimatech.com
+gina-dust: gina@prossimatech.com
```

**Code:** the two renamed keys (`gina-uday`, `faateh-uday`) restored to `gina-dust`/`faateh-dust` (emails keep their prossimatech rewrite).
**Logic:** `.authors` keys are external GitHub logins matched against `github.actor` (slack-notify "Get author info"; the #220 wizard's lookup rides the same file) — renaming external identities is the class PHASE2_PLAN 2D says to audit one-by-one, not blind-rename.
**Technical:** zero runtime effect for actors not in the list; restores correctness if those users ever appear as `github.actor`.

**`front/scripts/backfill_uday_wire_types.ts` — biome fix (7+/3−)**

**Code:** import block re-sorted (organizeImports) and one long generic rewrapped to biome's canonical form, applied with the pinned `@biomejs/biome@2.5.1 check --write`.
**Logic:** these were the two REAL format-check failures on the PR (the batching commit `90fc8acc` was fine; the file wasn't).
**Technical:** `biome ci --error-on-warnings` clean on the file post-fix.

**`cli/uday-cli/package.json` + `package-lock.json` + `README.md` — name fix**

```diff
-  "name": "@prossima-ai/Beta-App-ProssimaAI-cli",
+  "name": "@uday-tt/cli",
```

**Code:** invalid-for-publish uppercase npm name replaced with the scheme-consistent scoped name; lockfile regenerated canonically via `npm install --package-lock-only` (entry relocated to its sorted position — a hand-edit had left the key where `@prossima-ai` sorted and the lockfile-sync hook caught it); README install command updated.
**Logic:** npm rejects uppercase in new package names at publish time; `@uday-tt/*` is the namespace every other renamed package in this PR already uses.
**Technical:** the regeneration also dropped a stale `extraneous: true` prettier entry under `@getgrit/cli` that had ridden in with the branch's original lockfile churn; `check-package-lock-sync.sh` green.

**`front-api/swagger.json` + `front-api/public/swagger.json` — servers + descriptions**

```diff
-  "url": "https://uday.prossimatech.com",   "description": "Uday.tt API (us-central1)"
+  "url": "https://api.prossimatech.com",    "description": "Uday API"
```

**Code:** both server entries (source config and generated output, kept in sync by hand since regeneration needs deps) re-pointed from the SPA hostname to the API origin; `info.description` "Uday.tt API" → "Uday API" (uday.tt is a mangled brand, not their domain).
**Logic:** PHASE2_PLAN 2A explicitly says "replace servers dust.tt/eu.dust.tt with **api.prossimatech.com**"; the branch had pointed swagger "try it out" at the SPA host where no API answers.
**Technical:** `public/swagger.json` is generated from `front-api/swagger.json` by `generate-swagger.ts`; both edited identically so the next regeneration is a no-op on these fields.

**`front/lib/utils/url-to-poke.ts` — comment example (2 lines)**

**Code:** `notuday.tt` → `notuday.prossimatech.com` in two comments describing the (already-correctly-rewired) hostname check.
**Logic:** the example hostname was itself a blind-rename leftover while the check now matches prossimatech domains.
**Technical:** comment-only; zero behavior change.

---

## Architecture impact

The session's footprint is deliberately shallow per repo area — no application code paths changed anywhere; all changes sit in the CI/CD and tooling layer, plus content repairs inside a draft branch.

```mermaid
flowchart LR
  subgraph "CI hygiene (PR #328)"
    W[4 test workflows] -->|"uses: if: always()"| A[cleanup-ci-containers action]
    A -->|pipefail + ::error::| D[docker: sweep 5433/5434]
    T[timeout policy] --- W
  end
  subgraph "Slack config layer (PR #220)"
    C[check_slack_manifest.py] -->|scans| G[.github workflows + actions]
    M[app-manifest yaml/json] -->|validated by| C
    V[test-slack-manifest.yml] -->|runs| C
    S[setup_slack_deploy_app.sh] -->|preflight runs| C
    S -->|gh secret set| SEC[SLACK_BOT_TOKEN / SLACK_CHANNEL_ID]
  end
  subgraph "Draft rebrand (PR #330)"
    R[876d90c5] --> REM[secrets/junk removed]
    R --> FIX[mangle/format/name repairs]
    R -.->|posted as findings, NOT implemented| P2[PHASE2 plan gates: dual-accept, audit --phase2, 2E drain, deploy order]
  end
```

Consumers that shift behavior: every self-hosted job using postgres/redis actions now inherits the fail-closed sweep (next job's port binds are protected and leaks are visible); the deploy workflows' Slack config gains a drift tripwire; the rebrand draft loses its committed secrets and mangles but its merge-blocking architecture findings (dual-accept windows, populate dual-write, 2E Temporal drain, ALTER DATABASE one-way door, missing audit gate, absent runbook, `front-sse` not known to deploy_gate) remain open by design — they are operator decisions the plan itself gates behind N1–N5.

## Pros and cons

**Pros**
- #328's leak-masking green step is now fail-closed with a single-source composite (4× duplication gone); cold-cache timeouts no longer mathematically insufficient; `sudo rm -rf` can never touch the operator's box.
- #220's wizard now runs on the host it was written for (jq removed); the manifest check enforces the body's 1:1 claim by *scanning* CI rather than trusting a stale dict; drift now fails a 5-second hosted CI job.
- #330's draft no longer carries pushed credentials or 433 garbage identifiers; the two invalid/hazardous names (CLI package, `.authors` handles) are fixed; the PR comment gives the operator a sequenced path out of draft.
- #329 closed with byte-level evidence instead of merging a conflicting no-op.

**Cons / trade-offs accepted**
- The cleanup composite fails jobs that previously "passed" with a hidden leak — a green run that breaks the next job is traded for a red run at the source (correct, but noisier until the box is steady).
- #328 shard timeouts at 45 min lengthen worst-case hang detection from 30 to 45 min on a $0 runner (cost is latency-to-signal, not billing).
- #220's `jget` spawns a python3 process per field read where jq was one process per response — irrelevant at wizard scale (three API calls), noted for honesty.
- #330's fixes were pushed into a 4k-file draft whose history already contains the secrets — removal limits exposure but **does not unpublish** them; rotation is on the operator, and the two left-alone judgement calls (`@uday/pod` naming inconsistency; `core/vendor/eventsource-client` vendoring) are posted as findings rather than fixed, to avoid scope creep in a branch that needs a rebase-level review anyway.

## Risks & follow-ups

1. **#330 rotation owed (operator)**: every value in the four removed env backups must be rotated; the push already exposed them.
2. **#330 architectural blockers (posted, unimplemented)**: audit gate (`PHASE2_KEEPLIST.md` + `--phase2` + CI), dual-accept windows (X-Dust headers, `_uday_aid` fallback, vnd.dust readers, `<dust_system>`), populate dual-write, 2E revert-or-drain decision, deploy-plan rewrite (ALTER DATABASE, missing runbook, `front-sse` gate registration), 2D GO recording, vendored-crate extraction, `ci:full` + main build-aws before any merge.
3. **#328 pending verifications**: core suite and a full front-api matrix have not both run green on the box in one window yet (branch CI was in flight); the composite's failure path is verified by construction, not yet observed live.
4. **#220 operator step**: run `scripts/setup_slack_deploy_app.sh` to actually create the app and set the secrets — the PR's reason for being.
5. Danger on #330 will keep rate-limit-failing on reruns (41-page files fetch) — structural; consider `danger --skip` for that PR or a file-count circuit breaker as a follow-up.

## Verification

| What | Command | Result |
|---|---|---|
| #328 YAML validity | `python3 yaml.safe_load` ×5 files | OK (one false FAIL was my own assertion expecting `jobs:` in an action file) |
| #328 actionlint + secrets scan | lefthook pre-commit on `592f7359` | ✔ actionlint, ✔ ggshield |
| #220 check script happy path | `python3 scripts/check_slack_manifest.py` (worktree, post-merge) | `OK: manifest valid (…); methods scanned from CI: chat.postMessage, conversations.info, users.lookupByEmail; YAML and JSON in sync` (exit 0) |
| #220 negative arms | fixtures: unknown method / missing scope / unused scope / no usage | 4/4 FAIL with the intended messages (exit 1); missing-scope arm verified via `method:` action-input form |
| #220 wizard syntax | `bash -n` | clean, pre- and post-merge |
| #220 jget helper | echo JSON \| `jget ok user.id team missing` | `true` / `U123` / `acme` / `` |
| #330 mangle repair | `grep -rl 'inuday\|Inuday\|INUDAY'` post-sed | 0 remnants (was 57 files) |
| #330 biome fix | `npx @biomejs/biome@2.5.1 ci --error-on-warnings -- backfill_uday_wire_types.ts` | clean, no fixes applied |
| #330 lockfile sync | `bash scripts/check-package-lock-sync.sh` | ✅ in sync (after canonical regeneration; the hand-edit had failed it) |
| #330 commit hooks | lefthook pre-commit on `876d90c5` | ✔ biome (246 s), ✔ front-typecheck (508 s), ✔ package-lock-check (205 s), ✔ ggshield |
| #329 supersession | per-entry byte diff branch vs `origin/main` | 4/4 IDENTICAL |
| Not run | #330 full test suites (`ci:full` label not applied — flagged in the comment); #328 live cold-cache timing of a full front-api matrix | listed as not run |

**PR comments posted:** #328 (6412010112), #329 (6412054451), #220 (6412307617), #330 (6412969914). #329 closed as superseded.

## Continued — 2026-10-26 — #328 merged (operator-approved)

**Merge:** `bb2b26be` at 14:02:59Z (merge commit, matching the #327 pattern; branch retained — it is checked out in the main worktree). Pre-merge state re-verified: MERGEABLE/CLEAN, all checks on `592f7359` green, and the previously-pending **core suite had since run green on the box** (dispatched run 40294801270 at `9383c19d`, 15 min, 08:48→09:03 UTC).

**Post-merge verification (live):**

| Leg | Result |
|---|---|
| build-aws (the merge's one-time billed full matrix, tripped by the build-aws.yml comment self-rule) | **success** ~14:30Z |
| front tsgo on the box | **success** (picked up 3 s after merge, 14:03→~14:20) |
| extension tsgo on the box | **success** (~14:43→14:56) |
| connectors tsgo on the box | in progress from 14:57Z |
| front ×3 / front-api ×8 shards, connectors tests, core test | queued (one runner serializes; ~4–5 h full drain at observed pace incl. inter-job pickup gaps of up to ~6 min — the documented WSL2 listener self-heal class) |
| Composite cleanup first live execution | **PROVEN** — core `test` job (run 40336016187) green 15:13→15:28Z, every step success incl. **step 14 "Cleanup CI service containers: success"** (steps API, job 121617675669); the composite then re-executes in each remaining shard/tests job |

**Diagnostic note (recorded for the next session):** `gh run list` shows run-level `queued` even while one of its jobs is `in_progress`, and a `grep '^[A-Z]'` over job names silently hides lowercase `tsgo` rows — both combined produced a false "runner idle 10+ min" reading during the watch; the runner had picked connectors tsgo within seconds of extension completing. Job-level `gh run view <id> --json jobs` is the source of truth.
