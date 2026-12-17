# Cost-400 convergence catch-up — Terraform audit + the keep-running guard and egress allowlist (#559)

## Header

| | |
|---|---|
| Task | Continue from the completed Datadog removal toward the AWS cutover: audit `main` vs the live fleet, code the remaining deltas, open the catch-up PR (user: *"after this task is done, how we will continue to aws cutover??"* → *"Merge the pr #548 and then we will proceed with the next steps"* → *"i am done with this part, go ahead"*) |
| Date | 2026-12-16 |
| Branch | `ws-4/tf-catchup-400` in worktree `/home/dust/dust-dd392` — PR **#559** (open for review) |
| Range | `974989a45e..895d7bd1b0` — 2 files, +25/−1 (`ecr.tf`, `egress.tf`) |
| Live actions in this task | None. Two full read-only plans + AWS reads. **Nothing applied.** The audit itself prevented a destructive apply (see Findings 1). |

## What was asked / what was done

**Asked.** After the Datadog removal, continue toward the AWS cutover — converge `main`'s Terraform with production so the ~$400/mo architecture is codified, then apply.

**Done.** Two full plans from detached `main` with every planned action enumerated from the plan JSON (log parsing had already mislabeled `delete+create` replacements as deletes once — the JSON is the source of truth). The audit caught that the first plan would have **destroyed the live viz stack** (the viz session had applied it into the shared S3 state from an unmerged branch); that resolved itself when their #557 landed mid-audit. The remaining delta collapsed to two uncoded items — the ECR keep-running guard and the egress allowlist env — now coded in PR #559 with an apply runbook. Three previously-listed catch-up items turned out already converged (sandbox secret wiring, Repo=uday tags, sbx rename declaration) — verified against live, not assumed.

## Findings (the audit's product)

1. **The destructive-apply trap, live again.** Plan at `17eaa9a9d8`: 8 pure deletes = the entire live viz stack (service, task def, log group, IAM role+policy, ALB rule, target group, ECR repo). Root cause: the viz session applied its stack into the **shared S3 state** from an unmerged branch; `main`'s config lacked the declarations. #557 landed while the audit ran; the re-plan at `974989a45e` has zero pure deletes. Lesson recorded: any session applying infra out-of-band creates destroy-traps for every other session until its TF lands.
2. **The 15 "deletes" were replacements.** `actions: ["delete","create"]` = new revisions / renamed repos — reading only `actions[0]` (as my first classifier did) mislabels them. Also two API gotchas: the ECS response field is `logDriver` (request field is `driver`), and this awscli rejects `--include PAYLOAD` (TAGS only).
3. **Front-pair ECR lifecycle guards uncoded.** Live policies (since 2026-11-26) carry `KEEP: keep-running-*` (tagged prefix, count 1000) ahead of the standard 2 rules; config had 2 rules → every plan would replace the guards away. **Fixed in #559**: KEEP rule is now rule 1 of the shared `local.ecr_lifecycle_policy` (fleet-wide guard), priorities bumped; targeted plan proves the front pair is now no-op.
4. **Egress allowlist env uncoded.** `EGRESS_PROXY_ALLOWED_DOMAINS=api.prossimatech.com` live since the E6 cutover; parse site confirmed (`egress-proxy/src/policy.rs`, comma-separated `DefaultAllowlist::parse`). **Fixed in #559** with a coordination comment pointing at the sandbox network-policy test.
5. **Already converged (verified live, not assumed):** sandbox `UDAY_SANDBOX_JWT_SECRET` wiring (`ecs_app.tf:2247` + live task def), `Repo=uday` tags (live services carry them; 66 tag-only updates are state catch-up), `uday/sbx-bedrock` declaration (`ecr.tf:411`; live still has only `dust/sbx-bedrock` — rename is apply-time, runbook in the PR), front task defs byte-identical after the day's `deploy_gate` re-registration.
6. **Benign normalization diffs**: `db_parameter_group.app` (`0→off`, `1→on`), `gha_build_push` policy (single-line JSON reformat), lambda `source_code_hash` repackage.
7. **Operator env files live at the main checkout root** (`/home/dust/dust/.env.aws-prod-*.local`, not `infra/aws/`); the redis file holds a bare hex token (no `KEY=` prefix) — `TF_VAR_redis_auth_token=$(grep -E '^[0-9a-f]{40,}' …)`.

## The apply runbook (in the PR; summary here)

1. Import `uday/sbx-bedrock` first (`create-repository` + `terraform import` + copy the two tagged images), retire `dust/sbx-bedrock` manually — avoids the destroy-then-create rename entirely.
2. Apply 1: tags + lifecycle policies (zero service impact).
3. Apply 2: egress task def + `deploy_gate roll egress-proxy`.
4. Apply 3: the 7 task-def revisions + their services (`deploy_gate deploy core oauth connectors connectors-workers tika litellm web-session`).
5. **Excluded everywhere**: `aws_instance.qdrant_primary` + volume attachment (the standing AMI-replacement noise → Phase 2, separate quiet window).

Post-apply: `main` == production, plan reads "No changes" except qdrant.

## Verification

- Plan at `17eaa9a9d8`: `16 add / 79 change / 23 destroy`, fully enumerated; viz destroys identified and explained (pre-#557 config).
- Plan at `974989a45e`: `14 add / 76 change / 12 destroy`, enumerated: 0 pure deletes; 12 replacements (2 front-pair lifecycle, 2 sbx, 7 task defs, qdrant); creates = viz lifecycle + qdrant volume attachment; updates = 66 tags-only + 10 classified.
- Targeted plan after the edits: front-pair lifecycle **no-op** (delta closed); 17 policies gain the KEEP rule (fleet-wide); viz policy created; egress task-def replacement; `terraform validate` Success, `fmt` clean.
- Hooks on the commit: ggshield + main-branch guard green.

## Risks / follow-ups

1. **#559 must not be applied wholesale** — the runbook's sequencing matters (sbx import before the rename; qdrant excluded from every apply).
2. The viz session's S3-state apply means `main`-based plans will keep drifting if other sessions land infra out-of-band — the audit class repeats. The standing rule stays: enumerate the plan JSON before any apply, every time.
3. `dust/*` legacy ECR repos (9) remain in TF as LEGACY COMPAT until every service rolls onto `uday/*` images (the rebrand-cutover step 9 cleanup).
4. Phase 2 (qdrant AMI) and Phase 3 (operator closeout, budget step-down, secret rotations, secret scanning/GuardDuty, connector retry loops, pod-state alerting ticket) unchanged.

## Continued — #559 merged, applies EXECUTED (2026-12-16 evening): `main` == production

**#559 merged** (03b73cfc1b; a pr-review pass added a docs fix pre-merge). The
apply runbook then ran with two adaptations, both caught by verification:

### Runbook step 1 — sbx (executed, one deviation)
- `uday/sbx-bedrock` created manually (IMMUTABLE_WITH_EXCLUSION + latest
  exclusion + foundation KMS + Phase=E/Repo=uday tags).
- **Image copy skipped after 6 failed attempts**: every pull dies with
  `connection reset` on the multi-GB final blob (WSL2 long-transfer flake;
  small pulls and the ECR API are fine, layers cache across retries).
  Judged safe: E2B templates bake images at build time, no running thing
  pulls from ECR, the images are E5-era historicals. `dust/sbx-bedrock`
  stays intact as an unmanaged orphan (~1-2 GB) — delete manually if ever
  wanted; the next sandbox-image build populates the new repo naturally.
- `terraform state rm` + `import aws_ecr_repository.sbx_bedrock
  uday/sbx-bedrock` — state now manages the new name; the apply's
  destroy-then-create is avoided.

### Apply 1 — executed as ONE apply (24 added / 72 changed / 23 destroyed)
TF's `-target` dependency closure merged runbook steps 1+3: targeting the
secret/log-group/role tag updates pulled the 7 task defs and 6 services in
(`core_migrate` has no service, so it stayed out — fixed separately below).
The `tf.sh` park-list guard refused the saved-plan apply (it can't see
targets inside a plan file) — the guard's own documented
`TF_ALLOW_UNTARGETED=1` was used; the temporal role policy is not in this
plan. Results:
- 17 lifecycle policies now carry the KEEP rule fleet-wide (front pair
  no-op'd first — that was the delta).
- 62 tag-only updates + `Repo=uday` sweep applied; viz got its policy;
  alarm description + DB parameter normalization + lambda repackage in.
- 7 task-def revisions registered (tags + egress env); 6 services rolled
  healthy-first by ECS.

**`core_migrate` fell through the closure** (no service → not pulled; my
target builder excluded all task definitions by design for the old step-2).
Fixed as its own targeted apply: `prossima-prod-core-migrate:2` now
registered with `uday/core:latest` (was `:1` with `dust/core:latest`; ECS
restarts family numbering when every revision is gone — that's why the
destroy+create produced `:1` → `:2`, not `:1` → `:2`... it produced `:2`
from an empty family).

### Post-apply verification
- 12/12 services ACTIVE 1/1 stable (viz intact at :1; front pair at :40/:65
  from the morning roll — untouched by this apply).
- `healthz` 200; **40 CloudWatch alarms, zero firing**.
- `egress-proxy:6` task definition carries
  `EGRESS_PROXY_ALLOWED_DOMAINS=api.prossimatech.com` (live).
- Task defs now on rebrand images: core:11, litellm:8, oauth:13, tika:7,
  web-session:5, egress-proxy:6, core-migrate:2 — `dust/*` ECR repos are
  now pull-free across the fleet (the LEGACY COMPAT list can retire per
  UDAY_REBRAND_CUTOVER step 9).

### The two-flavor credential lesson (state ops)
`tf.sh` assumes `ProssimaWorkspacesAdminRole` from the **default profile**
(base user → role, one hop). My direct `terraform import/state` calls failed
twice before matching it: with `--profile prossima-tf` (role → same-role =
trust-denied) and with no creds at all (ListBucket denied). The working
helper is `.scratch/aws-cost-400/tfenv.sh` (assume from default profile +
export TF_VAR_*). And `tf.sh` itself must run with ambient AWS creds
STRIPPED but TF vars SOURCED — inverting either half fails (missing TF vars
= 254 "No value for required variable"; ambient role creds = chained
assume-role AccessDenied).

### Residual plan after everything
- qdrant set (6 actions) — Phase 2, excluded by design.
- `db_parameter_group.app` echo wart (`off`→`0`, `on`→`1`,
  `apply_method=pending-reboot`) — fixed in follow-up PR **#560**
  (two-line, values unchanged); verified no-op with a targeted plan.

**The cutover is functionally complete**: after #560 merges, a fresh plan
reads only the quarantined qdrant noise — `main` describes production.

## Continued — 2026-12-17: #560 merged, Phase 3 executed

- **#560 merged** (2c4e77ceea; pr-review gap-6 fix rode along). **Cutover
  proof**: a fresh full plan on merged `main` reads exactly the 6 qdrant
  actions and nothing else — `main` describes production. Phase 1 complete.
- **Budget created** (there was NO budget — the Oct one was the deleted
  throwaway): `prossima-prod-monthly-gross-450`, $450/mo gross with
  credits/refunds/tax excluded (the #313 lesson — default CostTypes
  include credits and would track ~$0 forever), 3 EMAIL alerts (80%
  actual, 100% forecasted, 100% actual) to
  `avanish.upadhyay@prossimatech.com` — EMAIL not SNS because the D7
  topic policy allows only root/cloudwatch/events and is TF-managed
  (adding budgets.amazonaws.com belongs in a TF PR if SNS is preferred).
  December forecast $632.73 will trip it honestly (most of the month ran
  at the old rate; January lands at the new one). NOTE: a second budget
  `prossima-prod-gross-monthly-cost` ($650, zero notifications) exists
  from another session — consolidating to one is open.
- **GuardDuty ENABLED** (detector ded140209b…, ap-southeast-2) — 30-day
  trial, then ~$1-5/mo.
- **Repo security**: secret scanning + push protection + secret-scanning
  alerts on the default branch + dependabot security updates — all
  ENABLED via the repo API.
- **Tickets filed**: #561 (pod-state alerting gap), #562 (connector
  retry loops), #563 (stuck agent messages).
- **Secret rotation audit**: RDS-managed master secret — rotation ON,
  30 days, last rotated 2026-12-14 via the `temporal-db-rotation` Lambda
  schedule (healthy). The app family secrets are manual-by-design
  (populate + roll). `prossima-prod-secret-temporal` no longer exists
  (absorbed by the Phase-2 merge) — the rotation Lambda now serves the
  primary's master secret only.

**Program spend position (Cost Explorer gross, credits still mask 100%
of the invoice):** Sept baseline ~$1,924/mo → Oct waves ~$876/mo → after
Phase 2 + removal + Datadog ~$531/mo (Dec 15 settled $17.71/day) —
**~$1,390/mo (~72%) cut**. Phase 3 cuts ~$0 of AWS spend (hygiene/security;
GuardDuty adds ~$1-5/mo). Remaining gap to the $400 target ≈ $130/mo,
next levers = OpenSearch analytics domain review + small-service
consolidation.
