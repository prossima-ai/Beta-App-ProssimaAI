# Change report — pr-review + sequential merge of PRs #544 / #545 / #546 (Datadog removal epic #386)

| | |
|---|---|
| **Task** | "$pr-review pr#544,545,546 and merge them one by one — do it fast — make sure nothing gets lost, nothing on code side, nothing on my data side" |
| **Date** | 2026-12-16 (merges landed 2026-12-15 20:08–20:10 UTC) |
| **Branch** | `main` (via three merge commits; review ran against each PR head in existing worktrees) |
| **Fixed point → HEAD** | `cb3cf830a6` (pre-merge main) → `59ad6717c9` |
| **Files landed on main** | 29 (#544) + 4 (#545) + 78 (#546), no overlap except disjoint hunks of `.github/workflows/build-aws.yml` |
| **Session's own file edits** | **Zero.** This session wrote GitHub comments, ran verification, and merged. All code was authored and self-reviewed in the PR branches by earlier sessions; this report is the only file created. |
| **Merge commits** | #544 → `4dab1fcc44` · #545 → `1f6e0d2efb` · #546 → `59ad6717c9` |

## What was asked / what was done

**Asked:** run the pr-review skill (two-axis: Spec vs each PR's linked ticket; Standards vs repo rules) over the three open Datadog-removal PRs, drive every finding to closed, and merge them one by one — nothing lost on the code side (no dangling references, no broken CI, no reverted fixes) or the data side (no unrecorded destructive action, no drift between live AWS and merged config).

**Done:** full review of all three diffs (2,384 + 463 + 2,897 diff lines), independent re-run of every locally runnable gate in the PR worktrees, one Danger adjudication verified in code — **ledger empty on all three PRs (0 Spec gaps, 0 Standards gaps)**; clean-summary review comment posted on each ([#544](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/544#issuecomment-7748240341), [#545](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/545#issuecomment-7748241554), [#546](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/546#issuecomment-7748242877)); merged in epic order 544 → 545 → 546; verified the combined tree on `main` (both `build-aws.yml` edits coexist, repo-wide Datadog-wiring grep clean); confirmed the merged-tree backstop CI and the one-time 9-image ECR rebuild kicked off on the tip push.

The three PRs had already been applied/executed live on 2026-12-15 (evidence comments on #544 and #545) — **merging brings `main` back into agreement with the live account, closing the "do not apply from main" drift window** that PR #544's body warned about.

## Walkthrough — what landed on main, per merge

The PR bodies carry the full hunk-by-hunk authoring narrative; this walkthrough covers each merge's hunk *groups* through the three lenses and quotes the load-bearing lines. Mechanical masses (the 593-line deleted `package-lock.json` stanza for `@datadog/*`, the deleted 419-line exporter CLI, the 99-line deleted `conf.yaml`) are deletion-only hunks quoted by scope, not line.

### Merge 1 — `4dab1fcc44` (PR #544, ticket #389: destroy the Datadog infrastructure + agent-image CI machinery)

**`infra/aws/datadog_agent.tf` (deleted, 195 lines)** — the entire standalone DBM service: `aws_ecs_service`/`aws_ecs_task_definition` (the agent family), its log group, task SG, task role + policy.
- *Code:* nothing executes post-merge; Terraform stops declaring the family. The service had `desired_count 1` declared but ran at 0 since #423.
- *Logic:* removes the declaration half of the destroy that already ran live (2026-12-15, plan gate `0 create / 2 update / 15 destroy`, final re-plan "No changes").
- *Technical:* the RDS SG's 5432 ingress for this SG and the `d2_execution["datadog-agent"]` role/policy are the two references that had to die with it — both removed in `rds.tf`/`ecs_app.tf` hunks below.

**`infra/aws/ecs_app.tf`** — deletes the `datadog` + `datadog-db` entries from `d2_secrets`, the `datadog-agent` entry from the families map, and rewords the execution-role comment:
```diff
-    datadog-agent = {
-      images     = ["uday/datadog-agent"]
-      log_groups = ["/aws/ecs/${local.name_prefix}-datadog-agent"]
-      secrets    = ["datadog-db", "datadog"]
-    }
```
- *Code:* the for_each family maps shrink; no task-def template references the secrets anymore.
- *Logic:* the sequencing guard (spec #386) — secrets may be destroyed only after no *registered* revision references them; the 11 superseded revisions were deregistered before the live apply, so on merged main the contract is structurally clean.
- *Technical:* `check_d2_secret_contract.sh` now scans 3 TF files (renumbered `TF_FILE_3` = `egress.tf`, `TF_FILE_4` dropped) — re-verified green: 7 families.

**`infra/aws/ecr.tf`** — the two repo names leave the single `locals` list that feeds both `aws_ecr_repository.main` and `gha_build_push`'s `each.value.repos`; prose made count-free ("9 components", "every service repo").
- *Technical:* this is the second "updated in place" resource from the body's 17-resource claim — the CI push policy stops listing the dead repos, derived automatically from the same local (verified: `resource "aws_iam_role_policy" "gha_build_push"` uses `each.value.repos` from `local.github_workflows`).

**`infra/aws/temporal.tf` / `tf.sh` / `rds.tf`** — the inert `temporal_datadog` secret goes; the 2026-08-20 incident keeps its recorded name ("Datadog incident") with the #388 revert noted; the RDS SG loses only the agent's ingress rule (app-task rule untouched).

**Scripts + CI** — `deploy_gate.sh` `KNOWN_SERVICES` drops `datadog-agent` (harness case 7e flipped to assert rejection *before any AWS call*); `resolve_build_components.sh` + harness go to the nine-component matrix; `populate_d2_secrets.sh` loses both Datadog families; `build-aws.yml` loses the matrix option + Dockerfile case; `test-build-component-resolver.yml` loses the secret-backend harness; deleted: `dockerfiles/datadog-agent.Dockerfile` + `conf.d/` + `read_secret.sh`, `test_datadog_agent_secret_backend.sh`, `tools/datadog-log-exporter/`. Plus doc-sync hunks (`UDAY_REBRAND_CUTOVER.md` step 5, `.env.aws-prod-d2.local.example`, postgres action PROVENANCE).

### Merge 2 — `1f6e0d2efb` (PR #545, ticket #390: drop the DBM database footprint)

**`infra/aws/scripts/drop-datadog-dbm.sql` (new, 172 lines)** — the load-bearing hunk is step 3's replacement of `DROP OWNED BY`:
```sql
-- These need only what the master already has: ownership of the objects (or
-- of the database, for the public schema) and being the grantor.
FOR r IN SELECT n.nspname FROM pg_catalog.pg_namespace n
  WHERE n.nspacl::text LIKE '%datadog%' AND n.nspname <> 'datadog' LOOP
  EXECUTE format('REVOKE ALL ON SCHEMA %I FROM datadog', r.nspname);
END LOOP; -- + functions, relations, types, the database
```
- *Code:* per-database transaction: guard (nothing outside the schema depends on it) → terminate role sessions → `DROP SCHEMA datadog CASCADE` → catalog-driven explicit REVOKEs → optional `DROP ROLE` on the last run (`-v drop_role=1`).
- *Logic:* PostgreSQL 16 refuses `DROP OWNED BY` to anyone but the role itself or a true superuser — the RDS master is neither; explicit revokes need only ownership + grantor rights. Both abort-guards (dependents, owned objects) fire *before* any change.
- *Technical:* already executed live on all 7 databases as the master user (2026-12-15, evidence comment); idempotent, so the script staying in-tree is a runbook artifact, not pending work.

**`check-datadog-dbm.sql` (new)** — read-only post-check, non-zero exit while schema/role/privilege/owner/session traces remain. **`test-drop-datadog-dbm.sh` (new)** — 22 checks run as a non-superuser CREATEROLE role that owns the scratch DB (the RDS-master shape; a superuser run would hide the PG16 restriction — that's the exact bug the second commit fixed). **`init-datadog-dbm.sql` (deleted)** — the bootstrap being undone; it named the secret #544 destroyed.

### Merge 3 — `59ad6717c9` (PR #546, ticket #392: browser/SPA/extension/marketing leg)

**`front/logger/datadogLogger.ts` → `clientLogger.ts` (rename + rewrite)** — the behavioral core:
```diff
+    if (!IS_DEV) {
+      return;
+    }
     const { message, context } = toMessageAndContext(arg1, arg2);
-      // In non-dev, forward to Datadog...
-      datadogLogs.logger[ddLevel](message ?? "", ...)
```
- *Code:* same pino-like call shape (`error(obj, msg)` / `error(msg, obj)`, `child()`), console sink in development, silent in production; `@datadog/browser-logs` import and `initDatadogLogs` gone.
- *Logic:* 21 import sites renamed across front/extension/marketing keep logging calls untouched — the webpack/vite `@app/logger/logger` aliases retarget to this file (kept deliberately: they are what keeps server-side pino out of browser bundles).
- *Technical:* in this deployment the SDK never initialized (no client token anywhere, no `DD_CLIENT_TOKEN` repo secret), so production behavior is unchanged; extension prod/release builds are *unblocked* (they previously threw without a token).

**SPA + marketing RUM removal** — `front-spa/index.html` drops the `datadoghq-browser-agent.com` loader snippet; `initDatadog.ts` deleted; `marketing/pages/_document.tsx` drops the `beforeInteractive` RUM script; `_app.tsx` drops logs init; marketing CSP loses `*.datadoghq-browser-agent.com` + `browser-intake-datadoghq.eu`. *Technical effect:* visitor-visible change is only that pages stop downloading the RUM script.

**Extension** — init blocks removed on all three platforms; the prod/release token guard deleted from both webpack configs; Datadog intake host out of all 6 manifests' CSP; Firefox prod/release manifests drop the optional `technicalAndInteraction` data-collection permission (existed solely to gate the SDK on consent) + the matching `global.d.ts` augmentation.

**CORS (`front/config/cors.ts`)** — six headers leave the allowlist (`traceparent`, `tracestate`, four `x-datadog-*`); `cors.test.ts` flips to pin them as **rejected**. *Technical:* nothing in the codebase sends them once the browser SDK is gone (OpenTelemetry is server-side only) — pure surface reduction.

**sparkle** — `reportToDatadog` → `reportClientError` (`console.error(error, context)` — the error object is passed so the stack survives; previously it forwarded to globals that were never defined, i.e. did nothing).

**Cost topology + sandbox policy** — the `datadog-agent` node leaves `TOPOLOGY_NODES` (matches production, where the service is already destroyed); `PROXY_ONLY_NETWORK_POLICY.allowlist` drops the two Datadog EU hosts. **Danger `sandbox-image-ack` adjudication (verified this session):** the only hunk under `front/lib/api/sandbox/image/` edits that allowlist constant; `.withNetwork(...)` in `registry.ts` is an in-app env-definition applied at sandbox *creation* time — no ECR image content, no E2B template, and `UDAY_BASE_IMAGE_VERSION` is untouched. The tag-bump/kill obligations are vacuous.

**CI/Dockerfiles/deps** — `dd_client_token` input out of `build-image` action; `DATADOG_CLIENT_TOKEN`/`NEXT_PUBLIC_DATADOG_*` out of build-aws, deploy, build-canary, package-extension, deploy-spa (incl. the sourcemap-upload step — the `find dist -name "*.map" -delete` cleanup stays, pre-existing); ARG/ENV pairs out of `front.Dockerfile`/`marketing.Dockerfile`; `@datadog/browser-logs` out of front/extension/marketing `package.json` + lockfile (26 deletions, nothing else).

**`front/config/datadog_guard.test.ts` (new tripwire, 267 lines)** — fails on Datadog *wiring* (SDK packages, browser globals, intake hosts, build-time variables) in browser packages, workflows, actions, Dockerfiles, manifests, lockfile; deliberately does not match vendor-name content (the Datadog MCP catalog entry, `dd-privacy-mask`, Slack fixtures). Wired into the DB-free `vitest.cors.config.mjs` lane. *Logic:* this fork absorbs upstream changes and upstream still ships this telemetry — the guard makes any re-introduction a deliberate act.

## Architecture impact

The epic (#386) removes an entire observability vendor from three layers; after these merges `main` describes exactly what runs:

```mermaid
flowchart LR
  subgraph before[Before epic #386]
    Browser[SPA / extension / marketing] -->|datadog-rum.js + browser-logs| DD1[Datadog EU intake]
    AgentTask[datadog-agent ECS task] -->|DBM checks over 5432| RDS[(RDS: datadog role + schema)]
    AgentTask -->|DD_API_KEY| DD2[Datadog EU]
    Familes[d2 execution roles] -.->|shared datadog secret| DD2
  end
```

```mermaid
flowchart LR
  subgraph after[After #544 + #545 + #546 on main]
    Browser[SPA / extension / marketing] -->|console in dev, silent in prod| Console[Browser console]
    ServerFamilies[10 ECS families] -->|plain awslogs| CW[CloudWatch Logs]
    RDS2[(RDS: no datadog role/schema/privileges)]
    Guard[datadog_guard.test.ts] -.->|tripwire| Browser
  end
```

- **Deploy machinery:** `KNOWN_SERVICES` is 10 families; secret contract 7 families; build matrix 9 images. The next `populate_d2_secrets.sh` run no longer touches Datadog payloads.
- **Browser packages:** one logger contract everywhere (`clientLogger`), no third-party telemetry script on any page, extension builds token-free.
- **Live/declared agreement:** all three legs were executed live before merge; `main` now re-plans clean ("No changes" for the #389 address set). No TF apply is owed for these merges.
- **Merge-order coupling:** #544/#546 edited disjoint hunks of `build-aws.yml`; verified on merged main — no `datadog`/`dd_client` strings remain, and the repo-wide wiring grep hits only the guard test itself.

## Pros and cons

**Pros**
- ~$0/mo of Datadog spend surface eliminated end-to-end (org closure pending, see risks) and three secrets + two ECR repos + one IAM surface removed from the account.
- `main` ↔ live-account drift window closed; the "do not apply from main" warning in #544's body is now moot.
- Browser pages stop loading a third-party script they never configured; extension release builds unblock.
- Tripwire (`datadog_guard.test.ts`) turns upstream re-absorption of Datadog telemetry from a silent accident into a red test.
- The DBM drop scripts stay in-tree as reviewed runbooks, tested in the RDS-master permission shape (the class of bug the live run actually hit).

**Cons**
- Two deliberately near-duplicated `clientLogger.ts` copies (front + marketing) — pre-existing structure, documented in the PR; marketing does not alias front.
- General browser logging stays silent in production (unchanged behavior, now explicit): client-side diagnostics beyond the two `console.error` reporters are gone until a new sink is chosen.
- `deploy-spa.yaml` still generates sourcemaps only to delete them (pre-existing, not Datadog wiring).
- `drop-datadog-dbm.sql`'s privilege scans use `acl::text LIKE '%datadog%'` — would match a hypothetical future role named `datadog_*`; acceptable for a one-shot, already-executed script.
- Deleting `deploy-spa`'s upload step while keeping map deletion leaves a small build-time cost for nothing (follow-up class, #393).

## Risks & follow-ups

1. **Merged-tree backstop CI was in flight at write time** (tip push 20:09Z: front/front-api/connectors/core/viz/spa/extension/sparkle/CLI/web-session + resolver ✅). All fast gates passed on the PR heads and the merged files were grep-verified, but the full-suite result should be glanced at once it lands.
2. **One-time 9-image ECR rebuild queued** — `build-aws.yml` self-change maps to the full matrix (the #234 fail-safe). Expected ~96 min of billed build time; not a regression.
3. **Operator checklist (on #392/#393, deliberately not this session's scope):** re-upload the SPA (criterion 4 — live `index.html` still loads the RUM loader until then; grep the bundle for Datadog *intake* hosts + `DD_RUM` since sanctioned content legitimately contains the vendor name); extension store re-release if published; revoke Datadog API/client keys + close the org (**deregistered `temporal:5`/`temporal:6` revisions embed the old API key as plain text**, so the key must die Datadog-side); delete the `DD_API_KEY` GitHub secret; remove the two `DATADOG_*` entries from local `.env.aws-prod-d2.local`.
4. **#393 still owns** the docs/comment sweep (`infra/aws/README.md`, `litestream.yml` comment, `front/lib/swr/user.ts`, the 8 poke deep-links into the Datadog log explorer, work-history entry).
5. Sandbox network policy: existing conversations' sandboxes pinned the old allowlist at creation (dead Datadog hosts stay allowlisted there — harmless, intake is gone); new sandboxes get the trimmed policy with no image-version change.

## Verification

Run this session, on the PR heads, in the existing worktrees:

| Check | Command | Result |
|---|---|---|
| #544 resolver harness | `bash infra/aws/scripts/test_resolve_build_components.sh` | **45 passed, 0 failed** |
| #544 deploy-gate harness | `bash infra/aws/scripts/test_deploy_gate.sh` | **57 passed, 0 failed** |
| #544 secret contract | `bash infra/aws/scripts/check_d2_secret_contract.sh` | **OK** (7 families) |
| #544 fmt | `terraform fmt -check -recursive` (infra/aws) | clean |
| #544 dangling refs | grep for `aws_security_group.datadog_agent`, `d2["datadog*"]`, `temporal_datadog`, `datadog-agent` in `infra/aws/*.tf` | only deliberate history comments; `gha_build_push` derives from the pruned locals |
| #544 stale deleted-file refs | grep yml/sh/tf for `datadog-agent.Dockerfile`, `datadog_agent.tf`, `read_secret.sh`, `datadog-log-exporter` | none |
| #545 SQL harness | `bash infra/aws/scripts/test-drop-datadog-dbm.sh` (local PG 18, :5433) | **22 passed, 0 failed** |
| #546 guard + cors lane | `npx vitest --config vitest.cors.config.mjs --run` | **2 files, 9/9 passed** |
| #546 Danger adjudication | read `registry.ts:816` (`.withNetwork` builder) + diff of `front/lib/api/sandbox/image/types.ts` | allowlist-only hunk; creation-time policy; `UDAY_BASE_IMAGE_VERSION` untouched — concur with in-PR adjudication |
| PR CI (`gh pr checks`) | 544: all pass · 545: all pass · 546: all pass except the adjudicated Danger rule | as stated |
| Merged main | `git show origin/main:.github/workflows/build-aws.yml` + repo-wide wiring grep | clean; only the guard test matches the patterns |
| Merges | `gh pr merge --merge` × 3 | #544 `4dab1fcc44`, #545 `1f6e0d2efb`, #546 `59ad6717c9`, branches kept |
| Post-merge CI | `gh run list --branch main` | tip run in progress; intermediate pushes auto-cancelled (expected); resolver ✅ |

Not run this session: full front suite locally (backstop CI covers it on the tip push); `terraform validate`/`plan` (needs provider init + deploy-role env; the live apply + "No changes" re-plan on #544 is stronger evidence); Chrome extension packaging (passed on the PR head per body evidence).
