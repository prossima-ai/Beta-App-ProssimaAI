# Change report — cost-400 Phase 2 removal (stopped Temporal DB + retired cache node destroyed)

**Task:** "finish Phase 2 — the removal change (owed before Dec 20)" — destroy the idle resources PR #542 left behind and record the removal in the tree.
**Date:** 2026-12-15 (edits ~12:45–13:05 IST, plan gates 13:10–13:30, apply 13:33–13:39 IST, verified 13:42 IST).
**Branch:** `ws-4/cost-400-phase2-removal` off `main` (`7c725aa1bf`, the just-merged #542). Commits `6f2d596375` (removal) + `0a0d9a58cb` (AGENTS.md). **PR #543 open** for the owner to merge.
**Range:** `7c725aa1bf..0a0d9a58cb`, 7 files, **+122 / −357**.
**Applied live:** yes — plan `p2removal`, apply `0 added, 2 changed, 5 destroyed` in 320 s.

## 1. What was asked / what was done

Phase 2's merge kept two rollback copies running (idle) with a promise: a separate reviewed change destroys them before RDS auto-restarts the stopped instance (stop 2026-12-14 + 7 days ≈ Dec 21). This change is that promise kept. The owner deleted the redundant 2026-08-19 manual snapshot that squatted on the `-final` snapshot name; deletion protection and `prevent_destroy` were broken deliberately, in the reviewed order; the destroy took its own final snapshot; every removed resource's story is recorded as a tombstone in the tree.

## 2. Walkthrough

### `infra/aws/temporal.tf` — three hunks

**Hunk 1 — the security group (was lines 132–157) → 2-line tombstone.**
*Code:* the whole `aws_security_group "temporal_db"` block (5432 ingress from the temporal task SG, open egress) is deleted; a comment names the destroyed SG id.
*Logic:* the SG admitted only the temporal task to the old instance on 5432 — after the instance is gone it guards nothing; keeping its definition would leave an orphan security group in the account and in state.
*Technical:* the SG carries no references from other resources (verified by grep), so its destroy has no ordering constraints beyond the instance's.

**Hunk 2 — the stateful substrate (was lines 160–326) → the removal tombstone.**
*Code:* the long "(2) The stateful substrate" comment, the `aws_db_subnet_group.temporal`, `aws_db_parameter_group.temporal` (six-parameter DBM group with `force_ssl=0`), and `aws_db_instance.temporal` (db.t4g.small, gp3/20 GB, CMK-encrypted, RDS-managed master secret, `final_snapshot_identifier = …-temporal-db-final`, `prevent_destroy`) — all deleted; replaced by a tombstone naming what was destroyed, why (merge, zero service, 7-day auto-restart), the break-glass facts (deletion protection flipped off out-of-band; final snapshot taken by the destroy after the August snapshot was cleared) and the two snapshots of record.
*Logic:* this is the break-glass the resource's own comment demanded — "flip prevent_destroy to false IN CODE AND set deletion_protection=false" — executed as one reviewed change rather than two, because a *removed* resource cannot receive an in-place update first: Terraform goes straight to destroy, so the protection flip had to happen out-of-band seconds before the apply (documented in the tombstone).
*Technical:* deleting the whole block removes the `prevent_destroy` lifecycle with it — that is the sanctioned mechanism; the RDS-managed master secret is deleted by RDS itself with the instance (TF never tracked it); `delete_automated_backups` default (true) removes the 7-day automated backups while both manual snapshots persist.

**Hunk 3 — the execution-role policy (was lines ~449–456).**
```diff
-          aws_db_instance.primary.master_user_secret[0].secret_arn,
           aws_db_instance.temporal.master_user_secret[0].secret_arn,
```
*Code:* the `Resource` list of `aws_iam_role_policy.temporal_task_execution` loses the destroyed instance's secret ARN; the comment now says "scoped to exactly one".
*Logic:* the policy's whole job is letting the temporal task read the master secret it boots with — the app secret. The dead ARN granted read on a secret that ceased to exist.
*Technical:* in-place policy update, no task restart (inline policies are fetched at call time by STS). This is the hunk the first plan missed — see §4, gate v1.

### `infra/aws/elasticache.tf` — the cache group (was lines 126–173) → tombstone
*Code:* `aws_elasticache_replication_group.cache` (cache.t4g.micro, single node, TLS+AUTH, CMK, shared SG/subnet group, `prevent_destroy`) deleted; tombstone records the merge wiring (`REDIS_CACHE_URI` → main endpoint db `/1`), the zero-client evidence, the rebuild story (re-create from git history + re-point the secrets), and that the shared SG and subnet group stay with the main group.
*Logic:* the group was "rebuildable cache" by its own definition — no snapshots existed and none were needed; its `prevent_destroy` break-glass is exactly this reviewed removal.
*Technical:* no final snapshot is taken (ElastiCache group had none configured); the main group's own `prevent_destroy` is untouched.

### `infra/aws/outputs.tf` — `redis_cache_endpoint` output removed; `redis_main_endpoint` description updated
*Code:* the output that pointed at the destroyed group is gone; the main endpoint's description now carries the db-`/1` note and the removal date.
*Logic:* an output referencing a destroyed resource would fail every future plan (`Attempt to get attribute from null value` guarded by `try()`, but the output would emit null and mislead).
*Technical:* no consumer: `populate_d2_secrets.sh` composes `REDIS_CACHE_URI` from `redis_main_endpoint` since the Phase 2 fix (grep-verified).

### `infra/aws/variables.tf` — 9 variables removed
*Code:* `redis_cache_node_type` and the eight `temporal_db_*` variables (engine version, engine major, instance class, allocated storage with validation, multi-az, backup retention, deletion protection, skip-final-snapshot) deleted; two comments mark the spots.
*Logic:* variables whose only consumers were the destroyed resources are dead code; leaving them would let a future edit reference nothing.
*Technical:* `terraform.tfvars` set three of them — those pins had to leave the same change or every future plan would fail with "undeclared variable" (they did, see below). `temporal_bootstrap_image` (the auto-setup task's image) deliberately **stays** — the bootstrap task definition remains for fresh-clone scenarios.

### `infra/aws/terraform.tfvars` — 3 lines removed
*Code:* `temporal_db_multi_az`, `temporal_db_engine_version`, `temporal_db_engine_major` gone; the Phase C5 comment now says the pins left with the instance and points at `db_engine_version` for the app instance.
*Logic:* keep tfvars and variables in lockstep — the undeclared-variable failure mode above.

### `infra/aws/README.md` — four passages to past tense
*Code:* the Redis section's cache bullet (RETIRED → REMOVED, with the merge's measurements kept as history), the C5 merge paragraph ("kept STOPPED until its removal change" → destroyed, with both snapshot names), the C5 Teardown (the break-glass recipe → the fact it was executed, and the new rollback procedure), and the C5 Cost (the stopped instance's ~$2–3/mo line gone; **~$13/mo → ~$10/mo**; the cache node's ~$17.5/mo noted as left with the same removal).
*Logic:* the README is the ops source of truth — a Teardown section describing a recipe that no longer applies would send the next operator hunting for resources that don't exist.
*Technical:* all four passages now name the snapshots and the one thing that changed permanently: rollback is snapshot-restore, not a flip.

### Untracked artifacts (not in the PR)
`.scratch/aws-cost-400/raw/` gained nothing new; plan/apply logs live in `/home/dust/.cache/cost400/{plans,logs}/` (`p2removal*`); the change report is this file.

## 3. Architecture impact

```mermaid
flowchart LR
    subgraph before["BEFORE (post-merge, pre-removal)"]
        T1[temporal ECS task :15] -->|TLS, app secret| P1[(app RDS\nprimary: temporal + temporal_visibility)]
        T1 -.stopped, 0 connections.-> D[(temporal-db\ndb.t4g.small STOPPED)]
        F1[front-api / front-workers / connectors / connectors-workers] -->|db /1| M1[(main Redis 384MB)]
        F1 -.idle.-> C1[(redis-cache\ncache.t4g.micro)]
    end
    subgraph after["AFTER (this change)"]
        T2[temporal ECS task :15] -->|TLS, app secret| P2[(app RDS\nprimary: temporal + temporal_visibility)]
        F2[front-api / front-workers / connectors / connectors-workers] -->|db /1| M2[(main Redis 384MB)]
        SNAP[(snapshots:\n…-pre-merge-cost400-20261214\n…-final)] -.restore-to-recover.- P2
    end
```

- **Layers touched:** infrastructure only (RDS, ElastiCache, EC2 SG, IAM policy, TF variables/outputs). No application code, no task definitions, no services rolled, no secrets re-written.
- **Who referenced the removed resources:** only each other (instance → subnet group/PG/SG; policy → instance's secret; output → cache group). The app instance, the main Redis group, their shared SG/subnet group, the bootstrap task and the rotation-redeploy machinery all remain and are untouched.
- **Contract changes:** the `redis_cache_endpoint` output disappears (no consumer); the nine variables disappear (no external caller — this repo's TF is applied only by tf.sh/scripts here).
- **Deploy order:** none required — the apply *was* the deploy; the PR records it (same as PR #542's convention). **Targeted plans from this branch are exact** (the removal set); see §5.3 for why a *full* plan is emphatically not clean.
- **Security posture:** one secret ARN removed from one role policy (scope shrinks); both snapshot copies of the Temporal data persist; the workflow history's only live guard is now the app instance's `prevent_destroy` + `deletion_protection`.

## 4. Pros and cons

**Pros**
- **~$57/mo realized** (~$1.9/day) — the last unredeemed saving of the cost program's Phase 2, before the Dec 21 auto-restart would have re-billed it at full rate.
- **State ↔ account ↔ code all consistent**: the removal went through Terraform, so no drift, no phantom re-creates; the two parameter-group spellings that had ridden every plan since Phase 2 are now converged too.
- **Every removed thing left a tombstone** (what it was, why removed, what a rollback costs) — the next reader doesn't need this session.
- **Snapshots kept**: both copies of the workflow history survive the destroy; C5's README names them explicitly.
- **The gate did its job twice**: v1 caught a wrong target (silently planning nothing for the policy), v2 caught the parameter-group stowaway — the change that reached the apply was exactly the reviewed set.

**Cons**
- **The switch-flip rollback is gone**: pre-merge recovery was "revert stage 2 + start the instance"; recovery now means restoring a snapshot into a new instance (slow, and the restored copy has no workflow that ran after the cutover — a restore would strand post-cutover history, so it is a point-in-time recovery, not a state rollback).
- **One out-of-band mutation** (deletion protection via CLI) sits outside TF's audit trail — documented in the tombstone and here, but it is a break-glass by nature.
- **A one-off CLI/parser weakness had to be worked around** (this machine's awscli build cannot parse `rds modify-db-instance` at all) — executed via botocore; on a healthy awscli this would have been one command.
- **The Temporal data now has a single live guard** (the app instance) — correct, but the margin for "accidental destroy" errors on that one instance is now the whole story; its alarms and deletion protection are load-bearing in a way they weren't before.

## 5. Risks & follow-ups

1. **Post-cutover history cannot be recovered from the snapshots** — they hold the state as of the merge; the live app instance holds everything since. Losing the app instance loses that history; this was already true before this change and is worth remembering.
2. **The `…-final` snapshot is single-region single-copy** — if long-term archival of the Temporal history matters, copy it to S3/glacier or a second region (operator decision; the pre-merge copy is equally local).
3. **FINDING — the remote state is stale fleet-wide; a full plan from `main` is NOT clean (do not run one).** The post-apply full convergence plan surfaced `create=1 update=85 destroy=0 replace=16` — every task definition, the ECR repositories/lifecycle policies, and the qdrant instance. This is NOT caused by the removal: the plan's refresh notice shows the remote state holding task-def revisions `core:8 / front-api:33 / front-workers:57 / egress-proxy:3` against live `:10 / :39 / :64 / :5`, cpu-1024-era values against the live right-sized 256 (config == live on sizing), and `Repo=dust` tags live that the config never declared. Cause: every apply in the recent program history (Phase 0/1's right-sizing reaching live out-of-band or via targeted plans, Phase 2, this removal) persisted state only for its **targeted** resources — targeted applies do not persist refresh results for excluded ones — and the state bucket's version history confirms it: exactly three full-state writes (Dec 13 20:53Z from Phase 2, two today from this removal), nothing for #538's fleet leg. Consequence, recorded on the PR and in AGENTS.md: **targeted applies only** until a deliberate reconciliation session (`terraform apply -refresh-only` to sync state, then review the true diff piecewise — a full apply today would re-register every task definition and redeploy the whole serving path, plus replace the qdrant instance, for zero behaviour change).
4. **The RDS-managed master secret** of the destroyed instance is deleted by RDS asynchronously; if anything still referenced it, it would now fail loudly — nothing does (policy verified scoped to the app secret).
5. **Unchanged from the standing list**: rotate the other leaked env-backup values; connector retry-loop tickets (`googleDrive-IncrementalSync-3` attempt 10k+, `githubProcessIndexFileActivity`); `workflow_not_found` project notifications; the 103 stuck agent messages; GuardDuty; GitHub secret scanning + push protection.

## 6. Verification

| # | Check | Result |
|---|---|---|
| 1 | Leftover references (`var.temporal_db_*`, `redis_cache_node_type`, all 6 removed resource addresses) across `*.tf` + scripts | 0 |
| 2 | `terraform fmt -recursive -diff` | no diffs |
| 3 | `terraform validate` | Success |
| 4 | Plan v1 (target incl. `aws_iam_role.temporal`) | 5 destroys, 0 updates — revealed the policy target never existed |
| 5 | Plan v2 (correct policy target) | 5 destroys + 2 updates — gate STOPPED on `aws_db_parameter_group.app` (the documented spelling stowaway) |
| 6 | Plan v3 (stowaway allowed) | `create=0 update=2 destroy=5 replace=0 — MATCHES intended set` |
| 7 | Deletion protection flip (botocore, older `DeletionProtection=False` spelling) | accepted; live describe: `protection: false, status: stopped` |
| 8 | First apply attempt | gate re-run without expectations → all UNEXPECTED → **NOT APPLYING** (safe refusal, nothing touched) |
| 9 | Apply attempt 2 (full expectations) | gate MATCHES → applied; **`Apply complete! Resources: 0 added, 2 changed, 5 destroyed`** in 320 s |
| 10 | RDS list | only `prossima-prod-db-primary` (available) |
| 11 | Manual snapshots | `…-final` + `…-pre-merge-cost400-20261214` both present |
| 12 | ElastiCache | only `prossima-prod-redis` (available) |
| 13 | Temporal service | 1/1 running, rollout COMPLETED, revision `:15` |
| 14 | Alarms | 0 in ALARM state |
| 15 | Exec role policy (live) | log-group ARN + exactly 1 secret ARN (the app's `rds!db-b02ef…`) |
| 16 | Destroyed SG | `InvalidGroup.NotFound` |
| 17 | Public health | `/api/healthz` 200; startup probe `redis ok, database ok` |
| 18 | Pre-apply safety refusal (§6.8) verified the state before retry: `stopped, protection false` | confirmed |
| 19 | Convergence plan (full, non-targeted, post-apply) | `create=1 update=85 destroy=0 replace=16` — **NOT clean**; diagnosed as fleet-wide state staleness, not drift from this change (§5.3). Nothing applied. |

**Not run:** a restore-from-snapshot drill (the rollback path is documented, not exercised); Cost Explorer confirmation of the new run-rate (settles over days); the AGENTS.md entry's CI (the PR's checks run on GitHub).

---

## Continued — 2026-12-15, 14:15–14:40 IST: reconciliation session (state synced; fleet roll stopped before applying)

**Asked:** "merge and proceed next" — i.e. merge #543 and run the reconciliation session (queue item 1).

**PR #543 merged** (`cb3cf830a6`, 14:05 IST). Worktree on `main`.

### Step 1 — state sync (done, state only)

`terraform plan -refresh-only` → structural check: **0 resource actions proposed** (refresh-only plans carry no `resource_changes` at all; the gate script crashed on the missing key, which is itself the proof there is nothing to gate) → applied: `EXIT=0`. The refresh found drift on **124 resources** and recorded the live values in the remote state. Outputs changing were bookkeeping only (the two outputs #543 deleted, plus refreshed live values). **No infrastructure was touched by this step.**

### Step 2 — the real diff (full plan, post-sync): 103 resources

`create=1 update=86 destroy=0 replace=16`. Categorised:

| Group | Count | What it is |
|---|---|---|
| Tags only | 72 | live carries `Repo=dust` tags the config never declared |
| Fleet task definitions → services | 11 + 9 | state pinned ancient immutable revisions (`core:8` cpu-1024, `dust/*` images); config of record registers `uday/*` images |
| Lambdas | 2 | `source_code_hash` differs (live older than config) |
| Small | 3 | an alarm description (4096→3072 MB), the app parameter-group spellings, the ECR-pull policy JSON |
| Qdrant | 6 | instance AMI replace + volume attachment (data-safe by design, but an outage) |
| **Traps** | 3 | see below |

### Why "16 replaces" are not one decision — image provenance

`.scratch/aws-cost-400/fleet_image_check.py` (new, read-only) compared each running task's pulled image **digest** with what the `uday/*` repo's tag points at:

- 7 services already run `uday/*` with the identical image → a roll changes nothing but the task-definition text.
- **core and oauth** run `dust/*` build `c12aff6` (Nov 5); `uday/*` holds build `53a9f0b` (Nov 23) = exactly one commit newer, `cefc7a509b` (WhatsApp OAuth provider, PR #459 — storage-only in core, flag-gated in front, no new env/secret).
- **web-session** runs build `c12aff6`; `uday/*` holds `7391b27` (Nov 29) with **zero** commits touching `web-session/` — identical source, rebuilt.
- **datadog-agent** has no running task.

So the roll would have deployed no surprise: one additive, already-merged feature in core/oauth.

### The three traps that stopped the roll

1. **ECR lifecycle regression.** Live `uday/front-api` and `uday/front-workers` carry a **3-rule** policy whose rule 1 is `KEEP: keep-running-* images are never expired (guards the digest a live service runs on, #249 …)`. `main`'s `locals.ecr_lifecycle_policy` still declares the old 2-rule policy (untagged>7d, keep-8). Applying would have **replaced the protective policy with the weaker one** — the #249 guard would be gone from the next lifecycle run.
2. **`uday/sbx-bedrock` does not exist.** The registry has `dust/sbx-bedrock` only; `main` declares `uday/sbx-bedrock` (name + lifecycle policy). Applying would create an empty repo and **delete the real one**.
3. **`datadog_agent` `desired_count 0 → 1`.** Live is deliberately 0 (PR #423, pending #389); config says 1. Applying would start a Datadog agent nobody asked for.

Also verified safe: every task definition's config cpu/memory equals the live revision (no resizing); the parameter-group change is the known spelling normalisation.

### Conclusion — corrected model of the drift

It is not only the *state* that was stale. **`main` lags live on several out-of-band fixes** (#249's lifecycle guard, the datadog stop, the sbx repo name). The right sequence is therefore:

1. a **config-catch-up PR** that makes `main` describe what live actually runs (lifecycle 3-rule policy incl. `keep-running-*`; `sbx-bedrock` repo name; `datadog_agent` desired count 0 — each a deliberate decision, reviewed);
2. then re-plan: the diff should collapse to task-definition re-registration + tags + qdrant;
3. apply in reviewed groups, **service + task definition together, one service at a time** (a task definition applied alone re-registers but leaves its service on the old revision);
4. qdrant last, in a window (vector search outage ~10–15 min).

**Nothing from the fleet roll was applied.** Platform untouched since the #543 apply; all checks green at 14:05.

### Files

- `.scratch/aws-cost-400/fleet_image_check.py` (new, untracked): running-digest vs `uday/*`-tag comparison per service.
- `/home/dust/.cache/cost400/plans/{reconcile,realdiff}.{tfplan,json}`, logs `reconcile*.log`, `realdiff.log`.
- No tracked file changed in this continuation.

### Verification

| Check | Result |
|---|---|
| refresh-only plan structure | no `resource_changes` key; 0 actions; outputs bookkeeping only |
| refresh-only apply | `EXIT=0`; drift recorded on 124 resources |
| full plan post-sync | 103 resources: 86 update / 16 replace / 1 create |
| image provenance | 7 identical, core+oauth one additive commit, web-session identical source, datadog none |
| task-def sizing, config vs live | equal on all 11 families |
| ECR lifecycle, live vs config | **live 3-rule with `keep-running-*`; config 2-rule** — would regress |
| `sbx` repos present | `dust/sbx-bedrock` only; config names `uday/sbx-bedrock` — would delete the real repo |
| `datadog_agent` desired | live 0, config 1 |
| Applied from the fleet roll | **nothing** |

## Continued — 2026-12-15, 14:40–15:00 IST: full-apply impact analysis (read-only; nothing applied)

**Task (user's words):** "What would applying on main affects.. Consider every angle and aspects and list me each of them..". Method: take the saved full plan (`realdiff.json`, 103 resources) and compare **every field of every task definition it would register against the revision each service runs today**, then check each difference against the account and the code on `main`. No tracked file changed.

### Corrections to the section above (it was incomplete — read this first)

1. **"core and oauth: exactly one commit newer" was wrong.** `git log c12aff6251..cefc7a509b -- core oauth` lists **two** changes: `ee01cafe53` (phase-2 deep rebrand, authored 2026-10-24, merged after Nov 5) and `cefc7a509b` (WhatsApp provider). 93 files, +2574/−364, including a new vendored crate (`core/vendor/eventsource-client`). Core's three bucket settings are renamed with it (`DUST_{DATA_SOURCES,TABLES,TABLE_UPDATES}_BUCKET` → `UDAY_…`, same bucket values), which matches `main`'s task definition. **None of this code has ever run in production.**
2. **"The three traps" undercounted: there are five.** Missing: applying `main` **removes the sandbox token secret** (`UDAY_SANDBOX_JWT_SECRET`) from front-api and front-workers, and **removes the sandbox network allowlist** (`EGRESS_PROXY_ALLOWED_DOMAINS`) from egress-proxy. Both were the Dec 6 production fixes; their Terraform wiring is commit `0e116aee15` (`ws-4/sandbox-prod-env-fixes`), which is **not on `main`** — exactly the "#278 class" risk ticket #532 warned about.
3. **How the miss happened:** `apply_impact.py` handled `environment` inside its comparison loop but left the field out of the list of fields to compare, so environment variables were never compared and it reported "no differences" for egress-proxy. Caught by cross-checking the live task directly (6 settings live, 5 on `main`). Fixed in `apply_impact_env.py`, which compares every key.
4. **"Would delete the real `dust/sbx-bedrock`" was wrong on the outcome.** `main` sets `force_delete = false` and the repository holds 6 images (last push 2026-09-29), so the delete would **fail** (`RepositoryNotEmpty`) and the apply would end in error on that resource. No image would be lost.
5. **The caveat on the state sync is resolved — the sync worked.** Services in state now carry the live revisions (core:10, front-api:39, front-workers:64 …). The task-definition entries in state point at older revisions (core:8, front-api:33, front-workers:57, oauth:11, litellm:6, tika:5, egress-proxy:3, front-migrate:17) that still exist unchanged, so a refresh had nothing to change.

### What a full apply of `main` would change, service by service

"Today" is the revision the service is running (or the latest active revision for the two migration definitions). Only real differences are listed; the sizes (CPU/memory) are equal on all eleven, and so is every setting not named here.

| Service | Image | Settings that would change | Effect |
|---|---|---|---|
| front-api | same image | **loses** `UDAY_SANDBOX_JWT_SECRET`; gains `WORKOS_ZOHO_CONNECTION_ID` (empty value); one secret reference rewritten (same secret) | sandbox tool calls fail ("required but not set"); sign-in unchanged |
| front-workers | same image | **loses** `UDAY_SANDBOX_JWT_SECRET`; gains the empty Zoho value; one reference rewritten | worker half of sandbox actions fails |
| egress-proxy | same image | **loses** `EGRESS_PROXY_ALLOWED_DOMAINS` (today `api.prossimatech.com`) | sandbox cannot reach the platform API |
| litellm | same image | none | redeploy only |
| tika | same image digest, renamed repository | none | redeploy only |
| core | **new code** (rebrand + WhatsApp) | bucket setting names renamed (values identical) | largest unknown: untested in production |
| oauth | **new code** (rebrand + WhatsApp) | none | untested in production |
| web-session | rebuilt image, same source | none | redeploy only |
| datadog-agent | renamed repository | service `desired_count` 0 → 1 | agent starts and sends data to Datadog again |
| core-migrate, front-migrate | as their services | front-migrate gains the empty Zoho value | used only by the deploy pipeline |

The sandbox regressions are silent: the tasks start healthy and no alarm fires; the feature is simply broken again, as it was before Dec 6.

### Everything else in the plan

| Change | Count | Effect |
|---|---|---|
| `Repo` tag removed (was `dust`) | 91 resources | cosmetic, but `Repo` is an **activated cost-allocation tag**, so cost reports grouped by repository move those resources to untagged from that day |
| Two Lambda functions | 2 | live code is line-identical to `main` (checked by downloading the deployed packages) — a re-upload, no behaviour change |
| One alarm description | 1 | text only (3072 MB); the alarm re-enters "insufficient data" briefly, no notification |
| App DB parameter group | 1 | two spellings normalised; `track_io_timing` apply method "pending-reboot" → "immediate" (value unchanged) — takes effect without a reboot |
| Image-retention policy on `uday/front-api`, `uday/front-workers` | 2 | **regression:** the `keep-running-*` protection (applied by hand, never committed) is replaced by the older two-rule policy — a future pruned image means tasks that cannot start (#249 class) |
| `uday/sbx-bedrock` rename | 1 repo + 1 policy + 1 IAM policy | delete fails (6 images, protected); apply ends in error |
| Qdrant instance | 1 replace + 1 attachment create | new Amazon Linux build (Aug → Dec 2026); termination guard is on, so I expect the terminate step to be refused and the apply to error there (not tested). With the guard lowered it is a vector-search outage until the node returns; the data volume is separate and untouched. |

Not touched at all: both databases' data, the Redis cluster, S3 contents and policies, secret values, load-balancer rules, security-group rules, DNS, certificates, CloudFront behaviour, IAM permission documents, Temporal, the connectors services.

How the roll behaves: the nine services would redeploy (rolling, one new task before the old is stopped, no circuit breaker). If a new task never becomes healthy the old one keeps serving and the deployment waits. Old revisions stay registered for rollback except web-session:4, core-migrate:1 and datadog-agent:1. Image tags resolve to whatever `latest` points at when the apply runs.

### Files (both untracked, under `.scratch/aws-cost-400/`)

- **`apply_impact.py`** — plan reader with sections `resources`, `tags`, `pg`, `services`, `taskdefs`. **Code:** shells out to the AWS CLI, walks `resource_changes`, prints changed attributes / tag deltas / parameter deltas / service deployment settings. **Logic:** the four non-task-definition sections are sound and produced the counts above. **Technical:** its `taskdefs` section does not compare `environment` (see correction 3) — do not use it for that; superseded by the next file.
- **`apply_impact_env.py`** — exhaustive task-definition comparison. **Code:** loads the live revision, normalises the API's camelCase keys, then iterates over the union of keys at top level and per container, masking values and never reading secret values. **Logic:** "nothing skipped by omission" — a field can only go unreported if it is absent from both sides. **Technical:** provider-only fields (`region`, `skip_destroy`, `track_latest`, `tags`) show as noise and are read past by hand; env values are truncated to 8 characters.

Outputs: `~/.cache/cost400/raw/impact_{resources,taskdefs,taskdefs2,taskdefs_full}.txt`, `~/.cache/cost400/tmp/lambda-live-*/` (the two deployed Lambda packages, for the comparison).

### Verification

| Check | Result |
|---|---|
| every field of 11 task definitions, today vs `main` | egress-proxy minus 1 setting; front-api/front-workers minus 1 secret, plus 1; core 3 renamed; 6 images renamed; nothing else |
| secret `prossima-prod-secret-front` | `WORKOS_ZOHO_CONNECTION_ID` present, **empty** (task starts; code treats empty as not configured — optional variable); `UDAY_SANDBOX_JWT_SECRET` present, 64 characters |
| `UDAY_SANDBOX_JWT_SECRET` / allowlist wiring on `main` | absent from `ecs_app.tf` and from every `.tf`; commit `0e116aee15` not an ancestor of `main` |
| `keep-running-*` rule in git | no commit on any branch — applied out of band |
| PR #423 (datadog stop) | still open (2026-11-17); `main` has `desired_count = 1` |
| datadog secrets | `prossima-prod-secret-datadog-db` (2 keys) and `prossima-prod-secret-datadog` (1 key) exist, non-empty — the agent would start |
| Lambda code, deployed vs `main` | 0 changed lines in both |
| Qdrant | instance up since 2026-10-01, guard on, volume 50 GB attached, daily backups completed through 2026-12-14 |
| alarms in ALARM | none |
| **Applied** | **nothing** |
