# Change report — cost-400 Phase 2: Temporal databases onto the app RDS, cache Redis onto the main node

| | |
|---|---|
| **Task** | "Start with phase 2 but make sure nothing gets affected in my uday platform which could raise errors into my codebase. Consider all possibilities." |
| **Date** | 2026-12-14 (work 01:20–03:10 IST, soak-checked to 05:50 IST) |
| **Branch / PR** | `ws-4/cost-400-phase2` — **PR #542, open, not merged** |
| **Worktree** | `/home/dust/dust-cost400` |
| **Range** | `0cbee91bb6..10c2edb356` (origin/main at branch creation = merge-base with `main`; main has not moved since) |
| **Commits** | `4e69098aaa` stage 1 (non-disruptive, applied) · `ec549a0cb6` stage 2 (the cutover, applied) · `be4d8628fa` AGENTS.md · `10c2edb356` README review fix |
| **Files** | 8: `AGENTS.md`, `infra/aws/README.md`, `infra/aws/budget.tf`, `infra/aws/lambda/temporal_rotation_redeploy.py`, `infra/aws/outputs.tf`, `infra/aws/rds.tf`, `infra/aws/scripts/populate_d2_secrets.sh`, `infra/aws/temporal.tf` |
| **Size** | **+307 / −80** |
| **Untracked (scratch, not in the PR)** | 24 scripts + 29 raw logs under `.scratch/aws-cost-400/p2_*` and `.scratch/aws-cost-400/raw/p2_*` — listed in the walkthrough's last section |
| **Live state** | Every Terraform change in the range is applied. A post-cutover plan of the touched resources shows no remaining change except two parameter-group spelling no-ops that predate this work. **See §7 first: after this work finished, AWS quarantined the deploy identity's access key.** |

---

## 1. What was asked / what was done

**Asked.** Execute Phase 2 of the cost-400 program — the two "merge the duplicates" levers — with a hard constraint: the Uday platform must keep working exactly as before and nothing may start raising errors in the application code.

**Done.**

1. **Temporal databases.** `temporal` and `temporal_visibility` (84,194 + 1,306 rows, 155 MB on disk) moved from the dedicated instance `prossima-prod-temporal-db` onto the app instance `aws_db_instance.primary` with `pg_dump` / `pg_restore`, **with the Temporal server stopped** so the copy was of a static source. Every table's row count, every sequence, the schema versions and the extension list were verified identical before the service was pointed at the new location. The old instance is stopped and kept as the rollback copy.
2. **Cache Redis.** `REDIS_CACHE_URI` now points at the main Redis node, logical database `/1`, in both secrets that carry it (front: 54 keys, connectors: 9 keys). Only that one key changed in each secret. The four services whose task definitions inject it were restarted once on their existing revisions.
3. **No application code changed.** Nothing in `front`, `connectors` or `core` reads the Temporal database (gRPC only), and the env var names are unchanged — the only inputs that moved are the Temporal server's DB connection settings and the value of one secret key.

**Effect on the running platform.** Background jobs (scheduled triggers, sweeps, agent runs) were paused for **4 minutes 32 seconds** (02:22:17–02:26:49 IST). No agent run was in flight; the next agent trigger was at 09:00 IST. Over the following 3.5 hours, 52 of 52 scheduled runs completed, 0 failed, no agent message got stuck, 40/40 alarms OK.

**Why the commits are two "stages".** Terraform's `-target` also pulls in a resource's *dependents*. The new firewall rule references the Temporal task security group; the Temporal service uses that group; so any plan touching the rule (or the execution role, or a task definition) also contains the service update — it would have moved the server onto a definition pointing at a database that did not yet hold the data. The gate stopped that plan three times. The fix was sequencing, not a workaround: the non-disruptive pieces were applied first, a one-off server built from the *live* definition plus the four intended changes was rehearsed against a dry-run copy, and only then were the service-coupled pieces applied with the service at zero tasks.

---

## 2. Walkthrough

### `infra/aws/rds.tf` — hunk 1 (the only hunk: admit the Temporal task)

```diff
       ingress {
         description     = "Postgres from the DBM datadog-agent task SG"
         ...
         security_groups = [aws_security_group.datadog_agent.id]
       }
+
+      ingress {
+        description     = "Postgres from the Temporal task (cost-400 Phase 2: temporal + temporal_visibility live on this instance)"
+        from_port       = 5432
+        to_port         = 5432
+        protocol        = "tcp"
+        security_groups = [aws_security_group.temporal_task.id]
+      }
```

**Code:** adds a third inbound rule to the app RDS security group: TCP 5432 from the Temporal task security group (`sg-00f0898fea57cfd2c`). The two existing rules (app-task SG, datadog-agent SG) are untouched.
**Logic:** before this change each database instance admitted only its own task group. The Temporal server's ENI carries the `temporal-task` group, not the app-task group, so it could not have reached the app instance. The rule is scoped to one port and one source group — the same posture the old instance had for the same client.
**Technical:** an inline ingress block on a `aws_security_group` with only inline rules → in-place update (one `AuthorizeSecurityGroupIngress`), no ENI re-association, no instance change, no reboot. The plan JSON confirmed the change is purely additive (2 rules → 3, none removed). **This hunk is what couples the plan to the Temporal service** (see §1) — it is in the stage-1 commit and was applied in the stage-1 plan.

### `infra/aws/temporal.tf`

**Hunk 1 — file header, lines 1–6 (comment only).** Adds one sentence under the "with its OWN RDS" paragraph saying both "own" statements are historical and pointing at THE MERGE note. No code.

**Hunk 2 — "D4-ADJACENT POSTURE" through the rotation note (comment only).** Replaces the "Temporal RDS parameter group pins `rds.force_ssl=0`, PG TLS is a post-cutover hardening item" text with: superseded, the server connects with `SQL_TLS_ENABLED=true`. Adds the **THE MERGE** block — the four values that changed, the note that the data was dumped/restored, and that the old instance is kept stopped.

**Hunk 3 — section (2), "ROLLBACK COPY ONLY" (comment only).** On `aws_db_instance.temporal`: nothing connects to this instance any more; it is kept stopped as the rollback copy; it does not contain any workflow that ran after the cutover.

**Hunk 4 — execution-role policy**

```diff
         Action = ["secretsmanager:GetSecretValue"]
         Resource = [
+          aws_db_instance.primary.master_user_secret[0].secret_arn,
           aws_db_instance.temporal.master_user_secret[0].secret_arn,
         ]
```

**Code:** adds the app instance's RDS-managed master secret to the one-statement inline policy of `prossima-prod-temporal-task-execution`. The old secret stays in the list.
**Logic:** the server will read its password from the app secret (`POSTGRES_PWD`), so the task's execution role must be allowed to fetch it. The old secret remains so the rollback path (revert to the previous definition) still works without a second IAM change.
**Technical:** in-place `PutRolePolicy`. IAM propagation is eventually consistent; Terraform orders policy → task definition → service, which puts roughly a minute between the policy write and the container's first Secrets Manager call. The old entry is dead weight once the old instance is deleted and is called out for the removal change. **Trade-off recorded in §4:** the Temporal server now holds the app instance's *master* credentials rather than a least-privilege role.

**Hunk 5 — server task definition, `environment`**

```diff
-        { name = "POSTGRES_SEEDS", value = aws_db_instance.temporal.address },
-        { name = "POSTGRES_USER", value = "temporal" },
+        { name = "POSTGRES_SEEDS", value = aws_db_instance.primary.address },
+        { name = "POSTGRES_USER", value = aws_db_instance.primary.username },
         { name = "DBNAME", value = "temporal" },
         { name = "VISIBILITY_DBNAME", value = "temporal_visibility" },
         { name = "ENABLE_ES", value = "false" },
+        { name = "SQL_TLS_ENABLED", value = "true" },
```

**Code:** the server's config template (rendered at container start by the image's entrypoint from `/etc/temporal/config/config_template.yaml`) reads `POSTGRES_SEEDS` as `sql.connectAddr` host and `POSTGRES_USER` as `sql.user` for **both** the default and the visibility store; `SQL_TLS_ENABLED` sets `tls.enabled` on both. `POSTGRES_USER` is now taken from the resource attribute instead of a literal.
**Logic:** three edits, each the minimal form of one fact — where the databases are, who logs in, that the wire is encrypted. Database names, plugin, port and `ENABLE_ES` are untouched, so the server opens exactly the same two stores as before, elsewhere.
**Technical:** (a) **TLS is mandatory, not optional** — the app instance refuses plaintext (`psql` with `sslmode=disable`: `FATAL: no pg_hba.conf entry … no encryption`), even though its parameter group has no user-set `rds.force_ssl`. (b) The variable name is the image's, verified by reading the template inside the pinned `temporalio/server:1.25.2` image: the runbook's `SQL_TLS` / `SQL_TLS_DISABLE_HOST_VERIFICATION` do not exist there and would have been ignored silently. (c) Host verification stays off (`SQL_HOST_VERIFICATION` defaults to `false`) — see §5, risk 4. (d) Changing `container_definitions` forces a new task-definition revision (`:14` → `:15`).

**Hunk 6 — server task definition, `secrets`**

```diff
           name      = "POSTGRES_PWD"
-          valueFrom = "${aws_db_instance.temporal.master_user_secret[0].secret_arn}:password::"
+          valueFrom = "${aws_db_instance.primary.master_user_secret[0].secret_arn}:password::"
```

**Code:** the `POSTGRES_PWD` container env var is resolved at task start from the `password` key of the app instance's RDS-managed secret.
**Logic:** the secret must belong to the user in hunk 5. Using the managed secret keeps the rotation + redeploy machinery intact (hunk 9).
**Technical:** the password never enters Terraform state or the container definition. Because ECS resolves `secrets` only at container start, a rotation of that secret must be followed by a redeploy — the rule in hunk 9 does that.

**Hunk 7 — bootstrap task definition, `environment` and `secrets`**

```diff
-        { name = "POSTGRES_SEEDS", value = aws_db_instance.temporal.address },
-        { name = "POSTGRES_USER", value = "temporal" },
+        { name = "POSTGRES_SEEDS", value = aws_db_instance.primary.address },
+        { name = "POSTGRES_USER", value = aws_db_instance.primary.username },
         { name = "ENABLE_ES", value = "false" },
+        { name = "POSTGRES_TLS_ENABLED", value = "true" },
+        { name = "POSTGRES_TLS_DISABLE_HOST_VERIFICATION", value = "true" },
...
-          valueFrom = "${aws_db_instance.temporal.master_user_secret[0].secret_arn}:password::"
+          valueFrom = "${aws_db_instance.primary.master_user_secret[0].secret_arn}:password::"
```

**Code:** the one-off `temporal_bootstrap` task (image `temporalio/auto-setup:1.25.2`, run manually, never scheduled) gets the same host / user / secret and TLS flags in *its* variable set.
**Logic:** the bootstrap image's `auto-setup.sh` passes `POSTGRES_TLS_*` to `temporal-sql-tool --tls …`; a different prefix from the server image. Without these the task could never connect to the app instance.
**Technical:** the plan also showed this revision losing `ES_*` variables and `ENABLE_ES=true` → `false` — the live revision still dated from before #274, because a one-off definition is never re-registered by a service. That part is the already-committed configuration catching up, not a new decision. With `POSTGRES_USER ≠ DBNAME` the script will also try `create` for both databases; the app master has `CREATEDB`. **Not re-run as part of the merge** (the schema arrived with the data) — it is correct for fresh databases only, and the comment says so.

**Hunk 8 — section (7) comment, "WHICH SECRET".** Explains the rule now targets the app secret and that nothing else logs in with it. No code.

**Hunk 9 — rotation redeploy: Lambda env and EventBridge rule**

```diff
       TEMPORAL_ECS_SERVICE   = aws_ecs_service.temporal.name
-      TEMPORAL_DB_SECRET_ARN = aws_db_instance.temporal.master_user_secret[0].secret_arn
+      TEMPORAL_DB_SECRET_ARN = aws_db_instance.primary.master_user_secret[0].secret_arn
...
-  description = "Temporal RDS master-secret rotation (AWSCURRENT label move) triggers an ECS redeploy so the task re-resolves the password."
+  description = "The secret behind Temporal's POSTGRES_PWD (the app RDS instance's master secret since cost-400 Phase 2): …"
   event_pattern = jsonencode({
     source      = ["aws.secretsmanager"]
     detail-type = ["Secret Label Updated"]
-    resources   = [aws_db_instance.temporal.master_user_secret[0].secret_arn]
+    resources   = [aws_db_instance.primary.master_user_secret[0].secret_arn]
```

**Code:** the Lambda's `EXPECTED_SECRET_ARN` and the rule's `resources` filter both move from the old instance's secret to the app instance's.
**Logic:** the rule → Lambda → `UpdateService(forceNewDeployment)` chain exists because a rotated password is only picked up by a new container. The secret behind `POSTGRES_PWD` changed, so both ends of the chain must follow it together — the rule chooses *which* event fires, the Lambda re-checks *which* ARN it was told to expect.
**Technical:** in-place updates (Lambda config, rule pattern). Scoping matters in both directions: the app secret's rotations must now redeploy Temporal (before: they must not), and the old secret's rotations must not redeploy anything. The first was exercised live by an unplanned rotation an hour after the cutover (§6, row 17); the second holds by construction — the rule's resource filter no longer lists the old secret (not exercised: its next rotation is 2027-01-08). This is a **stage-1 hunk** (no path to the service), applied while the server still ran on the old instance; for those ~35 minutes a rotation of either secret would have caused at most a harmless rolling restart.

### `infra/aws/lambda/temporal_rotation_redeploy.py` — hunks 1 and 2 (docstring, one comment)

**Code:** no executable line changes. The module docstring now says the password is the app instance's master password on that secret's schedule; the in-handler comment for the "not our secret" branch now names the old temporal secret as the example of an unrelated one. `py_compile` passes.
**Logic:** the two comments had inverted — the old text said the app-DB secret "must not trigger this", which is now exactly what it should trigger.
**Technical:** editing the file changes `source_code_hash`, so Terraform updates the function code in place. Cost of keeping the doc truthful: one Lambda code update.

### `infra/aws/outputs.tf` — hunks 1–3

```diff
 output "redis_cache_endpoint" {
-  description = "REDIS_CACHE_URI host:port (primary endpoint of the cache replication group; use rediss:// scheme)."
+  description = "Host:port of the RETIRED cache replication group (cost-400 Phase 2, 2026-12-14: REDIS_CACHE_URI now points at the main endpoint's database 1). Present only until the group's removal change lands."
   value       = try("${aws_elasticache_replication_group.cache.primary_endpoint_address}:…", null)
 }
 output "temporal_rds_endpoint" {
-  value       = aws_db_instance.temporal.address
+  value       = aws_db_instance.primary.address
 }
 output "temporal_rds_master_secret_arn" {
-  value       = aws_db_instance.temporal.master_user_secret[0].secret_arn
+  value       = aws_db_instance.primary.master_user_secret[0].secret_arn
 }
```

**Code:** two Temporal outputs re-pointed at the app instance; the cache endpoint output keeps its value and gets a truthful description.
**Logic:** these outputs mean "where Temporal persists" and "which secret is behind its password" — the README's manual rotation test reads the ARN output to build a test event. Left on the old secret that test would have exercised the wrong rule.
**Technical:** outputs are computed, not resources — no apply effect. The cache output is still referenced by nothing (checked) and disappears with the group.

### `infra/aws/budget.tf` — hunks 1 and 2

```diff
-  limit_amount = "1200"
+  limit_amount = "650"
```

plus a rewritten comment block giving the numbers and the reason.
**Code:** the monthly cost-tripwire budget's limit.
**Logic:** the budget was stepped down out-of-band earlier on 2026-12-14 (measured prod run-rate ~$565/mo; $1,200 was more than twice that). Terraform is the source of record for this budget, so without this line the next full apply would have reverted the tripwire to $1,200.
**Technical:** no live effect — refresh had already read 650, so the plan showed only a tag change. Unrelated to the merges; it rode along because it would otherwise have been reverted by *this* PR's first apply. Expect forecast notifications to fire for a week or two: Cost Explorer's forecast still reads ~$859 against the new $650.

### `infra/aws/scripts/populate_d2_secrets.sh` — hunk 1

```diff
 REDIS_URI = f"rediss://default:{m.group(0)}@{out('redis_main_endpoint')}"
-REDIS_CACHE_URI = f"rediss://default:{m.group(0)}@{out('redis_cache_endpoint')}"
+REDIS_CACHE_URI = f"rediss://default:{m.group(0)}@{out('redis_main_endpoint')}/1"
```

**Code:** the populate script recomposes `REDIS_CACHE_URI` on every run from the AUTH token plus a Terraform output. It now uses the main endpoint with a `/1` suffix.
**Logic:** the live secrets were changed with a read-modify-write of one key; if the script still composed the old value, the next time anyone ran it the cache would silently point back at the retired node — harmless today, an outage the day that node is deleted.
**Technical:** node-redis parses the URL path as the database number, and `front/lib/api/redis.ts` keys its client map by the full URI, so `…:6379` and `…:6379/1` remain two distinct clients on one node. The 430-line embedded Python block parses (`ast.parse`), and the compose line evaluates to the exact URI now live.

### `infra/aws/README.md` — 8 passages

File-tree lines for `elasticache.tf` and `temporal.tf`; the C2 cache-group bullet (retired, with the measured numbers); the D2 Redis wiring sentence (both URIs on the main host, cache carries `/1`); the C5 intro (databases on the app instance, what changed for the server, rollback limits); the D4-adjacent paragraph (PG TLS on); the secrets and rotation paragraphs (the app secret, 30-day cadence); the C5 teardown paragraph (data now guarded by the app instance's `prevent_destroy`; how the old one is removed).

**Logic:** every statement in these passages had become false or incomplete. The teardown passage is the one with operational weight: it now also carries a **name trap** found while writing this report — a manual snapshot `prossima-prod-temporal-db-final` already exists from 2026-08-19, and RDS refuses a final snapshot whose identifier is taken, so the removal change as first described would have failed at the last step.

### `AGENTS.md` — one added block (work-history entry)

Records the run, the runbook corrections, the Terraform targeting trap, the gotchas, the pre-existing findings and what is owed. No code.

### Untracked scratch files (not in the PR; `.scratch/aws-cost-400/`)

| File | Purpose |
|---|---|
| `p2_audit.py` | read-only live audit → `raw/p2_audit.json` |
| `p2_setup.py` | create / status / teardown of the throwaway task definitions, role, log group (all removed) |
| `p2run.py` | run a command in a throwaway task and print its logs |
| `p2_snapshot.py` | manual snapshot of the old Temporal instance |
| `p2_createdb.sh`, `p2_copy.sh`, `p2_pre_copy.sh`, `p2_final_copy.sh`, `p2_verify.sh` | destination databases; dump/restore; dry-run copy; cutover copy with verification; old-vs-new inventory |
| `p2_valserver.py` | register / start / stop the rehearsal Temporal server |
| `p2_cutover_start.py` | silence one alarm, scale Temporal to 0, run the final copy |
| `p2_redis_merge.py` | read-modify-write of `REDIS_CACHE_URI` (+ `--rollback`) |
| `p2_redis_probe.py` | run a TypeScript probe inside the front-api image with the app's real Redis module |
| `p2_redis_logs.py`, `p2_secret_shape.py` | log scan; masked URI shapes |
| `p2_sql_gucs.sh`, `p2_sql_old.sh`, `p2_sql_new.sh`, `p2_temporal_state.sh`, `p2_val_check.sh`, `p2_app_activity*.sh`, `p2_pre_cutover.sh`, `p2_post_pg.sh`, `p2_sweep.sh` | SQL and CLI discovery / verification scripts |
| `raw/p2_*` (29 files) | their outputs |

These contain no credentials. `p2_redis_merge.py` writes the secrets and keeps the previous version ids in `~/.cache/cost400/tmp/redis_merge.versions.json`.

---

## 3. Architecture impact

**Before**

```mermaid
flowchart LR
  subgraph App["ECS services (unchanged)"]
    FW[front-workers]
    FA[front-api]
    C[connectors]
    CW[connectors-workers]
  end
  FW & FA & C & CW -->|gRPC 7233| T[temporalio/server task]
  subgraph OldDB["prossima-prod-temporal-db"]
    D1[(temporal)]
    D2[(temporal_visibility)]
  end
  T -->|plaintext 5432| D1 & D2
  FA & FW & C & CW -->|REDIS_CACHE_URI| RC[(redis-cache node, db 0)]
  FA & FW & C & CW -->|REDIS_URI| RM[(redis main node, db 0)]
```

**After**

```mermaid
flowchart LR
  subgraph App["ECS services (unchanged code, same env names)"]
    FW[front-workers]
    FA[front-api]
    C[connectors]
    CW[connectors-workers]
  end
  FW & FA & C & CW -->|gRPC 7233| T[temporalio/server task :15]
  subgraph AppDB["prossima-prod-db-primary (app RDS)"]
    A[(dust_* databases)]
    D1[(temporal)]
    D2[(temporal_visibility)]
  end
  App -->|TLS 5432| A
  T -->|TLS 5432, new SG rule| D1 & D2
  FA & FW & C & CW -->|REDIS_CACHE_URI …/1| RM[(redis main node, db 1)]
  FA & FW & C & CW -->|REDIS_URI| RM0[(redis main node, db 0)]
  RC[(redis-cache node — idle, to be removed)]
  Old[(prossima-prod-temporal-db — stopped, to be removed)]
```

**Where the change sits.** Infrastructure only, at the persistence layer under two stateless consumers.

- **Who is affected by the Temporal move:** one process — the Temporal server. Its clients (`front-api`, `front-workers`, `connectors`, `connectors-workers`, the canary Lambda) dial `temporal.prossima.internal:7233` and never the database; they saw the server disappear and return, nothing else.
- **Who is affected by the Redis move:** the four services that inject `REDIS_CACHE_URI`, resolved at task start, so each needed one restart. Determined from the **live task definitions**, not from a text search of `ecs_app.tf` — a grep shows two references and misses that `connectors-workers` shares the connectors definition.
- **Deploy order, now encoded in the commits:** firewall rule and rotation rule first (no service impact) → data copied → task definition + role policy + service. If the service ever needs to be re-pointed, the same order applies: the destination must hold the data before the service moves.
- **Shared fate (new).** The app RDS instance is now a single point for the application *and* the workflow engine. In practice this adds little: without Temporal the app's agents cannot run either, so an app-DB outage already meant a full functional outage. What is new is the reverse direction for maintenance — a reboot of the app instance (it has `system-update` and `db-upgrade` pending in its maintenance window) now also restarts Temporal.
- **Capacity.** Connection budget: 181 max; measured after the merge 53 total (47 from Temporal, over TLS). CPU: two ~6 % baselines on a node with full burst credits. Storage: 155 MB added to ~49 GB free. Redis: 6.7 MB used of a 384 MB `maxmemory` on the main node.
- **Security surface.** One new firewall path (temporal task → app DB, 5432). The Temporal task can now read the app instance's master secret and therefore any database on that instance — previously it could only reach its own two.

**The cutover, as it actually ran**

```mermaid
sequenceDiagram
  participant O as Operator (agent)
  participant E as ECS service temporal
  participant PG as one-off pg task
  participant Old as old instance
  participant New as app instance
  participant TF as Terraform
  O->>E: update-service --desired-count 0
  E-->>O: 0 running (20:52:17Z) — Temporal down
  O->>PG: run final copy
  PG->>Old: pg_dump temporal + temporal_visibility
  PG->>New: DROP + CREATE the two databases
  PG->>New: pg_restore --no-owner (5 s)
  PG->>Old: inventory: tables, counts, sequences, versions
  PG->>New: inventory
  PG-->>O: IDENTICAL x2
  O->>TF: apply saved gated plan (task def :15, role policy, service)
  TF-->>O: applied — service at 0/0
  O->>E: update-service --desired-count 1
  E-->>O: 1/1 RUNNING on :15 (20:56:49Z)
```

---

## 4. Pros and cons

| ✔ Pros | ✘ Cons |
|---|---|
| **Zero application-code change.** The merges move values, not contracts: no env var renamed, no DNS name changed, no schema touched. | **Temporal now runs with the app instance's master credentials** (`temporal.tf` hunks 4–6). A dedicated role would be least-privilege but needs a secret with no managed rotation; the master secret keeps the existing rotation → redeploy chain. Accepted; revisit with host-verification hardening. |
| **Data verified, not assumed** (`p2_final_copy.sh`): a static source and a table-by-table comparison before anything pointed at the copy. | **A real, if brief, pause.** 4.5 minutes with no triggers, sweeps or agent runs. About 2 of those minutes were a defect in my procedure, not inherent: the Terraform apply left the service at 0. |
| **Rehearsed before the window.** The exact production image with the new settings ran against a copy while the live server was untouched. | **Rollback is only clean immediately.** After real workloads run on the new location the old instance no longer reflects reality (`temporal.tf` hunk 3, README). |
| **Two runs had already been paid for and were caught by the gate** — the plan that would have flipped the service early never applied. | **The change had to be split into two commits** to get past Terraform's dependent-pulling; a reviewer has to read them in order to see why. |
| **The rotation chain was proven live**, on the first real event after being re-pointed. | **Proving it was unplanned.** Setting the rotation cadence rotated the password immediately; had the re-pointed rule failed, Temporal would have lost new connections within the hour. |
| **Redis merge is numerically trivial**: ~7 MB and ~11 connections moved onto a node with 377 MB spare; key spaces cannot collide (separate logical databases). | **Cache keys without a TTL are not evictable** on a `volatile-lru` node — unchanged from the retired node's behaviour, but they now share the node that also holds session/coordination keys. |
| **Budget tripwire and the populate script are consistent with live** (`budget.tf`, `populate_d2_secrets.sh`), closing two silent-reversion paths. | **Both deletions are still owed**; until they land the ~$57/month is not on the bill, and the stopped instance auto-restarts on 2026-12-21. |
| **Old resources kept**, so both rollbacks are minutes, not restores. | **TLS without host verification** for Temporal → DB (`SQL_HOST_VERIFICATION` off). Same posture as the app's own DSNs; noted, not fixed. |

---

## 5. Risks & follow-ups

1. **Removal PR, before 2026-12-20.** `aws_db_instance.temporal` is stopped; RDS restarts a stopped instance after 7 days (billing compute again). The removal change must: flip `prevent_destroy` in code, set `temporal_db_deletion_protection = false`, keep the final snapshot, **delete or rename the pre-existing `prossima-prod-temporal-db-final` snapshot first**, drop the old secret from the execution-role policy, and remove the parameter group / subnet group / SG. The same change removes `aws_elasticache_replication_group.cache`, `redis_cache_node_type` and `redis_cache_endpoint`.
2. **No agent conversation has run on the merged stack.** All verification is scheduled system workflows plus durable timers. The first real agent runs are the 09:00 IST triggers; one manual message that completes would close this. Nothing in the code path differs, but "verified" should mean observed.
3. **Messages sent while Temporal is down get stuck.** This is pre-existing behaviour (`launchAgentLoopWorkflow` swallows a start failure; the message stays `created`). Zero occurred in this window. It is the mechanism most likely behind the 103 already-stuck messages and deserves its own ticket.
4. **Master credentials on the Temporal task** (see Cons). Optional hardening: mount the RDS CA bundle (SSM parameter → ECS secret-as-file) and set `SQL_CA` + `SQL_HOST_VERIFICATION=true`.
5. **Shared database instance.** Watch `DatabaseConnections` on the app instance: 53 observed of 181. There is **no alarm on database connections** — none existed before either; worth adding now that the number can move for two reasons.
6. **Redis `maxmemory` is 384 MB**, not the ~1.2 GB assumed in planning. At ~7 MB used there is ample room, but the re-hydration trigger should read "~300 MB used", not "~400 MB".
7. **Parameter-group spelling no-ops** (`0`→`off`, `1`→`on`) ride along in every plan and always will; they were applied once here as reviewed stowaways. Do not "fix" them by changing the values.
8. **Cost Explorer lag** will keep the budget's forecast above the new $650 for a while; forecast notifications are expected noise.
9. **Pre-existing, unrelated, not touched:** `githubProcessIndexFileActivity` in connectors-workers has been retrying continuously for days (~430 error lines/hour). Two `diagNoopWorkflow` runs from 2026-10-12 were terminated — they had no worker implementation and produced ~20 error lines per 90 minutes.

---

## 6. Verification

Run in this order. Failed attempts are listed, not smoothed over.

| # | Check | Result |
|---|---|---|
| 1 | `terraform fmt -check`, `terraform validate` (after each edit) | clean / `Success! The configuration is valid.` |
| 2 | Live audit: engine, class, every `pg_settings` value on both instances | identical: PostgreSQL 16.14, `db.t4g.small`, `max_connections` 181, all timeouts 0, `TimeZone` UTC |
| 3 | Plaintext connection to the app instance | refused — `no pg_hba.conf entry … no encryption` (TLS mandatory) |
| 4 | Image truth: `cat /etc/temporal/config/config_template.yaml` in `temporalio/server:1.25.2`; `auto-setup.sh` in `temporalio/auto-setup:1.25.2` | `SQL_TLS_ENABLED` / `SQL_HOST_VERIFICATION` / `SQL_CA`; `POSTGRES_TLS_*` |
| 5 | Activity: running workflows, schedules, triggers, active conversations | 12 running (10 durable + 2 diagnostics), 9 schedules, earliest agent trigger 09:00 IST, 0 conversations active in 15 min |
| 6 | Manual snapshot of the old instance | `prossima-prod-temporal-db-pre-merge-cost400-20261214` — `available` |
| 7 | Gate `p2-apply1`, `p2-apply1b`, `p2-apply1c` | **STOP** — each contained `aws_ecs_service.temporal` (task-definition flip) and/or the role policy via dependents. Not applied. |
| 8 | Gate `p2-apply1d` → apply | MATCHES (10 in-place, 0 create / destroy / replace) → `Apply complete! Resources: 0 added, 10 changed, 0 destroyed.` in 56 s |
| 9 | Dry-run copy with the live server running | 4 s, `restore … exit=0, 0 error lines` for both databases |
| 10 | Rehearsal server (live definition + the 4 changes) on the copy | 9 schedules, `conversationId` + `workspaceId` present, workflow history read (447 events), visibility count 1,240 |
| 11 | Final copy with the service at 0 tasks (20:52:31–20:52:36Z) | `VERIFY temporal: IDENTICAL`, `VERIFY temporal_visibility: IDENTICAL` — 84,194 + 1,306 rows |
| 12 | Gate `p2-cutover` → apply | MATCHES (2 replaces, 2 updates, 0 destroy) → applied. **Defect: service came up `0/0`.** |
| 13 | `update-service --desired-count 1` (20:56:11Z) | `RESULT: STABLE … rev=prossima-prod-temporal:15 … running=1/1` at 20:56:49Z. **Pause: 20:52:17Z → 20:56:49Z = 4 m 32 s.** |
| 14 | Sessions on the app instance | 47 from Temporal, all `TLSv1.3`; 0 from Temporal on the old instance |
| 15 | First runs after restart | catch-up reaper run `Completed` (started 20:56:40Z); 21:00 reaper + sweep `Completed` |
| 16 | Stuck-message sweep | `created` 103 → 103; created since the cutover: **0** |
| 17 | Rotation chain (unplanned live test) | secret rotated 21:03:55Z; redeploy started 21:03:57Z; `STABLE` ~21:07Z; next runs `Completed` |
| 18 | Redis secrets | front v `5c528d03` (54 keys), connectors v `eab0ce3a` (9 keys); read-back equal; previous versions kept. `D2 secret contract OK` |
| 19 | Rolling restarts | connectors 21:11Z, front-api 21:15Z, front-workers 21:21Z, connectors-workers 21:38Z — all `PRIMARY COMPLETED`, 1/1, unchanged revisions |
| 20 | In-image Redis probe (app's real module) | cache client `…prossima-prod-redis…:6379/1`, stream client `…:6379`; probe key visible to cache client, `null` to stream client; key space `db0:keys=34 … db1:keys=10`; 6.72 MB of 384 MB |
| 21 | `CLIENT LIST` on both nodes | retired node: 1 row = the probe itself (0 application clients); main node: db-1 clients from `10.42.112.64` and `10.42.106.117`, db-0 clients from `10.42.106.117` |
| 22 | Error-log audit, field pattern `{ $.level = "error" }` | Temporal: 1,211 lines, all 21:00–21:11:34Z, restart transient (1,934 on the routine 2026-12-08 redeploy), 0 since. front-workers: 10 diagnostic-workflow lines (pre-existing daily pattern; source terminated) + 1 hourly include-data line (present at the same minutes on previous days). connectors-workers: `githubProcessIndexFileActivity`, same rate as the two previous days |
| 23 | Soak to 00:21Z | 38 reaper + 13 sweep + 1 hard-delete = **52 Completed, 0 failed**; running 10; schedules 9 |
| 24 | Alarms / health | `40 OK`, none in `ALARM`; `healthz` 200 (checked after each step) |
| 25 | Convergence plan of all touched resources | only the 2 parameter-group spelling no-ops remain |
| 26 | Old instance | `stopped`; throwaway task definitions, role + policy and log group removed (`role exists: False`) |
| 27 | `py_compile` Lambda; `ast.parse` populate script's embedded Python; compose rule evaluated with stubs | OK; OK; `rediss://default:<token>@master.prossima-prod-redis…:6379/1` |

**Failed attempts along the way (all corrected before relying on them):** an ECS override without an `entryPoint` (the image's entrypoint swallowed the command); a log-stream name off by one path segment; `psql` with no host; a bash-only `PIPESTATUS` under the image's BusyBox shell; a `${VAR}` expanded locally instead of remotely; `GetMetricData` ids failing `^[a-z][a-zA-Z0-9_]*$`; RDS tags needing `Value` not `value`; `describe-services` limited to 10; vendored botocore returning `ecs.describe_services()["services"]` in lowerCamel; a local network outage that made the rollout watcher print `NOT STABLE` with empty values while the deployment had completed; a probe `SCAN` loop comparing a numeric cursor to `"0"` (rescanned harmlessly to 20,000 keys — its key counts are void, `INFO keyspace` is the record). One matters more than the rest: **the first log scan used `--filter-pattern '"level":"error"'`, which this CLI rejects, behind `2>/dev/null` — it reported "0 errors" for a window that contained 1,211.** Discarded and redone with a field pattern (row 22).

**Not run:** an end-to-end agent conversation (no user traffic during the session — §5, risk 2); the `temporal_bootstrap` task against the app instance; the populate script end-to-end (only syntax + the compose line were checked); host-verified TLS.


---

## 7. Post-completion finding — AWS quarantined the deploy identity's access key (read this first)

**Observed at 14:06 IST**, at the closing re-check of the platform, ~8 hours after the last successful check (05:52 IST):

```
User: arn:aws:iam::266735844563:user/avanish-upadhyay is not authorized to perform: sts:AssumeRole
on resource: arn:aws:iam::372303522230:role/ProssimaWorkspacesAdminRole
with an explicit deny in an identity-based policy: arn:aws:iam::aws:policy/AWSCompromisedKeyQuarantineV4
```

AWS attaches that policy automatically when it detects that an access key is exposed publicly. It was attached to the IAM user some time between 05:52 and 14:06 IST on 2026-12-14. **I did not try to remove or bypass it** — it is a security control, and lifting it is the account owner's decision after the key is replaced.

**Effect:** everything that assumes the prod role through this user — Terraform, `deploy_gate.sh`, the tooling in this session — is blocked. **The running platform is not affected** (services run on ECS task roles): the public health endpoint returned 200 at the time of the check.

**Likely source — found in this repository's history.** The repository `prossima-ai/Beta-App-ProssimaAI` is **public**. A search of all local refs for the flagged key id returns two commits:

| Commit | Date | What |
|---|---|---|
| `ee01cafe53` "feat(uday): phase-2 deep rebrand — complete removal of dust identifiers" | 2026-10-24 | **added** two files containing the key id: `.env.aws-prod-backup-20261006` and `.env.bak-pre-uday` — production env backups, each with an `AWS_ACCESS_KEY_ID` line and a secret-key-labelled line |
| `876d90c511` "fix(rebrand): review round 1 — remove committed secrets + junk …" | 2026-10-26 | **removed** the files from the tree |

`ee01cafe53` is reachable from `origin/main` and many remote branches, so the files have been publicly readable in the history for 51 days. They are not in the current tree (confirmed), and both backup filename patterns are gitignored today.

**The exposure is wider than the AWS key.** `.env.aws-prod-backup-20261006` holds **81 variables**, including: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`; the five `*_DATABASE_URI` DSNs (passwords embedded); `ELASTICSEARCH_PASSWORD`; `REDIS_URI` and `REDIS_CACHE_URI` (AUTH token embedded); `QDRANT_CLUSTER_0_API_KEY`; `LITELLM_MASTER_KEY`; `E2B_API_KEY`; `WORKOS_API_KEY`, `WORKOS_COOKIE_PASSWORD`; `OAUTH_ENCRYPTION_KEY`; `NOVU_SECRET_KEY`; `DUST_CONNECTORS_SECRET`, `DUST_CONNECTORS_WEBHOOKS_SECRET`, `DUST_INVITE_TOKEN_SECRET`, `DUST_SANDBOX_JWT_SECRET`, `VIZ_JWT_SECRET`; and client secrets for about fifteen OAuth providers. The second backup file is not identical to the first. AWS flags only its own key format; **nothing will alert for the rest.** Values as of 2026-10-06 — at least the AWS key (created 2026-08-07) and the Redis token are known to be unchanged since.

**Not caused by this session's pushes:** the Phase 2 diff (`0cbee91bb6..10c2edb356`) contains no key-shaped strings (0 matches for `AKIA…`/`ASIA…`/secret-key labels), and the pre-commit secret scan passed on every commit. GitHub secret scanning is **disabled** on this repository, so there is no alert history to consult, and CloudTrail lookup is denied to the quarantined user — so I could not establish when the key was quarantined or whether anyone else used it.

**What I did not do, and why:** deactivate or rotate the key, detach the quarantine policy, rewrite history, rotate any other secret. All of those are the owner's actions — several are disruptive by design (the Redis AUTH token and the WorkOS cookie password force restarts/logouts; `OAUTH_ENCRYPTION_KEY` cannot simply be changed) — and none is possible from this machine until the AWS credential is replaced.

**Recommended order (AWS's documented procedure, extended to the rest of the file):**

1. **Now — close the AWS exposure:** as root of the member account `266735844563`, deactivate and then delete the flagged key; create a new one for a deploy identity; update the local AWS profiles; detach `AWSCompromisedKeyQuarantineV4`. This also restores deploys. (AWS's notification email went to that account's root address.)
2. **Now — check for abuse:** in that account and in the prod account, review CloudTrail for the key's activity since 2026-10-24 for unfamiliar source IPs, new IAM users/keys/roles, or changes you did not make. This session's own calls (2026-12-13 16:00Z → 2026-12-14 01:00Z, from this machine) are legitimate and voluminous.
3. **Plan — rotate the other exposed values** in priority order: database passwords and the Redis token (both instance-level, both need coordinated restarts), `LITELLM_MASTER_KEY`, Qdrant, WorkOS, the OAuth client secrets (re-consent), E2B, Novu, the `DUST_*`/`VIZ_JWT_SECRET` values.
4. **Prevent a repeat:** enable GitHub secret scanning and push protection on the repository (available for public repos), and decide whether a repo carrying production infrastructure detail should stay public. History rewriting is cosmetic once a public repo has existed for weeks — rotation is the control that counts.

**What this means for Phase 2:** all Phase 2 verification in §6 completed before 05:52 IST. The later closing check is limited to the public health endpoint (200). Everything owed from §5 still stands, and none of it can be executed from this machine until step 1 is done.


---

## Continued — 2026-12-14, 14:40–16:15 IST: the reported sign-in outage

**Reported:** "The app is not working finely, it does not sign in, load the app or performing other things on the platform.."

**Range:** unchanged — `0cbee91bb6..10c2edb356` on `ws-4/cost-400-phase2` (PR #542, open, not merged; local HEAD equals the pushed HEAD). This continuation **changed nothing in AWS and nothing tracked in git**. One file created: `.scratch/aws-cost-400/outage_workos_key.py` (untracked scratch, +148 lines, never run against AWS). AWS access was still denied at 14:51 IST (§7), so everything below is read-only observation from outside.

### Finding

**Sign-in fails because WorkOS rejects the API key the running services hold** — WorkOS answers `invalid_client` / "Invalid client secret." — so the callback step of every sign-in lands on the login-error page, and existing sessions cannot renew. The three dependencies Phase 2 touched (cache Redis, app database, Temporal's host) answer healthy where I can reach them.

What I could **not** establish from outside: *who or what* invalidated the key, and *when*. Three candidates remain, and only the owner and the AWS logs can separate them: (1) the WorkOS key was rotated or revoked in the WorkOS dashboard — which §7 step 3 lists among the values to rotate — without the new key reaching the ECS secret and a restart; (2) WorkOS revoked it after the public exposure; (3) the key/client pair in the secret is otherwise mismatched. In all three the repair is the same.

### Evidence (external, no credential used)

| # | Probe | Result |
|---|---|---|
| E1 | `GET https://uday.prossimatech.com/`, its 15 directly referenced assets, and all 171 script/style files the bundles reference | all `200`; `main-Cg5HAztz.js` `application/x-javascript` 3.64 MB; CSS `text/css`. No missing chunk |
| E2 | `GET /api/healthz`, `/api/healthz/ready`, `/api/healthz/startup` | `200 ok`; `200 {"status":"ready","commitHash":"69e080f"}`; `200` with `redis ok (1.4 ms)`, `database ok (19 ms)` at 14:44 IST |
| E3 | `GET /api/workos/login` | `307` → `https://api.workos.com/user_management/authorize?client_id=client_01M0MJYV1K0W9EZA3RZ6R32DH4&provider=authkit&redirect_uri=https://api.prossimatech.com/api/workos/callback…` (the login entry itself is healthy) |
| E4 | `POST /api/workos/authenticate` `{"code":"cost400-diagnostic-bogus"}` | `400 {"error":"Invalid client secret.","type":"invalid_client"}` |
| E5 | same route, `{"grant_type":"refresh_token","refresh_token":"cost400-diagnostic-bogus"}` | `400 {"error":"Invalid client secret.","type":"invalid_client"}` |
| E6 | `GET /api/login`, `/api/auth/login`, `/api/workos/callback` (no code), `/api/workos/logout` | `401 not_authenticated`; `307 → /api/workos/login`; `307 → …/login-error?reason=invalid-code…`; `307` + 4 cookies. All correct for an anonymous caller |
| E7 | **Control** — WorkOS's own `POST /user_management/authenticate` with a fake key, and with no key | code flow: `{"error":"invalid_client","error_description":"Invalid client secret."}` — **identical to E4**; refresh flow: `{"error":"invalid_grant","error_description":"Invalid refresh token."}` — **different from E5** |
| E8 | GitHub | no merge since #538 (01:05 IST Dec 14), no workflow run since 00:32Z — nothing was deployed after Phase 2 |

**How E4/E5/E7 read together.** A wrong authorization code with a *valid* key would produce a grant error (the code is checked only after the client is accepted); production produces the client error that WorkOS gives for a fake or absent key. On the refresh flow WorkOS checks the token first for an unrecognised credential (E7 gives a grant error) — production gets the client error there, so the key it presents is *recognised but refused*: consistent with a revoked/rolled key, or a key that belongs to another client. That reading rests on WorkOS's undocumented check order, so treat it as very likely, not proven. The SDK (v7.82.0) sends the key as `Authorization: Bearer <key>`; the control was repeated with that scheme and gave the same two answers.

### What the code does with that answer (read, not changed)

- `front-api/routes/workos/[action].ts` → `handleCallback` → `authenticateWithWorkOSCode` (`front/lib/api/workos/authenticate.ts` → `userManagement.authenticateWithCode`, Bearer = `WORKOS_API_KEY`). Any error → `logger.error` + `307` to `/login-error?type=workos-callback`. **This is the sign-in failure the user sees.**
- Every authenticated request: `front/lib/api/workos/user.ts` → `loadSealedSession(...).authenticate()`; when the short-lived access token has expired → `session.refresh()` — the same key. A thrown failure opens a 60 s circuit breaker (`workos_refresh_circuit_breaker`, in the cache Redis) and the request fails. **This is why "the app does not load" for an already-signed-in browser.**
- The organization-scoped login (`/api/workos/login?organizationId=…`) also lands on `/login-error?type=workos-login`: it calls `sso.listConnections` with the same key first. Not conclusive on its own — the control returns `404` for an unknown organization — but consistent.

```mermaid
sequenceDiagram
    participant B as Browser (uday.prossimatech.com)
    participant F as front-api (ECS)
    participant W as WorkOS (api.workos.com)
    B->>F: GET /api/workos/login
    F-->>B: 307 AuthKit authorize URL (works, E3)
    B->>W: sign in
    W-->>B: 307 /api/workos/callback?code=…
    B->>F: GET /api/workos/callback
    F->>W: authenticateWithCode (Bearer WORKOS_API_KEY)
    W-->>F: 400 invalid_client "Invalid client secret." (E4)
    F-->>B: 307 /login-error?type=workos-callback
    Note over B,F: Existing sessions: token expired → session.refresh() → same answer → request fails
```

### Relation to Phase 2

Phase 2 did not write these values. The only secret write of Phase 2 (`p2_redis_merge.py --apply`, front secret `bde6566c → 5c528d03` at 21:08Z Dec 13) is a read-modify-write with two assertions — `changed == ["REDIS_CACHE_URI"]` and a read-back equality check — so `WORKOS_API_KEY`, `WORKOS_CLIENT_ID` and `WORKOS_COOKIE_PASSWORD` are byte-identical to the version the previous tasks were started from. The restarts of 21:09–21:38Z therefore changed one variable in those containers: `REDIS_CACHE_URI`. That variable answers on the real request path too — the session-refresh circuit breaker uses the same cache client and the startup probe reports it at 1.4 ms.

One Phase 2-adjacent path is still open and needs the AWS side to close: *if* someone else changed the WorkOS values in the secret between the previous deployment (~18:04 IST Dec 13) and my write, my restart would have applied that change. The secret's version history and front-api's "Error during WorkOS callback" lines date the rejection and settle this; both need access.

I did **not** roll Phase 2 back: the evidence puts the failure at WorkOS's client check, which a rollback does not touch, and a rollback would restart the same services a second time and reverse the Temporal cutover.

### The one file added — `.scratch/aws-cost-400/outage_workos_key.py` (+148, untracked)

A repair tool for when a valid WorkOS key is available **and** AWS access is restored. Not run.

- **Code:** reads the new key from a file (`--key-file`), validates its shape (`sk_` prefix, 40–200 chars, no whitespace) and never prints it — only length/prefix and whether it equals the stored value. Finds `prossima-prod-secret-front`, prints stored-vs-new shapes, and stops in dry-run. With `--apply`: replaces only the `WORKOS_API_KEY` JSON member, re-reads, records both version ids, forces a new deployment of `prossima-prod-front-api` and `prossima-prod-front-workers`, waits for one completed PRIMARY deployment each (15 min cap), then polls the external check until WorkOS stops answering `invalid_client`. `--rollback` moves `AWSCURRENT` back to the recorded previous version and redeploys.
- **Logic:** the two services are exactly the long-running families that mount `local.d2_front_common_env` (ecs_app.tf: front_api 2198, front_workers 2256; front_migrate 2498 is a one-off). ECS resolves `secrets` only at task start, so "write the secret" alone would not have fixed anything — the redeploy is part of the change. The success criterion is the user-visible one (WorkOS accepts the client), not "the services are green".
- **Technical:** one more secret write on the shared front secret, same shape as the Phase 2 write (preserve order and every other member; previous version kept as `AWSPREVIOUS`). It restarts front-api and front-workers once (in-flight agent runs on front-workers are interrupted, as in any deploy). Unverified against the real API beyond `py_compile`, the argument paths and the external `verdict()`; `wait_stable` treats `desiredCount == 1` as the target, which is true for both services today.

### Repair (blocked on the owner — two equivalent routes)

**Route A — console, about 5 minutes, no deploy identity needed.** WorkOS dashboard → Configuration → API Keys → have the *current* production key for client `client_01M0MJYV1K0W9EZA3RZ6R32DH4` (create one if none is active). AWS console → Secrets Manager → `prossima-prod-secret-front` → edit the `WORKOS_API_KEY` member only → save. ECS → cluster `prossima-prod-ecs` → services `prossima-prod-front-api` and `prossima-prod-front-workers` → Update service → *Force new deployment*. Then sign in.

**Route B — restore this machine's access** (§7 step 1: replace the IAM key, detach the quarantine policy), write the new key into a `chmod 600` file and run `outage_workos_key.py --key-file <file>` (dry-run) then `--apply`. Route B is also what unblocks every other owed item (§5, the WorkOS log dating, the Phase 2 follow-up before 2026-12-20).

### Observations not part of the cause

- From this machine (the owner's network), `api.prossimatech.com` takes ~0.33 s to connect and ~1.0 s for a trivial request, against 0.06 s / 0.15 s for a control host; one download of the 3.64 MB main bundle did not finish in 30 s while three others took 0.9–1.2 s. The static host and the API are healthy; the path is slow at times. Not the outage — an anonymous client completes the full login entry in ~1 s — but it makes first loads feel slow on a bad connection.
- `GET /api/app-status` → `500 … STATUS_PAGE_API_TOKEN is required but not set` — pre-existing, ticket #533.
- The organization ids in local notes are development seeds (client `client_01KYPZFCPR…`, a `…-staging.authkit.app` domain in the Oct-06 backup), not the production client — they are not evidence either way.

### Risks & follow-ups added

1. **Sign-in is down until a valid WorkOS key reaches both services.** Nothing else in this report matters more; §7's "the running platform is not affected" was true of the quarantine itself and is now superseded by this section for sign-in.
2. **Rotation order lesson (mine):** §7 step 3 lists WorkOS among values to rotate without saying that rotating it takes sign-in down until the secret is updated *and* the two front services are restarted — and that neither could be done from this machine while access is blocked. Any remaining rotation must be sequenced as write-secret → restart → verify, with access restored first.
3. **Undated failure.** Until front-api's logs are read, "since when" is unknown between the owner's last confirmed use (Dec 13, before 18:04 IST) and 14:44 IST Dec 14. Scheduled triggers do not depend on WorkOS, so they are not evidence either way.
4. **Phase 2 internals unseen since 05:52 IST.** Temporal, Redis memory and the app database were last inspected internally at 05:52 IST; since then only the public startup probe (E2) covers Redis and the database, and nothing covers Temporal.

### Verification (this continuation)

| Check | Result |
|---|---|
| `python3 -m py_compile outage_workos_key.py` | OK |
| no arguments → usage text; bad key file (`nope`) | `refusing: the file does not look like a WorkOS API key (prefix=nop… len=4)` |
| dry-run with a well-shaped fake key | passed key validation, stopped at AWS: `AccessDenied … AssumeRole … ProssimaWorkspacesAdminRole` (expected while quarantined) |
| `verdict()` against production, 14:44 IST and ~15:55 IST | `False — WorkOS still rejects the key in use (HTTP 400: invalid_client)` both times |
| E1–E8 above | as tabulated |
| **Not run:** anything inside AWS (logs, secret version history, task environment, ECS state); Temporal state after 05:52 IST; a real sign-in; the script's `--apply`/`--rollback` paths | — |


---

## Continued — 2026-12-14, 17:08–17:25 IST: role switch blocked; is production as it was?

**Asked:** "i am not able to switch role, in which role my production things are deployed, make sure they are safe and as it is.."

**Range:** unchanged (`0cbee91bb6..10c2edb356`, PR #542 open). Nothing changed in AWS; nothing tracked in git. One file created: `.scratch/aws-cost-400/prod_integrity_check.py` (untracked scratch, +339 lines). Its test lives outside the repo: `~/.cache/cost400/tmp/test_integrity_stub.py`.

### Why the role switch fails — and why the user cannot undo it alone

The role is `ProssimaWorkspacesAdminRole` in account `372303522230`; the local `prossima-tf` profile chains from the `[default]` key of IAM user `avanish-upadhyay` (member account `266735844563`) into it. That user carries `AWSCompromisedKeyQuarantineV4` (§7). I read the policy document itself (AWS-managed, default version v2; a read-only call that is not denied):

- `sts:AssumeRole` is denied — that is the "Switch role" failure, in the console as well as the CLI. It is an identity-based deny on the user, so it applies whichever credential the user signs in with.
- The same statement denies `iam:CreateAccessKey`, `iam:UpdateAccessKey`, `iam:DeleteAccessKey`, `iam:DetachUserPolicy`, `iam:ListUsers`. **The affected user therefore cannot deactivate its own key or remove its own quarantine** — even in the console. Only the member account's root, or another IAM identity there with IAM permissions, can.
- It also denies this user `secretsmanager:GetSecretValue`, `ecs:RegisterTaskDefinition` / `UpdateService` / `RunTask`, `ssm:SendCommand` / `StartSession`, `s3:GetObject` / `ListBucket`, most of `kms`, `lambda:InvokeFunction`, `bedrock:InvokeModel`, `ses`, `sns:Publish`, `logs:PutLogEvents`, `ec2:RunInstances`, `rds:DeleteDBSnapshot`, `s3:DeleteObject`, `backup:DeleteRecoveryPoint`, `cloudformation:DeleteStack`, `cloudtrail:LookupEvents`. AWS's quarantine closes the destructive and the expensive paths, not only the role.
- **None of that touches production resources.** The policy sits on one IAM user in the member account; the platform's services run on ECS task roles in the production account and never act as that user.

**Restore order (AWS's documented procedure), in the member account as root or another admin:** deactivate, then delete the exposed key (created 2026-08-07, the only key in this machine's `[default]` profile) → create a replacement key → detach `AWSCompromisedKeyQuarantineV4` → put the new key into `[default]` in `~/.aws/credentials` (`prossima-tf` chains from it and needs no edit). Until the exposed key is deleted the policy must stay. Signing in to the production account **directly** (its own root) is unaffected by this policy — that route needs no role switch.

### What is confirmed about production — from outside only

| Checked (17:08 and 17:19 IST) | Result |
|---|---|
| App `https://uday.prossimatech.com/` and all its scripts (E1 earlier) | `200` |
| API build | `commitHash 69e080f` — the build live since Dec 13 |
| API dependency probe | `redis ok`, `database ok` |
| Certificate `api.prossimatech.com` | Amazon, valid to 2027-03-07 |
| Certificate `uday.prossimatech.com` | Let's Encrypt, valid to 2027-02-17 |
| DNS | API → three AWS addresses (13.238.83.219, 52.63.164.89, 54.79.146.225); app → Hostinger |
| Deploys since Phase 2 | none (E8) |
| This machine's last AWS write | 2026-12-13 21:38Z (03:08 IST) — untouched since |

**Not confirmed, and I will not claim it:** that nobody else used the exposed key during the 51 days it was public. That can only be settled from inside AWS. The one thing known *not* to be as it was is sign-in (previous section).

### `.scratch/aws-cost-400/prod_integrity_check.py` (+339, untracked) — the "as it was" answer, ready for when access returns

Read-only: describe / list / get, one CloudTrail lookup type, one Cost Explorer read. Sections `ecs`, `sg`, `data`, `secrets`, `alarms`, `abuse`, `trail`.

- **Code:** loads the pre-Phase-2 baseline `raw/p2_audit.json` and a table of what Phase 2 legitimately changed (Temporal task definition `:14 → :15`; five services rolled between 21:09Z and 21:38Z; one ingress source added to `prossima-prod-rds`; front / connectors secret versions `5c528d03` / `eab0ce3a`; snapshot `…-pre-merge-cost400-20261214`; temporal DB `stopped`). Each section prints one line per object prefixed `OK` (as expected), `EXP` (an expected Phase 2 change), `!!` (unexpected) or `??` (could not check), and the last line is the verdict. `abuse` looks for what leaked-key misuse leaves behind: IAM users, roles and keys created since 2026-10-24 in both accounts, EC2 instances, new Lambda functions, hosted zones / distributions / buckets, GuardDuty findings, and the daily cost of the last 15 days against its median. `trail` looks up seventeen sensitive event names over 30 days and summarises each by principal, session-name prefix and source IP, listing the writes to the front secret individually (time, who, from where — never event contents).
- **Logic:** "unchanged" is decided by comparison with a recorded baseline, not by eyeballing green ticks — a service redeployed on the same revision or a source added to a security group would otherwise pass unnoticed. `LAST_ACTION` (2026-12-13 21:45Z) is the cut-off: this machine did nothing after it, so any later deployment or secret change is not mine. The verdict counts only reached verdicts; a run where every section failed prints `COULD NOT CHECK ANYTHING … This is NOT a pass`.
- **Technical:** security-group comparison is per **source**, because `DescribeSecurityGroups` lists all sources of one port range as a single permission — compared per permission, the Phase 2 addition would read as "one rule removed, one added". CloudTrail lookup is rate-limited, so the section sleeps between event names and stops at the first denial. The `PutSecretValue` list is also the way to date the WorkOS rejection (previous section): any write to the front secret other than 21:08Z Dec 13 is the lead. Unverified against the live API beyond the ECS and security-group sections (stub-tested), the syntax, the section routing and the blocked-access path.

```mermaid
flowchart LR
    base[(raw/p2_audit.json\npre-Phase-2 baseline)] --> cmp{live state\nvs baseline +\nPhase 2 table}
    live[AWS describe/list\nread-only] --> cmp
    cmp -->|matches| ok[OK]
    cmp -->|known Phase 2 delta| exp[EXP]
    cmp -->|anything else| flag[!! unexpected]
    abuse[abuse section:\nIAM / compute / findings / cost] --> flag
    trail[trail section:\nwho made sensitive changes] --> trailout[principal + source IP\nfront-secret writes with time]
    ok --> verdict
    exp --> verdict
    flag --> verdict
    verdict{verdicts reached?} -->|none| notpass[COULD NOT CHECK ANYTHING]
```

**Pros:** one command answers "is production as I left it" with per-object reasons; separates expected Phase 2 change from anything else; doubles as the abuse review §7 asked for.
**Cons:** depends on a baseline taken for a different purpose (only six security groups' ingress, no task-definition environment for most families, no IAM snapshot — so IAM is reported as "created since exposure" rather than diffed); CloudTrail `lookup-events` covers 90 days and is slow, so `trail` is a summary, not an audit.

### For the owner, right now, without any role switch

1. Production account `372303522230`, sign in directly (root): ECS → cluster `prossima-prod-ecs` should show every service with running = desired (twelve; `datadog-agent` is at 0 by design); RDS → `prossima-prod-db-primary` *available*, `prossima-prod-temporal-db` *stopped* (expected, it is the rollback copy); Cost Explorer → current month, no service you do not recognise.
2. CloudTrail → Event history (same account, last 90 days): every `AssumedRole` entry should be this machine or GitHub Actions from your own network.
3. Member account `266735844563`, as root or another admin: the restore order above.
4. Sign-in repair (previous section, Route A) can be done from the production account in the same sitting — it needs the WorkOS key and the secret, not the role switch.

### Verification (this continuation)

| Check | Result |
|---|---|
| Quarantine policy document read (member account, read-only) | default version v2; deny list as quoted above |
| `python3 -m py_compile prod_integrity_check.py` | OK (339 lines) |
| Unknown section name | `unknown section nope; choose from ['ecs', 'sg', 'data', 'secrets', 'alarms', 'abuse', 'trail']` |
| Run while access is blocked | every section `??`; final line `RESULT: COULD NOT CHECK ANYTHING … This is NOT a pass` |
| Stub test (`test_integrity_stub.py`, planted live data through a stubbed `aws`) | PASSED — 5 planted deviations flagged (a wrong task-definition revision, a service not stable, a new task-definition family, an unexpected `22/tcp from 0.0.0.0/0`), the Phase 2 Temporal revision and the merged 5432 source reported as `EXP`, the rest `OK` |

**Caught while writing it, and fixed:** the first version ended a fully blocked run with `RESULT: nothing unexpected` — a false green from counting only flags. It now counts reached verdicts and refuses to pass on zero. The first security-group comparison compared whole permissions and would have raised a false alarm on the Phase 2 rule. Two of my own ad-hoc test snippets failed on syntax before the stub test was written as a file.

**Not run:** every section against the real account; `abuse` and `trail` against any data; the WorkOS repair.


---

## Continued — 2026-12-15, 08:30–09:30 IST: recovering the member account from the production account

**Asked:** "how can i do this with my 372303522230 account so that my 266735844563 works normal as well as login work.. and everything becomes stable again" — after confirming that the quarantined user "is not able to even look at users".

**Range:** unchanged (`0cbee91bb6..10c2edb356`, PR #542 open). Nothing changed in AWS. Two files created, both untracked scratch: `.scratch/aws-cost-400/recover-member-key.sh` (+276 lines) and `.scratch/aws-cost-400/enter-new-secrets.sh` (+18 lines). The recovery script's test lives outside the repo (`~/.cache/cost400/tmp/fakeaws/aws`, `~/.cache/cost400/tmp/test_recover_suite.sh`); the run's output is copied to `.scratch/aws-cost-400/raw/recover_member_key_sim.txt`.

### Confirmed

- `iam:ListUsers` is in the quarantine's deny list and fails for the user (`AccessDenied … ListUsers`) — the IAM console's Users page cannot load for that identity. The user holds `AdministratorAccess` and six other full-access policies; only the quarantine restricts it.
- That user has **exactly one access key**, created 2026-08-07, status Active — the exposed one, and the only credential in this machine's `[default]` profile.
- **The member account has no door for a human.** `iam list-roles` (read-only, not denied) returns 27 roles; every one is an AWS service role (`AWSServiceRoleFor*`, `ecsTaskRole-po`, `aws-elasticbeanstalk-*`, `n8n-textract-processor-role-*`, …). None trusts the production account, another account, or a person. So "switch role into the member account" has nothing to switch to.

### The way in — a standard Organizations capability

`372303522230` is the organization's **management account**. AWS documents the mechanism used here: *"To activate trusted access, you must be an administrator user in the management account … With trusted access activated, the management account … can create and manage service-managed StackSets for their organization"* (CloudFormation User Guide, *Activate trusted access for StackSets with AWS Organizations*). A service-managed stack set deployed to the one member account creates a single IAM role there, trusted by the production account. Through that role the script then performs **AWS's documented remediation in AWS's order**: deactivate and delete the exposed key, create a new one, and only then detach `AWSCompromisedKeyQuarantineV4`.

This does not weaken the quarantine while the exposed key exists: the policy is detached strictly after the key is deleted, and the script does nothing at all in the member account until its one confirmation is answered.

```mermaid
sequenceDiagram
    participant O as Owner (browser, root of 372303522230)
    participant CS as CloudShell running recover-member-key.sh
    participant P as Production account (management)
    participant M as Member account 266735844563
    CS->>P: get-caller-identity (must be the management account)
    CS->>P: activate-organizations-access
    Note over P: creates AWSServiceRoleForCloudFormationStackSetsOrgAdmin
    CS->>P: create-stack-set (SERVICE_MANAGED) + create-stack-instances (Accounts=266735844563)
    P->>M: deploys role org-recovery-admin (trusts 372303522230 only)
    CS->>M: sts assume-role org-recovery-admin
    CS->>O: lists the user's keys (masked), asks for one "yes"
    CS->>M: update-access-key Inactive, delete-access-key (every key)
    CS->>M: create-access-key -> written to new-aws-key.txt (600)
    CS->>M: detach-user-policy AWSCompromisedKeyQuarantineV4
    CS->>O: download new-aws-key.txt -> admin machine -> assistant installs it
    Note over O,M: later: bash recover-member-key.sh cleanup (role, stack set, trusted access removed)
```

### `.scratch/aws-cost-400/enter-new-secrets.sh` (+18, untracked) — getting the two secrets onto this machine

- **Code:** `bash enter-new-secrets.sh aws` reads a key id visibly and the secret with `read -s` (nothing echoed), writes `aws_access_key_id=…` / `aws_secret_access_key=…` to `/home/dust/.aws-new-key.txt` under `umask 077`; `… workos` reads the WorkOS key hidden and writes it to `/home/dust/.workos-new-key.txt`. Any other argument prints the usage and exits 1.
- **Logic:** the two values the assistant needs must never travel through chat or the terminal scroll-back; the files are what `outage_workos_key.py --key-file` and the key installation read.
- **Technical:** nothing else is touched — `~/.aws/credentials` is changed only by the assistant's installation step, which keeps the old file for rollback until the new key is verified.

### `.scratch/aws-cost-400/recover-member-key.sh` (+276, untracked) — walkthrough

- **Guards (constants, `who`, the `recover` preamble).** *Code:* hard-codes the two account numbers, the user, the role and stack-set name, region `ap-southeast-2`; `who` reads `sts get-caller-identity` and exits unless the account is the management account; `recover` then requires `Organization.FeatureSet == ALL` and the member account's status `ACTIVE`. *Logic:* everything destructive is reachable only from the one account that legitimately owns the organization, and only when the organization supports the mechanism. *Technical:* a wrong sign-in costs two read-only calls (scenario D); consolidated-billing-only organizations stop before any change (H).
- **`stackset_exists`, `role_deployed`, `wait_op`.** *Code:* `role_deployed` counts `Summaries[?Account=='…' && Status=='CURRENT']` from `list-stack-instances`; `wait_op` polls `describe-stack-set-operation` every 10 s (≤ 40 times), returns on `SUCCEEDED`, and on any other end state prints each account's `StatusReason` before stopping. *Logic:* the script is rerunnable — "already deployed" is read from AWS, not from local state. *Technical:* the list field is `Summaries` (verified in the CLI reference), and with `--output text` on that paginated call the query must select from `Summaries`.
- **`trusted_access_on`.** *Code:* reads `describe-organizations-access --query Status`; returns on `ENABLED`; refuses on `DISABLED_PERMANENTLY`; otherwise calls `activate-organizations-access`, re-reads and requires `ENABLED`, then waits 20 s. *Logic:* the status vocabulary is `ENABLED / DISABLED / DISABLED_PERMANENTLY`. *Technical:* the service-linked roles are created asynchronously, hence the pause.
- **`deploy_role`.** *Code:* writes a 16-line template to `role.yml` — one `AWS::IAM::Role` named `org-recovery-admin`, `AssumeRolePolicyDocument` allowing only `arn:aws:iam::372303522230:root`, `AdministratorAccess`, `MaxSessionDuration: 3600` — and creates the stack set with `--permission-model SERVICE_MANAGED --auto-deployment Enabled=false --capabilities CAPABILITY_NAMED_IAM`; then `create-stack-instances --deployment-targets Accounts=266735844563`, three attempts 10 s apart, falling back to `OrganizationalUnitIds=<organization root>`. *Logic:* auto-deployment stays off so nothing is ever deployed to future accounts; `Accounts=` is the precise target, the root is the fallback because this organization has exactly one member. *Technical:* `--auto-deployment` is required for `SERVICE_MANAGED`; IAM resources with a custom name need `CAPABILITY_NAMED_IAM`; `arn:…:root` as principal means "principals in that account", never the root credentials specifically.
- **`member_creds` + the main `recover` branch.** *Code:* `sts assume-role` → `Credentials.[AccessKeyId,SecretAccessKey,SessionToken]` as tab-separated text, read with `IFS=$'\t' read` and exported for the rest of the process; up to 12 attempts 10 s apart. *Logic:* afterwards plain `aws` calls act in the member account; no `jq` dependency. *Technical:* the exports live only in the script's own shell — nothing persists in the CloudShell session after it exits.
- **`show_keys` and `recover`.** *Code:* `show_keys` prints every key as `AKIA…xxxx status created`; `recover` shows the "before" list, states the three steps, reads one answer and exits unless it is exactly `yes`; then for each key `update-access-key --status Inactive` and `delete-access-key`; `create-access-key` → `new-aws-key.txt.raw` under `umask 077`; `detach-user-policy` only if the quarantine is still attached; shows the result; rewrites the file as two `credentials`-file lines (`aws_access_key_id=…`, `aws_secret_access_key=…`), deletes the raw file, and prints where to put it. *Logic:* one confirmation covers the whole remediation; reruns replace the key (every existing key is by construction either the exposed one or one from an earlier run). *Technical:* the secret exists only in the 600-mode file; key ids never appear unmasked on the terminal.
- **`cleanup`.** *Code:* `delete-stack-instances … --no-retain-stacks` (which removes the role), waits, `delete-stack-set`, then `deactivate-organizations-access` if enabled. *Logic:* the door is removed once access is verified. *Technical:* the two AWS service-linked roles (`…StackSetsOrgAdmin`, `…StackSetsOrgMember`) are not deleted automatically; the script says so.
- **`status`.** *Code:* read-only — identity, organization feature set, member status, trusted-access status, stack set and instance state, and, if the role exists, the user's keys (masked) and whether the quarantine is attached, via one-off assumed credentials passed per command. *Logic:* answers "where are we" at any point without changing anything.

**Pros:** one file, one run, from an account the owner can already sign in to; AWS's remediation in AWS's order; rerunnable; every destructive step behind an identity check and a typed confirmation; removes its own door; tested offline across 13 scenarios.
**Cons:** depends on facts I verified only in documentation, never against the real service (see Verification); it enables an organization-wide setting (trusted access) for the duration; an administrator role trusted by every principal of the production account exists in the member account until `cleanup`; the secret still has to travel from CloudShell to the admin machine by hand.

### Risks & follow-ups

1. **Not run against AWS.** The simulation proves control flow, not AWS's behaviour. Eventual consistency, service control policies, a registered StackSets delegated administrator, or an unexpected error text can still stop it; it stops before changing anything in the member account if the role is not deployed, and prints the per-account reason.
2. **Cleanup is owed** once the new key is verified on the admin machine: `bash recover-member-key.sh cleanup` in the same CloudShell — or the same three calls through `prossima-tf`.
3. **If the organization has only consolidated billing enabled**, the script stops (scenario H); the route is then the member account's root login, or enabling all features first.
4. **Sign-in stays down until the WorkOS key is repaired** — independent of this recovery. Either the console steps (earlier section, Route A) from the production account, or the assistant runs `outage_workos_key.py` once access is back and the key is in a file on the admin machine.
5. **Still open after that:** `prod_integrity_check.py` (is production as it was; any sign of use of the exposed key), rotating the other exposed values in the write-secret → restart → verify order, the Phase 2 follow-up before 2026-12-20 (the stopped Temporal DB auto-restarts after seven days), PR #542 to be merged by the owner.

### Verification

| Check | Result |
|---|---|
| `bash -n recover-member-key.sh` | OK |
| Reference lookups (AWS CLI / User Guide) | `describe-organizations-access` → `Status` is `ENABLED / DISABLED / DISABLED_PERMANENTLY`; `list-stack-instances` → `Summaries[]` with `Status` `CURRENT / OUTDATED / INOPERABLE`; `create-stack-set` → `--auto-deployment` required for `SERVICE_MANAGED`, `--call-as SELF` from the management account; `create-stack-instances` → `--deployment-targets Accounts=…` is the service-managed form; trusted access "must be an administrator user in the management account" |
| Simulation (`test_recover_suite.sh`: the script unmodified against a stateful fake `aws`, output in `raw/recover_member_key_sim.txt`) | **PASSED 65, FAILED 0** — A fresh recovery (trusted access on, stack set, instance, role assumed, IAM order deactivate → delete → create → detach, policies kept, file mode 600 with two lines, no secret or full key id on the terminal) · B rerun answered "no" (nothing changes) · C rerun answered "yes" (key replaced, no stack set work) · D wrong account (stops after two identity lookups) · E account-targeted deployment fails three times → root fallback succeeds · F deployment operation fails (reason printed; no assume-role, no IAM call) · G role not assumable twice, then fine · H consolidated billing only (stops) · I trusted access disabled permanently (stops) · J cleanup after success (instance deletion → operation → stack set → trusted access off; no IAM call) · K cleanup with nothing to remove · L `status` before and after (changes nothing) · M operator declines (only the door exists; exposed key untouched) |
| **Caught by the simulation and fixed** | (1) the first version would have treated the exposed key on a first run as "a key from an earlier run" and asked a second question instead of deleting it; (2) the final listing could echo a full key id — every listing now goes through `show_keys` |
| **Caught by the reference lookups and fixed** | (3) the trusted-access status was compared against `ACTIVE` — the real value is `ENABLED`, so every rerun would have tried to activate again; (4) the instance list was read from `StackInstances` — the real field is `Summaries`, so "already deployed" would never have matched |
| Not fixed on purpose | the harness itself needed four corrections (an unset argument, an assertion helper that compared whole expressions, two expectations that contradicted correct behaviour, a pattern that matched `deactivate` as `activate`) — all in the test, none in the script |
| **Not run:** the script against AWS; the WorkOS repair; `prod_integrity_check.py` against the account | — |


---

## Continued — 2026-12-15, 11:30–12:30 IST: recovery executed manually, sign-in repaired, account verified clean

**Execution:** the StackSets door from the previous section was carried out by hand in CloudShell (per-step commands, outputs checked live). Three corrections surfaced during the manual run, all environmental, none harmful: (1) the AWS CLI reference CLI refused `create-service-linked-role` with `InvalidInput` — expected, the role already existed (the check in Step 2 proved it); (2) `CreateStackInstances` rejected `Accounts=` alone — service-managed deployments need the account anchored to an OU; fixed with `OrganizationalUnitIds=<root>,Accounts=266735844563,AccountFilterType=INTERSECTION`; (3) `AssumeRole` was denied with **"Roles may not be assumed by root accounts"** — the owner signs in to the production account as root, and AWS forbids root from assuming any role regardless of trust. Fixed with a one-permission `recovery-helper` IAM user in the production account (allow only `sts:AssumeRole` on the recovery role) whose keys CloudShell's CLI then used. Multi-line pastes also mangled once (`\` continuations) — everything was reissued single-line.

**The fix, executed:** deactivate + delete the exposed key → create a new key → detach `AWSCompromisedKeyQuarantineV4` — verified live: one Active key created 2026-12-15, quarantine gone, the other seven policies intact. The new key was installed into `~/.aws/credentials` (previous file kept as `credentials.bak-exposed-key` until verified, then shredded); role switch through `ProssimaWorkspacesAdminRole` confirmed working at 12:00 IST.

**Sign-in repaired at 12:02–12:06 IST.** The front secret is still at the Phase 2 version lineage (nobody else had written it — `AWSCURRENT` moved `bde6566c → 5c528d03` only on Dec 13), i.e. the stored WorkOS key was the stale/revoked one all along. The new key was validated directly against WorkOS (200 on `/organizations` and `/users`) *before* writing, then `outage_workos_key.py --apply` wrote it, force-redeployed `front-api` and `front-workers` on unchanged revisions `:39` / `:64`, and verified externally. Post-state: org-scoped login redirects to AuthKit with the organization id; the token endpoint answers the healthy grant-level rejection ("code expired or is invalid") instead of `invalid_client`; app 200; API ready; 40/40 alarms OK.

**Account integrity — no sign of misuse of the exposed key.** Evidence, all from CloudTrail/IAM over the exposure window:

- Sensitive changes in 30 days: `CreateAccessKey` 0, `CreateUser` 0, `CreateRole` 0, policy writes 0, `UpdateSecret` 0, `ModifyDBInstance` 0, `RevokeSecurityGroupIngress` 0. Every `PutSecretValue` / `RegisterTaskDefinition` / `UpdateService` event attributes to the operator's own networks (122.172.x, 106.219.x, 152.58/152.59.x — including a 223.181.x write on Nov 28 whose userAgent is this machine's CLI build), AWS's own RDS rotation, or my sessions.
- `GetSecretValue` since Oct 24: **only** the front/oauth ECS task-execution roles (60 + 60 events, task starts). Zero reads by the IAM user. Nobody read the platform secrets with the exposed key as far as CloudTrail records.
- IAM: prod 3 users → 2 after cleanup (ashish-terraform-admin, prossima-prod-sbx-ecr-pull; both pre-dating exposure); member 7 users, all long-standing; no unexpected roles created since Oct 24 in either account beyond the recovery's own (all removed).
- Compute/storage: the only EC2 instance is `prossima-prod-qdrant-primary` (the Phase-C vector DB, terraform-managed, no public IP); no new buckets, hosted zones or CloudFront; no S3/CloudFront surprises. GuardDuty is not enabled (limitation), and credits mask gross daily cost (limitation) — the CloudTrail and IAM evidence above is the substantive check.
- `prod_integrity_check.py` ran against the live account (output saved to `raw/prod_integrity_run1_20261215.txt`). First run had 4 script bugs — `deployments[].startedAt` (services carry `createdAt`), `VersionIdsToStages` assumed on `list-secrets` (needs `describe-secret`), a strftime format on a JSON string date, and a non-existent `CreateTime` on ListFunctions — all fixed and the sections re-run; the "unexpected 8080 rule" from the first run was a false alarm from the baseline's lossy mixed-source encoding (live and baseline are identical). The one real surprise, a running EC2 instance, resolved to Qdrant. Cutoff constants updated for the WorkOS repair and the Qdrant expectation.

**Cleanup, all verified:** the orphan stack `StackSet-org-recovery-admin-…` in the member account (the owner had deleted the stack set but not the instance) → stack deleted with the `org-recovery-admin` role; `stacksets-exec-…` role detached (had an attached AdministratorAccess managed policy) and deleted; `AWSServiceRoleForCloudFormationStackSetsOrgMember` SLR deleted; member account back to exactly **27 roles** (the pre-recovery count); `recovery-helper` (key, inline policy, user) deleted; `AWSServiceRoleForCloudFormationStackSetsOrgAdmin` deletion task issued; StackSets trusted access **DISABLED**; no recovery-named objects remain in either account.

**Scheduled agents:** this morning's 09:09/09:20 IST runs created their conversations normally (workflow log timestamps match the trigger cadence) and a scheduled project workflow completed at 09:42. One **pre-existing** failure class remains: `Failed to trigger project new conversation notification: workflow_not_found` — present on Dec 10–12 (5/5/4 per day) and Dec 14–15 (7/3), absent only on the Dec 13 cutover pause — i.e. not caused by the Phase 2 merge. It affects project notifications, not the agent runs. Follow-up owed; same class as the other pre-existing issues in §5.

**Local hygiene:** the new-key files, the credentials backup and the role session file were shredded after use.

**Still owed (unchanged from §5 unless noted):** PR #542 merge by the owner **before any apply from `main`**; the Phase 2 removal change before 2026-12-20 (stopped Temporal DB auto-restarts after 7 days); rotation of the other values exposed in the leaked env backups (§7 step 3) — now executable in the write-secret → restart → verify order with access restored; a ticket for `workflow_not_found` notifications; the 103 stuck agent messages; `githubProcessIndexFileActivity` retry loop in connectors-workers; GuardDuty enablement as cheap abuse detection; enable GitHub secret scanning + push protection (§7 step 4).
