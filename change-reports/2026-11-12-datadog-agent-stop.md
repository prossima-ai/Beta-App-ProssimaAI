# Change report — datadog-agent stopped (ECS desired_count 0)

| | |
|---|---|
| **Task** | "Stop the datadog such that all other services and the platform stay healthy and live without any issue" (plan approved in-session) |
| **Date** | 2026-11-12 |
| **Branch** | `ws-4/datadog-agent-stop` (worktree `/home/dust/dust-datadogstop`, off `origin/main` @ `4e7e8451`) → **PR #423** |
| **Files** | `infra/aws/datadog_agent.tf` (+5/−1); live AWS state: `prossima-prod-datadog-agent` desired 1→0 (out-of-band CLI) |
| **Verification** | PRE 05:24Z 12/12 services 1/1, 0 alarms, healthz 200 → stop 05:28Z (0/0 within 10s) → POST 05:29Z 11 siblings identical 1/1, datadog 0/0 steady, 0 alarms, healthz 200 |

## What was asked / what was done

**Asked:** stop the datadog-agent with zero impact on the platform, plan reviewed first (approved via plan mode).

**Done:** declarative `desired_count = 0` committed via PR #423; the live stop executed **out-of-band** (`aws ecs update-service --desired-count 0`) after the TF targeted plan tripped its own safety gate. All 11 sibling services and healthz verified byte-identical before/after.

## Walkthrough

**`infra/aws/datadog_agent.tf`** (the only file hunk):

```diff
   launch_type     = "FARGATE"
+  # Stopped (2026-11-12, #311 close-out / #389 direction): the agent duplicates
+  # the live CloudWatch+SNS alerting layer and ships DBM to Datadog while the
+  # SaaS plan is being cancelled. Restart = flip back to 1 + apply (or
+  # deploy_gate.sh roll datadog-agent). Full stack removal rides #389.
-  desired_count   = 1
+  desired_count   = 0
```

- **Code:** the ECS service resource now declares zero tasks; task def, SG, IAM roles, log group, and secrets all remain intact (destruction is #389's scope).
- **Logic:** makes the live stop declarative — TF state (desired=1) and live (0) drift until the next operator-window apply, which is the documented TF-drift-benign pattern (connectors-workers `:8` / litellm `:5` precedent). Nothing reverts it in between: no `aws_appautoscaling_*` exists anywhere, the D7 alarm map excludes datadog-agent, and `deploy_gate.sh` rolls never touch desired counts.
- **Technical:** saves ~$11.5/mo Fargate. The potentially larger Datadog SaaS bill (DBM per-database fees) is billed by Datadog directly and remains until the operator cancels the plan.

**The gate trip and pivot** (the load-bearing decision of this task):

- Targeted plan `./tf.sh plan -target=aws_ecs_service.datadog_agent` returned **1 add / 12 change / 1 destroy** — not the gate's "exactly one in-place update, zero destroys".
- Enumeration via `terraform show -json`: 8× `aws_iam_role_policy.d2_execution` updates + a `delete+create` of the task definition = **merged-but-never-applied #422** (execution-role-legacy-pull, merged after the last infra apply) riding the target's dependency graph; a full apply from main additionally carries the razorpay-era defs whose apply belongs to the operator key window (#278 boot-block class).
- Applying that plan would have bundled live IAM changes into a promised-zero-collateral stop — so the stop moved to the surgical CLI call and the TF change became config-only.

## Architecture impact

```mermaid
flowchart LR
  subgraph before
    A[datadog-agent task 1/1] -->|DBM polling 5432| RDS[(RDS app + temporal)]
    A -->|metrics/API key| DD[Datadog SaaS]
  end
  CW[CloudWatch 19 alarms + SNS] -.unchanged alerting layer.- Platform[11 services]
```

The agent was a passive observer (metrics + DB polling); its removal changes nothing on any request path. The `rds.tf:140` SG ingress keyed on the agent SG remains (inert, no tasks) until #389.

## Pros and cons

**Pros**
- Zero collateral by construction: stop executed as one ECS API call, verified against a byte-identical sibling snapshot.
- Config converges declaratively via PR #423; rollback is one line / one CLI call.
- Gate did its job — surfaced the pending #422 bundle before it shipped disguised as a one-liner.

**Cons**
- TF drift (state desired=1 vs live 0) until the next operator-window apply; a careless full apply before PR #423 merges would flip the agent back to 1.
- The task def / secrets / SG / ECR repo still exist and ECR keeps building `dust/datadog-agent` images (harmless, #389's scope).
- Datadog SaaS billing continues until the operator cancels — invisible to Cost Explorer.

## Risks & follow-ups

- **Operator:** check datadoghq.com → Billing and cancel/downgrade before the next cycle (the possibly-$30–80/mo hidden bill).
- **#389** owns full destruction after a soak + plan-cancellation confirmation (task def, SG + rds.tf ingress, IAM roles, log group, `d2["datadog"]`/`d2["datadog-db"]` secrets, ECR repo).
- Next full infra apply should bundle: razorpay trio (#338 window), #422 execution policies, and this PR — one deliberate window, not piecemeal.
- Stale comment noted during exploration (datadog_agent.tf:13-14 claims temporal-DB SG ingress that temporal.tf does not grant) — left for #389's rewrite.

## Verification

- `tf.sh plan -target=aws_ecs_service.datadog_agent` → **gate tripped** (1/12/1) — plan NOT applied; saved plan deleted.
- `aws ecs update-service --desired-count 0` → accepted; poll: `desired=0 running=0 pending=0` within 10s; service events: `has stopped 1 running tasks` → steady state.
- PRE (05:24Z) / POST (05:29Z) snapshots: 11 sibling services identical (1/1 ACTIVE each), alarms in ALARM: NONE both times, `curl /api/healthz` = 200 both times.
- PR #423 pushed from clean worktree off origin/main; lefthook pre-commit passed (nvm PATH in-shell, the documented gotcha).
