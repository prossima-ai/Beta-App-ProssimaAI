# Change report — post-cut AWS cost audit + infrastructure-form inventory

- **Task**: reconcile the true current AWS run-rate (user: "$531/mo", agent had been quoting $800-900) and produce a live deployment inventory for the "Product Use Case & Infrastructure needs" form answer.
- **Date**: 2026-12-17
- **Branch**: ws-4/uday-docs-site (uncommitted; all changes are new untracked scratch files)
- **Fixed point**: none — no tracked files touched; `git status` file list of record = the five new files below.
- **Files touched** (all new, in `.scratch/aws-cost/`):
  - `audit3_postcut_2026-12.py` (+~120 lines)
  - `audit3b_fix.py` (+~60)
  - `audit3c_tasks.py` (+~55, patched in place for None-formatting)
  - `audit3d_final.py` (+~45)
  - `audit3-2026-12.log` (accumulated evidence, tee'd output of all passes)

## What was asked / what was done

The user is filling an AWS form field asking for workload/deployment details, and corrected the stale cost figure the agent had been using ($800-900/mo) down to the real $531/mo. This session (a) read the existing `audit-2026-12.log` / `audit2-2026-12.log` from the Dec 15-16 audit, (b) ran fresh Cost Explorer pulls to pin the post-cut steady state, and (c) enumerated the live deployment (ECS tasks with sizes, RDS, ElastiCache, OpenSearch, EC2, NAT/EIPs, member account) via the `ProssimaWorkspacesAdminRole` assume-role pattern, so the form answer carries verified numbers instead of estimates.

## Walkthrough

**`audit3_postcut_2026-12.py`** — hunk 1 (whole file)
**Code:** assumes nothing itself; runs under exported admin-role creds. Four legs: (1) CE `get-cost-and-usage` DAILY by SERVICE for 2026-12-12→12-17 org-wide (`RECORD_TYPE=Usage` filter — credits excluded, the #265-class rule); (2) last-3-full-days (Dec 13-15) by LINKED_ACCOUNT ×10 = monthly; (3) EC2 `describe-instances` running across 5 candidate regions (aps2, use1, apse1, aps1, eu-north-1); (4) RDS / ElastiCache / OpenSearch / ECS describe + NAT/EIP counts in aps2.
**Logic:** the trailing-30-day window in `audit-2026-12.log` ($1,008/mo) averages pre-cut days — the daily series is the only honest view of the post-cut steady state, and per-account split isolates the member residual.
**Technical:** this awscli build treats repeated `--task x --task y` flags as last-wins (discovered here → fixed in `audit3d`); `aws()` helper swallows CLI errors into `{"_error": ...}` which downstream `isinstance(list)` checks silently drop — noisy for debugging, kept for the short passes but replaced with stderr printing in `audit3b`.

**`audit3b_fix.py`** — hunk 1 (ECS services + member inventory attempt)
**Code:** list-services → chunked describe-services (still 10-item-limited, see audit3d) + task-def cpu/mem lookups; then a bash subprocess that UNSETS the role creds and enumerates the ambient member account (EC2 + RDS across regions).
**Logic:** after assume-role the shell has lost the member-account context, so member inventory must run from the base ambient creds in a subprocess.
**Technical:** the unset-and-loop approach works but output interleaving is buffer-skewed (subprocess writes straight to the tty, python stdout buffers) — member lines appear BEFORE prod lines in the log; harmless for reading, worth knowing when quoting the log.

**`audit3c_tasks.py`** — hunk 1 + patch (ground truth task count)
**Code:** paginates list-clusters/list-services/list-tasks (NextToken loops) — first pass proved 12 RUNNING tasks in `prossima-prod-ecs`; the patch converts the format-string crash on None fields (`LastStatus`/`Cpu` None in describe-tasks output) to `"?"` placeholders.
**Logic:** CE math (~$131/mo Fargate vCPU + ~$60/mo GB-hours at APS2 rates) implied ~2.75 vCPU/~11 GB sustained — far more than the 2 services the non-paginated pass showed; direct list-tasks is the ground truth that resolved it (12 tasks, 4.25 vCPU/17.5 GB aggregate).
**Technical:** paginating list-services fixed the phantom "only 2 services" result; describe-services with >10 items still fails (InvalidParameterException "at most 10 items") — accepted, per-service desired counts came from the task groups instead.

**`audit3d_final.py`** — hunk 1 (final inventory)
**Code:** list-tasks → describe-tasks (`--task` + full value list, single flag — the last-wins fix) → per-family describe-task-definition for cpu/mem → describe-domains for OpenSearch with the required `--domain-names` arg.
**Logic:** task sizes live in the task DEFINITION (not describe-tasks, which returns overrides only) — hence the family-level lookup cache.
**Technical:** none beyond the CLI quirks already noted.

**`audit3-2026-12.log`** — evidence of record: daily-by-service Dec 12-16, per-account rates, 12-task inventory with sizes, OpenSearch config, member stack, NAT=1/EIPs=6.

## Key findings (the numbers the form answer uses)

- **Steady state**: Dec 14-15 org-wide ≈ $17.5/day ≈ **$525-530/mo** (user's $531 ✓). Dec 16 in CE is partial/lagging ($2.06) — not a further cut.
- **Split**: prod(master) ≈ $490-500/mo; member residual ≈ $40-105/mo shrinking (side-project stack: `po-management-ec2` t3.small + `database-1` db.t4g.small 20GB, us-east-1).
- **What the Dec 13-15 cut was**: member strays off (t3.large USE1 + t3.medium APS3 + member caches), prod RDS downsized `db.m7g.large` → `db.t4g.small` (50GB gp3, single-AZ), RDS daily 9.79→2.35.
- **Prod inventory**: 12 always-on Fargate services ×1 task (front-api 0.5c/2G, front-workers 0.5c/3G, connectors 0.25c/1G, connectors-workers 0.5c/2G, core 0.25c/0.5G, oauth 0.25c/0.5G, tika 0.5c/4G, temporal 0.25c/1G, litellm 0.5c/1G, egress-proxy 0.25c/0.5G, viz 0.25c/1G, web-session 0.25c/0.5G) = 4.25 vCPU / 17.5 GB; 1× EC2 t4g.medium (qdrant-primary); RDS db.t4g.small 50GB; cache.t4g.micro ×1; OpenSearch t3.small.search ×1 20GB; 1 NAT, 6 EIPs; Bedrock ~$7-13/mo (deepseek.v3.2 tokens).

## Architecture impact

None — read-only diagnostics; no callers, no schema, no deploy order. Diagnostic flow:

```mermaid
flowchart LR
  ambient[ambient member creds] -->|sts assume-role| role[ProssimaWorkspacesAdminRole]
  role --> ce[CE get-cost-and-usage<br/>RECORD_TYPE=Usage, us-east-1]
  role --> inv[describe: ECS/RDS/EC2/<br/>ElastiCache/OpenSearch, aps2]
  ambient -.->|unset creds, subprocess| member[member acct inventory, use1]
  ce --> log[audit3-2026-12.log]
  inv --> log
  member --> log2[inventory2-2026-12.log]
```

## Pros and cons

**Pros:** numbers are now CE-verified and inventory-verified, not estimates; the pagination + repeated-flag CLI traps are recorded; member residual separated from prod so the form quotes honest figures.
**Cons:** scripts are single-shot (no retry/backoff on throttling); `audit3b`'s silent error-swallowing cost one rerun; region scan is a hardcoded list (a new region would be missed); OpenSearch/other managed services in member account are not enumerated (none billed, so low risk).

## Risks & follow-ups

- CE final-day data lags — never quote the last partial day (the Dec-16 $2.06 trap).
- Member residual still bills idle USE1 EIPs (~$10/mo class from the Oct audit) — not chased this session; flag to the user as optional.
- Prod runs RDS db.t4g.small single-AZ — fine for cost, noted as the first thing to revisit when SLAs or load grow (the form's "growth needs" section uses this).

## Verification

- `aws sts assume-role … ProssimaWorkspacesAdminRole` → landed in 372303522230 ✓ (printed each pass).
- Daily-by-service Dec 12-16 captured; Dec 14 = $17.6, Dec 15 = $17.5 → ×30 ≈ $525-530/mo ✓ matches user's $531.
- 12/12 running Fargate tasks enumerated with cpu/mem from task definitions; 1 EC2 (qdrant), 1 RDS (db.t4g.small/50GB/single-AZ), 1 Redis node, 1 OpenSearch domain (t3.small.search/20GB), NAT=1, EIPs=6 — all in `audit3-2026-12.log`.
- Failures hit and handled on the record: repeated-flag last-wins, >10-item describe-services limit, `describe-domain-names` (not an API — `describe-domains` is), None-format crash (patched).
