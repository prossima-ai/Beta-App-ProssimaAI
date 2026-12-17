# Change report — PR #572 pr-review round: 3 gaps found, 3 fixed (2026-12-17)

**Task:** `/pr-review pr#572` — user's directive: "make sure nothing gets lost — nothing on code side, nothing on my data side."
**Date:** 2026-12-17
**Worktree:** `/home/dust/dust-cost400-p1`, branch `ws-4/cost-400-phase3-rightsize`
**Review scope:** PR #572 full diff (10 files, +587/−105) vs `origin/main` at `2c4e77ceea`; ledger clean before this round (no prior review comments); CI green pre-round.
**Fix commits:** `dde5af99ea` (gap 1), `029c2a0f08` (gap 2), `090e19f70e` (gap 3), plus this report and a PR-body runbook amendment (PATCH `/pulls/572`).

## Data-side verdict (the user's primary concern)

**Nothing on the data side is lost or put at risk by this PR's diff, verified against ground truth:**

- **qdrant (the vector store)**: the t4g.medium→t4g.small resize already landed LIVE before this PR as an in-place stop/modify/start (0 destroy) with the 50 GB gp3 data volume re-attached, pinned IP kept, and a functional probe green (`COLLECTIONS 200` with the int8-quantized collection intact, `HEALTHZ 200`). The AMI pin (SSM data source → literal) REMOVES the standing data hazard — the old live SSM lookup made every plan compute a replace of the instance holding the vector store; the pinned plan verified `update in-place, 0 destroy`. Termination protection stays on; 30d snapshots stay.
- **Member-account data**: po-management was deleted on operator word with a final snapshot (`po-management-final-20261217`, 20 GB, retained ~$1.9/mo); the other projects' pre-terminate snapshots and ALL S3 buckets are explicitly NOT touched (documented in the change report the PR carries).
- **Spot legs (connectors-workers / tika / web-session / viz)**: no persistent state lives on these tasks — connectors sync state is Temporal + Postgres (activities retry, drain `stop_timeout=120` matches the 2-min Spot window); web-session persists only cookies (a reclaim costs one re-login/OTP, no data loss); tika/viz are stateless with caller retries. front-api/front-workers/core/oauth/litellm/connectors stay on-demand.
- **Fleet databases / storage untouched**: RDS, Redis, OpenSearch, S3, the migrate one-offs' SQL — no diff hunks touch them; the ARM64 flip of migrate defs changes the container arch, not the SQL.

## The ledger

| # | Axis | Finding | Status |
|---|---|---|---|
| 1 | Spec | `latest-arm64` NOT excluded from ECR tag immutability → arm64 roll fails `ImageTagAlreadyExistsException` from the 2nd main push; `:latest-arm64` freezes at the merge digest; all flipped services stop receiving deploys | **fixed** `dde5af99ea` + runbook step |
| 2 | Standards | `BUILD_ARM64` kill-switch documented as pre-flip brake only; post-flip it silently freezes fleet deploys (amd64 rolls a tag nothing pulls) | **fixed** `029c2a0f08` |
| 3 | Standards | The ARM64 apply gate lived only in PR prose; the applied artifact (`ecs_app.tf`) carried no warning — an apply during the post-merge build window would CannotPullContainerError all 11 services at once | **fixed** `090e19f70e` |

**Dropped candidates (with reasons):**
- *viz missing from the build matrix* — false alarm from a stale checkout; origin/main's `resolve_build_components.sh` CANONICAL includes `viz` (verified at `origin/main` line 56), and the PR doesn't touch the resolver.
- *web_session Spot "re-login, not data loss" claim* — held up: cookies are the only persistent session state, saved to the front DB; the in-file comment is honest.
- *tika memory cut vs the Oct wave-3 "OCR load test" gate* — the 14d memory window includes the Dec 4–7 real 100%-CPU parse-burst days (0.51 GB peak during real work — stronger than a synthetic load test); 2 GB holds ~4× the measured peak; operator-approved in the PR.
- *PR body arithmetic (~$396 vs 397.1)* — tilde rounding, not a gap.

## The fixes, through the three lenses

### `infra/aws/ecr.tf` — exclusion filter `latest` → `latest*` (gap 1)

- **Code:** one attribute value + comment block on `aws_ecr_repository.main` (the `for_each` covering all 10 fleet repos).
- **Logic:** IMMUTABLE_WITH_EXCLUSION with an exact `latest` filter leaves `latest-arm64` immutable; AWS returns `ImageTagAlreadyExistsException` on an immutable-tag push (docs-pinned), and the roll step's tolerance grep (`ImageAlreadyExistsException`) demonstrably misses that string (`echo 'ImageTagAlreadyExistsException' | grep -q 'ImageAlreadyExistsException'` → exit 1, reproduced locally) — so the roll would fail loudly, CI goes red, and every flipped service freezes at the merge digest from the second main push onward. `latest*` (WILDCARD) matches exactly the two rolling tags; SHA (hex) and semver (`v`-prefixed) tags cannot start with `latest`, so the tamper-proof surface is unchanged.
- **Technical:** provider v6 updates exclusion filters in place via `PutImageTagMutability` — 0 destroy. The runbook (PR body) gains the apply ordering: ECR exclusion FIRST (build #1 creates the tags green; the ECR apply must land before build #2). `uday/sbx-bedrock` deliberately untouched — host-built, no arm64 leg, separate resource.

### `.github/workflows/build-aws.yml` — kill-switch post-flip warning (gap 2)

- **Code:** 9 comment lines inside the `resolve-components` `BUILD_ARM64` env block.
- **Logic:** the switch's semantics invert after the flip: pre-flip it's a runner-availability brake; post-flip `off` = deploy freeze for every `:latest-arm64` service (the arm64 leg is what rolls that tag; amd64 keeps rolling `:latest`, which nothing pulls). The comment now names the recovery: flip affected services back to `:latest` + `X86_64` first.
- **Technical:** comments are stripped by YAML parsers — the structural check validates the parsed shape (single BUILD_ARM64 env step, `archs` output, component×arch matrix) and grep verifies the comment text in the raw file.

### `infra/aws/ecs_app.tf` — in-file apply gate at D2-2 (gap 3)

- **Code:** 8 comment lines in the D2-2 header block.
- **Logic:** the gate existed in three prose artifacts (PR body, change report, AGENTS.md) but not in the file an infra apply session opens. From merge onward, main's TF says `:latest-arm64` + `ARM64` for all 14 defs; any apply during the post-merge build window (cold arm caches, ~1–2h) re-points all 11 services at nonexistent images. The gate now travels with the artifact; after the flip completes it reads as the historical gate.
- **Technical:** comment-only; the blocking condition (post-merge build completion) is not observable from TF, so an artifact-local guard is the strongest available form. The verify command is inline (`aws ecr describe-images --repository-name uday/<svc> --image-ids imageTag=latest-arm64`).

## Architecture impact

None — all three fixes are guardrails (one TF attribute widening the mutable-tag set to the rolling-tag family it was always meant to cover, two comment blocks). The data-flow diagram of the underlying PR is unchanged; the ECR repo's tag contract now matches what build-aws.yml's roll step already assumed.

```mermaid
flowchart LR
  P["main push #1<br/>(merge commit)"] -->|"arm64 leg puts<br/>:sha-arm64"| R(("uday/* repos<br/>IMMUTABLE_WITH_EXCLUSION<br/>latest* excluded"))
  P -->|"amd64 leg rolls :latest"| R
  P -->|"arm64 leg rolls :latest-arm64<br/>(creates it — green)"| R
  Q["main push #2+<br/>(any change)"] -->|"arm64 roll NEW digest<br/>onto existing tag"| R
  R -->|"latest* excluded →<br/>put-image MOVES the tag ✓"| OK["flipped services<br/>keep receiving deploys"]
```

## Pros and cons

**Pros**
- Closes the one mechanism that would have broken the entire ARM64 migration on the second push after merge (loud CI red + silent fleet freeze at the merge digest).
- The apply gate now lives where applies happen; the kill-switch carries its post-flip consequence (house style: levers record consequences + revert path).
- Runbook ordering is now correct end-to-end: merge → build #1 green → ECR exclusion apply → build #2+ green → flip waves.

**Cons**
- `latest*` is a prefix contract: any future tag deliberately named `latest-something` becomes mutable by construction. Accepted — the rolling-tag family is exactly what should be mutable, and the in-file comment records the reasoning.
- The in-file gate is still prose (TF cannot observe build completion); enforcement remains procedural.

## Verification

| Check | Command | Result |
|---|---|---|
| TF format | `terraform fmt -check -recursive` (worktree `infra/aws/`) | exit 0 |
| TF validity | `terraform validate` | `Success! The configuration is valid.` |
| Workflow structure | `yaml.safe_load` + asserts (BUILD_ARM64 env step ×1, `archs` output, component×arch matrix) | pass |
| Workflow comment | `grep -c "POST-FLIP WARNING"` on the raw file | 1 |
| Gap-1 reproduce | `echo 'ImageTagAlreadyExistsException' \| grep -q 'ImageAlreadyExistsException'` | exit 1 (old tolerance misses the immutable error) |
| ECR semantics | AWS docs (image-tag-mutability): immutable push → `ImageTagAlreadyExistsException`; `put-image-tag-mutability` accepts exclusion filters (in-place update) | pinned in gap comment |
| PR checks | `gh pr checks 572` on the fix commits | actionlint + format-check green (re-run on push) |
| Not run | Live ECR write test (would need the prod deploy role; the docs-pinned API semantics + TF validation are the named checks) |
