# Datadog removal 3/7 — destroy the Datadog infrastructure + agent-image CI machinery (#389)

- **Task (user's words):** "Firstly remove datadog completely-- its not used by us- we do not need it.." — executed as stage 2 of the Datadog removal epic (#386), ticket #389.
- **Date:** 2026-12-15, 14:55–16:05 IST
- **Branch:** `ws-4/datadog-removal-389` → PR #544
- **Range:** `origin/main` (`cb3cf830a6`) … `a95e3136a3` (2 commits)
- **Files:** 29 changed, +33 / −1929
- **Live:** applied from this branch with a saved, checked plan. Nothing running uses any of it.

## 1. What was asked / what was done

**Asked.** Remove Datadog completely. The epic (#386) had already done stages 1 and 2 of its own numbering — every service was moved back to plain CloudWatch logging (#387, #388) and the server-side code purge landed (#391). What remained: destroy the infrastructure, drop the database footprint (#390), purge the browser side (#392), docs and the operator's closure checklist (#393). This report is #389.

**Done.** Everything Datadog owns left Terraform and the account: the stopped agent service and its task definition, log group, security group, two IAM roles with their policies, three secrets, two image repositories, and the agent's access rule on the database security group. The agent image's build machinery went with it (Dockerfile, build matrix entry, resolver component, test harness, the standalone log-exporter tool). Twenty-nine files, almost entirely deletions.

Before the destroy, the spec's guard was satisfied by hand: nine superseded task-definition revisions (plus two old Temporal ones carrying the agent sidecar) still referenced the Datadog secret and were deregistered.

## 2. Inventory — what was found before anything was deleted

Read-only, against the production account and the tree at `main`:

| Where | Finding |
|---|---|
| ECS, 12 services | 11 run one task each; `datadog-agent` at 0 tasks since #423 |
| ECS, all 56 active revisions | No in-use revision has a Datadog container, setting or secret. **11 superseded revisions still did**: `front-api:30`, `front-workers:54`, `connectors:3/6/7/8`, `connectors-workers:8`, `litellm:5`, `oauth:10`, `temporal:5/6`. None in use by any of the 11 running tasks. |
| IAM | two roles, `prossima-prod-datadog-agent-task` and `…-task-execution`; nothing else; no role trusting Datadog |
| Secrets Manager | `prossima-prod-secret-datadog`, `-datadog-db`, `-temporal-datadog` |
| ECR | `uday/datadog-agent` (2 images), `dust/datadog-agent` (8 images) — ~2.6 GB |
| Security groups | `prossima-prod-datadog-agent-task`, referenced by exactly one rule (5432 on `prossima-prod-rds`) |
| Logs | the agent's group (empty); two orphan `/aws/lambda/DatadogIntegration-*` groups from a long-deleted integration stack (6–8 KB, no events) |
| GitHub | one secret, `DD_API_KEY` |
| Repo | 14 Terraform files, 4 workflow files, the agent Dockerfile + config, a test harness, a standalone tool |

No Lambda, dashboard, alarm, EventBridge rule, S3 bucket, SSM parameter or log subscription filter referenced Datadog.

## 3. Walkthrough

### `infra/aws/datadog_agent.tf` — deleted (195 lines)

Held the whole agent stack: log group, security group, task role + policy, task definition, service.

- **Code:** six resources removed; nothing outside the file referenced the log group, role or task definition.
- **Logic:** the file was deliberately standalone so monitoring changes never re-registered app task definitions; deleting it keeps that property — no app task definition changes in this PR.
- **Technical:** the security group was referenced from one place (`rds.tf`) and the two secrets from this file only. The destroy is irreversible for the group and roles; both are trivially recreatable from git if ever needed.

### `infra/aws/ecs_app.tf` — three hunks (−46)

```diff
-    datadog = {
-      name = "${local.name_prefix}-secret-datadog"
-      # DD_API_KEY
-    }
…
-    datadog-db = {
-      name = "${local.name_prefix}-secret-datadog-db"
…
-    datadog-agent = {
-      images     = ["uday/datadog-agent"]
-      log_groups = ["/aws/ecs/${local.name_prefix}-datadog-agent"]
-      secrets    = ["datadog-db", "datadog"]
-    }
```

- **Code:** two entries leave `local.d2_secrets`, one leaves `local.d2_execution`; both are `for_each` maps, so the change destroys `aws_secretsmanager_secret.d2["datadog"]`, `.d2["datadog-db"]`, `aws_iam_role.d2_execution["datadog-agent"]` and its policy.
- **Logic:** shrinking a `for_each` is the intended way to remove a family; no other family's entry changes, so the plan touches no other role or secret (verified: the plan lists exactly these).
- **Technical:** two comments were updated to stop describing the removed family (the execution-policy comment and the logging comment).

### `infra/aws/ecr.tf` — repository list (−2 lines, comments)

```diff
-    "uday/datadog-agent",
…
-    "dust/datadog-agent",
```

- **Code:** both agent repositories leave `local.ecr_repositories`, destroying `aws_ecr_repository.main[...]` and `aws_ecr_lifecycle_policy.main[...]` for each.
- **Logic:** the `dust/` entry was legacy compatibility for task definitions that still pulled the pre-rebrand image; the only one left was the agent's own, which this PR deletes.
- **Technical:** `force_delete = false` is kept, so the repositories had to be emptied first (see §5). The list also feeds the CI push role's policy, which updates in place. Three stale counts in comments ("10 components", "all 10 service repos", "all 8 repos") became count-free.

### `infra/aws/rds.tf` — the agent's rule (−10)

```diff
-  ingress {
-    description     = "Postgres from the DBM datadog-agent task SG"
-    from_port       = 5432
-    to_port         = 5432
-    protocol        = "tcp"
-    security_groups = [aws_security_group.datadog_agent.id]
-  }
```

- **Code:** one inline ingress block removed from the database security group; an in-place update that revokes that one rule.
- **Logic:** the app-task rule above it is untouched; this is the "remaining agent-specific SG ingress" of the ticket.
- **Technical:** this hunk is where the live apply stumbled — see §5.

### `infra/aws/temporal.tf` — the Temporal Datadog secret (−15)

```diff
-resource "aws_secretsmanager_secret" "temporal_datadog" {
-  name        = "${local.name_prefix}-secret-temporal-datadog"
```

- **Code:** the inert remnant secret is removed; the imported `aws_cloudwatch_log_group.temporal_firelens` and its `import` block are untouched, as the epic requires.
- **Logic:** nothing read this secret since #388 reverted the Temporal task definition.

### `infra/aws/scripts/populate_d2_secrets.sh` — no Datadog families (−28)

```diff
-p, m = build("datadog", ["DD_API_KEY"], [])
…
-p, m = build("datadog-db",
-    ["DATADOG_DB_APP_PASSWORD", "DATADOG_DB_TEMPORAL_PASSWORD"], [])
…
-for name in front core oauth connectors litellm web-session datadog datadog-db; do
+for name in front core oauth connectors litellm web-session; do
```

- **Code:** the two payload builders and their names in the publish loop are removed; the header's count became count-free.
- **Logic:** keeps the populate script and the Terraform secret map in step (the contract check proves it: 7 families, 63 keys).
- **Technical:** `.env.aws-prod-d2.local.example` loses the matching commented block. **Found on the way, not changed:** the script builds an `egress-proxy` payload but the publish loop never writes it — pre-existing.

### `infra/aws/scripts/check_d2_secret_contract.sh` — third file handle

```diff
-TF_FILE_3="$SCRIPT_DIR/../datadog_agent.tf"
-TF_FILE_4="$SCRIPT_DIR/../egress.tf"
+TF_FILE_3="$SCRIPT_DIR/../egress.tf"
```

- **Code:** the deleted file is no longer read; the remaining handles are renumbered in step (variable definition, the Python reader, the invocation line).
- **Logic:** the contract still covers every `valueFrom` in the Terraform tree.

### `infra/aws/scripts/deploy_gate.sh` + `test_deploy_gate.sh`

```diff
-KNOWN_SERVICES=(… front-api front-workers datadog-agent)
+KNOWN_SERVICES=(… front-api front-workers)
```
```diff
-echo "-- case 7e: wait accepts the DBM datadog-agent family (spec #283)"
+echo "-- case 7e: wait rejects the destroyed datadog-agent family (#389: stack removed)"
 run_gate wait datadog-agent
-expect_exit_zero "$RC"
+expect_exit_nonzero "$RC"
```

- **Code:** the family leaves the known-services list; the harness case flips from "accepted" to "rejected before any AWS call".
- **Logic:** `UDAY_REBRAND_CUTOVER.md` step 5 quotes this list as a live command; it is updated in the same PR so the runbook does not die on an unknown service.

### `infra/aws/scripts/resolve_build_components.sh` + harness

```diff
-CANONICAL="front-api front-workers core connectors oauth egress-proxy litellm tika web-session datadog-agent"
+CANONICAL="front-api front-workers core connectors oauth egress-proxy litellm tika web-session"
…
-    dockerfiles/datadog-agent.Dockerfile|dockerfiles/datadog-agent/*)
-      SELECTED="datadog-agent"; RULE="datadog-agent DBM thin build (Dockerfile + baked conf.d)" ;;
```

- **Code:** the component leaves the canonical matrix and its file-mapping rule; the harness's `ALL` list, case 12b and the Dockerfile-introspection map follow.
- **Logic:** three lists must agree — the workflow's component options, `CANONICAL`, the harness's `ALL`. All hold the same nine in the same order (the spec reviewer re-checked each).
- **Technical:** a first pass left "10-image matrix" and "all ten" labels behind; the review caught them and they are count-free now.

### `.github/workflows/build-aws.yml`, `test-build-component-resolver.yml`

- **Code:** the `datadog-agent` dispatch option and Dockerfile case are removed; the secret-backend harness step and its six path filters are removed.
- **Logic:** no workflow builds or tests the agent image any more. An unknown component still fails loudly (`*) echo "::error::Unknown component"`).
- **Technical:** the workflow is a shared build-arg input, so merging this rebuilds the image matrix once (known behaviour, see AGENTS.md).

### Deleted files

| File | Lines | What relied on it |
|---|---|---|
| `dockerfiles/datadog-agent.Dockerfile` | 55 | only `build-aws.yml` (case removed) |
| `dockerfiles/datadog-agent/conf.d/postgres.d/conf.yaml` | 99 | the Dockerfile |
| `dockerfiles/datadog-agent/read_secret.sh` | 58 | the Dockerfile and the harness below |
| `infra/aws/scripts/test_datadog_agent_secret_backend.sh` | 192 | one CI step (removed) |
| `tools/datadog-log-exporter/` (9 files) | 1,199 | nothing — a standalone CLI, not a workspace; the epic's "ops tooling" bullet, which no ticket owned, so it rode here |

`.github/actions/postgresql/PROVENANCE.md` cited the deleted Dockerfile as a digest-pinning example; it now cites the two that remain.

## 4. Architecture impact

```mermaid
flowchart LR
  subgraph before["Before"]
    svc[datadog-agent ECS service\ndesired 0] --> td[task definition datadog-agent:1]
    td --> sg[SG datadog-agent-task]
    td --> r1[IAM task role]
    td --> r2[IAM execution role]
    td --> s1[secret datadog]
    td --> s2[secret datadog-db]
    rds[RDS security group] -. 5432 ingress .-> sg
    ci[CI build matrix] --> ecr[ECR uday+ dust/datadog-agent]
  end
```

```mermaid
flowchart LR
  subgraph after["After"]
    rds2[RDS security group] --> app[app-task SG]
    rds2 --> tmp[Temporal task SG]
    appSvc[11 app services] --> rds2
  end
```

- **Who changed behaviour:** no running service. The 11 application services keep their task definitions, secrets and roles. The only shared resources touched are the database security group (one rule revoked) and the CI push role's policy document (two repository ARNs removed).
- **Terraform state:** fifteen resources leave state; `aws_security_group.rds` and `aws_iam_role_policy.gha_build_push["build-aws.yml"]` update in place. A plan for the same 17 addresses afterwards reports no changes.
- **Until PR #544 merges, `main` still declares all fifteen resources.** An apply from `main` would recreate them.
- **Next stages:** #390 (database role and schema), #392 (browser side and the cost-dashboard node that still names the agent), #393 (docs, closure checklist).

## 5. The live apply — what happened

1. **Pre-steps** (`.scratch/aws-cost-400/dd389_pre.py --apply`): refuses to run if any task or deployment uses a target revision. Result: 11 revisions `ACTIVE → INACTIVE`; the only active revision still referencing a Datadog secret was `datadog-agent:1`; both repositories emptied (the first pass left two untagged digests in `dust/datadog-agent`; a second pass cleared them).
2. **Saved plan `dd389target`**, gate `MATCHES`: 0 create / 2 update / 15 destroy.
3. **Apply.** Fourteen destroys and the CI policy update finished within a minute. Then `aws_security_group.datadog_agent` waited about ten minutes: Terraform had started deleting it while the database security group's rule still pointed at it, and AWS refuses that (`DependencyViolation`, retried with backoff). I revoked the one rule by hand — the exact change the plan intended — and the group deleted (`Destruction complete after 9m53s`). Terraform then applied the `aws_security_group.rds` update, which failed: the rule no longer existed. The apply exited 1 with the account in the intended state and Terraform's record one rule behind.
4. **Re-sync.** A targeted plan for `aws_security_group.rds`: `No changes.` Applying that empty plan persisted the refreshed record.
5. **Final plan** for the same 17 addresses: `No changes. Your infrastructure matches the configuration.`
6. **Orphans.** The two empty `DatadogIntegration` log groups were deleted.

**Lesson.** When one change both removes a reference from resource A and deletes resource B, Terraform may start deleting B before updating A. Update A first (a separate apply), then destroy B.

## 6. Pros and cons

**Pros**
- Every Datadog-owned resource is gone from the account and from Terraform; ~2.6 GB of unused images and three unused credentials with it (the three secrets, the two repositories).
- No application task definition was touched; zero service restarts.
- The build matrix loses an image nobody uses — one fewer build on every merge that rebuilds everything (`ecr.tf` list, `build-aws.yml`).
- The guard held: no registered revision referenced a destroyed secret at the moment it was destroyed (`dd389_pre.py` post-check).

**Cons**
- The secrets were deleted with no recovery window (this provider's default): if Datadog were ever wanted again, a new key would be created — consistent with the request, but it is a one-way door.
- Eleven old revisions can no longer be selected for a rollback. They would have failed to start after the secret was deleted anyway, and each service's current revision is untouched.
- Deregistering a revision does not erase it: `temporal:5` and `:6` still carry the Datadog key as plain text in their (now unusable) definitions. The key itself must be revoked on the Datadog side — part of the operator's closure checklist (#393).
- The apply needed one manual step (§5); the plan alone could not have completed.

## 7. Risks & follow-ups

- **Do not apply from `main` until #544 is merged** — it would recreate the fifteen resources.
- **#390:** `init-datadog-dbm.sql` still names the destroyed secret and must go; the `pg_stat_statements` parameters in `rds.tf` stay as general tooling.
- **#392:** `front/lib/api/costs/topology.ts` still declares a `datadog-agent` node (with tests that pin it) — the cost page will list it as "missing" until removed; `core/src/utils.rs:276` still says connectors has the agent sidecar; `DD_CLIENT_TOKEN` references remain in `package-extension.yaml`, `build-canary-image.yml`, `deploy.yml`.
- **#393:** the README passages, the migration manual, the work-history entry, and the operator checklist (close the Datadog organisation, delete the `DD_API_KEY` GitHub secret once no workflow references it).
- **Pre-existing, untouched:** `populate_d2_secrets.sh` never publishes the `egress-proxy` payload it builds.
- **Judgement smells noted by the review, accepted:** one component sits in eight lists (drift is the cost; two harnesses cover most of it); the contract check carries three numbered file handles (a `TF_FILES` array would avoid renumbering).
- Five throwaway `prossima-prod-diag*` task-definition families remain registered from earlier diagnostics — not Datadog, not touched; cleanup candidate.

## 8. Verification

| Gate | Result |
|---|---|
| `terraform fmt -check` | clean |
| `terraform validate` | `Success! The configuration is valid.` |
| `check_d2_secret_contract.sh` | OK — 7 families, 63 keys (connectors 7, core 4, egress-proxy 1, front 40, litellm 1, oauth 9, web-session 1) |
| `test_resolve_build_components.sh` | 45 passed, 0 failed |
| `test_deploy_gate.sh` | 57 passed, 0 failed (case 7e now asserts rejection) |
| workflow YAML (`yaml.safe_load`) | both parse; component options hold nine |
| `bash -n` on seven edited scripts | ok |
| pre-commit hooks (lefthook) | green on both commits |
| PR CI | actionlint, audit, format-check, resolver-harness, danger ×2, tsgo ×3 — all green |
| review (standards + spec, two independent passes) | no blocker; 5 should-fix addressed (`a95e3136a3`), 4 assigned to #390/#392/#393 and recorded on the PR |
| full plan delta vs pre-existing drift | exactly 17 resources caused by this branch: 15 delete, 2 update; nothing else changed |
| saved plan `dd389target` + gate | `create=0 update=2 destroy=15 replace=0`, `VERDICT: MATCHES intended set` |
| pre-step dry run then apply | guard OK (11 tasks, 13 revisions in use, no overlap); 11 revisions deregistered; repositories 0 images left |
| apply | exit 1 — 14 destroys + 1 update done, agent SG deleted after a manual rule revoke, rds SG update failed as a no-op (rule already gone) |
| re-sync of `aws_security_group.rds` | plan `No changes`; empty apply exit 0 |
| final plan, same 17 addresses | `No changes. Your infrastructure matches the configuration.` |
| secrets | 3 deleted outright; `list-secrets` shows none named for Datadog |
| ECR | both repositories `RepositoryNotFoundException` |
| IAM | 36 roles, none for Datadog |
| ECS | 11 services, each at its desired count; no active Datadog task definition; 44 active revisions |
| security groups | agent group `InvalidGroup.NotFound`; RDS group sources = app-task SG + Temporal task SG |
| logs | agent group gone; both `DatadogIntegration` groups deleted; none named for Datadog remain |
| alarms in ALARM | none |
| `/api/healthz`, app page | 200, 200 |

Not run: a Datadog-side check (the organisation is the operator's to close).

**Scripts (untracked, `.scratch/aws-cost-400/`):** `dd_inventory.py`, `dd_inventory_all.py` (read-only inventories), `dd389_pre.py` (dry-run by default; `--apply` executes), plus the existing `tfplan.sh` / `tfapply.sh` / `plancheck.py`. Outputs under `~/.cache/cost400/raw/dd389_*` and `~/.cache/cost400/plans/dd389*`.
