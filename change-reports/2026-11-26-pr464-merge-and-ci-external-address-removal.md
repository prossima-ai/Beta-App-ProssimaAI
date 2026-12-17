# PR #464 merged; external-org references removed from CI config (draft PR #476)

**Task (operator's words):** "Go ahead and Merge PR#464 and make sure nothing raises conflicts and no dust addressing is there at all levels"
**Date:** 2026-11-26

This task produced two changes, on two branches:

| | Branch | Range | Files | Size |
|---|---|---|---|---|
| A — merge of PR #464 | `main` | `cb24cd3e7d..0de45ce40b` (merge commit; parents `cb24cd3e7d` + `6954141fd7`) | 3 | +72 / −16 |
| B — CI cleanup | `ws-4/ci-remove-dust-tt-addresses` (draft PR #476), worktree `/home/dust/dust-ci-brand` | `0de45ce40b..60abe904a2` | 13 | +137 / −21 |

Report location note: written to the main checkout's `change-reports/` (uncommitted working document, like the other session reports).

---

## 1. What was asked / what was done

**Asked:** merge the CI security-backport PR #464; confirm it raises no conflicts; confirm no reference to the upstream brand or its addresses survives anywhere.

**Done:**

- **#464 is merged** (`0de45ce40b`). A dry-run merge against the current `main` (49 commits newer than the PR's base) produced **0 conflicts**. The three files were untouched on `main` since the PR was cut, so the merged result is exactly the PR's versions.
- **The PR itself is clean**: 0 occurrences of the word in its three files, 0 in every line it adds.
- **The wider tree is not fully clean.** Product code has no upstream address at all, but the CI configuration still carried references to the upstream GitHub organization — including a **live dependency**: four test workflows download and run an action from that organization's repository on every run. These are pre-existing on `main`, not from #464.
- **Fix prepared as draft PR #476** (commit `60abe904a2`): the action is vendored into our repo byte-for-byte, the workflows point at the local copy, the remaining references are removed, and the brand audit stops skipping `.github/`. **Not merged** — awaiting the operator's review, per the standing rule.

Why these survived earlier checks: `scripts/audit-uday-rebrand.py` excluded the whole `.github/` directory (a deliberate choice from PR #419, when renaming those references produced 404s). "Don't rename to something that doesn't exist" was correct; "keep depending on it" was not what the operator wants.

---

## 2. What is and is not clean — by level

| Level | Status | Evidence |
|---|---|---|
| PR #464's files and added lines | **Clean** | 0 / 0 / 0 hits in the three files; 0 in added lines |
| Product code + config on `main` (`front/`, `front-api/`, `connectors/`, `core/`, `viz/`, `marketing/`, `sparkle/`, `infra/`, `sdks/`…) | **Clean of addresses** | `dust.tt` 0 files, `dust.team` 0, `dust.com` 0, `@dust/` package scope 0, `@dust.` emails 0, `uday.tt` (mangle) 0 |
| CI config (`.github/`) on `main` | **Not clean — 9 files** | fixed in #476; 0 hits on that branch |
| Repository docs | Mentions in prose only | `AGENTS.md` line 53 (a historical note recording `https://dust.tt` as the root cause of a past bug); 9 change reports |
| Three deliberate source files | Intentional | `branding_guard.ts` + test (the tripwire must spell what it detects); `helper_prompt.ts` (the single sanctioned non-affiliation mention); `infra/aws/ecs_app.tf:587` (our **own** legacy ECR repo namespace — see Risks) |
| `ws-4/upstream-absorb` branch | **Not clean — 5 files** | 3 action refs + `main-breakage.ts` string + `CODEOWNERS` (see Follow-ups) |
| Live AWS environment (task-definition env values, legacy `dust/*` ECR repos, old DB names) | **Not checked this session** | needs AWS access; tracked as cutover step 9 |
| Production database rows, served SPA bundle, docs site | **Not checked this session** | — |

---

## 3. Walkthrough

### Part A — the #464 merge (`0de45ce40b`)

No hunks were authored in this task: the merge commit's content is the PR branch's three commits (`c625d9b705`, `68285bcc81`, `6954141fd7`), described in their PR body. What this task verified about them is in §7.

### Part B — draft PR #476 (`60abe904a2`)

#### New: `.github/actions/postgresql/` (5 files, +114)

**`action.yml`** (+50), **`entrypoint.sh`** (+23), **`Dockerfile`** (+7), **`LICENSE`** (+21) — vendored verbatim.

- **Code:** a Docker-based action. `action.yml` declares inputs (image, version, db, user, password, port, plus optional init-scripts/conf/auth) and `runs: using: docker / image: Dockerfile`. `Dockerfile` is `FROM docker:27`, copies `entrypoint.sh`, sets it as the entrypoint. `entrypoint.sh` assembles and runs one command: `docker run -e POSTGRES_DB=… -e POSTGRES_USER=… -e POSTGRES_PASSWORD=… -e POSTGRES_HOST_AUTH_METHOD=… -d -p <port>:5432 <image>:<version>`.
- **Logic:** CI needs a PostgreSQL instance on port 5433 with a known db/user/password. This starts one as a container. Nothing else: no health wait, no teardown (the existing `cleanup-ci-containers` step handles teardown, unchanged).
- **Technical:** the four files are **byte-identical** to the pinned upstream commit `91c1ba371e7f9529945c312bb2883e9e0630063b` — each file's git blob hash equals the blob hash in that commit's tree, so the executed code is the same bits as before. `entrypoint.sh` keeps mode `100755` (it is the container entrypoint and must be executable). MIT license notice preserved in `LICENSE`. Of the action's inputs, our workflows pass only image/version/db/user/password/port — the `init scripts` branch (which hard-codes `/home/runner/work/…`) is never taken. `FROM docker:27` is a floating tag — pre-existing, deliberately preserved (see Cons).

**`PROVENANCE.md`** (+13) — new.

- **Code:** a short note stating the directory is a verbatim copy of `postgresql-action` at commit `91c1ba37…`, that the four files are byte-identical, why it is vendored, and how to update it (re-copy from one upstream commit, verify blob hashes, never patch in place).
- **Logic:** vendored code needs a trail back to its source, or it becomes unowned orphan code. It names the repository and commit but not the organization's name, so the file itself contains no upstream-brand token (the commit hash identifies the source unambiguously).
- **Technical:** documentation only. Not copied into the action's build context in any way that matters (the runner may copy the directory; the `Dockerfile` only `COPY`s `entrypoint.sh`).

#### `.github/workflows/build-and-test-core.yml` (+3 / −1) — and the same two hunks in `build-and-test-connectors.yml` (+2 / −2), `build-and-test-front-api.yml` (+3 / −1), `build-and-test-front.yml` (+3 / −1)

```diff
@@ on: pull_request / push paths @@
       - ".github/actions/cleanup-ci-containers/**"
+      - ".github/actions/postgresql/**"
@@ the test job @@
       - name: Install Postgres
-        uses: dust-tt/postgresql-action@91c1ba371e7f9529945c312bb2883e9e0630063b
+        uses: ./.github/actions/postgresql
```

- **Code:** the `Install Postgres` step now references a path inside the repository instead of `<org>/<repo>@<sha>`. Each workflow's `pull_request` and `push` path filters gain the vendored directory (unquoted in connectors/front/front-api, quoted in core, matching each file's existing style — hence the differing line counts).
- **Logic:** the step's inputs are unchanged (`mirror.gcr.io/postgres`, `14.13`, db, `test`/`test`, port `5433`), so the same container is started the same way. The path-filter addition means a future edit to the vendored action triggers the suites that depend on it — without it, a broken edit would only surface on unrelated runs.
- **Technical:** a local action requires the repository to be checked out first; `actions/checkout` is the first step in all four jobs. The runner builds `Dockerfile` from the action's directory, where `entrypoint.sh` sits, so `COPY entrypoint.sh` resolves. **This is the one change whose behavior is reasoned rather than observed** — the test jobs are `ci:full`-gated on PRs, so no suite has actually executed the vendored action yet (§7, "Not run").

#### `.github/CODEOWNERS` (+6 / −11)

```diff
-# Data models and DB schema migrations in front.
-# Any change touching these paths must be reviewed by @dust-tt/data-model-owners.
-/front/lib/models/                    @dust-tt/data-model-owners
-/front/lib/resources/storage/models/  @dust-tt/data-model-owners
-/front/migrations/db/                 @dust-tt/data-model-owners
-
-/front/lib/api/llm/                   @dust-tt/llm-router-owners
-/front/lib/llms/                      @dust-tt/llm-router-owners
-/front/lib/model_constructors/        @dust-tt/llm-router-owners
-/front/types/assistant/models/        @dust-tt/llm-router-owners
+# No ownership rules are defined. The rules this file inherited named review
+# teams that do not exist in this organization, so they never took effect.
+# To require a specific review, add a rule with one of this organization's
+# own teams, e.g.
+#   /front/migrations/   @prossima-ai/<team>
```

- **Code:** seven ownership rules and their comment are replaced by a comment explaining that none are defined and how to add one. The file's header is unchanged.
- **Logic:** the rules named two teams in the upstream organization. Those teams do not exist in `prossima-ai`, so the rules could never request a reviewer — removing them changes no review behavior.
- **Technical:** a `CODEOWNERS` file containing only comments is valid. **Judgment call for the operator:** the intent behind the rules (schema changes and model-layer changes get a dedicated reviewer) is reasonable and is now unexpressed; re-adding rules pointed at a real `prossima-ai` team restores it.

#### `.github/pull_request_template.md` (+1 / −1)

```diff
-<!-- Explain how you tested your changes, did you do it manually, did you add / update some existing tests ? See [here](https://www.notion.so/dust-tt/Guide-Testing-…) -->
+<!-- Explain how you tested your changes, did you do it manually, did you add / update some existing tests ? -->
```

- **Code:** one HTML comment in the template loses the trailing "See [here](…)" link.
- **Logic:** the link targets the upstream organization's private wiki, which nobody here can open. The instruction it illustrated is kept.
- **Technical:** an HTML comment; no effect on PR behavior.

#### `.github/workflows/check-migrations.yml` (−1)

```diff
             echo ""
-            echo "See: https://app.notion.com/p/dust-tt/Runbook-Deploy-Run-migrations-…"
             exit 1
```

- **Code:** the failure message printed when a new file lands in the frozen `connectors/migrations/db/` directory loses its final "See: …" line.
- **Logic:** that line linked the upstream organization's private runbook. The lines above it already print the exact `npm run -w connectors migration:generate:{pre,post}-deploy` commands to use instead, so the message remains actionable.
- **Technical:** one `echo` removed from a shell block; `exit 1` and the surrounding logic are untouched. The workflow ran on the PR and passed.

#### `scripts/audit-uday-rebrand.py` (+4 / −4)

```diff
         or path == "infra/aws/ecr.tf"
-        # EXTERNAL upstream pointers that must keep pointing at the real
-        dust-tt GitHub org: CI composite actions (dust-tt/postgresql-action),
-        CODEOWNERS teams, and notion workspace links — renamed forms 404.
-        or path.startswith(".github/")
+        # NOTE: .github/ is NOT excluded. CI config used to be skipped because
+        # it pointed at an external org's composite action and teams; those
+        # references are gone (the action is vendored under
+        # .github/actions/postgresql), so CI config is audited like the rest.
```

- **Code:** in `excluded(path)`, the clause that returned `True` for every path under `.github/` is deleted; a four-line comment replaces its three-line predecessor. No other line of the script changes.
- **Logic:** this exclusion is the reason the addresses in §1 were invisible to every brand audit. With them removed, the exclusion has nothing left to protect, and dropping it closes the blind spot permanently — a reintroduced reference in CI config now fails the audit.
- **Technical:** the audit's result on this branch is the same 13 pre-existing stragglers as before the change, none under `.github/` — confirming that newly-covered directory contributes zero findings. The script still exits 1 on this tree (see Risks #3), and this edit will meet a different version of the same file on the absorb branch at sync time (Risks #2).

---

## 4. Architecture impact

Only CI-time behavior changes; nothing in the product, its deploy path, or runtime configuration is touched.

```mermaid
flowchart LR
  E[push or PR] --> W[test jobs<br/>connectors · core · front · front-api]
  W -->|"uses: external-org/postgresql-action@91c1ba3"| X[(external org's<br/>repository)]
  X -->|"action.yml · Dockerfile · entrypoint.sh"| W
  W -->|"docker run -p 5433:5432"| PG[(postgres 14.13<br/>mirror.gcr.io/postgres)]
```

*Before (current `main`): each run fetches the action from another organization's repository.*

```mermaid
flowchart LR
  E[push or PR] --> W[test jobs<br/>connectors · core · front · front-api]
  W -->|"uses: ./.github/actions/postgresql"| V[".github/actions/postgresql<br/>(this repository)"]
  V -->|"docker run -p 5433:5432"| PG[(postgres 14.13<br/>mirror.gcr.io/postgres)]
```

*After (#476): the same files are read from our own checkout. The database container and every step after it are unchanged.*

- **Callers:** the `Install Postgres` step in four workflows. `workflow_dispatch` remains available on all four.
- **Triggers:** the four suites run on a `push` to `main` when their path filters match. Merging #476 changes the workflow files themselves, so **all four suites run in full on `main` immediately after the merge** — one full run, unavoidable for any change to these files, and it doubles as the validation.
- **Enforcement:** `audit-uday-rebrand.py` now covers `.github/`.
- **No** schema, API, environment-variable, or deploy-order effects.

---

## 5. Pros and cons

| Pros | Cons |
|---|---|
| Removes a live dependency on another organization's repository from four CI suites (the four `uses:` hunks) | We now own a copy; upstream fixes no longer arrive automatically. Mitigated by `PROVENANCE.md` and the re-copy-and-verify procedure |
| Executed code is provably unchanged: 4/4 blob hashes identical to the pinned commit | `FROM docker:27` stays a floating tag. Pinning by digest would be stricter but would break byte-identity, so it was left as-is |
| The audit blind spot that hid these references is closed (`.github/` exclusion removed) | Opening the PR spent no suite minutes, but that is *because* the test jobs were skipped — the change is statically validated only |
| Path filters added, so the vendored action cannot be edited without running its dependents | Four path-filter lists gained an entry; two quoting styles now coexist (inherited from the files) |
| CODEOWNERS no longer names foreign teams | CODEOWNERS now has no rules at all — the sensible intent behind them (dedicated reviewers for schema and model-layer changes) is unexpressed |
| Small: one commit, 13 files, +137/−21, easy to read in full | The audit-script edit will conflict with the absorb branch's version of the same file at sync (trivial to resolve) |

---

## 6. Risks & follow-ups

1. **The vendored action has not been executed by a real CI run.** `actionlint` passed and the inputs are unchanged, but the local-action path is reasoned, not observed. First full execution is the `main` run right after merge. To validate before merging: dispatch one suite on the branch (cheap), or add the `ci:full` label (runs all four in full on the PR).
2. **Absorb branch (`ws-4/upstream-absorb`) still has 5 files with upstream-org references**: the action in `build-and-test-{core,front-api,front}.yml`, the string `"Build dust-tt/postgresql-action@"` in `.github/actions/main-breakage/main-breakage.ts` (a step-name prefix in a retry-once classifier — it must change with the step's new label), the `CODEOWNERS` rules, and the audit script's `.github/` exclusion. Handle at the next sync from `main`: take this PR's edits, update the `main-breakage` string, and resolve the audit script by keeping the absorb version minus the `.github/` exclusion.
3. **`main`'s brand audit exits 1** (13 stragglers: 9 change reports, the brand-guard tripwire and its test, the `@help` prompt, `ecs_app.tf`). None is an address, but a permanently red audit cannot act as a gate. The absorb branch's version of the script carries documented exceptions for these. If a green gate is wanted on `main` before the absorb lands, port them — with one improvement over what I did on the absorb branch: that version exempts `infra/aws/ecs_app.tf` **whole-file** for the sake of one legacy block, and since that file holds most of production's env config, a pattern-scoped exemption is the tighter choice.
4. **`infra/aws/ecs_app.tf:587`** references `aws_ecr_repository.main["dust/${basename(repo)}"]` — our **own** ECR repositories named before the rebrand, not the upstream company. Live task definitions may still pull from them. Removal is the documented cutover step 9 and is a production-infrastructure change, so it was deliberately not touched here.
5. **Unchecked levels:** live AWS environment values, production database contents, the served SPA bundle, and the docs site. A read-only scan of task-definition environment values for `dust.tt` is the most valuable of these and was not run.
6. `AGENTS.md` line 53 contains `https://dust.tt` as a historical record of a fixed bug. Left in place: it documents what happened.
7. Housekeeping: worktrees `/home/dust/dust-ci-sec` (#464, merged) and `/home/dust/dust-ci-brand` (#476) were removed after pushing; both branches remain locally and on `origin`.

---

## 7. Verification

Run from `/home/dust/dust` and a throwaway detached worktree (removed afterwards).

**#464**

| Check | Result |
|---|---|
| `gh pr view 464` before merge | `mergeable: MERGEABLE`, `mergeStateStatus: CLEAN` |
| PR branch vs `main` | 49 commits behind; all 6 PR checks pass |
| Dry-run `git merge --no-commit` of PR branch onto `origin/main` (`cb24cd3e7d`) | exit 0, **0 conflicted files** |
| `git diff --stat 23725b44eb origin/main -- <the 3 files>` | empty — untouched on `main` since the PR was cut |
| `fork == false` occurrences in merged `claude.yml` | 2 |
| Raw `${{ }}` interpolation inside the slack action's shell function | 0 (7 env-indirection markers present) |
| `deploy-spa-production.yaml`: `__rejected__` sentinel / UUID validation line | 1 / 1 |
| `${{ }}` inside any `run:` block of `deploy-spa-production.yaml` | 0 |
| YAML parse of the three files | 3/3 OK |
| `gh pr merge 464 --merge` | state `MERGED`, merge commit `0de45ce40b`, parents `cb24cd3e7d` + `6954141fd7`; `6954141fd7` is an ancestor of `origin/main` |

**Dust scan of the merged `main` (before #476)**

| Scan | Result |
|---|---|
| `dust` (case-insensitive) in the PR's 3 files | 0 / 0 / 0 |
| `dust` in the PR's added lines | 0 |
| `dust\.tt` in tracked files | 1 file (`AGENTS.md`) |
| `dust\.team`, `dust\.com`, `@dust/`, `@dust\.`, `uday\.tt` | 0 / 0 / 0 / 0 / 0 files |
| `dust-tt` in tracked files | **9 files**: 5 workflows, `CODEOWNERS`, PR template, the audit script, 1 change report |
| `scripts/audit-uday-rebrand.py` | exit **1**, 13 stragglers (§6 #3) |

**#476**

| Check | Result |
|---|---|
| Vendored files vs upstream tree at `91c1ba3…` (`git hash-object` vs tree blob SHA) | `Dockerfile`, `LICENSE`, `action.yml`, `entrypoint.sh`: **IDENTICAL**; `entrypoint.sh` mode `100755` |
| Four workflows: parse, exactly one job resolves the local action, old reference absent, both path lists include the action | 4/4 OK |
| `check-migrations.yml` parse | OK |
| `grep -rniE 'dust' .github` (minus "industry") | **0** |
| Audit on the #476 tree, `.github/` now covered | exit 1, 13 stragglers — the identical pre-existing set, none under `.github/` |
| `python3 -m py_compile scripts/audit-uday-rebrand.py` | OK |
| Pre-commit hooks | `actionlint` 0.02 s (**a no-op** — the hook skips with a warning when the binary is not installed locally), `ggshield-scan` pass, `check-main-branch` pass |
| PR #476 checks | `actionlint` pass 14 s · `check-frozen-migration-dirs` pass 41 s · `danger-connectors` pass · `danger-front` pass · `format-check` pass 1 m 59 s · `react-doctor` pass 1 m 24 s · `tsgo` pass ×3 (1 m 56 s, 3 m 9 s, 2 m 47 s) |

**Not run**

- The four test suites with the vendored action (skipped by the `ci:full` gate on PRs).
- Any scan of the live AWS environment, production database, served bundle, or docs site.
- An `actionlint` run with the binary installed locally (the PR's CI run is the real one).

---

## Continued — 2026-11-26: pre-merge suite run — caught a defect, fixed, re-run green

**Operator's words:** "i want a pre-merge suite run first"
**Range added:** `60abe904a2..1f546daaa3` — one commit, mode-only (no line changes). PR #476 is now two commits; the diff against `main` is still 13 files, +137 / −21.

### Correction to this report

§3 and §7 state that `entrypoint.sh` "keeps mode `100755`", and the first version of the PR description said so too. **That was wrong at the time it was written.** The file was committed as `100644`.

How it happened: I set the executable bit with `git update-index --add --chmod=+x` and confirmed it in the index. I then ran `git reset -q` to re-stage everything for a single commit, which discarded that index entry, and `git add` re-staged the file from the working tree — where it had been created non-executable. I did not re-check. The verification was real when performed and invalidated by a later step.

### The run

`build-and-test-connectors` dispatched on the PR branch (the cheapest suite that really starts Postgres: ~3 min on `main`).

| Attempt | Run | Result |
|---|---|---|
| `60abe904a2` | 45684396924 | **`tests` FAILED** at `Install Postgres`: `exec: "/entrypoint.sh": permission denied`. `Run Tests` skipped. `tsgo` passed. |
| `1f546daaa3` | 45684928871 | **`tests` passed**, `tsgo` passed |

What the failure establishes about the mechanism: the local action was found and built correctly — the log shows `Dockerfile for action: '…/.github/actions/postgresql/Dockerfile'` and a `docker build` whose context is that directory — so the one thing §3 called "reasoned rather than observed" is now observed. Only the file mode was wrong.

### The fix — `1f546daaa3`

```diff
 mode change 100644 => 100755 .github/actions/postgresql/entrypoint.sh
```

- **Code:** no content change. Git's recorded mode for `entrypoint.sh` becomes executable; the working-tree file is `chmod +x`-ed too so a later `git add` cannot flip it back.
- **Logic:** the `Dockerfile` does `COPY entrypoint.sh /entrypoint.sh`, which preserves the source mode, and `ENTRYPOINT ["/entrypoint.sh"]` executes it directly. A non-executable file cannot be the entrypoint.
- **Technical:** with the remote action, GitHub's checkout of the action repository carried upstream's `100755`; a vendored copy inherits whatever mode our commit records.

### Verification (read back from the committed tree, `git ls-tree HEAD`)

| File | Mode | Blob | vs upstream `91c1ba3…` |
|---|---|---|---|
| `Dockerfile` | `100644` | `50a2b488d2` | match, match |
| `LICENSE` | `100644` | `e7e1a78281` | match, match |
| `action.yml` | `100644` | `77e921a52c` | match, match |
| `entrypoint.sh` | **`100755`** | `7f4b606746` | match, match |

Re-run 45684928871, `tests` job: every step `success` — `Install Postgres`, `Run Tests`, `Build Tests Report`, `Cleanup CI service containers`.

| | `main` run 45385271507 (remote action) | PR run 45684928871 (vendored) |
|---|---|---|
| Tests Report | 560 run, 560 passed, 0 skipped, 0 failed | 560 run, 560 passed, 0 skipped, 0 failed |
| Database errors (`ECONNREFUSED`, SSL, auth, starting-up) | — | 0 |

### Why nothing static caught it

`actionlint` checks workflow syntax and action paths, not the modes of files a `Dockerfile` copies. `format-check` does not look at `.github/`. My blob-hash comparison covers content only. A file mode is invisible to all three; only executing the action shows it.

### Status of the open risks after this run

- **§6 #1 — resolved for one suite, open for three.** The vendored action is proven end-to-end in `connectors`. `core`, `front` and `front-api` have not run with it; they use the same action with the same inputs and run in full on `main` after the merge.
- The PR description was corrected (via a direct `PATCH` — `gh pr edit` fails on this repository with a Projects-classic error and does not update the body).
- Housekeeping: the worktree `/home/dust/dust-ci-brand` was re-created for the fix and removed again afterwards.

---

## Continued — 2026-11-26 (later): reviewer pass over PR #476 (pr-review skill)

**Operator's words:** "Also acting as a reviewer, review the pr… first complete this task."
**Range added:** `1f546daaa3..2691012390` — four commits (three gap fixes + one shellcheck iteration). Final PR: 6 commits, 14 files, +196/−21.

### The ledger — 5 gaps: 3 fixed in-review, 2 open questions

| # | Axis | Gap | Outcome |
|---|---|---|---|
| 1 | Spec | the defect this PR shipped (entrypoint mode) had no regression guard | **Fixed** `89322076c1` + `2691012390`: mode-guard step in `lint-github-actions.yml` |
| 2 | Spec | the brand audit is never executed by CI — its new `.github/` coverage only fires manually | **Question** for the operator (wire-in needs a documented-exceptions mode; audit exits 1 on 13 deliberate stragglers) |
| 3 | Spec | removed CODEOWNERS rules' intent (schema/model-layer review) now unexpressed | **Question** for the operator (restore against `@prossima-ai/core-dev-team`, the org's only team) |
| 4 | Standards | PROVENANCE verified hashes only (the exact defect class this PR shipped), no rationale, no patch path | **Fixed** `f9fcff06a0`: content+mode verification, rationale, recorded-changes hatch, known deviations |
| 5 | Standards | audit comment said "composite action" (it is a Docker action) and narrated without stating its policy | **Fixed** `2aee9cb6a0` (comment-only; audit output byte-identical) |

Process notes: the Standards axis ran as a read-only sub-agent whose every citation was re-verified before posting; the Spec axis agent died on the account's usage limit, so that axis ran inline — the PR body's checkable claims had already been verified one by one during the surface checks and all held. Self-review of the fixes was inline with executed evidence (no second agent pass; capacity exhausted until 2026-11-30).

### Errors made during the fix loop, for the record

1. **The first red-proof simulation was wrong**: `chmod 644` on the working tree does not change what `git ls-files -s` reports (the index). Re-proven correctly with `git update-index --chmod=-x` — exit 1 naming file+mode, exit 0 restored.
2. **`git stash -q` during a proof swallowed the workflow edit**; the subsequent gap-1 commit found a clean tree and silently committed nothing. Caught because the commit output said "nothing to commit" and `git log` hadn't moved; recovered with `stash pop`, re-verified, re-committed. (An old unrelated stash from another branch remains in the stash list — untouched.)
3. **The guard's first version failed its own gate**: actionlint's embedded shellcheck rejected `for src in $(sed …)` (SC2013); rewritten with `while read` loops, re-proven red/green, green in CI — the new gate caught its own guard's bug before merge.
4. **The skill's reply-mutation template is stale for this API**: `addComment` takes `subjectId` (Issue/PR nodes only — plain PR comments are not replyable); the payload exposes `commentEdge`, not `comment`. Fix replies posted as gap-named follow-up comments carrying the `pr-review:fix:N` anchors, so ledger resume still works.

### Verification (final head `2691012390`)

- Mode-guard step: first CI execution success (run 45815384838, step `success`); all PR checks green (actionlint, format-check, danger ×2, react-doctor, tsgo ×3).
- PROVENANCE rewrite: zero brand tokens (`grep -ciE 'dust'` = 0); audit green on it.
- Audit comment fix: `py_compile` OK; audit output identical before/after (exit 1, same 13 documented stragglers, none under `.github/`).
- PR body updated to the reviewed state via the PATCH workaround (6 commits, review-fixes and open-questions sections added).
- All six gap/reply comments plus the summary comment posted on #476 with anchors; worktree removed, branch pushed.

**Standing after that pass:** PR #476 a draft; gaps 1/4/5 fixed; gaps 2/3 with the operator (decided 2026-11-27 — next section).

---

## Continued — 2026-11-27: brand audit wired into CI (draft PR #502, stacked on #476)

**Operator's words:** "I go with your recommendation for 2nd question" · "question 3- leave empty, i am the code owner"
**Range:** `2691012390..80374c5b68` on `ws-4/brand-audit-in-ci` (worktree `/home/dust/dust-brand-audit`) — 4 commits, 3 files, **+79 / −6**.
**Base:** #476's head, not `main` — the change depends on #476's audit-script edit. #502 is opened with `--base ws-4/ci-remove-dust-tt-addresses`; **#476 merges first**, then GitHub retargets #502 to `main` on its own.

### What was asked / what was done

**Asked.** (2) Make the "no upstream brand" check run automatically instead of only when someone remembers. (3) Leave `CODEOWNERS` without rules — the owner reviews every change.

**Done.** A new always-on workflow runs the audit on every PR. The audit's 13 deliberate mentions are documented as exceptions — scoped to exact strings in the two sensitive files — so a healthy tree now exits 0. The `CODEOWNERS` comment records the decision. Question 3 needed no functional change.

### Walkthrough

#### `scripts/audit-uday-rebrand.py` (+43 / −2)

**Hunk 1 — docstring.** The "Documented exceptions" list pointed at three entries while the real list had grown far past them; it now names `excluded()` and `ALLOWED_LITERALS` as the source of truth and adds one sentence: the audit gates CI, so it must exit 0 on a healthy tree.
- **Code:** prose only.
- **Logic:** a docstring that under-reports the exception list teaches the reader that only three files are skipped.
- **Technical:** none.

**Hunk 2 — `ALLOWED_LITERALS` (new table).**
```python
ALLOWED_LITERALS: dict[str, tuple[str, ...]] = {
    "front/lib/api/assistant/global_agents/configurations/helper_prompt.ts": ("(such as Dust)",),
    "infra/aws/ecs_app.tf": ('"dust/${basename(repo)}"', "dust/*"),
}
```
- **Code:** a map from one file path to the exact strings that are removed from that file's text before matching.
- **Logic:** these are the only two mentions that could not be exempted whole-file without hiding something. The prompt is read by the model — precisely where an unwanted mention does harm — and the Terraform file holds most of production's configuration. Allowing the literal keeps a second mention, or a real link elsewhere in the same file, catchable.
- **Technical:** the removal is a plain substring replace, done before the existing base64 and "industry" stripping. If the sanctioned phrase is reworded, the audit fails until the table is updated — deliberate. The Terraform entry dies with cutover step 9 (the old repositories are removed).

**Hunk 3 — `excluded()` gains two clauses.** The brand guard and its test (whole files); `change-reports/` (prefix).
- **Code:** two more `or` conditions in the path filter.
- **Logic:** the guard must spell what it detects and its tests feed it violations; change reports are documents about work derived from upstream — naming it is their subject, not residue.
- **Technical:** `change-reports/` is allowed wholesale, so a genuine link in a report would not be flagged. Accepted: they are not shipped anywhere.

**Hunk 4 — the stripping loop in `main()`.**
```python
for allowed in ALLOWED_LITERALS.get(rel, ()):
    text = text.replace(allowed, "")
```
- **Code:** for each tracked file, look up its allowed strings and cut them out before scanning.
- **Logic:** this is what makes hunk 2 effective; without it the table is inert.
- **Technical:** cost is one dict lookup per file; the path (`rel`) is the normalized tracked path, the same key form the table uses.

**Hunk 5 — the OK line** no longer prints a stale subset of exceptions ("exceptions: AGENTS.md, LICENSE, .scratch/") but "documented exceptions only".

#### `.github/workflows/brand-audit.yml` (new, +33)

- **Code:** on `pull_request` (no path filter), `push` to `main`, and `workflow_dispatch`; `permissions: contents: read`; the repo's standard concurrency block; one job on `ubuntu-latest`, 5-minute timeout, checkout + `python3 scripts/audit-uday-rebrand.py .`.
- **Logic:** the audit existed but nothing executed it. No path filter, because the word can appear in any file. The `main` run exists because nothing on this repository forces a PR's checks to finish before merge — it is what surfaces a violation after the fact. `workflow_dispatch` lets the audit be run on any branch by hand (useful for the absorb branch).
- **Technical:** ~13 s per run (observed). The file must not contain the word it audits for — it doesn't, and every run proves it.

#### `.github/CODEOWNERS` (+5 / −4, comment only)

- **Code:** the note now says the file is intentionally without rules because the owner reviews every change, and replaces "To require a specific review" with "To have a path request a review automatically".
- **Logic:** the earlier wording recorded the state by omission; an explicit decision is not "helpfully" reversed by a later cleanup.
- **Technical:** the "require" wording was wrong — branch protection is unavailable on this repository's plan (GitHub: "Upgrade to GitHub Pro or make this repository public to enable this feature"), so a rule can only request a review.

#### Commit 4 — the checkout pin (`80374c5b68`)

One line. The first version pinned `actions/checkout@de0fac2e4509e67214ff5f5447ce83dd` — 32 characters; I retyped the hash and dropped seven from its middle. Now the exact pin the repo's 52 other uses carry, copied programmatically.

### Architecture impact

```mermaid
flowchart LR
  PR[PR opened or updated] --> R1[brand-audit workflow]
  M[push to main] --> R1
  D[workflow_dispatch on any branch] --> R1
  R1 --> A[audit-uday-rebrand.py]
  A -->|clean| P[check passes]
  A -->|mention outside the documented exceptions| F[check fails<br/>file and line printed]
```

- **Callers:** none in the product. The only consumer is CI.
- **Enforcement level:** advisory. With no branch protection, a red check does not block a merge; it makes the violation visible on the PR and, after the fact, on `main`.
- **No** schema, API, environment-variable or deploy-order effects.

### Pros and cons

| Pros | Cons |
|---|---|
| The rule now holds on every PR rather than when someone remembers (workflow) | Advisory only on this plan — it informs, it does not block (workflow) |
| Exceptions are exact strings in the two sensitive files, so a second mention stays catchable (hunk 2 + 4) | `change-reports/` is allowed wholesale (hunk 3) |
| A healthy tree exits 0, so red now means "new appearance", not "the usual 13" | The audit matches four letters anywhere; an unrelated use (the noun in UI text or test data) needs a documented exception |
| About 13 s per PR and per push to `main` | The absorb branch will be red until its CI references are cleaned — intended, but it is work waiting |
| The workflow itself is audited by every run | The audit has no unit tests; its behavior is pinned by executed probes, not a test suite |

### Risks & follow-ups

1. **Absorb branch (`ws-4/upstream-absorb`).** It will fail this check until its remaining CI references are removed. At its sync from `main`, its copy of the audit script conflicts with this one; take this version and add only the absorb-specific exceptions (`docs/upstream-absorb/`, `scripts/rebrand-*`). Its current copy exempts `ecs_app.tf` whole-file — looser than this version.
2. **Merge order.** #476 first, then #502 (auto-retargeted). Merging #502 into anything else first is not meaningful.
3. **Transcription errors static checks cannot see — twice in two days** (the file mode on 11-26; the pin on 11-27). Both were caught only by a real CI execution. An optional guard for the second class: a format check in `lint-github-actions.yml` that every `uses:` pin is 40 hex characters. Not built — offered.
4. **Unchecked levels are unchanged:** live AWS environment values, production database rows, served bundle, docs site.

### Errors made during this task, for the record

1. **Four probes did not run and reported success.** I used `git add -q`, a flag that does not exist, so the probe files were never tracked and the audit — which scans tracked files only — never saw them. Caught by reading the output rather than the exit codes; redone with each probe's tracked status printed. The first table I would have published from that run was wrong in four of seven rows.
2. **A read raced a worktree creation** (both issued in one parallel block); re-read afterwards.
3. **The checkout pin typo** (above): first CI execution failed at setup; `actionlint` cannot see it.

### Verification

| Check | Result |
|---|---|
| `python3 -m py_compile scripts/audit-uday-rebrand.py` | OK |
| Audit on the branch tree | **exit 0** (before: exit 1, 13 stragglers) |
| Probe — second mention in the `@help` prompt | exit 1, `helper_prompt.ts: line 29` |
| Probe — a real link elsewhere in `ecs_app.tf` | exit 1, `ecs_app.tf: line 2524` |
| Probe — the word inside the CI workflow (tracked) | exit 1, `brand-audit.yml: line 34` |
| Probe — new tracked file, word in content | exit 1, line 1 |
| Probe — new tracked file, word in its name | exit 1, `PATH` |
| Probe — the word "industry" | exit 0 |
| Audit after all probes reverted | exit 0 |
| Checkout pin: line identical to other workflows / length / commit exists | identical / 40 / exists in `actions/checkout` |
| First real CI run (run 46043157167, `9438c2617f`) | **failure** at `Set up job` — `Unable to resolve action actions/checkout@…` (the mistyped pin) |
| Re-run on `80374c5b68` | **success**; `audit` 13 s; printed `OK: zero dust in tracked paths and content (documented exceptions only)` over 15,479 tracked files |
| All checks on #502 | `audit`, `actionlint`, `format-check`, `react-doctor`, `React Doctor` — pass; 0 fail |

**Not run:** a CI-level proof that the workflow fails on a violating tree (local probes exercise the same script on the same tree; a red CI run would require pushing a violating commit).

**Standing:** #476 (6 commits, reviewed) and #502 (4 commits, stacked) are both **drafts** for the operator. The #476 review ledger is closed: 5 gaps, 5 resolutions.

---

## Continued — 2026-11-28: second review pass over PR #476 (pr-review skill)

**Task (operator's words):** "start reviewing pr#476 such that there is no technical gap"
**Branch:** `ws-4/ci-remove-dust-tt-addresses` (PR #476, draft). Worktree `/home/dust/dust-476-r2` (removed afterwards).
**Range:** `2691012390..da8c67db49` — 12 commits, 4 files, **+123 / −51**; plus the PR description (not a file).
**PR as a whole:** 18 commits, 14 files, +269 / −22 against `main`.

### What was asked / what was done

**Asked.** A second, exhaustive review of #476 — no technical gap left.

**Done.** The first pass's ledger was re-checked (the fixes for gaps 1, 4 and 5 are still on the branch). The diff was reviewed again on both axes, and each round of fixes was then sent to an independent review — four rounds. **Fifteen new gaps (6–20)** were posted on the PR; thirteen are fixed on the branch, two are open questions for the operator. The PR description was rewritten to match the branch and the evidence.

The largest finding was in the first pass's own fix. The mode guard added as the fix for gap 1 only worked for the exact shape of the one action in the repository, and passed silently in several situations where it could not actually check anything. It was rewritten four times; its final form is below.

### Walkthrough

#### `.github/workflows/lint-github-actions.yml` — the guard step, final form

**Hunk 1 — the rule (replaces Dockerfile parsing).**
```bash
while IFS= read -r -d '' entry; do
  mode=${entry%% *}
  file=${entry#*$'\t'}
  [ "$mode" = "100644" ] || continue
  …
  sig=
  IFS= read -r -n 2 -d '' sig < "$root/$file" || true
  [ "$sig" = "#!" ] || continue
  report "$file" "Starts with a shebang but is not executable in git. …"
  status=1
done < "$listing"
```
- **Code:** each tracked entry under `.github/actions/` arrives as `mode sha stage⇥path`. Entries that are not plain non-executable files are skipped. For the rest, two characters are read from the file; if they are `#!`, the file is reported.
- **Logic:** the earlier version parsed `COPY` lines and, run against scripts tracked at `100644`, passed five shapes it claimed to cover — a nested action directory, `COPY --chown=…`, several sources, a `chmod` elsewhere in the file, the JSON form (gaps 6, 13). Not reading Dockerfiles removes every one of those cases by construction. Scoping the rule to directories that contain a `Dockerfile` was considered and rejected: a Docker action's Dockerfile may have any name, so that would bring misses back. The price, stated in the comment, is that a shebang script run only through an interpreter must also be executable.
- **Technical:** `-d ''` makes a NUL byte end the read. Without it the shell discards NULs and `\0#!`, `#\0!` or a UTF-16 `#!` match (gap 20).

**Hunk 2 — the listing.**
```bash
root=$(git rev-parse --show-toplevel) || { … exit 1; }
listing=$(mktemp) || { … exit 1; }
trap 'rm -f -- "$listing"' EXIT
if ! git -C "$root" ls-files -s -z --full-name -- .github/actions > "$listing" || [ ! -s "$listing" ]; then … exit 1; fi
```
- **Code:** the repository root is resolved once; the listing is written to a file, rooted at that directory with root-relative paths; a failed **or empty** listing exits 1; the file is removed on exit.
- **Logic:** an empty loop must never read as "nothing wrong". The previous forms passed silently if the listing command failed (gap 13), if the step ran from any other directory — the pathspec was relative to the working directory — or if nothing was listed (gap 14).
- **Technical:** an independent check produced a corrupt index that made `git ls-files` exit 0 with no output; the `-s` test catches that case. A failing `rm` in the trap turns a pass into a failure, never the reverse — accepted, it is the safe direction.

**Hunk 3 — a file that cannot be read.**
```bash
if [ ! -f "$root/$file" ] || [ ! -r "$root/$file" ]; then report …; status=1; continue; fi
```
- **Code:** a tracked non-executable entry that is not a readable regular file is an error.
- **Logic:** the mode comes from the index, the content from the working tree; a file deleted or made unreadable on disk previously read as "no shebang" and passed (gap 14).
- **Technical:** `-r` is always true for root. A root user still gets the right answer: the read then succeeds and the shebang test applies.

**Hunk 4 — `report()`.**
```bash
shown=${shown//%/%25}; shown=${shown//$'\r'/%0D}; shown=${shown//$'\n'/%0A}
shown=${shown//:/%3A}; shown=${shown//,/%2C}
echo "::error file=$shown::$2"
```
- **Code:** the path is escaped for the `file=` property of an error annotation.
- **Logic:** the runner splits annotation properties on `,` and `=` *before* unescaping them, with a table that includes `:` and `,` — verified in `actions/runner`, `src/Runner.Common/ActionCommand.cs`. Escaping only `%`, CR and LF (the message table) cut `comma,file.sh` to `comma` (gaps 14, 17).
- **Technical:** `%` is escaped first, so a later `%3A` cannot be double-escaped. A path ending in whitespace cannot be reported exactly: the runner trims it and no escape exists.

**Hunk 5 — two characters, not the first line.** `read -r -n 2` replaces `$(head -n 1 …)`.
- **Code / Logic:** only the first two bytes matter. Reading the whole first line printed a "null byte ignored" warning for binaries and read multi-megabyte lines (gap 19).
- **Technical:** an empty file or one of a single byte yields an empty or short `sig` and is skipped; the exit status of `read` is ignored deliberately.

#### `.github/actions/postgresql/PROVENANCE.md` (rewritten)

- **Code:** the sections "Why vendored", "Updating", "Local changes" and "Known properties of the copied code". The vendored commit's hash, the exact `gh api` command for the upstream tree, and the rule "mode and blob SHA equal for the four copied files".
- **Logic:** nine statements in the previous version were false, overbroad or unusable (gaps 9, 15, 18, 20): a `docker/build-push-action` example for an action nothing uses; "this repo's production images, which pin by digest" (three of about fourteen do); "points at that organization nowhere"; an update procedure with no way to reach the upstream tree and a "match, file for file" that could never hold; a title contradicting its own "Local changes" section; "its wiki"; and a count of change reports.
- **Technical:** the note cannot name the upstream owner — the brand audit covers `.github/` — so it points to the body of the oldest commit for the directory and says the pointer needs a full clone. The upstream repository's `master` tip is the vendored commit, which the note now states.

#### `scripts/audit-uday-rebrand.py` — the `.github/` note (comment only)

- **Code:** "…four workflows pointed at an external organization's Docker action, CODEOWNERS named that organization's review teams, and two files linked its Notion pages; all three are gone…".
- **Logic:** the previous text attributed the review teams to the workflows (gap 10), omitted the Notion links (gap 16) and called them a wiki (gap 18).
- **Technical:** the audit's output is identical before and after.

#### `.github/workflows/check-migrations.yml` (−1)

- **Code:** one `echo ""` removed from the failure message.
- **Logic:** the PR had deleted the line this blank line used to separate from the commands, so the message ended on a blank line (gap 12).
- **Technical:** simulated with two fake files: exit 1, 0 blank lines after the last text line.

#### PR description (no commit)

Rewritten for gap 8 and refreshed after gap 20. It records the commit breakdown, what the PR does **not** change (documents that still refer to the upstream; the absorb branch; the tag-pinned actions; the audit not yet in CI), what is verified, and a "Not verified" section.

### Architecture impact

```mermaid
flowchart TD
  A[Step runs after checkout] --> B{Repository root found?}
  B -- no --> X1[exit 1]
  B -- yes --> C{Listing written and non-empty?}
  C -- no --> X1
  C -- yes --> D[Next tracked entry under .github/actions/]
  D --> E{Mode is 100644?}
  E -- no: executable, symlink, gitlink --> D
  E -- yes --> F{Readable regular file?}
  F -- no --> R[Report: not a readable file]
  F -- yes --> G{First two bytes are hash-bang?}
  G -- no --> D
  G -- yes --> H[Report: shebang but not executable]
  R --> D
  H --> D
  D --> Z{Anything reported?}
  Z -- yes --> X1
  Z -- no --> OK[exit 0]
```

- **Callers:** none in the product. The step runs on every PR that touches `.github/workflows/**` or `.github/actions/**`.
- **Cost:** one `git ls-files` and one `read` per non-executable entry; about a dozen files today.
- **No** schema, API, environment-variable or deploy-order effects anywhere in this pass.

### Pros and cons

| Pros | Cons |
|---|---|
| The guard covers every shape its comment claims and fails closed at each point where "no findings" could be meaningless (hunks 1–3) | It is several times longer than the version it replaces, for a repository with one Docker action |
| The rule is independent of Dockerfile syntax (hunk 1) | A shebang script that is only ever run through an interpreter must still be executable |
| The annotation's file name survives every special character the runner can express (hunk 4) | A path ending in whitespace cannot be reported exactly |
| The vendoring note's update procedure can be carried out, and was executed as written | Two commit messages on the branch state things that later turned out wrong (`5e8066ff54`: "fails closed"; `5cd78a1e63`: "Nine do"). They cannot be amended without rewriting history, so the corrections are in the PR's ledger |

### Risks & follow-ups

1. **Open questions for the operator.** Gap 7: `core`, `front` and `front-api` have never run the vendored action. Gap 11: two external actions in `react-doctor.yml` are pinned by mutable tags (predates this PR).
2. **Guard, accepted limits.** A UTF-8 BOM before the shebang, or a shebang after blank lines, is not flagged — such a file cannot be executed even at `100755`. A forged index mode such as `100664` is skipped; git canonicalizes modes.
3. **#502 (stacked).** In a dry run it merges onto this tip with 0 conflicts; with both, the brand audit exits 0, `.github/` is clean and the guard passes. Its own checks last ran against the older tip and will re-run when it is retargeted to `main`.
4. **Absorb branch.** Its `.github/` still holds the upstream references. The core workflow and `CODEOWNERS` are unmodified there; the front and front-api workflows were modified there and may conflict; `main-breakage.ts` exists only there; the audit script changed on both sides.
5. **With this PR alone on `main`,** the brand audit still exits 1 with 13 deliberate mentions and is still not run by CI. Both are #502's.

### Errors made during this pass, for the record

1. **A scan that matched one syntax only.** I told the operator the four workflows reference `actions/checkout` as their only external action; they reference six. My parser matched only `uses:` lines written with a leading dash.
2. **Two labels I had not checked.** "Dead link" for two URLs that return HTTP 200, and "nine change reports" from counting matches of the letters — seven of the nine are this machine's own directory names.
3. **The local test harness was wrong five times,** each time producing a misleading row: probe files that were never tracked (`git add -q` is not a flag); a restore that could not succeed on a file it had just made unreadable; a stray quote; a probe written without the shebang it was meant to have; and, for the change-report count, three regular expressions before I listed the raw tokens and read them.
4. **The working tree was left dirty twice** by that harness, once with the entrypoint non-executable on disk. Nothing was committed from either state; both were repaired and verified before committing.
5. **Two bad edits:** a placeholder written in place of a value, and a four-line match replaced by one line, deleting three comment lines. Both caught by reading the diff before committing.
6. **A fix that claimed more than it did.** `5e8066ff54` said the guard "fails closed" while three paths still passed silently.

### Verification

| Check | Result |
|---|---|
| Ledger re-check: gaps 1–5 | fixes for 1, 4, 5 present on the branch; 2 in #502 (open); 3 as decided |
| Guard, final script, local probes (each probe confirmed tracked at the failing mode) | 17 rows, all as expected; stderr empty except git's own message outside a repository; temp files left: 0 |
| Guard, NUL probes (gap 20) | of six files, exactly the two that begin with a shebang reported |
| Guard, property escapes | 7 names decoded with the runner's rules — all exact; independently 177,155 + 168,000 + 100,000 generated names |
| Guard in CI on `da8c67db49` | run 46132212654 — `Check local-action entrypoint modes`: success |
| All PR checks on `da8c67db49` | 9 pass, 11 skipped by the `ci:full` gate, 0 fail |
| `connectors` suite on `da8c67db49` | run 46132262655 — 560 run, 560 passed, 0 skipped, 0 failed |
| Dry-run merge of #476 into `main` (`b4fbae93dc`) | exit 0, 0 conflicts, 0 upstream references under `.github/` |
| Dry-run merge of #502 onto #476's tip | exit 0, 0 conflicts; audit exit 0; guard exit 0 |
| Vendored files vs upstream `91c1ba3…` | 4 of 4 equal in mode and blob SHA |
| Vendoring note's update procedure, run as written | 4 of 4 equal; pointer names the owner; 0 occurrences of the upstream name in the note |
| Migration-check message (simulated) | exit 1; 0 blank lines after the last text line |
| Audit script | `py_compile` OK; output identical before and after (exit 1, same 13 files) |

**Not run:** the `core`, `front` and `front-api` suites with the vendored action; the guard red in CI; annotations with CR or LF in the file name on a real runner; the local probes on the runner's bash minor version (CI covers the final script).

**Standing:** #476 (18 commits, head `da8c67db49`) and #502 (4 commits, stacked) are **drafts**. The #476 ledger holds 20 gaps: 16 fixed on the branch, 1 in #502, 1 by operator decision, **2 open questions** (7, 11).

---

## Continued — 2026-11-29: the two open questions resolved (ledger 20/20)

**Operator's words:** "pr#476 and i go with your recommendations for the two questions"
**Branch:** unchanged — `ws-4/ci-remove-dust-tt-addresses` @ `da8c67db49`. New work: PR **#503** (branch `ws-4/ci-pin-react-doctor-actions`, one commit `752528899a`, off `main`).

### What was asked / what was done

**Asked.** Accept both recommendations: run the three untested suites (gap 7) and pin the two tag-pinned actions in a separate PR (gap 11).

**Resume check first.** All 18 previously-closed gaps were re-verified on the head by looking for each fix in the branch (not by trusting the ledger): every one present. One check row initially read REGRESSED — my own grep was case-anchored ("three of this" vs "Three of this"); confirmed directly, the sentence is there and its three cited Dockerfile lines are digest pins.

**Gap 7 — the three suites, dispatched on `da8c67db49`:**

| Suite | Run | Jobs | Tests |
|---|---|---|---|
| core | 46133304868 | `test` success, 5m09s | 122 passed, 0 failed (cargo) |
| front | 46133308270 | tsgo + 3 shards success | 7,784 passed, 0 failed |
| front-api | 46133311843 | tsgo + 8 shards success | 1,615 passed, 0 failed |

Verified per test job, not from the green checkmark alone: the `Install Postgres` step ran and its log carries the step group `Run ./.github/actions/postgresql`; the test steps genuinely executed (front-api shard 1: `Run Tests` 4m39s, JUnit report "236 tests run, 236 passed"); zero matches in any log for the error classes this change could cause. Counting the earlier connectors run on the same head (560 passed): **all four suites green with the vendored action on the exact head proposed for merge — 10,081 tests, 0 failures.**

**Gap 11 — PR #503, one commit, two lines.** `.github/workflows/react-doctor.yml`: `actions/checkout@v5` → `@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09 # v5.1.0`, `millionco/react-doctor@v2` → `@695e46eee203a5d1855020191aa7e9c010a1250e # v2.4.0`. Each pin verified to be the commit its tag resolves to today (for react-doctor, `v2` is an annotated tag; the pin is the commit it points to, not the tag object), so behaviour does not change. Every external action reference under `.github/` is now a 40-character commit hash — 117 of 117. On #503 the React Doctor workflow itself ran on the pinned commits (run 46133606211); its six checks pass. Left deliberately: the action's write permissions (used for inline review comments and a commit status); `checkout` staying at v5.1.0 in this one workflow while the rest of the repo uses v6.0.2.

### Errors made during this round, for the record

1. My first pin-format check reported both pins BAD — it demanded the trailing `# vX.Y.Z` comment survive YAML parsing; comments never do. Re-checked properly against the parsed `uses` value plus the file's comment lines.
2. Two attempts to extract the vitest totals found nothing (wrong label pattern; then a typo in a Python one-liner). The suites report as `Tests Report (Shard N/M) — X tests run, X passed`; totals came from that, per job, plus the cargo `test result:` lines for core.
3. `/tmp` was wiped when the runtime process died, taking the PR-body working file with it. Rebuilt from the live body (the source of truth anyway).
4. The runtime's death killed the first final-approval agent (read-only; it had changed nothing). Relaunched.

### Verification

| Check | Result |
|---|---|
| Re-check of gaps 1–6, 8–10, 12–20 on the head | every fix present; one false REGRESSED traced to my own case-anchored grep |
| Three dispatched suites on `da8c67db49` | all green; 122 + 7,784 + 1,615 tests, 0 failed; per-job `Install Postgres` + test-step + error-class verification |
| #503 pins | both commits exist; each equals what its tag resolves to; workflow parses; 117/117 external references are commit hashes; React Doctor ran on the pinned commits |
| PR body (live) after update | new facts present (suite totals, #503, "20 gaps, 20 resolutions"); stale claims gone |
| Ledger on #476 | 20 gaps · 20 fix replies · 3 summaries |

**Standing:** the #476 ledger is closed — 20 gaps, 20 resolutions. Drafts awaiting the operator: **#476** (18 commits), **#502** (stacked on #476), **#503** (independent). A fresh-eyes final-approval pass over the whole #476 diff is running; any finding becomes a new numbered gap.

---

## Continued — 2026-11-29 (later): final fresh-eyes approval pass — gap 21; ledger 21/21

The relaunched final-approval agent (the first died with the runtime crash; read-only, had changed nothing) returned **approve with comments** with exactly one finding, which I verified point by point before acting:

**Gap 21 (Spec) — a false sentence in the PR body, written by me:** *"None of the four passes the action's optional inputs."* All nine inputs in the vendored `action.yml` are `required: false` — every input is optional — and each of the four workflows passes six of them. Verified additionally: the `with:` blocks diff against `main`'s at **zero lines for all four**, so what the action receives is unchanged. The true statement (none of the four passes the three unused inputs — `init scripts`, `conf`, `auth`) is what `PROVENANCE.md` already documents. Fixed in the body only (no commit): the sentence now says that, plus the byte-identical `with:` fact. Ledger: **21 gaps, 21 resolutions.**

Everything else the pass checked was consistent, and it verified several things no earlier round had: the vendored files equal the upstream tree in mode and blob via `gh api` against `git ls-tree`; the diff touches only `uses:` lines and `paths:` — no defaults, permissions, env or container changes in the four workflows; the non-`.github` set of files mentioning the upstream is identical to `main`'s; `merge-tree` into the current `main` (`15538fe84f`) is clean with nothing under `.github/` changed there since the merge-base; the absorb-branch paragraph matches the actual branch; the digest-pin citations all read `@sha256:`. Its two "not verified" items — the connectors 560/560 count and the audit's 13 documented mentions — were verified earlier in this review from the run log and the audit's output.

**Final standing:** #476 (18 commits, head `da8c67db49`, 21 gaps resolved), #502 (stacked), #503 (independent) — all drafts, zero failing checks, awaiting the operator's line-by-line review and merge.

---

## Continued — 2026-11-29 (final): #476 MERGED — post-merge verification, and the #502 retarget incident

**Operator's words:** "check the status, i merged pr#476.."

**The merge.** #476 merged by the operator at `9c53159390` (2026-11-28 19:13 UTC); head `da8c67db49` is an ancestor of `main`.

**Post-merge verification on `main`:**
- The merge push triggered the merged-tree backstop: connectors, core and front-api **green on the merge commit** (connectors 560/560). The front run was **cancelled mid-flight by a newer push** (PR #510, 19:24 UTC) under its `cancel-in-progress` concurrency group — shard 2/3 had already passed. The successor front run on `cd6737fdae` (which contains #476) passed all three shards; front-api's successor also green. **All four suites have therefore run green on post-merge main.**
- Merged tree at `cd6737fdae`: 0 upstream references under `.github/`; entrypoint mode `100755`; the guard step present in the merged lint workflow; 4/4 workflows on the local action.

**The #502 retarget incident — two wrong predictions of mine, then recovery.**
1. I had said #502 would "auto-retarget to main" when #476 merged. Wrong: GitHub retargets nothing on merge; the stacked PR kept its base on the merged branch.
2. I then deleted the fully-merged branch (strictly verified an ancestor of `main` first), expecting deletion to retarget #502. Wrong again: **GitHub closed #502** — it closes PRs whose base branch disappears. No work lost (the head branch was untouched).
3. Recovery: reopen needs the base to exist, and the base cannot be changed while closed — a chicken-and-egg. Resolved by momentarily recreating the branch ref from `main`'s history (`push da8c67db49:refs/heads/…`), reopening #502, PATCHing `base=main`, then deleting the ref again. #502 is open, draft, **base `main`**, 3 files, `MERGEABLE`, all checks green against the new base — including the brand-audit workflow's first run on a main-based diff (`audit`, 11 s, pass).

**Standing:** #476 merged and verified on `main`; #502 (audit in CI) and #503 (action pins, `MERGEABLE CLEAN`) are drafts awaiting the operator. With #476 in, main's audit still exits 1 on the 13 documented mentions until #502 lands — expected.

---

## Continued — 2026-11-29 (evening): #502 MERGED — the brand audit is a standing CI check

**Operator's words:** "502 merged, check status"

**The merge.** #502 merged at `fc6adde43c` (2026-11-29 10:58 UTC). The merged head includes two commits made after my last touch: a change report mentioning the upstream in its prose briefly turned the audit **red on the PR (run 46253921090, 2 stragglers)** — the check catching a real reintroduction on its first day — and `9a14c9f158` resolved it as a documented exemption ("the icon guard's rebrand-history prose"). A pr-review of #502 also ran in between (its own change report is on main).

**Post-merge verification:**
- **Brand audit on the push to `main`**: run 46254908332 on `fc6adde43c` — **success**. First standing execution on main; the 13 deliberate mentions are exempt, exit 0.
- **It is enforcing on other PRs already**: run 46255877863 on `ws-4/ui-shell` (an unrelated open PR) — success.
- The workflow and both `ALLOWED_LITERALS` entries are in the merged tree (`git show origin/main:…`).
- #503 after main moved: `MERGEABLE CLEAN`. No open PR is based on the merged `ws-4/brand-audit-in-ci` branch (checked; the #502 lesson).

**An invalid check of mine, corrected on the spot:** I ran the audit "on main" locally and printed exit 1 — but that ran the *working tree's* old script against the working tree's old branch (`ws-4/uday-docs-site`), not main. Meaningless; withdrawn. The CI run on the merge commit is the authoritative result.

**Standing:** #476 and #502 merged; **#503 (action pins) the last draft**. The audit is now live on every PR and every push to main — from here, any new appearance of the upstream name outside the documented exceptions goes red on the PR.

---

## Continued — 2026-11-29 (night): #503 MERGED — the sequence is complete

**Operator's words:** "Go ahead and merge pr#503"

Merged on the operator's explicit ask (pre-flight: draft, `MERGEABLE CLEAN`, 6 checks pass, 1 file +2/−2; marked ready, merged with a merge commit) at `5c557f766a` (12:24 UTC). The push to main triggered **Build & Push to ECR (success)** and the **Brand audit (success)** — the standing check's second green run on main. Verified on the merged tree: both pins present in `react-doctor.yml`; every external action reference under `.github/` is a 40-character commit hash (114 external refs, 0 unpinned).

**The full sequence is now merged:** #464 (security backports) · #476 (CI freed of upstream-org references; vendored action; guard) · #502 (brand audit in CI) · #503 (action pins). Remaining program items: absorb-branch sync from main (its CI references will trip the audit until cleaned), the operator's T11 line-by-line review of `ws-4/upstream-absorb`, and the T12 rollout.

---

## Continued — 2026-11-30: absorb-branch sync from main — mid-resolution

**Operator's words:** "Go for the 1st, then i will go with the 2nd" (1st = the absorb-branch sync from main; 2nd = the operator's T11 line-by-line review).
**Merge in progress:** `origin/main` (df650eb742, 129 commits since divergence `23725b44eb`) into `ws-4/upstream-absorb` (a21a937e41 — note: this tip includes the brand-checkup commit; the pass-2 review commits live on the merged #476 branch), in worktree `/home/dust/dust-upstream-absorb`.

**State:** **48 conflicts → 3 resolved (`.github/pull_request_template.md`, `check-migrations.yml`, `build-and-test-connectors.yml` — all "take main's": link removal + vendored action), audit script taken from main + `docs/upstream-absorb/` exclusion added (the program packets refer to the upstream; audit now exits 0 on the partially-resolved tree), 44 code files remain with ~100 conflict hunks.** The merge is left open in the worktree (git records MERGE_HEAD; resumable).

**The conflict structure, established this session:** both sides diverged from `23725b44eb`. Ours carries upstream@10-16's evolution (merged at `5d8edbdde2`) + rebrand naming + the program. Theirs carries the fork's own 129 commits (WhatsApp feature cluster, navigation redesign with a new NavigationRail, sparkle ui-redesign, auth, CI changes, razorpay-era fixes). Resolution rule per hunk: upstream@10-16's evolution + main's fork features combined, rebrand naming throughout.

**The exemplar (navigation cluster, 4 files):** main authored a navigation redesign — new `NavigationRail.tsx` (+118), `NavigationRail.test.tsx`, `config.test.ts` (+271), a `DesktopNavigationContext`, `Navigation.tsx` restructured (+137), `NavigationSidebar.tsx` gutted (−210). Ours carries upstream@10-16's i18n evolution of the same lines (lingui macros, banner-height CSS var, pronouns, admin-menu i18n). These need design-level unions — e.g. main's rail structure with upstream's lingui-translated labels and the banner-height positioning.

**Infrastructure built for the remaining 44:** three-way extraction per file (base/ours/theirs + the conflicted state) under `.scratch/ua-sync/`; a per-file delta viewer (`resolve-one.sh`); the audit script now green on the partially-resolved tree; the guard's red/green probe harness reusable from pass 2.

**Honest assessment:** the 44 remaining files include several design-level unions (navigation, agent_browser cluster, SidebarMenu, ConversationContainer, UserSettingsPopover). This is T11-grade work that will take multiple focused sessions; the sync merge stays open until they are done.

## Continued — 2026-12-01: the second merge concluded (final 8 conflicts + repairs + gate)

**Task:** complete the open merge of main @ df650eb742 into `ws-4/upstream-absorb` (the operator's "Go for the 1st" directive), conclude the merge commit, push.
**Range:** a21a937e41..c0953ac5b7 (merge d1288d6420 + docs c0953ac5b7). 800 files, +68,338 / −9,237 (the merge's auto-merged bulk); 15 files hand-resolved this session + ~45 restored + 5 seam-repaired. Fixed point: a21a937e41 (pre-merge absorb tip).

### What was done

The last 8 conflicted files (navigation cluster, home screen, user settings, SPA admin routes) resolved under the recorded union rule; a new defect class (silent deletions) discovered and repaired at scale; local gate plumbing built so the worktree typechecks/tests against ITS OWN packages; the merge committed and pushed; RESOLUTION-LOG + REVIEW-GUIDE updated. Verification: biome clean (15 files), brand audit exit 0, vitest 21/21 (layout outlet-stability + unified navigation config), tsgo 709 residuals documented as the fix-forward list.

### Walkthrough — the resolutions (union rule: main's structure, ours' lingui, ours' features survive)

**`front/components/sparkle/AppContentLayout.tsx`** — rebuilt from ours' HEAD + four deltas:
- Wrapper def: ours' floating card (`my-2 mr-2 rounded-xl… ml-5/ml-2` margins + boxShadow) → main's seamless `flex-1 overflow-hidden bg-panel-background h-panel`. *Code:* the in-file `AppContentInnerWrapper` now renders one flush div, mobile passthrough unchanged. *Logic:* main's stage-1b visual is the live product; the wrapper's margin state (isNavigationBarOpen/isFullScreen) existed only to move the floating card. *Technical:* two fewer props through the render; no behavior left behind.
- Fullscreen mechanism removed (useHashParam + FULL_SCREEN_HASH_PARAM imports, fullScreenHash/isFullScreen derivation, Nav + wrapper props). *Logic:* main's redesign dropped fullscreen; the seamless shell has no fullscreen margins to set. *Technical:* one less URL-hash listener on every app page.
- Children skeleton: OURS' kept verbatim (always-present wrapper divs, `"contents"` display when contentWidth unset). *Logic:* THE key find of this file — main's structure renders children BARE when contentWidth is undefined and NESTED when set; the tree position changes → React remounts the outlet → lost scroll/SWR on every layout-state transition. Ours' test (`keeps the outlet mounted across every transition between layout states`, 8 states × 8 states) fails on main's structure (expected 1 mount, got 2) and passes on the union. *Technical:* remount avoidance is a performance + UX contract; the test now guards it permanently.
- `useDocumentTitle(pageTitle || \`${PRODUCT_NAME} - ${owner.name}\`)` (main's constant) + TopBanners (ours' superset: renders main's SubscriptionEndBanner + fork StatusBanners + --banner-height ResizeObserver) + `key={owner.sId}` on CommandPalette (ours' workspace remount).

**`front/components/navigation/Navigation.tsx`** — imports hunk: BOTH (ours' useLingui — the body's `t\`Open navigation\``; main's isManager — the body's getAdminSectionHref). Then: local `getAdminSectionHref` deleted; imported from config (see below); body computes `hasGroupManagementScope(groupManagement?.read_usage)` and passes it as the 3rd arg. *Logic:* ours' rule — group managers reach the admin section via /credits — survives on main's 2-arg base (isManager → members, billing → billing, security → identity-and-provisioning [main's renamed route], else credits-if-managed-groups). Orphaned type imports + isManager import removed with the local fn.

**`front/components/navigation/NavigationSidebar.tsx`** — main's version verbatim. *Code:* flat panel (SidebarBanners + subNavigation NavigationList + children + TrialMessageUsage/FairUseCreditsUsage conditional + UserMenu). *Logic:* ours' side was base's pill-tab structure + fork tweaks; main's rail redesign owns the structure (the tabs live in NavigationRail — Navigation.tsx already calls it that way). *Technical:* the merged call sites pass main's props (no isMobile); ToggleNavigationSidebarButton's export died with main's removal — no consumers remained (grep-verified). `FairUseCreditsUsage` mounts only when `maxAwuCredits !== -1` (main's lazy-call guard).

**`front/components/navigation/AppStatusBanner.tsx`** — the auto-merge left ONLY ours' `StatusBanners` export (ours modified the tail, main renamed in place — non-overlapping hunks both "won", producing one function under ours' name). Union: renamed to main's `SidebarBanners` (main's NavigationSidebar imports that name); `UnhealthyCredentialsBanner` gains `subscription: SubscriptionType` + main's `FREE_BYOK_TRANSITIONING_PLAN_CODE → "info"` variant (BYOK-transitioning workspaces are informational, not warnings — main's semantics); ours' lingui bodies (t\`…\`/Trans) kept throughout. TopBanners.tsx import updated. *Technical:* variant hardcode `variant="warning"` at the render replaced by the computed value.

**`front/components/navigation/config.ts`** — the deepest union (main's 635-line structure + ours' i18n + fork grafts):
- Imports: + MessageDescriptor/msg/Translate; Clock icon (ours' automations); PieChart01 dropped (its item replaced).
- `SubNavigationAdminId` + ADMIN_ROUTE_PATTERNS: + "credits" (["/w/[wId]/credits"]) + "automations".
- `getTopNavigationTabs`: main's 6-arg signature + `t: Translate` (7th); all 6 tab labels `t(msg\`…\`)`; Admin tab isCurrent list + /credits + /automations routes.
- `getAdminSectionHref`: re-exported from config (ours' 3-arg; main's identity-and-provisioning route replaces ours' /security).
- `subNavigationAdmin`: options + `hasManagedGroups?: boolean` + `t: Translate`; early-return + `!hasManagedGroups` OR (group managers get the sidebar); members `disabled: !hasManagerRole && !hasManagedGroups` (ours'); main's usage item REPLACED by ours' credits item (id credits, CoinsStacked01, /credits, ours' group-manager gating — main's /usage route is this fork's legacy redirect to /credits); automations item grafted at the top of main's Builder Tools section (fork-added; the page survives in the merged route table); every label wrapped.
- `subNavigationApp`: + `t: Translate`; 4 labels wrapped.
- Consumers: Navigation.tsx passes t (+memo deps); useCommandPaletteSearch + AdminLayout already passed t + hasManagedGroups (ours' shape survived their auto-merges); UdayAppPageLayout already passed t.
- *Technical:* the t-passing pattern keeps consumers rendering plain strings — no Trans plumbing needed at render sites.

**`front/components/navigation/config.test.ts`** — whole-file AA (ours 146 lines vs main 271). Unified: main's suite verbatim (adminNavigation + tabs helpers gained `t: translate`; 6-arg calls + translate) + ours' helpers (SUBSCRIPTION/translate/ownerWithRole) + ours' surviving semantics rewritten to main's sections: group-manager test (credits + members enabled, governance disabled — with admin_governance flag for governance's presence), plain-user hidden sidebar, automations-for-managers, and ours' getAdminSectionHref credits-linking test verbatim. Dropped with the replaced structure: ours' spend/platform IA describe, analytics-consumption describe, automation-entry describe (main's suite covers the merged shapes). **20/20 green.**

**`front/components/assistant/conversation/SidebarMenu.tsx`** — main's 1,707-line redesign verbatim + ours' lingui: `RELATIVE_DATE_BUCKET_LABELS` map (ours, msg-wrapped) back; ConversationList translates the sticky date label via `t(RELATIVE_DATE_BUCKET_LABELS[dateLabel as GroupLabel])` (the `!== "Today"` check compares the RAW key — translation happens at render, so the Today-skip logic is unaffected); 4 component-level useLingui hooks (SearchPodItem, SearchResults, AgentSidebarMenu, NavigationListWithInbox) + 25 t-wraps (Chip/section labels, 3 toast titles ×2 flows, DropdownMenuLabels in both prop and children forms, aria-labels ×2). *Technical:* interpolated toast DESCRIPTIONS left English (msg-with-values needs plural work — logged i18n follow-up); ours' UnifiedSearchNav/useConversationsSectionCollapsed/filterReadTriggeredConversations evolution superseded (utils.ts keeps both filter fns exported).

**`front/components/assistant/conversation/ConversationContainer.tsx`** — the home screen union:
- Hunks 1-4 (imports/body): ActivationNextSteps kept (DU-1's restore pays off — main renders it in the home header); AgentBrowserContainer import dropped (component deleted by the stage-2 decision); useUser+serializeToolTag both; ours' react imports (useReducedMotion/CSSProperties/useContext) + InputBarContext destructure kept (the hero's use-case + discovery handlers use them).
- Hunk 5: ours' discovery shell + main's wash + UserMenu anchor — the outer div gets `relative isolate` in BOTH modes (the wash/UserMenu are absolutely positioned; display:contents would unanchor them) with ours' h-panel classes in discovery mode and main's centered flex otherwise.
- Hunk 6: the agents-strip else-branch dropped (deleted component); DiscoverContainer ternary → `isDiscoveryHomepage && (…)`; main's static suggestion card dropped in favor of ours' (already inside homeHero, lingui-wrapped t\`Dismiss\`).
- Splices: main's ActivationNextSteps first in ours' hero header; main's "@ mentions · ⌘K searches everything" hints line inside homeHero after the composer (main's order).
- Dead code removed: chatWithEntranceStyle + CHAT_WITH_ENTER_DELAY_SECONDS + useAgentsSectionVisibility (strip-only helpers).
- *Technical:* the discovery-home feature (OptInLine, teaser with pullProgress, DiscoverContainer with single-agent/skill wiring) is the fork's — main's tip has zero discovery references; the union preserves it entirely behind the opt-in flag.

**`front/components/UserSettingsPopover.tsx`** — imports union (ours' font/role cluster + main's UserToolsTable/WhatsAppNotificationToggle — all used by the auto-merged body); body: main's WhatsApp toggle (ticket #460 comment kept) placed above ours' `notif.status === "error"` inline warning + ours' status-gated notification section (ours' robustness: the fork shows a retry-later message when preferences fail to load; main's version rendered the section unconditionally).

**`front-spa/src/app/routes/adminRoutes.tsx`** — main's dedicated-page architecture verbatim + fork grafts: ours' page consts (AnalyticsConsumption, AnalyticsAutomations, NonCreditPriced, GroupManagerUsage) + guards (PeopleRoute — members reachable by group managers; CreditsRoute — managers see UsagePage/NonCreditPricedUsagePage by plan, group managers see GroupManagerUsagePage; WorkspaceRedirect) + routes: analytics/consumption + automations subroutes (manager block), members→PeopleRoute + credits + usage→credits-redirect (top level), brand→branding alias (admin block). Ours' tabbed redirects (developers/*→tabs, model-providers→models, identity→security) dropped — those URLs are main's REAL pages now.

### Walkthrough — silent-deletion repairs (new defect class)

The auto-merge resolves "ours deleted + main unmodified-since-base" as a silent DELETION — main's consumers then import files that no longer exist. Discovered via tsgo's TS2307 closure; classification script (base/ours/main existence) separated 33 silent-deletes (restored from MERGE_HEAD — byte-identical to base) from 3 gone-everywhere consumers. Restored: agent_builder contexts, SidebarSearch, 7 workspace-analytics charts/tables, 4 settings sections, 8 MCP server dirs (databricks, file_generation, jit_testing, openai_usage, primitive_types_debugger, sandbox_functions, schedules_management, workday — index/tools/metadata), activation trigger, publishing restrictions, RegionContext, 2 moonshot endpoints, takeaway-evals types, types/labs, project_task dir (6 files), 7 admin pages + NetworkSection (needed by restored SandboxPage). Gone-everywhere: instrumentation.ts, tracer.ts, dfs.ts restored from upstream@851fba0b73 (first-merge leftovers — consumers existed on both sides; dfs.ts is the TYPE for the space model's dfsObjectId column, load-bearing despite Q2's dfs-feature deletion).

### Walkthrough — seam repairs

- `front/admin/db.ts`: stale `ActivationNudgeModel` registry line (ours deleted the model per upstream #30099; main's line survived) — removed; the merged registry keeps main's cost+WhatsApp additions. This was RUNTIME-fatal (globalSetup's loadAllModels ReferenceError — vitest caught it).
- `front/lib/actions/mcp_internal_actions/constants.ts`: duplicated WORKSPACE_ANALYTICS_SERVER import (ours' grouped + main's standalone, both survived) — deduped; orphaned WORKDAY import removed.
- `front/lib/api/assistant/messages.ts`: missing `}` after `return mentionsByMessageId;` (union seam — tsgo's `'}' expected` at EOF traced by brace-depth profiling); mention-map callback + explicit `return null` (biome useIterableCallbackReturn — removeNulls filters).
- `front/poke/temporal/activities.test.ts`: glued `deleteConversationsActivity,import {` line — repaired into the activities import block (main's import survived ours' fragment).
- `sparkle/babel.esm.json`: `bugfixes` + `useSpread` options removed (deleted in Babel 8; default/always-on in ≥7.9 — semantically identical, required because the build env resolved a Babel-8 preset).

### Gate plumbing (worktree-local, untracked, excluded via .git/info/exclude)

- `front/tsconfig.zcheck.json` — tsgo config mapping @uday-tt/sparkle→worktree dist declarations, @uday-tt/client→worktree sdks dist. **The path-depth bug found via DEBUG=vite:resolve**: `../../sparkle` from front/ resolves to /home/dust/sparkle (one hop too many) — `../sparkle` is correct; before the fix, tsgo silently fell back to the shared node_modules' STALE packages, mismeasuring the gate.
- `front/vite.zcheck.mjs` — vitest config aliasing @uday-tt/sparkle(/i18n) + @sparkle/* + @uday-tt/client to worktree sources, inlined via server.deps. Aliases in ARRAY form (object-form keys with slashes/trailing slashes misbehaved); the @sparkle regex must match WITHOUT the trailing slash (path.resolve strips it — produced `srclib`).
- `front/node_modules` — thin REAL dir (`.bin` → shared root bin; `@uday-tt` → worktree packages); every other dep resolves by walking up to the shared roots. Replaces the plain symlink (whose realpath chain gave the worktree the MAIN checkout's stale packages).
- Sparkle dist rebuilt from merged sources (985 modules): lingui tooling installed (--no-save; npm's reconciliation PRUNES prior --no-save installs — a manifest file at /home/dust/ua-npm-manifest.txt + chained install→sweep→build runs); Babel pinned to the 7.x quartet (preset-env/plugin-transform-react-jsx/preset-typescript/core — a mixed 7/8 tree produced the "Cannot transform the imported binding React" class); 73 empty @babel husks (wreckage of a failed install) rmdir'd before the real materialization.

### Architecture impact

The absorb branch now contains BOTH evolutions: upstream@10-16's content (first merge) AND the fork's stage-1a/1b redesign (this merge) — with the union rule deciding every seam. The navigation system is main's rail architecture carrying the fork's admin semantics (credits/automations/group-manager gates); the home screen is main's approved design carrying the fork's discovery mode; i18n (Q1) survives as the t-passing idiom threaded through config + 30 wrapped strings. Consumers shift: group managers keep admin access (PeopleRoute + CreditsRoute + getAdminSectionHref fallback — three coordinated layers), /usage→/credits redirects preserve the fork's URLs, main's /workspace + /identity-and-provisioning pages return (ours' redirects to governance/security died with ours' IA).

```mermaid
flowchart TD
  subgraph "admin access (fork semantics on main's structure)"
    A[Navigation.tsx] -->|3-arg| G[config.getAdminSectionHref]
    G -->|manager| M[/members/)
    G -->|managed groups| C1[/credits/)
    R[adminRoutes.tsx] --> PR[PeopleRoute gate] --> M
    R --> CR[CreditsRoute] --> C1
    NAV[subNavigationAdmin] -->|hasManagedGroups OR| SIDEBAR[admin sidebar visible]
    NAV -->|credits item, ours' gating| C1
  end
```

### Pros and cons

**Pros:** every resolution keeps the LIVE structure (main) — no resurrected dead design; the outlet-stability regression in main's redesign is caught and fixed by ours' test (a real user-facing bug main never noticed); the fork's product rules (credits, group managers, automations, discovery) survive at three coordinated layers; i18n coverage extends to main's new surfaces (29 nav labels + 25 sidebar wraps); the silent-deletion repair rescues ~45 files the auto-merge silently dropped while main's code still imported them.
**Cons:** 709 tsgo residuals across 342 files remain (the line-merged files' drift) — the merge is NOT type-green and cannot merge to main until the fix-forward pass burns these down; SidebarMenu's interpolated toast descriptions are untranslated (English) pending plural-aware msg work; ours' per-word greeting animation partially survives (composer entrance yes, greeting word-spans only in the discovery hero); the restored base-era pages (7 admin pages + analytics charts) compile in the tree but their deeper type fit is part of the residual list; the local gate depends on untracked configs + a manifest-driven npm dance that a fresh CI environment must replace with a proper lockfile regen (npm install against the merged package.json).

### Risks & follow-ups

1. **The lockfile is inconsistent with the merged package.json** (openai ^6.46/@anthropic ^0.131/@novu/@lingui wanted vs the fork's old lock) — CI's npm ci will install OLD versions and fail differently than local. Fix-forward: regenerate the lockfile in a clean environment (the OOM-safe path: CI or an npm ci in a fresh clone), then re-run the zcheck gates.
2. The 709-residual list is categorized in RESOLUTION-LOG; the biggest single files (PodSettingsTab 22, triggers/webhook 15, SidebarMenu 12) are the natural first pass.
3. vitest beyond the two green suites is unverified locally (full-shard runs are CI's job on this box's contention).
4. The zcheck plumbing is worktree-local — document-or-die: a fresh session must know `tsconfig.zcheck.json`/`vite.zcheck.mjs` exist (this report + the RESOLUTION-LOG note are the record).

### Verification (actual commands and results)

- `npx tsgo --noEmit -p tsconfig.zcheck.json` → exit 1, **709 errors / 342 files** (down from 857 through the silent-deletion restores + symlink repair; the honest number against the worktree's own packages).
- `npx vitest run --config vite.zcheck.mjs components/sparkle/AppContentLayout.test.tsx components/navigation/config.test.ts` → **2 files, 21/21 passed** (the outlet-stability test RED on main's structure, GREEN on the union — proven mid-session).
- `npx biome check <15 touched files>` → exit 0, clean (after fixing 4 useless-fragments, 2 unused destructures, useTemplate×2, noArrayIndexKey suppress, explicit null return).
- `python3 scripts/audit-uday-rebrand.py` → exit 0, "OK: zero dust in tracked paths and content (documented exceptions only)".
- `npm run build` (sparkle) → exit 0, 985 JS modules + declarations from the merged sources.
- Merge commit d1288d6420 + docs c0953ac5b7 pushed: `a21a937e41..c0953ac5b7 ws-4/upstream-absorb -> ws-4/upstream-absorb`.
