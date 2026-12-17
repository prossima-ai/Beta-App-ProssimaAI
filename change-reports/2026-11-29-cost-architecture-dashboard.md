# Change report — 2026-11-29 — Cost & Architecture dashboard (spec #505)

## 1. Header

| | |
|---|---|
| **Task** | "Go ahead, look for other improvements if possible and build this" — the Cost & Architecture dashboard designed in spec #505 (itself the follow-through of the prototype turn: "show me how would this dashboard look like" → mockup → build) |
| **Date** | 2026-11-28/29 |
| **Branch** | `ws-4/cost-architecture-dashboard` (worktree `/home/dust/dust-costdash`), cut from `origin/main` `b4fbae93dc` |
| **Range** | `b4fbae93dc..06d19b81cf` (single commit `06d19b81cf`) |
| **PR** | #511 |
| **Files** | 79 (25 modified, 54 added) — full list in §3 |
| **Counts** | +14,855 / −317 (of which `package-lock.json` is +107/−317; code and tests are the rest) |
| **Spec / tickets** | #505 (spec), #506–#509 (tracer-bullet tickets, all delivered in this slice) |

## 2. What was asked / what was done

**Asked.** Build the dashboard designed across this conversation: an operator view of what the platform costs (AWS per account and service, every paid third-party platform, per-workspace attribution) and what it is built from (the live architecture), improving on the earlier design and the HTML mockup wherever reality offered something better.

**Done.** A feature-flag-gated admin page (`/w/:wId/cost`, tab "Cost & Architecture") with four tabs — Overview, Platforms, Architecture, Workspaces — fed by a daily Temporal collector that runs inside the existing front-workers process (no new infrastructure: the design dropped the original EventBridge/run-task idea when exploration showed the repo's `hard_delete` worker already embodies the right pattern). Four new tables store Cost Explorer facts, collector-run ledgers, snapshot state and operator-entered amounts; money is integer micro-USD throughout, matching `run_usages.costMicroUsd`. A read-only IAM policy ships in Terraform. Improvements over the mockup, each grounded in a live probe: "Uday's own account" is derived from where the app runs (not configured); the budget is read from AWS Budgets (not duplicated); the E2B "quota" from the mockup was **removed** (no such API exists in SDK 2.13.0 — reporting it would be inventing a number); per-node costs are matched from real usage types with Fargate split by a stated model; drift signals (unmapped services, unmapped spend) are first-class; collector health and per-source status are first-class.

## 3. Walkthrough

Files by area (added lines / removed lines):

- **Storage**: migration `20261128180000_create_cost_tables.sql` (155/0); models `cost_aws_fact.ts` (115), `cost_collection_run.ts` (76), `cost_manual_entry.ts` (102), `cost_snapshot.ts` (76); `front/admin/db.ts` (+9, registration); `front/lib/resources/cost_resource.ts` (386).
- **AWS sources** (`front/lib/api/costs/sources/`): `aws_account.ts` (29), `aws_alarms.ts` (89), `aws_budgets.ts` (101), `aws_cost_explorer.ts` (262), `aws_ecs.ts` (208); shared `aws_clients.ts` (100), `aws_errors.ts` (97).
- **Platform adapters** (`sources/platforms/`): `firecrawl.ts` (89), `browserless.ts` (266), `e2b.ts` (66), `workos.ts` (110); `platform_types.ts` (47); ledger definition `../platforms.ts` (158).
- **Collector & orchestration**: `collector.ts` (517), `collector_dependencies.ts` (51), `front/temporal/cost_collector/{config,activities,workflows,client,worker}.ts` (3+19+17+139+49); `worker_registry.ts` (+3), `build-temporal-bundles.ts` (+2).
- **Pure logic**: `time.ts` (45), `aggregation.ts` (377), `allocation.ts` (305), `topology.ts` (610), `architecture.ts` (316), `alerts.ts` (213), `snapshots.ts` (186), `dashboard.ts` (544), `manual_entries.ts` (142), `types.ts` (318); `front/types/cost.ts` (58); `front/lib/api/config.ts` (+42).
- **API**: `front-api/routes/w/[wId]/cost/{index,collect,manual-entries}.ts` (38+36+115); `routes/w/[wId]/index.ts` (+2 mount).
- **SPA**: `front/components/pages/workspace/cost/*` (14 files, 3,209 lines total), `front/lib/swr/cost_dashboard.ts` (225), `front-spa/src/app/routes/adminRoutes.tsx` (+12), `front/components/navigation/config.ts` (+15).
- **Infra**: `infra/aws/ecs_app.tf` (+66).
- **Flag plumbing**: `front/types/shared/feature_flags.ts` (+5), `sdks/js/src/types.ts` (+1).
- **Dependencies**: `front/package.json` (+4), `package-lock.json` (+107/−317).
- **Tests**: 11 new test files (4,626 lines) + `front/tests/utils/cost_fixtures.ts` (136).

### Storage

> **`front/migrations/pre-deploy/20261128180000_create_cost_tables.sql`** (new)

Four `CREATE TABLE`s with hand-written SQL following the WhatsApp-migration format (statement comments, `SET lock_timeout`, `CREATE INDEX CONCURRENTLY` with session timeouts). `cost_aws_facts` — one row per (day, linked account, service, usage type, record type) with a unique natural-key index (`cost_aws_facts_natural_key_idx`) and an `(linkedAccount, day)` read index. `cost_collection_runs` — one row per collector execution, JSONB `sources` ledger, `startedAt` index. `cost_snapshots` — one row per (day, kind, key), unique on that triple, `(kind, key, day)` for newest-per-key reads and retention deletes. `cost_manual_entries` — one amount per (platform, month), unique index, `userId` FK **ON DELETE SET NULL** with a BACK13 index.

**Code:** pre-deploy/additive only; every statement idempotent-safe under the runner's psql-per-file execution.
**Logic:** the migration is the *only* place DDL lives for production; the models below exist for the test-schema sync and typed reads — both were diffed against a live scratch Postgres (`pg_dump` compare after `migrate` vs `model.sync`) so the two paths cannot diverge (this exact check caught the `cost_aws_dailies` pluralization bug — see §7).
**Technical:** `CREATE INDEX CONCURRENTLY` on empty new tables is instant; deploy order is migration-before-code (pre-deploy phase); no column ever narrows.

> **`front/lib/resources/storage/models/cost_aws_fact.ts` / `cost_collection_run.ts` / `cost_snapshot.ts` / `cost_manual_entry.ts`** (new)

Sequelize models mirroring the migration. `CostAwsFactModel` uses `DATEONLY` days and `BIGINT` micro-USD; `CostCollectionRunModel` types `sources` as the shared `CostCollectionSourceResultType[]`; `CostManualEntryModel` declares `userId` **only through the association** (`UserModel.hasMany(..., { onDelete: "SET NULL" })` + `belongsTo`), not as an inline `references` column — inline references emit invalid `ALTER COLUMN ... SET DEFAULT NULL REFERENCES ...` SQL on any later sync (a real failure the collector tests caught; the `keys.ts` model is the in-repo precedent).

**Code:** pure model declarations + index metadata matching the migration's names exactly.
**Logic:** tables are platform-wide (no workspace), hence `BaseModel` not `WorkspaceAwareModel`; the natural-key and platform-month indexes are the schema's real contracts and are stated twice (migration + model) deliberately so drift is visible.
**Technical:** BIGINT values pass through the repo's safe-integer pg parser; models are registered in `admin/db.ts` `loadAllModels()` so the test globalSetup creates them and pg-schema-diff stays truthful.

> **`front/lib/resources/cost_resource.ts`** (new, 386)

Plain data-access class (not a BaseResource — the tables have no sId/workspace and are bulk-written by a machine). `upsertAwsFacts` batches 500 rows through `bulkCreate` with `conflictAttributes: [day, linkedAccount, recordType, service, usageType]` and `updateOnDuplicate` on the money columns; `getAwsFactsSince` / `getLatestAwsFactDay` (raw `MAX(day)` with a biome-ignore comment) / retention deletes; `startCollectionRun` / `finishCollectionRun` / `getLatestCollectionRun`; `replaceSnapshots` (whole family, in a `withTransaction`) and `replaceSnapshotForKey` (single row — added after the platform-source race, below); manual-entry upsert/delete/list with `conflictFields: [platform, month]`; `getLlmUsageSince` — one raw-SQL aggregate over `run_usages` grouped by UTC day/workspace/provider/model, with `SUM(...)::BIGINT` casts because the driver returns NUMERIC sums as strings (another test-caught bug).

**Code:** the only module that imports the four cost models.
**Logic:** the resource is the seam between "machine writes in bulk" and "routes read typed rows"; every query the dashboard makes goes through it.
**Technical:** `withTransaction` (not a raw `frontSequelize.transaction`) so all writes join the ambient CLS transaction in tests — the raw version committed rows past the test rollback (10 leaked rows observed, then zero); the run_usages query reads the existing per-run table, adding no tracking of its own.

### AWS sources

> **`front/lib/api/costs/aws_clients.ts`** (new)

Four SDK clients (`CostExplorerClient` pinned `us-east-1` — CE is a global API that only serves there, the repo's own scratch scripts pin the same — plus ECS/CloudWatch/Budgets/STS on `AWS_REGION`) behind narrow single-command interfaces (`CostExplorerReader`, `EcsReader`, ...) so tests pass plain fakes. Clients call `client.send(new Command(...))`, the form the rest of the repo uses — the aggregated convenience methods (`client.getCostAndUsage`) exist in the typings but **not at runtime** in these builds (verified live; a dry-run crashed on it first).
**Logic:** sources depend on interfaces, never clients; production wiring lives in one function.
**Technical:** default credential chain → the ECS task role in production, `AWS_PROFILE=prossima-tf` for the live dry run; everything is read-only.

> **`front/lib/api/costs/aws_errors.ts`** (new)

`CostAwsError` (sourceId + message), `isAwsAccessDenied` (name set + message fragments), `describeAwsError` (single line, 300 chars), `awsSourceError` wrapper appending "(missing IAM permission or credentials)".
**Logic:** the collector ships before its IAM policy is applied; the dashboard must say *why* a source is absent, so access-denied is a named class, not a generic error.
**Technical:** messages are credential-free by construction (no URLs, no request bodies).

> **`sources/aws_cost_explorer.ts`** (new, 262)

Two query shapes because the API caps group-by at **two** dimensions (live-probed: `Only two values for GroupBy are allowed`): (1) `LINKED_ACCOUNT × RECORD_TYPE` unfiltered — the usage/credit/tax/refund split per account-day **and** the account descriptions from `DimensionValueAttributes`; (2) per account, `SERVICE × USAGE_TYPE` filtered to that account's `Usage` rows. Sequential per-account (CE is rate-limited to ~1 req/s), `MAX_PAGES_PER_QUERY = 40` as a runaway guard, amounts string→micro-USD via a `FactAccumulator` that sums duplicate (day,key) groups across pages and ORs `Estimated`.
**Logic:** the two shapes reconcile by construction (live diff ≤ 2 µ$ per account-day); the split rows carry the totals, the detail rows carry the "where from".
**Technical:** every request is billed $0.01 — the window policy (refresh 3 days ≈ 3 requests, backfill 62 days on first run) is the cost contract; throttling is left to the SDK's retry.

> **`sources/aws_ecs.ts`, `aws_alarms.ts`, `aws_budgets.ts`, `aws_account.ts`** (new)

ECS: list clusters → list services per cluster → describe in batches of 10 → describe each referenced task definition; snapshots normalise to plain rows (cluster name from the ARN, `cpu: "1 vCPU"` → 1024 units, `"2 GB"` → 2048 MB, ARM64 flag for the Fargate model). Alarms: paginated `DescribeAlarms`, states normalised to OK/ALARM/INSUFFICIENT_DATA (anything unknown = no signal). Budgets: `COST`-type only, USD amounts to micro-USD or null. Account: `GetCallerIdentity` — the account the app runs in *is* "Uday's own", so the split needs no configuration.
**Logic:** inventory/alarms/budget are snapshots, not facts: they describe *now* and are replaced wholesale per family each run.
**Technical:** pagination caps everywhere (50/20/10 pages); budget skips cleanly when the identity source failed on that run.

### Platform adapters

> **`sources/platform_types.ts`, `platforms/firecrawl.ts`, `browserless.ts`, `e2b.ts`, `workos.ts`, `platforms.ts`** (new)

One contract (`PlatformFetchResult`: success(+quota?+details) | not_configured | error) — **a missing key is never a number**. Firecrawl: `GET /v2/team/credit-usage` (endpoint and field names taken from its published OpenAPI), zod-validated, quota built from plan/remaining (used never negative). Browserless: `GET /v1/account/usage?token=` (documented endpoint, undocumented shape) — `parseBrowserlessUsage` tries known field names (used/allowance/remaining, nested or flat) and returns `unrecognized` rather than guessing; the adapter then reports `usage_only` with a sanitized payload for inspection (sensitive-key fragments and any string containing the token are dropped); the error-body reader parses text once (a double-read bug the tests caught). E2B: sandbox-state counts only — SDK 2.13.0 has **no** usage/billing endpoint (verified against its bundled API surface), so no quota is shown, deliberately. WorkOS: user pages + MAU by last-sign-in window; a quota bar only when `COST_WORKOS_MAU_LIMIT` is configured, never an assumed free-tier number. `platforms.ts`: the 12-row ledger definition (kind, category, env var, `countsTowardTotal` — the `llm` row is measured-but-not-counted because Bedrock's dollars are already inside AWS).
**Logic:** each row states how its number is known; the ledger totals only what is real.
**Technical:** 20s timeouts, `redirect: "error"` on the Browserless call (its token is a query parameter — nothing may redirect it away), token never logged or stored.

### Collector & orchestration

> **`front/lib/api/costs/collector.ts`** (new, 517)

`collectCosts({trigger, dependencies, now})`: reads previous state once (current-account markers, per-platform last-success days), starts a run row, then runs sources — identity first (budget needs it), the rest concurrently. Each source goes through `runSource`, which measures duration and turns any outcome (including a thrown error) into a ledger entry: `success`/`not_configured`/`error` — platform sources report failures to the runner (a mid-development gap the collector tests caught: the platform row said "error" while the run ledger said "success", corrupting the run status). `computeCollectionWindow` (pure): refresh `COST_REFRESH_DAYS = 3` (end-exclusive, today left out — its data is still arriving), backfill 62 on first run or after a gap (resume from the day *before* the newest fact, since it may have been partial). `computeRunStatus`: success / partial / failed (failed only when every attempted source failed; `not_configured` never counts). Retention: facts 427 days, snapshots 14. `collectPlatform` stores one row per platform via `replaceSnapshotForKey` — per-key, not per-family, because the four platform sources run side by side (the family-wide replace made them delete each other's rows; observed as 1–3 rows surviving out of 4).
**Logic:** sources are independent by construction; the ledger, not an exception, is the failure surface.
**Technical:** idempotent end-to-end (facts upsert, snapshots replace, runs append) so Temporal retries and "Run now" are always safe; a platform's `lastSuccessDay` survives failed reads so the UI can say how old the last good number is.

> **`front/temporal/cost_collector/`** (new) + registry edits

`config.ts` (queue `cost-collector-queue-v1`), `activities.ts` (one activity: run the collector with production dependencies), `workflows.ts` (proxied activity, 20-min start-to-close, 3 retries), `client.ts` — `launchCostCollectorSchedule` (daily 06:15 UTC, `SKIP` overlap, **update-then-create** so a schedule change propagates on deploy without manual cleanup — the `triggers_garbage_collect` pattern) and `launchCostCollectorWorkflow` (fixed workflow-id + REJECT_DUPLICATE so "Run now" can never stack; `WorkflowExecutionAlreadyStartedError` maps to a typed `already_running`), `worker.ts` (the `hard_delete` worker shape: bundle-helper config, activity log interceptor, 70s grace, concurrency 1 — Cost Explorer is rate-limited and billed per request). Registry: `cost_collector` added to `WorkerName`, `workerFunctions`, and the bundle-build `switch` (whose `assertNever` makes omission a compile error). `collector_dependencies.ts`: production wiring — real clients, global `fetch`, E2B paginator walked page-wise, WorkOS `listUsers` mapped to the narrow page shape, each null when its key is absent.

**Logic:** the worker joins `ALL_WORKERS_BUT_RELOCATION`, so the existing front-workers service runs it with zero infra or deploy-script changes.
**Technical:** no new task definition, service, EventBridge rule or image; the schedule arms itself at boot.

### Pure logic

> **`time.ts`** — UTC-day string arithmetic (`formatUtcDay`, `addDays`, `diffDays`, `listDays`, `monthStartDay`); every stored day is `YYYY-MM-DD` and all math is UTC-midnight milliseconds, so no timezone or DST edge exists.
> **`aggregation.ts`** — record-type splits (usage/credit/tax/refund/other + net), per-account summaries (every known account present, zero when absent; unknown-but-present accounts appended), daily series (a point per day including empty ones), service spend with previous-period comparison, `computeRunRate` (mean over the 7 days *before* the end day, gaps excluded from the denominator so a data hole can't understate it — pinned by a test), `computePeriod` (ends on the newest day that has data, never today; previous period of equal length; `fetchSinceDay` for the caller).
> **`allocation.ts`** — usage-type→node matching through the topology's cost rules (region prefix stripped: `APS2-NatGateway-Hours` → `NatGateway-Hours`); Fargate: unit rates derived from the pool's own lines, per-service weight = desired tasks × (vCPU×rate + GB×rate) at the task definition's size **and architecture** (ARM rates are ~5× cheaper — pinned), shares split so rounding drift lands on the largest share and Σ shares = pool exactly; single-claimer lines are *measured*, multi-claimer lines (two same-size databases share one usage type) split evenly and marked *estimated*; anything unclaimed is returned as unmapped, never dropped — `Σ node costs + unmapped = input` is a test invariant. The payload's Fargate block carries `poolMicroUsd` + `allocatedServiceCount` only (a `modelMicroUsd` field was dropped after the live run showed it comparing a per-hour weight sum against a period total — misleading by construction).
> **`topology.ts`** — the declared map: 34 nodes across 5 zones on an explicit (column,row) grid, edges, per-node ECS suffix / alarm keys / cost rules / console-path templates. AWS cannot know that front-workers talks to Temporal, so the shape is code; drift signals keep it honest (a live service no node claims → `unmappedServices`; a declared service not found → `missingServices`). Tests pin: unique cells, nodes inside their zone's rectangle, edges only between existing nodes and never duplicated, every ECS node carrying its no-running-task alarm.
> **`architecture.ts`** — joins topology × live inventory × alarms × allocation into the map payload: node state machine (healthy / warning [pending tasks] / critical [alarm firing or running<desired] / inactive [scaled to zero] / unknown), console URLs with region/cluster/service substituted (null when no region is configured), Fargate block, unassigned alarms (lambdas, canaries), mapped/unmapped totals, and `MAX_UNMAPPED_SPEND_LINES = 50` with zero-amount lines filtered (the live run returned hundreds of $0.00 regional lines Cost Explorer emits for services no rule claims).
> **`alerts.ts`** — pure derivation on every read (so alerts cannot go stale): quota 75%/90%, budget exceeded/forecast, collector failed/partial/stale/never-ran, alarms firing, drift (unmapped services; unmapped spend only when ≥ $5 **and** ≥ 1% of usage — both thresholds, so noise fails at least one), credits covering ≥ 95%; ordered critical → warning → info.
> **`snapshots.ts`** — zod-validated reads of the collector's JSONB rows; a row that no longer parses is skipped and counted, never trusted.
> **`dashboard.ts`** — assembles the whole payload from stored data only (never calls AWS on page load): period, accounts (Uday-first ordering — a live-run ordering fix), overview, alerts, platforms (per-kind number + how-known status + `asOfDay`), architecture, workspaces (direct LLM spend from `run_usages`; apportioned share of *Uday usage minus Bedrock* by share of model spend, null when there is no spend to share by), collector health. The AWS platform row's uday/other split is computed from the same detail rows it totals (a subtraction between two differently-built numbers was replaced after the route tests flagged the fragility). `CostDashboardQuerySchema` (`days` ∈ {30,60,90}, default 30) also lives here.
> **`manual_entries.ts`** — validation-only domain errors (`unknown_platform` / `not_manual_platform` / `invalid_month`); months must be real calendar days (`2026-02-30` parses-and-rolls — caught by a test — so a day counts only if it parses back to itself) and round down to the month's first day.
> **`config.ts` additions** — optional getters only: firecrawl/browserless/e2b/workos keys (null when unset), `COST_WORKOS_MAU_LIMIT` (positive-int or null), `getOptionalAwsRegion` for console links (the file-storage getter throws; the API test env has no `AWS_REGION` and the route 500'd until this — a live defect).

### API

> **`front-api/routes/w/[wId]/cost/index.ts` + `collect.ts` + `manual-entries.ts`** (new), `routes/w/[wId]/index.ts` (+2)

One file per URL. The sub-app applies `ensureIsAdmin()` + `withFeatureFlag("cost_dashboard")` once at `app.use("*", ...)`; `GET /` validates the query and calls `getCostDashboard`; `POST /collect` calls `launchCostCollectorWorkflow` and maps `already_running` → 409, launch failure → 500 (via `apiError`, with the error passed for logging); `PUT`/`DELETE /manual-entries` validate zod bodies/query and call the manual-entry module, mapping domain errors to 400. `@ignoreswagger` on every handler (internal surface; the annotation lint passes and generated docs are unchanged — verified by running the generator and diffing).

### SPA

> **`front/lib/swr/cost_dashboard.ts`** (new) — `useCostDashboard` (one request for the whole snapshot; polls every 5s while a collection runs), `useRunCostCollector`, `useSaveCostManualEntry`, `useDeleteCostManualEntry` (clientFetch + notifications + mutate, the repo's mutation idiom).
> **`front/components/pages/workspace/cost/`** (14 files) — `CostDashboardPage` (URL-synced `?tab=`, period selector 30/60/90, Run now with in-flight state, first-run empty state, collector status footer); `CostOverviewTab` (five headline cards — Uday account vs all accounts vs net-after-credits vs month-to-date vs run-rate — budget card with forecast marker, biggest-changes strip, service table with bars and signed deltas, accounts list); `CostSpendChart` (recharts stacked areas per linked account + dashed net line, house `ChartContainer`/tooltip idioms); `CostPlatformsTab` + `CostManualEntryDialog` (ledger with status chips, quota bars with threshold colours, per-row "how known", manual-amount dialog with month/invoice-currency/note); `CostArchitectureTab` + `CostArchitectureMap` + `CostNodeInspector` (hand-rolled SVG on the topology's grid — no graph library added; zone bands, edge routing with spread anchors and arrowheads, cost-tier/health overlays, dimming to the selected node's neighbourhood, keyboard-accessible nodes, zoom steps, drift sections, unmapped-spend list, Fargate explainer); `CostWorkspacesTab` (measured vs ≈estimated columns, share-of-spend, top model); `CostAlertStrip`, `CostCollectorStatus` (per-source dots with facts/requests/services summaries and error text); `format.ts` (micro-USD→text in exactly one place; `—` for null so unknown never reads as zero; UTC day formatting).
> **`front-spa/src/app/routes/adminRoutes.tsx`** (+12) — route inside the admin block wrapped in `RequireFeatureFlagLayout flag="cost_dashboard"`, lazy-loaded via `withSuspense`.
> **`front/components/navigation/config.ts`** (+15) — `cost_dashboard` nav id + route pattern + "settings" tab highlight list + entry (icon `CoinsStacked01`, `disabled: !hasAdminRole`, `featureFlag: "cost_dashboard"` — the existing mechanism by which the sidebar hides entries whose flag the workspace lacks).

### Flag plumbing, dependencies, infra

> **`front/types/shared/feature_flags.ts`** (+5) / **`sdks/js/src/types.ts`** (+1) — the new `cost_dashboard` flag (stage `uday_only`) added to both lists; the parity tripwire (`feature_flags_sdk_parity.ts`) fails front's tsgo if either copy is missed — it fired during development, which is it working.
> **`front/package.json`** (+4) / **`package-lock.json`** (+107/−317) — `@aws-sdk/client-{cost-explorer,ecs,cloudwatch,budgets}` at the repo's exact pin `3.1103.0`. The lock delta also bumps two shared `@smithy` packages (semver-compatible, forced by the new clients' compression middleware) and prunes 25 orphaned Datadog lockfile entries no manifest references (verified: no manifest or Dockerfile references `dd-trace`/`hot-shots`). Worktree dependencies were materialized without `npm ci` (OOM-prone on this box) via a hard-link copy + lockfile-delta script; every lockfile entry was then verified present at its locked version, with 0 extraneous top-level entries.
> **`infra/aws/ecs_app.tf`** (+66) — `aws_iam_role_policy.d2_front_task_cost_collector` on the existing `d2_front_task` role: `ce:GetCostAndUsage`, `budgets:ViewBudget`, `cloudwatch:DescribeAlarms`, `ecs:DescribeTaskDefinition`, `ecs:ListClusters`, `ecs:ListServices` (resource `"*"` where the Service Authorization Reference says the action takes no resource type — checked per-action against the published tables; `ecs:ListServices` was initially cluster-scoped and corrected), and `ecs:DescribeServices` scoped to the account's service ARNs. Inline policy ⇒ no task-definition change ⇒ no D4 gate, no roll; `terraform validate` passes.

### Tests (11 files, 4,626 lines + fixtures)

`aggregation.test.ts` (394) — splits, account summaries, series, service spend, run-rate (window, gap-exclusion, null-on-thin-data), period computation, coverage counts. `allocation.test.ts` (839) — region-prefix stripping, claim matching, topology invariants (cells/zones/edges/alarms), suffix matching (connectors vs connectors-workers), weight maths (x86 vs ARM rates, scaled-to-zero, unknown task def), full reconciliation on real usage types (Σ = input; Fargate pool split; measured vs estimated; unmapped surfaced; no-inventory fallback), `buildUsageLines`, and `buildArchitecture` state machine (healthy/critical/pending/inactive/unknown/missing/unmapped/unassigned-alarms/no-inventory/fargate block). `alerts.test.ts` (483) — every derivation, thresholds, ordering, the real 2026-11-28 budget numbers as a fixture. `time.test.ts` (57) — month/leap/year edges. `collector_window.test.ts` (132) — window policy + run-status classes. `aws_sources.test.ts` (683) — per-source request shape (exact group-bys, per-account filters, page-token forwarding, pagination caps) and response parsing against live-captured shapes, access-denied naming. `platforms.test.ts` (429) — Firecrawl (bearer, shape, top-up overflow, HTTP/network errors), Browserless parser matrix (flat/nested/snake_case/derived/insufficient → unrecognized), token-leak guards (URL in network errors, sensitive keys, token-echoing strings), E2B counts, WorkOS MAU window edges and configured-limit quota. `snapshots.test.ts` (195) — family reads, rejected rows counted, never-collected families, non-boolean current-account flags. `manual_entries.test.ts` (107) — platform/month validation incl. impossible dates, manual-vs-measured sets. `collector.test.ts` (629, DB-backed) — full-run persistence, repeat-run correction, backfill-then-refresh windows, per-source failure isolation, failed classification, budget-skip behind identity, last-success-day and current-account carry-over, family replacement, retention. `routes/w/[wId]/cost/index.test.ts` (668, DB-backed) — the auth matrix (member/builder/admin-without-flag → 403 with `feature_flag_not_found`; split into one-session-per-test after the shared-session mock re-pointed auth), payload correctness (totals, accounts, services, platform rows, workspaces with allocation), period validation, collect 200/409/500 with the Temporal launch seam faked, manual-entry happy paths, re-save replacement, month rounding, seven refusal cases, delete semantics. `components/navigation/config.test.ts` (94) — flag-tagged entry, sidebar visibility rule, route pattern. `tests/utils/cost_fixtures.ts` (136) — builders seeded from live-captured usage types and service names.

## 4. Architecture impact

```mermaid
flowchart LR
  subgraph schedule ["Temporal (existing front-workers)"]
    SCH["cost-collector-schedule\n06:15 UTC daily"] --> WF["costCollectorWorkflow"]
  end
  UI["Run now button"] -->|"POST /api/w/:wId/cost/collect"| API2["collect.ts"] -->|"single workflow-id"| WF
  WF --> ACT["collectCostsActivity"]
  ACT --> COL["collector.ts"]
  COL --> CE[("Cost Explorer\nus-east-1")]
  COL --> ECS[("ECS / CloudWatch / Budgets\nap-southeast-2")]
  COL --> TP[("Firecrawl · Browserless · E2B · WorkOS")]
  COL --> DB[("cost_aws_facts\ncost_collection_runs\ncost_snapshots\ncost_manual_entries")]
  PAGE["SPA /w/:wId/cost\nAdmin → Cost & Architecture"] -->|"GET /api/w/:wId/cost?days="| API1["cost/index.ts"]
  API1 --> DASH["dashboard.ts (reads only)"] --> DB
  DASH --> RU[("run_usages\n(existing)")]
```

- **Layers**: new self-contained `lib/api/costs/` (+`sources/`, `temporal/cost_collector/`, 4 models, 1 resource, 3 routes, 14 components, 1 SWR file). Touches to existing code are additive one-liners: nav config, admin routes, feature-flag unions (front + sdks), worker registry, bundle switch, `admin/db.ts` registration, route mount, `config.ts` getters, TF policy.
- **Consumers**: nothing existing changes behaviour — the flag defaults off, the tables are new, the worker is new. The sdks union grew one member (append-only by the BACK12 rule).
- **Schema → deploy order**: pre-deploy migration → TF policy apply (independent, no gate) → image roll; the page degrades to named per-source permission states until the policy lands.
- **Env vars → deployments**: five optional vars (see PR); absent keys render as "not connected", never as $0. The pre-existing Firecrawl secret-name mismatch (TF `UDAY_MANAGED_…` vs populate `DUST_MANAGED_…`) is documented on the PR — the contract check is already red on main and belongs to the next secret repopulation.
- **Cost of the feature itself**: ~3 CE requests/day ≈ $0.03 (measured: refresh = 3 requests / 953 facts / 13.3s total run).

## 5. Pros and cons

**Pros**
- Zero new infrastructure (collector runs in front-workers; schedule self-arms; policy is inline) — vs. the original EventBridge/run-task design this saves a task definition, a role trust, and a deploy-script change.
- Honesty invariants everywhere: unknown ≠ 0 (`—` / `not_connected` / `usage_only`), measured ≠ apportioned (`≈`), spend reconciliation (`Σ nodes + unmapped = measured`, test-pinned), credits surfaced as masking.
- Per-source isolation + the run ledger: any single failure (IAM, one vendor) degrades one row and one alert, never the page.
- Live-verified before merge at every layer (CE two-shape reconciliation, ECS/alarms/budget payloads, Firecrawl quota, Browserless tolerance, invalid-key degradation).
- The tests earned their keep: six real defects caught pre-merge (inline-FK sync SQL, platform-row race, AWS_REGION 500, string SQL sums, platform status in the run ledger, impossible dates).

**Cons**
- The architecture topology is hand-declared (`topology.ts`, 610 lines): truthful today and drift-signalled, but every new service needs a code edit — the alternative (auto-discovery) cannot know app-level edges (front-workers→Temporal), and the drift signals are the accepted mitigation.
- Fargate per-service numbers are model output, not measurement (AWS bills one pool); labelled `≈` everywhere, and the model is stated in code, but a reader must respect the marker.
- `getSnapshots()` reads the whole snapshot set into the payload builder each request — fine at ~40 rows, would need narrowing if families grow large.
- The Browserless reader may report `usage_only` indefinitely (shape undocumented); the sanitized payload is kept precisely so the shape can be learned and the parser extended.
- `package-lock.json` carries 25 pruned Datadog entries — correct (no manifest references them) but it makes the PR diff look scarier than the code change.
- Workspaces' shared-infra allocation is proportional to model spend only; a workspace that is storage-heavy but LLM-light is under-attributed (documented on the tab).

## 6. Risks & follow-ups

- **Not yet live**: PR #511 is open; IAM policy unapplied; flag off everywhere. Operator runbook is on the tickets and the PR (apply policy → roll front pair → enable flag → Run now).
- **Cost Explorer API spend** is bounded by the window policy and the 40-page runaway guard; a pathological org (many linked accounts) multiplies the per-account query — watch the run ledger's `requests` summary if accounts grow.
- **The pre-existing secret-contract mismatch** (Firecrawl key name TF vs populate script) blocks staging `UDAY_MANAGED_FIRECRAWL_API_KEY` through the normal path until aligned — tracked on the PR; the dashboard reads the env var the TF task definitions reference.
- **Browserless shape**: extend `parseBrowserlessUsage` once the real payload field names are confirmed (raw sanitized payloads are stored in snapshot details for exactly this).
- **`sdks/js` rebuild** is required after touching the flag unions (done in the worktree; CI's setup action does it) — the parity tripwire enforces the source edit, not the dist.
- Worktree `node_modules` was materialized by script, not `npm ci` (OOM box); CI installs normally, and every locked version was verified present — but a future `npm ci` locally is the real confirmation.

## 7. Verification

Commands run and actual results (failures included):

```
# Typecheck (three packages, final round after last edit)
front:       npm run tsgo          → TSGO_EXIT=0, 0 errors   (baseline on untouched main: also 0)
front-api:   npm -w front-api run tsgo → TSGO_EXIT=0, 0 errors
front-spa:   npx tsgo              → TSGO_EXIT=0, 0 errors   (after removing generated front/dist
                                                             that had leaked 31 bundle files into the
                                                             check — the bundles themselves: build OK)
# Intermediate failures caught and fixed en route: 12 → 2 → 11 → 4 → 2 → 0 error rounds.

# Lint / format (all 75 changed TS files, then the 3 late-edited ones)
npx biome check --write --error-on-warnings <files> → BIOME_EXIT=0, "No fixes applied" on re-check

# API surface hygiene
npm -w front-api run lint:swagger-annotations → SWAGGER_ANNOT_EXIT=0 ("OK")
cd front-api && npx tsx scripts/generate-swagger.ts → GENERATE_EXIT=0
git diff --exit-code -- front-api/public/swagger.json → SWAGGER_DIFF_EXIT=0 (docs unchanged)

# Schema parity (migration vs model sync, two scratch DBs, pg_dump diff)
migrate-path tables == sync-path tables; diff = cosmetic defaults only
(first run caught cost_aws_dailies vs cost_aws_daily → renamed to cost_aws_facts)

# Tests (private throwaway Postgres 16 container on :5440, per CI env shape)
front:  vitest --run lib/api/costs/ components/navigation/config.test.ts
        → 11 files / 151 tests passed (was 138 pass + 7 fail → 149 → 151 across fix rounds;
          six real code defects fixed en route)
front-api: vitest --run routes/w/[wId]/cost/ → 1 file / 29 tests passed
          (26 → 29 as the auth matrix was split per session; earlier 500s → fixed)
Regression (touched-area suites): worker_supervision, storage index, feature-flag parity,
  mcp_server_view_resource, global_agents, analytics/*, credit-packs, usage-status, middlewares
  → 51 + 53 tests passed, 0 failures
Leak check after the withTransaction fix: committed rows outside test transactions = 0
  (before the fix: 10 snapshot rows)

# Temporal bundles
tsx scripts/temporal-build/build-temporal-bundles.ts (with test env) → "Found 31 workers",
  "✓ Built 31 bundles", BUNDLES_EXIT=0; cost_collector.bundle.js = 1.4 MB,
  contains costCollectorWorkflow; no server-only requires bundled
  (first attempt failed: FRONT_DATABASE_URI required by the registry import — env needed)

# SPA production build (deploy-workflow recipe: sourced .env.prossima + NEXT_PUBLIC→VITE mapping)
npm run build:app → "✓ 11241 modules transformed", "built in 1m 16s", SPA_BUILD_EXIT=0,
  dashboard ships as its own chunk (assets/CostDashboardPage-DeLjA396.js)

# Terraform
terraform fmt -check infra/aws/ecs_app.tf → FMT_EXIT=0
terraform validate (provider cache symlinked) → "Success! The configuration is valid."

# Live read-only dry runs (admin profile AWS_PROFILE=prossima-tf, throwaway DB, real keys staged)
Sources individually: CE facts 802 rows/1 page (3d window); ECS 12 services + 12 task defs;
  alarms 19 (all OK); budget 1 (COST, $1,200 limit)
Full collector, first run:  status=success in 13.3s
  cost_explorer {"facts":953,"requests":3,"fromDay":"2026-11-25","toDay":"2026-11-27"}
  ecs_inventory {"services":12,"taskDefinitions":12} · alarms {"alarms":19,"alarming":0}
  · budget {"budgets":1} · platforms: firecrawl/browserless/e2b/workos not_configured (no keys)
Dashboard from stored data: period 2026-10-29..2026-11-27 (30/30 covered);
  gross $1,266.24 · credits −$1,266.24 · Uday $911.42 / other $354.82;
  run-rate $41.83/day; budget actual $1,160.31 forecast $1,268.97;
  alerts: budget-forecast (warning) + credits-hide-spend (info);
  architecture: mapped $910.02 / unmapped $1.40 (99.85% placed), fargate pool $374.37
  across 11 services, no unmapped/missing services, 2 unassigned lambda alarms
With keys staged: firecrawl success {"state":"quota_only"} → quota 65/1000 credits;
  browserless success {"state":"usage_only"} (real API shape not recognized — by design);
  e2b error (placeholder local key) → run status partial, alert names "e2b, workos"
  — the designed degradation, observed live.
Cleanup: dry-run DB and the throwaway container removed.

# Not run
- Full front/front-api vitest shards (only cost suites + touched-area regression suites ran;
  CI runs the shards on the PR)
- pr-review skill round on PR #511 (next step if wanted)
- No browser click-through of the SPA page (no browser on this box; the production build
  and typecheck cover compile-level correctness only — visual pass pending)
```

## Continued — 2026-11-30 — go-live executed, and a live bug found and fixed (PR #516)

### What ran

The operator approved ("i have done the pr-review, go ahead"), and the full deploy pipeline executed:

1. **PR #511 merged** (`7391b27a51`) after CI green (tsgo ×5, tests, react-doctor, Danger satisfied with the four ack labels + the Deploy Plan section added to the body; the `ci:full`-gated PR shards skip by design — the merged-tree backstop runs the full front suite on the main push). #506 auto-closed; #507–#509 closed explicitly with evidence.
2. **Terraform**: targeted saved plan (`-target=aws_iam_role_policy.d2_front_task_cost_collector`) — enumerated before applying: exactly 1 create + 1 no-op. Applied; `prossima-prod-front-task-cost-collector` verified present on the live role with the seven read-only statements.
3. **build-aws** on main: success; `uday/front-api` + `uday/front-workers` `latest` re-pushed tagged `7391b27`.
4. **deploy_gate.sh deploy front-api front-workers**: gate (front-migrate:17 ran the new migration cleanly) → roll → stable → post-deploy. Running tasks verified on the merge digest; healthz 200.
5. **Flag enabled** on the operator's workspace via the bastion pattern (`INSERT ... ON CONFLICT DO NOTHING` into `feature_flags`).
6. **First collection triggered** by starting the workflow through an SSM port-forward to Temporal (`temporal.prossima.internal:7233`, plaintext per `TEMPORAL_MTLS=off`).

### The live bug (PR #516, merged + deployed)

The first production run completed `success` — 18,964 facts over the 62-day backfill, all snapshot families — but took **8m14s** while the local dry run of the same shape took 13s. The Temporal history showed `collectCostsActivity` still running long after every other source had stored its rows, and the `workos` platform row was the last to appear: the WorkOS SDK types the user-list cursor `listMetadata.after` as `string | undefined` but returns **null** on the last page, so the adapter's `after !== undefined` loop re-read the final page up to `MAX_PAGES = 2_000` — thousands of redundant WorkOS API calls.

Fix (4 files): the cursor is normalized to `null` at both ends (adapter loop ends on `!== null`; the dependency wiring coalesces `?? null`), the `WorkOSUserPage` type says `string | null | undefined` with the observation recorded, and the pagination test now feeds a null last-page cursor and asserts exactly two calls. Tests 24/24, tsgo 0, PR #516 merged after checks, front-workers rolled through the gate (post-deploy contract migrations correctly skipped — front-api not in that roll, and none were pending). **The post-fix collection completed success in 3.3 seconds.**

### Live verification (read-only, from the production database)

```
period: 2026-10-30 .. 2026-11-28 (30/30 days) | current account: 372303522230
totals: usage $1,267 | credits −$1,267 | net $0  (credits hiding 100%)
accounts: 372303522230* $912 | 266735844563 $355 | run-rate $42/day
budget: $1,202 of $1,200 — EXCEEDED (critical alert) | forecast $1,268
services: 33 | top: ECS $384, RDS $294, EC2 $192
platforms: aws:measured llm:measured firecrawl:quota_only(65/1000 credits)
  browserless:usage_only e2b:usage_only workos:usage_only + 6 manual
arch: 35 nodes | 0 unmapped services | $910.73 mapped / $1.23 unmapped (99.87%)
workspaces: Prossima Engineering $2+$510, avanish.upadhyay $1+$351, …
collector: success @ 2026-11-29T20:22:53Z (the 3.3s run)
```

### Also this continuation

- **PR #514** (firecrawl populate-script name alignment, found during go-live prep) is **open awaiting review** — not merged, since it only matters at the next secret repopulation and the live secret already carries both names (verified read-only: `DUST_…` and `UDAY_…`, same value).
- The first run's facts put the current month's budget over the line ($1,202 of $1,200) — surfaced by the dashboard's own critical alert within hours of going live.
- Cleanup verified: SSM forwards killed, scratch payload script removed from the worktree, throwaway test-DB container removed, the bastion terminated (`shutting-down` → terminated).

## Continued — 2026-11-30 (2) — the 404, and the platform-wide poke surface (PR #517)

### Why the operator saw a 404 at /w/:wId/cost

The SPA is served by **Hostinger** (`server: hcdn` verified live) as static files, deployed by flat-tarball upload — while `front-api`/`front-workers` ship through build-aws + the deploy gate. The Nov-29 roll shipped the API + collector, but the deployed SPA bundle predated the route, so the browser 404'd before any API call. Confirmed live: `assets/CostDashboardPage-*.js` → 404 on the domain. A second discovery: `deploy-spa.yaml` targets **Cloudflare Workers**, which does not serve uday.prossimatech.com (the workflow succeeded without changing the live site). The live path remains the Hostinger upload; `UPLOAD-ME` flat tarballs were built for both surfaces (see below).

### The platform-wide poke surface (PR #517, merged `b662591822`, deployed)

Per the operator's direction ("overall, not per-workspace, as a separate service"), the dashboard's primary home moved to the **poke operator app**: `/poke/cost` — super-user auth only (inherited `pokeAuth`), workspace-independent, zero new infrastructure, reusing the same collector + tables (the payload was already global; only the serving surface was scoped).

- **API** (`front-api/routes/poke/cost.ts`, mounted at `/api/poke/cost`): GET the dashboard payload, POST collect (Temporal launch, 409 on in-flight), PUT/DELETE manual-entries (userId = acting super-user). All `@ignoreswagger`.
- **SPA** (`front/components/poke/pages/CostDashboardPage.tsx`): `/poke/cost` page reusing the four tab components, alert strip and collector status verbatim, via poke SWR variants (`usePokeCostDashboard`, `useRunPokeCostCollector`, poke manual-entry hooks) in `lib/swr/cost_dashboard.ts`.
- **Decoupling**: `CostPlatformsTab` now takes its manual-entry mutations as props (`onSaveManualEntry`/`onDeleteManualEntry`) so the workspace page and the poke page share it; the workspace page wires its own hooks.
- **Nav**: "Cost" button in the poke navbar.
- **Tests**: poke route auth matrix (super-user 200 + payload, admin 401, unauthenticated 401, period validation 400) — 5/5 green.

### Verification

- tsgo 0 errors ×3 (front, front-api, front-spa); biome clean on all touched files.
- build-aws success on the merge (`b662591822`); `deploy_gate.sh deploy front-api front-workers` → DEPLOY COMPLETE; healthz 200.
- SPA builds (prod env recipe, commit `26f812f430` = the merged branch content): `UPLOAD-ME-uday-26f812f430-app-FLAT.tar.gz` (fixes the `/cost` 404) and `UPLOAD-ME-uday-26f812f430-poke-FLAT.tar.gz` (adds `/poke/cost`) in `.scratch/`, with upload instructions on PR #517 — **the Hostinger upload is the operator's step**.
- Post-upload checks for the operator: `/w/:wId/cost` no longer 404s (flag-gated) and `/poke/cost` renders for the super-user.

## Continued — 2026-11-30 (3) — the standalone local repo (uday-cost-local)

The operator's follow-up ask: the dashboard as a separate repo that runs locally with minimal effort and cost. Shipped as **`/home/dust/uday-cost-local`** — a standalone git repo (2 commits, ~900 lines, zero dependencies beyond the AWS CLI and Python stdlib).

**Architecture**: `collect.py` (subprocess AWS CLI — CE two-query pattern into local SQLite; ECS/CloudWalk/Budgets walks; Firecrawl/Browserless/WorkOS tolerant HTTP readers) and `serve.py` (stdlib `ThreadingHTTPServer`: JSON API + the static `dashboard.html` — vanilla JS, no build step). Storage is a local `cost.db` SQLite file (gitignored), fully independent of the prod RDS and of the in-app dashboard — both can live side by side, and the local one can be run, broken or deleted without touching prod.

**Cost**: $0 hosting (loopback only, no auth needed), ~$0.03/month in Cost Explorer requests. Credentials: local `AWS_PROFILE` + a gitignored `.env` with the third-party keys (staged from the prod secret, values never committed).

**Live run**: all 8 sources success — 9,373 facts over 31 days (3 CE requests), 12 services, 19 alarms, budget (actual $1,233.82 vs $1,200 — exceeded), Firecrawl 65/1000, WorkOS 12 users. The serve payload verified correct: Uday account first ($912.15 usage), totals reconcile with the in-app dashboard ($1,267 gross / −$1,267 credits), unmapped spend $2.01. *(Corrected in (4), same day: "Fargate split marked estimated … reconciled" was wrong at this point — the usage lines carried no quantity, so no service received a share and the Fargate pool was silently dropped; nodes + unmapped came to $538.39 against the account's $912.15.)*

**Five live defects found and fixed on the first real run** (commit 68e4c56): CE resetting the identity marker (broke the budget source), WorkOS null-cursor pagination loop (same defect as prod PR #516, independently re-found), task-definition snapshot row arity, `now_day` parameter shadowing (broke all three third-party sources), and serve-side double-counting (totals mixed record-type + detail rows) plus a double-scaled unmapped total.

**Remaining difference from the in-app version**: no per-workspace attribution (that needs the product database) and no Run-now-from-anywhere (run `collect.py` via cron or manually).

**Runbook**: `python3 collect.py` (or cron daily) → `python3 serve.py` → http://127.0.0.1:8317. Keys in `.env` (see `.env.example`).

## Continued — 2026-11-30 (4) — the local dashboard: how the data is shown, and made compact

### 1. Header

| | |
|---|---|
| Task | "The way to represent data i think can be improved(UI), go ahead and improve it a little /compact" |
| Date | 2026-11-30 |
| Repo / branch | `/home/dust/uday-cost-local` (standalone, no remote) · `master` |
| Range | `68e4c56`..working tree — **uncommitted** |
| Files | `dashboard.html` +633 / −174 · `serve.py` +368 / −250 · `README.md` +42 / −11 · `.gitignore` +1 / −0 — **+1,044 / −435** |
| Also written (verification only, monorepo scratch) | `.scratch/cost-dash/shot_local.mjs`, `interact_local.mjs`, `edge_local.mjs` |

`collect.py` is untouched. The dashboard is a single page talking to one JSON endpoint, so a change in "how data is represented" is a change in both the payload (`serve.py`) and the page (`dashboard.html`); that is why the server file carries more than a third of the diff.

### 2. What was asked / what was done

**Asked.** A better representation of the data in the local dashboard, and a more compact one — "a little", not a redesign of the product.

**Done.** The page was rebuilt around one screen that answers the question the dashboard exists for — *what does Uday consume* — and three tabs that go deeper. Four representation problems were fixed because they made the old page mislead rather than merely look sparse:

1. **The headline was the wrong number.** The old Overview led with all-accounts usage ($1,267). The budget, the ECS services and the ask are all about this one account ($912). Every table now splits "this account" from "other linked accounts" (RDS reads $294 in total; Uday's part is $83).
2. **The Architecture tab showed no architecture cost.** The Fargate split was empty (quantities missing) and the seventeen shared-infrastructure nodes were computed and never sent. Both are fixed; the tab now reconciles to the cent.
3. **Period-over-period and 60/90-day windows were silently wrong** (30 days compared with 1 collected day; 31 days shown under a "60 days" label). Both now state their coverage and offer the collection that fixes it.
4. **Three controls were broken**: Refresh data (a `NameError`), manual monthly amounts (page sent POST, server took PUT), and two number formats (AWS month in micro-dollars; the budget alert "$1,233,823,000 of $1,200,000,000").

Compactness: body padding 28→14 px, base type 14→13 px, panel gaps 20→8 px, table rows 7→4 px, and the 30-row stack of full-width daily bars replaced by one 190 px column chart.

### 3. Walkthrough

#### 3.1 `serve.py` — the payload

**Hunk 1 — imports and constants**

```diff
+import re
 import sqlite3
 import subprocess
+import sys
 import threading
…
-PAGE = pathlib.Path(__file__).resolve().parent / "dashboard.html"
-COLLECT = pathlib.Path(__file__).resolve().parent / "collect.py"
-DB_PATH = pathlib.Path(__file__).resolve().parent / "cost.db"
-
-collecting = threading.Semaphore(1)
+STALE_RUN_MS = 30 * 60 * 1000
+HERE = pathlib.Path(__file__).resolve().parent
+PAGE = HERE / "dashboard.html"
+COLLECT = HERE / "collect.py"
+DB_PATH = HERE / "cost.db"
+COLLECT_LOG = HERE / "collect.log"
```

**Code:** adds the `re` and `sys` imports, folds three repeated `Path(__file__)…` expressions into `HERE`, names the 30-minute staleness threshold, and points at a log file. The unused `threading.Semaphore(1)` goes (the lock below replaces it).
**Logic:** `sys` is the bug fix. `do_POST` already called `sys.executable` with no import, so every click on **Refresh data** raised `NameError` inside the handler thread — no response, and the page's `body.started === false` check saw `{}` and toasted *"Collection started"*.
**Technical:** `re` replaces the inline `__import__("re").compile(…)` hack. `STALE_RUN_MS` is in milliseconds; the one hours-based use multiplies by 60 and says so (`STALE_RUN_MS * 60` = 30 h).

**Hunk 2 — platform list, allowed windows, collect globals**

```diff
-    ("aws", "AWS (all linked accounts)"),
+    ("aws", "AWS"),
…
+VALID_DAYS = (30, 60, 90)
…
+COLLECT_LOCK = threading.Lock()
+COLLECT_PROC = None
+COLLECT_SPAWNED_MS = 0
```

**Code:** the AWS row loses "all linked accounts" from its label; the three allowed window lengths become a constant; three module globals hold the state of a server-started collection.
**Logic:** the label was true of the old row and false of the new one, which carries both scopes (`period_usd`/`month_usd` for this account, `all_period_usd`/`all_month_usd` for every account). `COLLECT_PROC` is what lets the server tell *its* dead child from somebody else's live run.
**Technical:** `COLLECT_LOCK` serialises the check-then-spawn in `start_collect`; before, two near-simultaneous POSTs could both pass `is_collect_running()` and start two collections (double Cost Explorer spend).

**Hunk 3 — the fact loop in `build_payload`**

```diff
-    totals = {"usage": 0, "credits": 0, "tax": 0, "refund": 0, "net": 0}
-    by_account, series, services, prev_services = {}, {}, {}, {}
+    totals, month, series = new_bucket(), new_bucket(), {}
+    by_account, month_by_account = {}, {}
+    services, services_current, prev_services, prev_services_current = {}, {}, {}, {}
…
             if in_window:
                 add_record(totals, rec, amount)
-                acc = by_account.setdefault(f["account"], {"usage": 0, "credits": 0, "net": 0})
+                add_record(by_account.setdefault(account, new_bucket()), rec, amount)
-                day_bucket = series.setdefault(f["day"], {"usage": 0, "credits": 0, "net": 0})
+                day_bucket = series.setdefault(f["day"], new_bucket())
                 add_record(day_bucket, rec, amount)
+                if account == current_id and rec == "Usage":
+                    day_bucket["current_usage"] = day_bucket.get("current_usage", 0) + amount
+            if f["day"] >= month_from:
+                add_record(month, rec, amount)
+                add_record(month_by_account.setdefault(account, new_bucket()), rec, amount)
         elif rec == "Usage":
             if in_window:
-                services[f["service"]] = services.get(f["service"], 0) + amount
+                services[service] = services.get(service, 0) + amount
+                if account == current_id:
+                    services_current[service] = services_current.get(service, 0) + amount
             if prev_start <= f["day"] <= prev_end:
                 prev_services[service] = prev_services.get(service, 0) + amount
+                if account == current_id:
+                    prev_services_current[service] = prev_services_current.get(service, 0) + amount
```

**Code:** one pass over the facts now fills six more aggregates alongside the old ones: this account's usage per day (`current_usage`), calendar-month-to-date per account and overall, and the per-service split by account for both the current and the previous window.
**Logic:** everything the page shows about "Uday's share" comes from these counters. The invariant from the previous round is kept and restated in the comment: record-type rows (empty service) feed totals/accounts/days, detail rows feed services, never both.
**Technical:** the month bucket reads `day >= month_from`; `month_from` is never earlier than the window start for the allowed window lengths, so the single `day >= min(prev_start, start)` query still covers it. The loop is still O(facts); the payload build measured 88–121 ms for 18.6k facts on this machine.

**Hunk 4 — accounts, AWS row, platforms, alerts, architecture, payload keys**

```diff
-    accounts = rows(conn, """ … """)
-    current_id = next((a["account"] for a in accounts if a["is_current"]), None)
-    known = {a["account"]: a for a in accounts}
+    known = rows(conn, """ … """)
+    current_id = next((a["account"] for a in known if a["is_current"]), None)
+    names = {a["account"]: a["description"] for a in known}
…
-    platforms = build_platforms(platform_snap, manual, totals, start, end, month_start(end))
-    alerts = derive_alerts(platforms, budget, covered, days, totals)
+    this_account = by_account.get(current_id) or new_bucket()
+    aws = {"period_usd": usd(this_account["usage"]),
+           "month_usd": usd((month_by_account.get(current_id) or new_bucket())["usage"]),
+           "all_period_usd": usd(totals["usage"]), "all_month_usd": usd(month["usage"])}
…
+    platforms = build_platforms(platform_snap, manual, aws, month_from)
+    run = latest_run(conn)
+    alerts = derive_alerts(platforms, budget, totals)
…
-        ecs = {s["key"]: s for s in snap if s["kind"] == "ecs_service"}
-        tds = {s["key"]: s for s in snap if s["kind"] == "task_definition"}
-        usage_lines = usage_lines_from(facts, current_id, start, end)
-        arch = allocate(usage_lines, list(ecs.values()), list(tds.values()))
+    task_definitions = list({s["key"]: s for s in snap if s["kind"] == "task_definition"}.values())
+    usage_lines = usage_lines_from(conn, current_id, start, end)
+    arch = build_arch(allocate(usage_lines, list(ecs.values()), task_definitions),
+                      ecs, task_definitions, this_account["usage"])
```

and the returned dict:

```diff
-        "covered_days": covered, "current_account": current_id,
-        "totals": {"usage": …, "credits": …, "net": …},
-        "totals_micro": totals,
-        "accounts": [{…} for a in summarize_accounts(facts, accounts, start, end, current_id)],
-        "series": series_out, "run_rate": run_rate,
+        "covered_days": covered, "prev_covered": prev_covered,
+        "prev_comparable": prev_covered >= days - 2,
+        "prev_window": {"start": prev_start, "end": prev_end},
+        "current_account": {"id": current_id, "description": names.get(current_id)},
+        "totals": {"usage": …, "credits": …, "net": …,
+                   "current_usage": aws["period_usd"], "current_credits": …, "current_net": …},
+        "month": {"start": month_from, "end": end, "usage": …, "current_usage": aws["month_usd"]},
+        "accounts": account_rows(by_account),
+        "series": series_out,
+        "run_rate": compute_run_rate(series_out),
+        "current_run_rate": compute_run_rate(series_out, "current_usage"),
```

**Code:** `aws` is the four-number summary of the AWS platform row; `account_rows` (a local closure) replaces `summarize_accounts` and adds each account's `share`; the architecture is assembled by `build_arch`; the payload gains `month`, `prev_window`, `prev_comparable`, `current_run_rate` and the per-account fields, and loses `totals_micro` (nothing read it).
**Logic:** `prev_comparable` is the honesty switch for the comparison column — the previous window must have at least `days − 2` collected days. With the default 31-day collection it is `False` (1 day), so the column is not drawn; after a 61-day collection it is `True`.
**Technical:** **this is a breaking change to the payload contract** (`current_account` string → object, `arch` reshaped, `totals_micro` removed). It is safe here because the only client is the page rewritten in the same change; anything else reading `/api/dashboard` would need updating. `current_run_rate` reuses `compute_run_rate` with a key.

**Hunk 5 — small helpers**

```diff
-def count_covered(facts, start, end) -> int:
-    days = {f["day"] for f in facts if start <= f["day"] <= end and f["record_type"] != ""}
-    return len(days)
+def count_covered(conn, start, end) -> int:
+    row = conn.execute("SELECT COUNT(DISTINCT day) AS n FROM facts WHERE day >= ? AND day <= ?",
+                       (start, end)).fetchone()
+    return row["n"]
…
-def compute_run_rate(series):
+def compute_run_rate(series, key="usage"):
…
-    total = round(sum(p["usage"] for p in window) / len(window), 2)
+    total = round(sum(p[key] for p in window) / len(window), 2)
…
-def month_start(day: str) -> str:
-    return day[:7] + "-01"
+def now_iso() -> str:
+    return datetime.datetime.now(datetime.timezone.utc).isoformat()
```

plus `new_bucket()`/`add_record`:

```diff
-    bucket[key] = bucket.get(key, 0) + amount
-    if "net" in bucket or key in ("usage", "credits", "tax", "refund", "other"):
-        bucket["net"] = bucket.get("net", 0) + amount
+    bucket[key] += amount
+    bucket["net"] += amount
```

**Code:** `count_covered` becomes one SQL statement; `compute_run_rate` takes the series key to average; `now_iso` replaces the inline `datetime…isoformat()` in three places.
**Logic:** the old `add_record` condition was always true (every key it can produce is in the tuple), so the branch is removed — same behaviour, less to misread.
**Technical:** the deleted `month_start` was a duplicate of the one defined at the top of the file (Python kept the second, identical definition).

**Hunk 6 — `build_platforms`**

```diff
-def build_platforms(snap, manual, totals, start, end, month_start_day):
-    period_usage = snap.get("aws", {}).get("details", {}).get("uday_usage", 0)
+def build_platforms(snap, manual, aws, month_from):
+    """One row per paid platform; each row says how its number is known."""
…
-        entry = {"id": platform_id, "label": label, "period_usd": None, "month_usd": None,
-                 "quota": None, "error": (s or {}).get("error"),
-                 "as_of": (s or {}).get("last_success_day"),
-                 "status": (s or {}).get("status", "not_connected")}
+        entry = {"id": platform_id, "label": label, "status": s.get("status", "not_connected"),
+                 "period_usd": None, "month_usd": None, "quota": s.get("quota"),
+                 "details": s.get("details") or {}, "error": s.get("error"),
+                 "as_of": s.get("last_success_day"), "manual": manual.get(platform_id)}
         if platform_id == "aws":
-            u = totals["usage"]
-            entry.update(status="measured", period_usd=usd(u), month_usd=month_usd(snap, "aws_total", u))
-        elif s and s.get("quota"):
-            entry["quota"] = s["quota"]
-        elif s and s["status"] in ("not_connected", "error"):
-            pass
+            entry.update(status="measured", **aws)
         if platform_id in MANUAL_PLATFORMS:
             entry["status"] = "manual"
+            entry_m = manual.get(platform_id)
+            if entry_m and entry_m["month"] == month_from:
+                entry["month_usd"] = entry_m["amount_usd"]
…
-def month_usd(snap, key, default):
-    return default
```

**Code:** each platform row now carries `details` (what the API gave when it was not dollars — e.g. WorkOS `users: 12`) and its `manual` entry; the AWS row takes the `aws` summary; a manual platform's `month_usd` is the stored amount **only when that entry's month is the month being shown**.
**Logic:** three defects live in the removed lines. `month_usd(…)` was a stub that returned its `default` — the 30-day usage *in micro-dollars* — so the page printed AWS "this month" as `$1,267,055,638`. `details` was dropped, so a usage-only platform had nothing to show but a dash. `manual` was never read, so a typed amount could not appear. An entry for last month deliberately does **not** count as this month's amount; the page shows it as "On file: … for October — enter this month's amount".
**Technical:** `MANUAL_PLATFORMS` membership forces `status = "manual"` even when the collector recorded the platform as `not_connected`; unchanged from before.

**Hunk 7 — `derive_alerts`**

```diff
-                           "detail": f"Actual ${actual:,.0f} of ${limit:,.0f}."})
+                           "detail": f"${actual / MICRO:,.0f} spent this month against a budget of "
+                                     f"${limit / MICRO:,.0f}, on this account."})
…
-        if ratio >= QUOTA_CRITICAL:
-            alerts.append({"severity": "critical", …})
-        elif ratio >= QUOTA_WARNING:
-            alerts.append({"severity": "warning", …})
+        if ratio >= QUOTA_WARNING:
+            alerts.append({"severity": "critical" if ratio >= QUOTA_CRITICAL else "warning", …})
…
-                           "detail": f"Promotional credits covered {round(covered_ratio*100)}% of this period's usage."})
+                           "detail": f"Credits covered {round(covered_ratio * 100)}% of this period's "
+                                     f"usage: the net reads ${max(totals['net'], 0) / MICRO:,.0f}, "
+                                     f"the gross is ${totals['usage'] / MICRO:,.0f}."})
```

**Code:** the budget and credit amounts are divided by `MICRO` before formatting; the two quota branches collapse into one; the credit alert names both numbers.
**Logic:** the budget snapshot stores micro-dollars (`limit: 1200000000`), so the old text read *"$1,233,823,000 of $1,200,000,000"*. "on this account" is added because `collect.py` reads budgets for the current account only, while the totals beside the alert span every account.
**Technical:** `max(net, 0)` keeps a negative net (refunds exceeding usage) from printing "−$0".

**Hunk 8 — allocation rules**

```diff
-RULES = [
-    ("rds", lambda s, u: u.startswith("InstanceUsage:db.") or u.startswith("RDS:")),
-    …17 rules, each taking (service, usage_type)…
-    ("qdrant", lambda s, u: u.startswith("BoxUsage:") or u.startswith("EBS:VolumeUsage")),
-    ("elb", lambda s, u: u.startswith("LoadBalancer")),
-    ("data-transfer", lambda s, u: "DataTransfer" in u),
-]
+# What a line is (its usage type) says more than who bills it (the service):
+# S3's own `DataTransfer-Out-Bytes` lines are data transfer, not storage.
+USAGE_RULES = [
+    …9 rules on the usage type…
+    ("qdrant", lambda u: u.startswith(("BoxUsage:", "EBS:", "CPUCredits"))),  # the only EC2
+    ("elb", lambda u: u.startswith(("LoadBalancer", "LCUUsage"))),
+    ("data-transfer", lambda u: "DataTransfer" in u or "-AWS-In-Bytes" in u or "-AWS-Out-Bytes" in u),
+]
+SERVICE_RULES = [
+    …10 rules on the service name…
+    ("cloudtrail", lambda s: "CloudTrail" in s),
+    ("cost-explorer", lambda s: "Cost Explorer" in s),  # this dashboard's own queries
+]
```

**Code:** one mixed rule list becomes two — rules that look at the usage type and rules that look at the service name — and five usage types are newly claimed (`EBS:` snapshots, `CPUCredits`, `LCUUsage`, cross-region `…-AWS-Out-Bytes`, plus CloudTrail and Cost Explorer by service).
**Logic:** the old loop collected *every* matching rule, so S3's own `DataTransfer-In/Out-Bytes` lines were claimed by both `s3` and `data-transfer` and flagged as estimates. The usage type is the more specific fact, so it is tried first and the service name only if nothing matched.
**Technical:** the widened `qdrant` rule assumes Qdrant is the only EC2/EBS workload in this account — the same assumption the in-app dashboard makes. If another EC2 instance appears, its cost will show under Qdrant without complaint (see Risks).

**Hunk 9 — `usage_lines_from` and `allocate`**

```diff
-def usage_lines_from(facts, account_id, start, end):
+def usage_lines_from(conn, account_id, start, end):
+    """The current account's usage lines over the window, amount and quantity summed."""
     lines = {}
-    for f in facts:
-        if (…):
-            key = (f["service"], f["usage_type"])
-            lines[key] = lines.get(key, 0) + f["amount_micro_usd"]
-    return [{"service": s, "usage_type": u, "amount": a} for (s, u), a in lines.items()]
+    for f in rows(conn, "SELECT * FROM facts WHERE day >= ? AND day <= ? ORDER BY day", (start, end)):
+        if f["record_type"] == "Usage" and f["service"] and f["account"] == account_id:
+            line = lines.setdefault((f["service"], f["usage_type"]), {"amount": 0, "quantity": 0.0})
+            line["amount"] += f["amount_micro_usd"]
+            line["quantity"] += f["qty"] or 0.0
+    return [{"service": s, "usage_type": u, **v} for (s, u), v in lines.items()]
```

```diff
+    Every input dollar comes out either on a node or in `unmapped` — including
+    a Fargate pool there is no live inventory to split by.
…
         shares = split_pool(pool, weights)
         for name, share in shares.items():
             nodes["prod-" + name] = {"usd": share / MICRO, "estimated": True}
+        if not shares:
+            unmapped.extend(fargate)
 
     for line in other:
-        claims = [node for node, _ in RULES
-                  if matches(node, line["service"], strip_region(line["usage_type"]))]
+        usage_type = strip_region(line["usage_type"])
+        claims = ([node for node, rule in USAGE_RULES if rule(usage_type)]
+                  or [node for node, rule in SERVICE_RULES if rule(line["service"])])
         if not claims:
             unmapped.append(line)
-        elif len(claims) == 1:
-            …
-        else:
-            …
+            continue
         share = line["amount"] / len(claims)
```

**Code:** each usage line now sums its `qty` as well as its amount; `allocate` reads `l["quantity"]`, puts an unsplittable Fargate pool into `unmapped`, applies usage-type rules before service rules, and no longer returns `mapped_total`.
**Logic:** this is the fix for the empty Architecture tab. Fargate unit rates are `cost ÷ quantity`; with no quantity every rate was 0, every weight 0, `split_pool` returned `{}` — and the pool ($373.76, 41 % of the account's spend) vanished from *both* sides, which is why nodes + unmapped read $538.39 against $912.15. The `if not shares` line makes that class of loss impossible: an amount that cannot be attributed is reported, never dropped. The single- and multi-claim branches are merged because they differ only in `share`.
**Technical:** the reconciliation now holds exactly in integer micro-dollars: ECS 373.76 + shared 538.37 + unattributed 0.02 = 912.15 = the account's record-type usage (Cost Explorer's two query shapes agree to the cent on this data; the page flags a disagreement of ≥ $0.05 if one ever appears). `matches()` is deleted with its only caller. Rates computed from the live lines match the APS2 public prices (x86 vCPU $0.0486/h, $0.00532/GB·h; ARM $0.03885/h, $0.00426/GB·h).

**Hunk 10 — `find_td`, `build_arch`**

```diff
 def find_td(task_definitions, arn):
+    if not arn:
+        return None
…
-    return None
+    return next((td for td in task_definitions if td.get("family") == family), None)
…
+def build_arch(allocation, ecs, task_definitions, account_usage_micro):
+    def service_row(name, svc):
+        td = find_td(task_definitions, svc.get("task_definition")) or {}
+        node = allocation["nodes"].get("prod-" + name, {})
+        return {"name": name.removeprefix("prossima-prod-"), "desired": svc.get("desired", 0),
+                "running": svc.get("running", 0), "vcpu": td.get("cpu_units", 0) / 1024,
+                "gb": td.get("memory_mb", 0) / 1024, "arm": td.get("arch") == "ARM64",
+                "micro": round(node.get("usd", 0) * MICRO), "estimated": node.get("estimated", False)}
+    …
+    # Lines under a cent (one per region for most AWS services) are counted, not listed.
+    unmapped = [… for u in allocation["unmapped"] if u["amount"] >= 5000]
+    small = [u["amount"] for u in allocation["unmapped"] if u["amount"] < 5000]
+    ecs_micro, shared_micro = sum(r["micro"] for r in services), sum(r["micro"] for r in shared)
+    return {"services": services, "shared": shared, "unmapped": unmapped,
+            "small_count": len(small), "small_micro": sum(small),
+            "ecs_micro": ecs_micro, "shared_micro": shared_micro,
+            "unmapped_micro": allocation["unmapped_total"],
+            "input_micro": ecs_micro + shared_micro + allocation["unmapped_total"],
+            "account_usage_micro": account_usage_micro}
```

**Code:** a new function turns the allocation result into the tab's three groups — ECS services (with task size and architecture from their task definition), shared-infrastructure nodes, unattributed lines — each row and group total in integer micro-dollars, plus the two numbers the page reconciles (`input_micro` vs `account_usage_micro`).
**Logic:** the old payload sent the ECS services and the top 12 unattributed lines and nothing else; the shared nodes (`rds`, `nat`, `vpc-endpoints`, …) were computed and discarded. The page previously also asserted "mapped + unmapped always sum to Uday's usage" — true only by accident, and false in practice.
**Technical:** micro-dollars on the wire for this section because the page adds these numbers into one bar; two-decimal floats would drift by cents. Unattributed lines under $0.01 (40 of them, $0.005 in total) are counted in `small_*` so the list stays readable without the total lying.

**Hunk 11 — `has_schema`**

```diff
+def has_schema(conn) -> bool:
+    """False before the first collect.py run — that script owns the schema."""
+    row = conn.execute("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' "
+                       "AND name IN ('facts', 'snapshots', 'runs', 'manual')").fetchone()
+    return row["n"] == 4
```

and its uses — `build_payload` returns the no-data payload, `is_collect_running` returns `False`, the manual-entry handlers answer 409, `main` skips the reaper.

**Code:** one predicate, consulted at the four places that would otherwise raise `sqlite3.OperationalError: no such table` on a fresh clone.
**Logic:** `collect.py` creates the tables. A user who runs `serve.py` first used to get a dropped connection on every request, which the page reported as *"Could not reach the local server"* — untrue and unhelpful. Now they get *"Nothing collected yet — Collect data"*, and that button works because the collector creates the schema.
**Technical:** the schema is deliberately **not** duplicated or imported here: importing `collect` would run its module-level `.env` read inside the server process. Checking four names in `sqlite_master` is one indexed system-table query per request.

**Hunk 12 — run bookkeeping and the collection process**

```diff
+def reap_stale_runs():
+    """A `running` row older than 30 minutes belongs to a process that died."""
+    conn = db()
+    cutoff = datetime.datetime.fromtimestamp((now_ms() - STALE_RUN_MS) / 1000, datetime.timezone.utc)
+    conn.execute("UPDATE runs SET status='failed' WHERE status='running' AND started < ?",
+                 (cutoff.isoformat(),))
+    conn.commit()
+
+def is_collect_running() -> bool:
+    proc = COLLECT_PROC
+    if proc is not None and proc.poll() is None:
+        return True
+    conn = db()
+    if not has_schema(conn):
+        return False
+    reap_stale_runs()
+    row = conn.execute("SELECT id, started FROM runs WHERE status='running' ORDER BY id DESC LIMIT 1").fetchone()
+    if not row:
+        return False
+    if proc is not None and ms(row["started"]) >= COLLECT_SPAWNED_MS:
+        # Ours exited without writing a result (killed, crashed).
+        conn.execute("UPDATE runs SET status='failed' WHERE id=?", (row["id"],))
+        conn.commit()
+        return False
+    return True
+
+def start_collect(days: int) -> bool:
+    """Spawn collect.py; False if one is already running."""
+    global COLLECT_PROC, COLLECT_SPAWNED_MS
+    with COLLECT_LOCK:
+        if is_collect_running():
+            return False
+        command = [sys.executable, str(COLLECT), "--db", str(DB_PATH)]
+        if days:
+            command += ["--days", str(days)]
+        COLLECT_SPAWNED_MS = now_ms()
+        with open(COLLECT_LOG, "ab") as log:
+            COLLECT_PROC = subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT, cwd=str(HERE))
+        return True
```

replacing:

```diff
-def is_collect_running() -> bool:
-    conn = db()
-    row = rows(conn, "SELECT started FROM runs ORDER BY id DESC LIMIT 1")
-    if not row:
-        return False
-    started = row[0]["started"]
-    if "running" not in started and "T" not in started:
-        return False
-    try:
-        started_ms = ms(started if "T" in started else started.replace(" ", "T") + "Z")
-        return now_ms() - started_ms < 30 * 60 * 1000
-    except ValueError:
-        return False
…
-        subprocess.Popen([sys.executable, str(COLLECT), "--db", str(DB_PATH)],
-                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
-                         cwd=str(COLLECT.parent))
```

**Code:** "is a collection running" is answered first by the server's own child handle, then by the newest `running` row if it is fresh; a dead child's row is marked `failed` on the spot; rows older than 30 minutes are reaped at startup and on every status check. `start_collect` spawns under the lock, optionally with `--days`, and writes the child's output to `collect.log`.
**Logic:** the old test looked for the substring `"running"` inside a *timestamp*, which never matches, and then fell through to a 30-minute age test on whatever the newest row was — so a finished run younger than 30 minutes still read as "running", blocking Refresh and leaving the page's poll loop spinning. Four such orphan rows from killed sessions existed in the database and are now `failed`.
**Technical:** `COLLECT_SPAWNED_MS` is taken before the spawn, so "a `running` row that started at or after our spawn is ours" is sound even though the child writes its row some hundreds of milliseconds later. An interrupted run keeps `finished = NULL`; the page prints "never finished" rather than inventing an end time. The log replaces `DEVNULL`, so a failing collection can be read after the fact.

**Hunk 13 — the HTTP handlers**

```diff
-    def _json(self, body, status=200):
-        data = json.dumps(body).encode()
+    def _send(self, body, content_type, status=200):
         self.send_response(status)
-        self.send_header("Content-Type", "application/json")
-        self.send_header("Content-Length", str(len(data)))
+        self.send_header("Content-Type", content_type)
+        self.send_header("Content-Length", str(len(body)))
+        self.send_header("Cache-Control", "no-store")
         self.end_headers()
-        self.wfile.write(data)
+        self.wfile.write(body)
+
+    def _json(self, body, status=200):
+        self._send(json.dumps(body).encode(), "application/json", status)
+
+    def _read_json(self) -> dict:
+        length = int(self.headers.get("Content-Length", 0))
+        try:
+            body = json.loads(self.rfile.read(length) or b"{}")
+        except ValueError:
+            body = None
+        return body if isinstance(body, dict) else {}
```

`do_POST`:

```diff
-        if is_collect_running():
-            return self._json({"started": False, "reason": "already running"}, 409)
-        subprocess.Popen([sys.executable, str(COLLECT), "--db", str(DB_PATH)], …)
-        self._json({"started": True})
+        days = self._int(parse_qs(parsed.query), "days", 0)
+        if days is None or not 0 <= days <= 400:
+            return self._json({"error": "days must be an integer between 1 and 400"}, 400)
+        if not start_collect(days):
+            return self._json({"started": False, "reason": "already running"}, 409)
+        self._json({"started": True, "days": days})
```

`do_PUT`:

```diff
-        body = json.loads(self.rfile.read(length) or "{}")
-        platform, month = body.get("platform"), str(body.get("month", ""))[:7] + "-01"
-        amount = body.get("amount_usd")
-        if not platform or not amount or not month.startswith("20"):
-            return self._json({"error": "platform, month (YYYY-MM-DD) and amount_usd required"}, 400)
+        body = self._read_json()
+        platform, amount = body.get("platform"), body.get("amount_usd")
+        month = str(body.get("month", ""))[:7] + "-01"
+        valid_month = self._is_month(month)
+        valid_amount = (isinstance(amount, (int, float)) and not isinstance(amount, bool)
+                        and amount >= 0 and amount < 1e9)
+        if platform not in MANUAL_PLATFORMS or not valid_amount:
+            return self._json({"error": "platform must be a manual platform and amount_usd a "
+                                        "non-negative number"}, 400)
+        if not valid_month:
+            return self._json({"error": "month must be a real YYYY-MM or YYYY-MM-DD"}, 400)
…
-        self._json({"saved": True})
+        self._json({"saved": True, "platform": platform, "month": month, "amount_usd": float(amount)})
```

and the small helpers `_schema`, `_manual_entries`, `_int`, `_is_month`.

**Code:** one `_send` for every response (adds `Cache-Control: no-store`); JSON bodies are parsed defensively; the collect endpoint takes `?days=N`; the manual-entry PUT validates the platform against the allow-list, the amount as a real non-negative number, and the month by constructing the date.
**Logic:** `not amount` rejected a legitimate `0`; `month.startswith("20")` accepted `2026-13`; any platform id could be stored. The error strings are what the page toasts, so they say which field.
**Technical:** `_int` returns `None` for a present-but-invalid value so `?days=abc` is a 400, not a silent default. The server is loopback-only and unauthenticated by design; validation is about not storing garbage, not about access control.

**Hunk 14 — `main`**

```diff
     DB_PATH = pathlib.Path(args.db)
+    if has_schema(db()):
+        reap_stale_runs()
```

**Code:** reaps orphaned `running` rows at startup when there is anything to reap.
**Logic:** a server restart after a killed collection would otherwise show "Collecting…" for up to 30 minutes.
**Technical:** guarded by `has_schema` for the fresh-clone case.

#### 3.2 `dashboard.html` — the page (rewritten)

The file goes from 252 to 711 lines; the diff is effectively delete-and-rewrite, so it is walked by section rather than by hunk. What was there before: four cards on the Overview only; 30 full-width daily bar rows; tables for accounts, platforms (13 px, 7 px padding) and services; the Architecture tab with an ECS table whose cost column was always empty.

**Structure and scale (CSS).** Tokens keep the palette and add `--slate` (other accounts) and `--grid`. Spacing table:

| | before | after |
|---|---|---|
| body padding | 28 px | 14 × 18 px |
| base font | 14 px | 13 px |
| card / panel radius, padding | 10 px, 14 px | 8 px, 8–12 px |
| gap between panels | 20 px | 8 px |
| table cell padding | 7 px 8 px | 4 px 8 px |
| KPI value | 24 px | 21 px |
| daily series | 30 rows × ~22 px | one SVG, 190 px |

*Code:* grid classes `.kpis` (auto-fit, 176 px minimum), `.grid` (3:2), `.grid.even` (1:1), collapsing to one column under 980 px.
*Logic:* "compact" is spent where it helps scanning — tighter chrome and one chart — not by shrinking text below 12 px for data or 10.5 px for labels.
*Technical:* the page is one self-contained file with no external requests; `-webkit-line-clamp` (two lines) on KPI captions is supported by current Chromium, Firefox and Safari, but was only exercised in Chromium here.

**Constants.** `TABS` (four id/label pairs), `SERVICE_NAMES` (33 Cost Explorer service names → short labels, full name kept in tooltips), `NODE_NAMES` (allocation node ids → labels), `STATUS` (platform status → label and chip tone).
*Logic:* a short label is a display concern and belongs in the page; the server keeps sending the canonical strings.

**Formatters.**

```js
const money = (v, d = 0) => v === null || v === undefined ? "—" :
  (v < 0 ? "−" : "") + "$" + Math.abs(v).toLocaleString("en-US", {…});
// Whole dollars from $100 up, cents below — scannable where size matters, exact where it doesn't.
const usd = (v) => v !== 0 && Math.abs(v) < 100 ? money(v, 2) : money(v);
const usdMicro = (m) => usd(m / 1e6);
```

*Code:* one money formatter with an explicit sign, a whole-dollars-at-scale wrapper, and a micro-dollars adapter; `pct` prints one decimal below 10 %.
*Logic:* the first draft used `" $" + v.toLocaleString()`, which printed negative credits as `$-1,267`; the interaction test caught it. `usdMicro` exists because `hrow()` was called with floats in one tab and micro-dollars in another and printed `$105,173,018` — a screenshot caught that; the helper now takes micro-dollars only and callers convert.
*Technical:* `toLocaleString("en-US")` and all date formatting pin the locale and `timeZone: "UTC"`, so two machines render the same figures.

**Loading.** `api()` (fetch → JSON, never throws on a non-JSON body), `toast()`, `load()` (one request, `render()`), `poll()`.

```js
  let misses = 0;
  for (;;) {
    const {body} = await api("/api/status").catch(() => ({body: null}));
    if (body !== null) misses = 0;
    else if (++misses >= 6) break;  // the server is gone; load() says so
    if (body && !body.collecting) break;
    const latest = await api(`/api/dashboard?days=${days}`).catch(() => ({body: null}));
    if (latest.body && latest.body.collector) { data.collector = latest.body.collector; $("collector").innerHTML = renderCollector(); }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
```

*Code:* during a collection the page polls the status every five seconds and refreshes only the footer.
*Logic:* re-rendering the whole page every five seconds would wipe whatever is typed in a manual-amount box for the length of a collection (up to eight minutes); the footer alone is safe. The miss counter stops the loop if the server disappears instead of ending the watch on one failed request.
*Technical:* polling is page-driven — close the tab and nothing polls, but the collection itself is a detached process and finishes regardless; the next page load shows its result.

**`render()` and the shell.** Sets the refresh button and busy bar from `isRunning()`, writes the sub-line (`Oct 31 – Nov 29, 2026 · 30 days of data · collected Nov 30 18:03 UTC`), the alert strip, the tabs, the coverage note, the KPI strip, the tab body and the footer. Handles the no-data state (`Nothing collected yet` + **Collect data**) and the server-unreachable state (`Could not reach the local server. Start it with python3 serve.py…`).
*Logic:* the old page sat on "Loading…" forever if the server was down.

**`renderNote()`.**

```js
  if (!data.has_data || data.covered_days >= data.days) return "";
  // Cost Explorer lags about a day, so an N-day window needs N+1 collected days.
  return `<span>Only ${data.covered_days} of ${data.days} days collected</span>` +
    `<button class="sm" … onclick="runCollect(${data.days + 1})">Collect ${data.days + 1} days</button>`;
```

*Logic:* the old header repeated the selected window length whatever was collected. With 31 days collected, choosing "60 days" now shows the gap in the chart, the true count, and the button that fills it.

**`renderKpis()` — the headline strip, on every tab.** Five tiles: *This account (Uday) · Nd* (gross usage and its share of all AWS spend), *Uday run rate* (per day, and × 30), *Net paid, all accounts* (what credits leave to pay), *Other linked accounts* (named, "outside the Uday deployment"; omitted when there are none), *Budget · month* (actual / limit, a bar, the forecast).

```js
  const span = Math.min(data.covered_days, data.days);  // what is collected, when less than the window
```

*Code:* one `kpi(label, value, sub, extra)` builder; the budget tile colours itself through `toneFor` (red at ≥ 100 %, amber at ≥ 90 %, green below).
*Logic:* the tile labels say how many days the number covers, not how many were asked for.
*Technical:* this is the one place the page states an interpretation — "Uday" for the current account. The account's own description is not shown in the tile (it is in the AWS card and the services tab); if the collector is ever run from a different account the label would be wrong.

**`renderOverview()` — one screen.** A 3:2 grid: the daily chart (left) and the top eight services (right); below, two half-width panels — a platforms digest and an architecture digest — each ending in a link to its tab.
*Logic:* before, the Overview answered only "how much, per day, per account". It now carries the one-line answer of every other tab, so the common visit needs no click.

**`dailyChart()`.**

```js
  const W = 1000, H = 190;
  const list = dateRange(data.window.start, data.window.end);
  const byDay = new Map(data.series.map((p) => [p.day, p]));
  const pts = list.map((d) => byDay.get(d) || null);
  const top = niceCeil(Math.max(1, ...pts.map((p) => p ? p.usage : 0)));
  const pitch = W / pts.length, bw = Math.max(pitch * 0.62, 2.5);
  const y = (v) => H - (v / top) * H;
…
    out += `<rect x="${x}" y="${y(cur)}" width="${bw}" height="${H - y(cur)}" fill="var(--accent)" rx="1"/>`;
    if (p.usage > cur) out += `<rect … y="${y(p.usage)}" … height="${y(cur) - y(p.usage)}" fill="var(--slate)" …/>`;
…
  if (avg) for (let x = 0; x < W; x += 14) out += `<rect x="${x}" y="${y(avg.per_day) - 0.7}" width="8" height="1.4" fill="var(--muted)"/>`;
…
    out += `<rect x="${i * pitch}" … fill="transparent"><title>${esc(tip)}</title></rect>`;
```

*Code:* an inline SVG with one column per calendar day of the window — this account in blue at the bottom, other accounts in slate on top — a dashed line at the seven-day average drawn as short rectangles, and an invisible full-height hit rectangle per day carrying a `<title>` tooltip (usage by account, total, credits, net).
*Logic:* days with no facts get a slot and no bar, so a collection gap is visible as a gap.
*Technical:* `preserveAspectRatio="none"` stretches the viewBox to the panel; that is why nothing in the SVG uses strokes or text (they would distort) — labels live in HTML around it. 90 days fit because the bar width is a fraction of the pitch. `niceCeil` rounds the top of the scale to 1/1.5/2/2.5/3/4/5/6/8/10 × 10ⁿ so the half-line reads as a round number.

**`hrow()` and `topServices()`.**

```js
function hrow(label, full, usage, current, max, total, color = "var(--accent)") {
  const width = usage / max * 100, mine = usage ? current / usage * 100 : 100;
  return `<div class="hrow" title="${esc(full)}">
    <span class="hl">${esc(label)}</span>
    <span class="hbar" style="width:${width}%">${mine < 100 ? `<i style="width:${100 - mine}%;background:var(--slate)"></i>` : ""}<i style="width:${mine}%;background:${color}"></i></span>
    <span class="num" style="text-align:right">${usdMicro(usage)}</span>
    <span class="num faint" style="text-align:right">${pct(usage / total)}</span></div>`;
}
```

*Code:* the shared row primitive — label, a two-tone bar, amount, share — in micro-dollars. `topServices` ranks by *this account's* usage, shows eight, and folds the rest into "Other N services".
*Logic:* one bar carries two facts (the size of the service, and how much of it is Uday's). Ranking by this account keeps a service that is mostly somebody else's (RDS: $294 total, $83 Uday) from sitting above Uday's real costs.

**`platformDigest()` / `architectureDigest()`.** The Overview's two summary panels: known month spend and a fact per platform that has no dollar figure; the allocation bar and the four largest nodes.

**`renderPlatforms()` and the cards.** A summary line (*November 2026, through Nov 29: $882 known across 1 of 10 platforms · 6 waiting for an amount · 3 report usage, not dollars*) and one card per platform, the body chosen by what the platform has: `awsCard` (month for this account, all-accounts figures, budget bar), `quotaCard` (used / limit, bar, remaining, reset date), `manualCard` (amount box, Save, Clear, what is on file), else `platformDetail` (WorkOS users, Browserless "plan shape not recognised", "Add its API key to .env").

```js
async function saveManual(id) {
  …
  const {status, body} = await api("/api/manual-entries", {
    method: "PUT", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({platform: id, month: data.month.start, amount_usd: value}),
  });
```

*Code:* the page now sends `PUT` — the method the server implements — with the month being shown, and offers `Clear` (DELETE) when an entry exists.
*Logic:* the old page sent `POST`, which the server answered with 404 `not found`; the toast said "Save failed", and nothing could ever be saved.
*Technical:* Enter in the box saves (`onkeydown`); input ids come from the server's fixed platform list, and every external string passes through `esc()` — including the one account description that the review pass found unescaped in a KPI caption.

**`renderServices()`, `changeCell()`, `sortServices()`, `accountSplit()`.** A 3:2 grid: the table and a small "By linked account" panel with the legend. Columns: service (name with a thin two-tone bar beneath), this account, all accounts, % Uday, and — only when `data.prev_comparable` — the change against the previous period. Three headers sort (click again to reverse). Twelve rows, then a "N more · click to show" row; services under a cent on both accounts are counted in a footnote, not listed.

```js
  const tiny = (s) => s.usage < 0.005 && s.current_usage < 0.005;
…
    ${compare ? "" : `<div class="ps" …>No comparison yet: the previous ${data.days} days (${rangeLabel(…)}) are not collected. ` +
      `<button class="link" … onclick="runCollect(${2 * data.days + 1})">Collect ${2 * data.days + 1} days</button></div>`}
```

*Logic:* the old table's "Change" column subtracted one collected day from thirty and printed "+1,762 %". Now it appears only with data behind it, and the note in its place is a button.
*Technical:* rows are filtered before sorting so the fold counts stay right; `change` is computed onto each row object so the sort key exists.

**`renderArchitecture()`.** Top: a stacked bar — ECS (apportioned ≈), shared infrastructure (measured), not attributed — with its legend, and a warning line if `input_micro` and `account_usage_micro` disagree by ≥ $0.05. Below, two panels: the ECS table (service, task size and architecture, running/desired, ≈ cost, share) with the estimate caveat, and the shared-infrastructure list, nodes under 1 % folded into one clickable "8 smaller" row, then the unattributed lines.
*Logic:* this is the tab the ask was really about — "represent my whole AWS architecture". It showed twelve services with an empty cost column and nothing else.
*Technical:* `≈` prefixes every apportioned figure; the footnote states the model (desired tasks × task size × Cost Explorer's unit rates).

**`renderCollector()`, `runCollect()`.** The footer is one line: status chip, start time (24-hour UTC), duration — or "never finished" — and a chip per source (✓ / ✗, error text in the tooltip and inline). `runCollect(n)` posts to `/api/collect` with the optional day count and hands over to `poll()`.

#### 3.3 `README.md` (+42 / −11)

Mechanical: the "collect takes ~30 s" claim is replaced by the measured range (1–8 min); the `--days` paragraph explains N+1 and 2N+1 and the in-page buttons; the manual-amount paragraph says where to type it; the `dashboard.html` and `serve.py` bullets describe the new layout and payload; a "Reading the numbers" section defines *this account*, gross versus net, the ≈ mark, and "no figure ≠ free".

#### 3.4 `.gitignore` (+1)

`collect.log` — the server now writes it next to the database.

#### 3.5 Verification scripts (monorepo scratch, untracked)

- `.scratch/cost-dash/shot_local.mjs` — screenshots every tab at a given viewport with `playwright-core`'s headless Chromium and reports page/console errors.
- `.scratch/cost-dash/interact_local.mjs` — 31 assertions driving the real page against the real server: KPI count, header text, one bar and one tooltip per day, no micro-dollar text, the budget alert in dollars, folds and expansion, sorting and reversing, the comparison column present or absent to match the payload, the manual amount save → total rise → bad input refused → clear → total fall, and the API's 400/409 answers. Data-independent: expectations are read from the payload, not hard-coded.
- `.scratch/cost-dash/edge_local.mjs` — 8 assertions on scratch databases: a schema-less file (first-run state renders, collect enabled, no 5xx) and a copy with a three-hour-old `running` row (not treated as live; footer says "never finished"; Refresh re-enabled).

### 4. Architecture impact

Nothing outside `/home/dust/uday-cost-local` changes at runtime; the in-app dashboard, the prod collector and AWS are untouched. Inside the repo, the request path is the same shape with a wider payload, and the collect path is newly stateful on the server side.

```mermaid
flowchart LR
  Page["dashboard.html<br/>render functions"] -->|GET /api/dashboard?days| Handler["serve.py Handler"]
  Handler --> BP["build_payload"]
  BP --> Facts[("facts")]
  BP --> Snaps[("snapshots")]
  BP --> Manual[("manual")]
  BP --> Runs[("runs")]
  BP --> Alloc["allocate → build_arch"]
  Facts --> Alloc
  Alloc --> Payload["JSON payload"]
  Payload --> Page
  Page -->|PUT / DELETE /api/manual-entries| Handler
  Handler --> Manual
```

```mermaid
sequenceDiagram
  participant P as dashboard.html
  participant S as serve.py
  participant C as collect.py (child)
  P->>S: POST /api/collect?days=61
  S->>S: lock · is_collect_running()? no
  S->>C: Popen (--days 61, stdout → collect.log)
  S-->>P: {"started": true}
  C->>C: INSERT runs(status='running') … work … UPDATE runs(status='success')
  loop every 5 s while collecting
    P->>S: GET /api/status
    S-->>P: {"collecting": true|false}
    P->>S: GET /api/dashboard (footer only)
  end
  P->>P: load() · toast "Collection finished"
```

```mermaid
flowchart TD
  L["usage lines, this account<br/>amount + quantity"] --> F{"Fargate usage type?"}
  F -- yes --> Pool["Fargate pool"] --> Rates["rates = cost ÷ quantity"] --> W["weights:<br/>desired × size × rate"] --> Shares["split_pool →<br/>ECS service nodes ≈"]
  Pool -- "no live inventory" --> U["unattributed"]
  F -- no --> UR{"USAGE_RULES"}
  UR -- match --> N["node, measured"]
  UR -- none --> SR{"SERVICE_RULES"}
  SR -- match --> N
  SR -- none --> U
  Shares --> Sum(("Σ = account usage"))
  N --> Sum
  U --> Sum
```

**Who is affected.** Only the page. The payload contract changed incompatibly (`current_account` object, `arch` shape, removed `totals_micro`); the page and the server ship together in one repo, and there is no other reader.

**Deploy order.** None — no schema change (`collect.py` and its `SCHEMA` are untouched); the existing `cost.db` works as is. Restart `serve.py` to pick up the server file; the page is read from disk per request.

### 5. Pros and cons

| Pros | Cons |
|---|---|
| **The headline is the account that matters** (`aws` summary, per-account counters in hunk 3). Uday's $912 is first; the other account's $355 is labelled as outside Uday. | The word "Uday" for the current account is hard-coded in the page (`renderKpis`, `architectureDigest`). It rests on the collector being run from the production account; nothing checks that. |
| **The architecture tab now balances to the cent** (hunks 9–10) and a Fargate pool that cannot be split is reported instead of dropped. | ECS figures are a model, not a meter: desired count × task size × current unit rates, assuming each service ran at its current size for the whole window. A service scaled or resized mid-window is mis-apportioned — labelled ≈, but not correctable from Cost Explorer alone. |
| **Usage-type rules before service rules** removes false "estimated" flags and attributes $1.99 more (hunk 8). | Rule-based attribution is only as good as its assumptions: all EC2 and EBS spend is assigned to Qdrant. |
| **Coverage and comparison are stated** (`prev_comparable`, `covered_days`, collect buttons) — no silent 30-vs-1-day or 31-of-60 displays. | The fix costs the user a second, longer collection (61 days) before the comparison column exists; a 31-day default collection shows the note instead. |
| **Refresh, manual amounts and the collect button work**, and a failing collection leaves a readable `collect.log`. | The page polls only while open; a collection started and abandoned in another tab shows its result on the next load, with no notification. |
| **Overview fits one screen** at 1440×900 (about 740 px of content) and says something about all three tabs. | The 711-line page has no module boundaries and uses inline `onclick` handlers with string ids; fine for one owner, harder for a team. |
| **Every tab is verified in a real browser** by scripts that read their expectations from the payload. | Verified in Chromium only; `-webkit-line-clamp`, SVG `<title>` tooltips and the 980 px breakpoint are untested in Firefox and Safari and below 1280 px wide. |
| Micro-dollars on the wire for the allocation keep the stacked bar exact. | Two money conventions now coexist in one payload (floats for totals and services, integers for `arch`); a future caller can mix them — as the first draft of `hrow` did. |

### 6. Risks & follow-ups

- **Uncommitted.** Per the standing rule, nothing was committed. To record this round in the local repo: `cd ~/uday-cost-local && git add -A && git commit -m "Dashboard: compact layout, per-account split, working allocation and controls"`.
- **Fargate shares are a point-in-time model.** If a service's desired count or task size changed inside the window, its share is wrong by the fraction of the window the old configuration ran. The in-app dashboard has the same property.
- **The `qdrant` rule will absorb any new EC2/EBS workload** without complaint. If an EC2 instance that is not Qdrant appears in this account, its cost will be labelled Qdrant until the rule is narrowed.
- **Run rate and "peak" assume a one-day Cost Explorer lag.** `compute_run_rate` drops only the last day of the series. A longer lag makes the last-but-one day partial and pulls the average down slightly.
- **Budget scope.** `collect.py` reads budgets for the current account only; the budget tile and alert say "this account", but a budget on another linked account would never be seen.
- **Browserless stays without a figure** — its usage endpoint's shape is not recognised. A figure needs either the plan's unit names added to `browserless_quota` or the amount typed as a manual entry (it is not in `MANUAL_PLATFORMS` today).
- **`collect.log` is append-only and unrotated** — a few hundred bytes per run; years from now it matters.
- **Not ported back.** The per-service account split and the period-over-period comparison exist only in the local repo; whether the in-app dashboard has an equivalent was not checked in this task.
- **Scratch copies.** `.scratch/cost-dash/edge/` held throwaway copies of the database for the edge-state run and was removed afterwards; the screenshots and logs remain under `.scratch/cost-dash/`.

### 7. Verification

All commands run from `/home/dust/dust` unless stated; the server was restarted on the final `serve.py` before the last three runs.

**A real collection through the previously broken path**

```
POST /api/collect?days=61 → {"started": true, "days": 61}
GET  /api/status          → {"collecting": true}
collect.log:
=== collect success ===
  success  account_identity  5156ms   {"account": "372303522230"}
  success  cost_explorer     41093ms  {"facts": 18603, "requests": 3, "window": "2026-09-30..2026-11-29"}
  success  ecs_inventory     41323ms  {"services": 12, "task_definitions": 12}
  success  alarms             2896ms  {"alarms": 19, "alarming": 0}
  success  budget             1966ms  {"budgets": 1}
  success  firecrawl          1162ms  {"quota": "65/1000 credits"}
  success  browserless        2278ms  {"recognized": false}
  success  workos              881ms  {"users": 12, "mau_30d": 0}
run 8: 18:03:47 → 18:05:24 UTC (1 min 37 s); the four orphan `running` rows from earlier killed sessions became `failed`
```

**Allocation reconciles** (`build_payload(30)["arch"]`, micro-dollars):

```
ecs 373.76 + shared 538.37 + unmapped 0.02 | input 912.15 | account usage 912.15
estimated nodes: []            (before: data-transfer and s3 wrongly estimated)
unmapped: APS2-Requests $0.006, USE1-Requests $0.006 (AWS Payment Cryptography) + 40 lines under a cent ($0.005)
before this change: ecs 0.00 + shared 536.38 + unmapped 2.01 = 538.39 against 912.15
```

**Coverage and comparison after the 61-day collection**

```
days=30: covered 30, prev_covered 30, prev_comparable True, prev_window 2026-10-01..2026-10-30
days=60: covered 60 of 60, prev_covered 1 → HTTP 200
days=90: covered 61 of 90, prev_covered 0 → HTTP 200 (the page offers "Collect 91 days")
this account, services sum: current 912.17 vs previous 1182.80 → −270.63 (−22.9 %)
largest moves: VPC −$38.19, EC2 other −$40.54, ECS −$33.63, OpenSearch −$26.91, RDS −$27.11; EC2 instances +$18.92
```

**Interaction suite** — `node .scratch/cost-dash/interact_local.mjs` → **31 PASS, 0 FAIL**, "no page errors, no console errors". Failures on the way: one real bug in the page — `$-41.55` in a tooltip (the money formatter) — and four wrong expectations or selectors in the test itself (ECS legitimately stays first when sorting by all accounts; `$105.17` where the page rightly prints `$105`; a hard-coded budget that had moved from $1,234 to $1,244 — now read from the payload; a cell selector off by one column). Separately, the screenshot review caught the shared-infrastructure rows printing micro-dollars (`$105,173,018`) — a real bug the test had not been written to catch.

**Edge states** — `node .scratch/cost-dash/edge_local.mjs` → **8 PASS, 0 FAIL**: schema-less database renders the first-run state with Collect enabled and no 5xx; a three-hour-old `running` row is not treated as live, the footer reads `failed | started … · never finished`, Refresh is enabled.

**Parameter validation**

```
GET  /api/dashboard?days=30  → 200      POST /api/collect?days=abc  → 400 "days must be an integer between 1 and 400"
GET  /api/dashboard?days=abc → 400      POST /api/collect?days=999  → 400
GET  /api/dashboard?days=45  → 400      PUT  manual entry for platform "aws" → 400
GET  /                        → 200     PUT  month 2026-13-01 → 400;  amount_usd 0 → 200
/api/dashboard?days=30: 14.5 kB, 88–121 ms
```

**Screenshots** — `node .scratch/cost-dash/shot_local.mjs 1440 900` and `1280 720`: all four tabs, "no page errors, no console errors" at both sizes. Page heights at 1440×900: Overview, Platforms and Services fit the 900 px viewport (Architecture 935 px as shipped, 1,003 px with every node expanded). Reviewed by eye at both sizes; they caught the truncated KPI captions, bars stretching across a whole table cell, an empty "vs previous" column, and the stray "—" on the WorkOS card — all fixed before the final run.

**Found by the restart check, fixed, re-verified:** the schema guard's first version dropped the assignment of `end` in `build_payload` (`NameError`, HTTP 000 on `/api/dashboard`) — the scratch test had only exercised the early-return path.

**Not run:** no test framework exists in this repo (none did before); Firefox, Safari, mobile widths and a printed/exported view; nothing was run against the in-app dashboard or production.

## Continued — 2026-12-01 (5) — the theme: a light ledger look, a dark variant, and a proper chart

### 1. Header

| | |
|---|---|
| Task | "I do not like the UI, Make some changes - the overall theme... Try your best --- just changes in the UI.." |
| Date | 2026-12-01 |
| Repo / branch | `/home/dust/uday-cost-local` (standalone, no remote) · `master` |
| Range | still `68e4c56`..working tree — **uncommitted** (cumulative with continuations 4 and 5) |
| This round's own delta | `dashboard.html` **+622 / −275** against the pre-retheme snapshot (`.scratch/cost-dash/before-retheme/dashboard.html`; ~51k chars of the + side are the embedded font) · `README.md` +2 / −0 · `serve.py` **byte-identical** to its continuation-4 state — UI only, as asked |
| Also written (verification) | `.scratch/cost-dash/shot_theme.mjs`; `interact_local.mjs` rewritten for the new DOM |

### 2. What was asked / what was done

**Asked.** The overall theme changed — "try your best", nothing outside the UI.

**Done.** The dark neon look is replaced by a light "ledger" theme — neutral greys, white cards, one indigo accent — with a dark variant behind a header toggle. The Inter typeface is embedded in the file (38 KB latin subset), so the page looks the same on any machine, offline. The five separate KPI cards became one stat bar where each cell carries its own small trend line (sparkline), and the daily chart was rewritten to draw in measured pixel space with a real hover tooltip instead of native `<title>` strings. Everything the previous page did — tabs, folds, sorting, manual amounts, allocation bars — is unchanged in behaviour.

### 3. Walkthrough

#### 3.1 The theme system

```css
:root{ --bg:#f5f6f8; --surface:#ffffff; … --accent:#4f46e5; … --radius:14px; color-scheme:light }
[data-theme="dark"]{ --bg:#0c0e13; --surface:#141721; … --accent:#8b93f8; … color-scheme:dark }
```

```html
<script>
  // The saved theme is applied before first paint, so the page never flashes the other one.
  try { document.documentElement.dataset.theme = localStorage.getItem("cost-theme") || "light"; } catch (e) {}
</script>
```

**Code:** every colour the page uses is a token in one of two blocks; components style only through `var(--…)`; a small inline script sets `data-theme` from `localStorage` before first paint.
**Logic:** the dark variant is the same design re-expressed, not a separate stylesheet — `color-scheme` makes form controls and scrollbars follow.
**Technical:** two accent tokens exist because a saturated indigo that works as a fill on white fails as a fill on dark; `--accent` per theme keeps charts legible in both. The pre-paint script is deliberately outside the main script so it runs before the CSS is even applied.

`setTheme(t)` writes the attribute, persists it, swaps the toggle icon, and calls `drawCharts()` — the charts read `var(…)` at build time (`stroke="var(--accent)"` works in SVG), but the sparkline gradients bake stop colours, so they are redrawn on switch.

#### 3.2 Typography

```css
@font-face{font-family:"Inter";font-weight:400 700;font-display:swap;
  src:url(data:font/woff2;base64,…51k chars…) format("woff2")}
```

**Code:** Inter's latin subset (38 KB, variable weight 400–700) embedded as a data URL in a dedicated `<style id="inter">`, with the OFL licence note and update instructions beside it.
**Logic:** this box only ships DejaVu/Liberation, and the operator's Windows machine has none of those — without embedding, the page renders differently on every machine and my screenshot verification verifies a different font than the operator sees.
**Technical:** the latin subset covers the page's ASCII + punctuation (−, ≈, ·, ✓ all render); roughly 51k base64 chars on every load with no cache benefit — trivial for a loopback tool, and it makes the HTML file big and harder to diff (the cost is named in Cons).

#### 3.3 The shell

```diff
-  <select id="days"> <option value="30" selected>30 days</option> … </select>
-  <button id="refresh">Refresh data</button>
+  <div class="seg" id="days" role="group" aria-label="Window length">
+    <button data-days="30" class="on">30d</button><button data-days="60">60d</button><button data-days="90">90d</button>
+  </div>
+  <button id="refresh" class="btn primary" …></button>
+  <button id="theme" class="btn icon" aria-label="Switch theme"></button>
```

plus the brand block (gradient mark with a bar-chart glyph, title, sub-line), a `.page` max-width wrapper (1560 px), and the loading skeleton (`shimmer`).

**Code:** the select became a segmented control (`seg`); the refresh button is primary-styled and renders its icon + label from `render()` (so it can become "Collecting…" with a spinning icon); the theme toggle renders from `setTheme`.
**Logic:** window length is a choice between three fixed values — a segmented control states that better than a dropdown, in one row.
**Technical:** wiring is one delegated click handler on `#days` reading `data-days`, replacing the old `onchange`. Buttons keep `:disabled` and `aria-label`s; `:focus-visible` outlines exist for keyboard use.

#### 3.4 The stat bar

```diff
-  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:8px}   /* five separate cards */
+  .stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));…overflow:hidden}    /* one card, five cells */
```

**Code:** the five tiles are cells of one bordered card with hairline separators; each cell is label, value, one-line caption (ellipsised, full text in a `title`), and an optional visual — a sparkline for the three trend figures, a split bar for credits-vs-paid, a budget track with a forecast tick.
**Code (helpers):** `monthShort` ("Nov 2026") and `shortRange` ("Nov 22–28") join the formatters; captions were shortened (`avg`, `cover`, "Other accounts, not Uday") after the 1280-px screenshot showed truncation.
**Logic:** the old page asserted its numbers in five disconnected boxes; the bar reads as one statement — what Uday consumes, its trend, what is paid after credits, what is not Uday, the budget — which is the ask ("how much Uday platform solely consumes").
**Technical:** the responsive rules reflow 5→3→2 columns and fix up the separators (`:nth-child` border resets at each breakpoint — fiddly but contained in one CSS block). The old `-webkit-line-clamp` captions from continuation (4) are gone: one line + ellipsis + tooltip, no clamping (the (4) note about `-webkit-line-clamp` is superseded).

The sparklines themselves (`drawSpark`):

```js
if (pts.length > 2) pts.pop();   // the newest day is still arriving
```

**Code:** three kinds — `current` (this account), `other` (total minus current), `rate` (7-day rolling mean) — each a Catmull-Rom smoothed path over the daily points, split into segments across gaps, with a gradient fill under the line and a dot on the last point.
**Logic:** the first render showed the sparklines plunging at the right edge: the newest day is half-collected (Nov 30 reads $13.58 at screenshot time vs a $30 norm). The pop matches the run-rate helper's convention — Cost Explorer's newest day is never a trend point. The chart keeps the arriving day but fades it (below).
**Technical:** values are min-max normalised per spark (shape, not level — the number above carries the level); WIP is measured per draw, so sparks redraw on resize too.

#### 3.5 The daily chart

```js
const W = Math.max(host.clientWidth || 600, 360), H = 222, L = 46, R = 8, T = 10, B = 26;
…
function topRounded(x, yTop, w, h, fill, cls = false) { … }   // bar with rounded top, square base
host.innerHTML = `<svg …>${g}<g id="hoverG"></g></svg><div class="tip" hidden></div>`;
svg.addEventListener("mousemove", …); svg.addEventListener("mouseleave", hide);
```

**Code:** the old chart was an SVG with `viewBox` stretched by `preserveAspectRatio="none"`; the new one renders in pixel space with the panel's measured width, so text and strokes never distort. Bars are paths with a rounded top and square base (a plain `rx` would round all four corners). The hover layer is an SVG guide (day band + dashed line) plus an HTML tooltip: weekday, this account, other accounts, total, credits/net.
**Logic:** the previous tooltip was a native `<title>` per day — desktop-only, slow to appear, unstyled. The guide+tooltip answers the per-day split question the page exists for.
**Technical:** redraw happens after every `render()` and on resize (debounced 120 ms) because the width is measured, not stretched. The first render had a real bug the screenshot caught: bars carried `class="bar"` — also the progress-track class — whose `height:6px` overrode the bar geometry, leaving bars floating above the baseline. Fixed by renaming chart classes (`arriving` only); a lesson recorded because the page previously had two unrelated `.bar` definitions.

The arriving day:

```js
// Cost Explorer's newest day is still filling up: shown faded, and left out of the trend lines.
const last = i === pts.length - 1;
…
g += topRounded(…, last && "arriving");
```

**Code:** the newest bar renders at `opacity:.45`, and the legend explains itself ("latest day still arriving").
**Logic:** an unlabelled half-height last bar reads as a spend drop; faded + legend text reads as "in progress". The 7-day-average line already excluded that day (continuation 4).

#### 3.6 Components

Alerts (icon + tone variables — `--tone`/`--tone-soft` set per severity class, everything else styles through them); panels (`phead`/`pctx` header pattern replacing uppercase h3s); hrows (pill-shaped bars, hover rows); tables (uppercase micro headers, sort arrows unchanged, row hover); **delta pills** — the comparison column now renders a signed percentage inside a coloured pill (red up, green down, grey flat) beside the dollar amount; chips (dot + tinted background); platform cards (monogram tile + status chip); collector footer (status + per-source dots replacing ✓/✗ glyphs). Entry animation (`fade-up`) on tab switch, `grow` on bars/tracks — all `transform`/`opacity`, cheap to composite.

#### 3.7 Script deltas vs the continuation-4 page

New: `ICONS`/`icon()` (six inline stroke icons drawn after Lucide), `setTheme`, `drawCharts`, `dayPoints`, `smoothPath`, `drawSpark`, `topRounded`, `drawDailyChart`, `stat`, `fmtWeekday`, `monthShort`, `shortRange`, `toneFor` (name strings), `r2`. Changed: `renderKpis` → `renderStats` (viz argument), `render` ends with `drawCharts()`, the `#days` handler, `usdMicro` unchanged but `toMicro` moved up beside the formatters (it was declared after `topServices`, which worked only because `topServices` runs later — a latent TDZ trap now gone). Removed: the native-`<title>` chart tips, the `select` handler, `.bars`/`.chartwrap` CSS.

#### 3.8 README (+2 / −0)

The `dashboard.html` bullet names the light theme, the dark variant, the remembered toggle, and the embedded font.

#### 3.9 Verification scripts

- `.scratch/cost-dash/shot_theme.mjs` — screenshots every tab in a forced theme (via `addInitScript` localStorage), waits for fonts and the post-resize redraw, captures the chart tooltip, asserts `document.fonts.check('13px Inter')`.
- `interact_local.mjs` rewritten for the new DOM: 41 assertions — five new for this round (theme flip + reload persistence + flip back, embedded font in use, sparkline count, tooltip content/hide, resize redraw and 3-column reflow, delta pills, segmented control state).

### 4. Architecture impact

Nothing outside the page changes: same endpoints, same payload, same `serve.py` bytes. The page's internal pipeline gains one stage — render, then a measured-width pass:

```mermaid
flowchart LR
  load["load() — GET /api/dashboard"] --> render["render() — static HTML"]
  render --> draw["drawCharts()"]
  theme["setTheme(t)"] --> draw
  draw --> sparks["sparklines<br/>(.viz cells)"]
  draw --> chart["daily chart<br/>(measured px + tooltip)"]
  resize["window resize<br/>(debounced 120 ms)"] --> draw
  theme --> persist["localStorage cost-theme<br/>+ data-theme attr"] --> paint["first-paint script<br/>(no flash)"]
```

**Who is affected:** only the page. Two DOM contracts the tests relied on changed (`#days` is now a segmented group; the chart tooltip is `.tip` HTML, not `<title>`), and both test scripts were updated in the same change.

### 5. Pros and cons

| Pros | Cons |
|---|---|
| The light theme reads as a ledger, not a terminal: figures sit on white cards with one accent, which suits numbers read every day. | Taste call: the operator may simply prefer the old dark look — the toggle keeps it reachable, but dark is now the variant, not the default. |
| The dark variant is free (tokens only), and `color-scheme` keeps inputs/scrollbars native in both. | Two theme palettes must be kept legible together; every new component has to pick tokens, not hex values (the one header gradient is a deliberate exception, tinted per theme by shadow only). |
| The embedded Inter makes the page render identically everywhere, offline — and makes the screenshot verification honest. | +38 KB font (≈51k base64 chars) inside the HTML on every load, no separate cache entry; the file is 113 KB and harder to diff (the payload sits on one line). |
| The chart now answers the per-day question on hover, in both themes, with proper text that never distorts. | The chart needs a measured width: two-phase render + resize handler + a re-draw on theme switch (the sparkline gradients bake colours). More moving parts than a stretched viewBox. |
| Sparklines give the trend figures a shape without a second chart. | Sparklines are min-max normalised — they show shape only; a flat-looking week could still be a 2× move if the values are close (the value above carries the level). |
| The arriving-day convention (faded bar, excluded from trends, legend note) ends the "did spend drop?" misread. | Pointer-only tooltip: no touch equivalent, and the native per-day `<title>` is gone (acceptable for a desktop loopback tool). |
| All behaviour verified by the updated suite (41 checks incl. theme persistence, tooltip, resize). | Chromium-only again; the fonts/`color-scheme`/`prefers-*` behaviour in Firefox and Safari is untested. |
| `serve.py` untouched — the round is provably UI-only. | The page is now 1058 lines in one file; the chart code (~150 lines) would be the first thing to extract if it grows further. |

### 6. Risks & follow-ups

- **Uncommitted.** Both continuations (4 and 5) sit in the working tree. To record: `cd ~/uday-cost-local && git add -A && git commit -m "Dashboard: per-account data model + ledger theme (light/dark), embedded Inter, hover chart"`.
- **Rounding drift, found by the new test:** the three architecture parts sum to `input_micro` 48 micro-dollars ($0.000048) below the account's usage — per-node rounding in `build_arch` (continuation 4 code, pre-existing). The page's own disagreement warning fires only at $0.05, so nothing shows. If exactness ever matters, round once in `build_arch` instead of per node.
- **Font updates:** the woff2 lives only inside the HTML; the CSS comment documents how to re-embed. If a glyph outside the latin subset is ever needed (₹ for Razorpay amounts, say), the subset must be extended.
- **Theme persistence uses `localStorage`** — per browser profile, not per OS. A `prefers-color-scheme` default was considered and not done (the operator can set it once; one less code path).
- **Not run:** Firefox/Safari/touch, printing, and any check against the in-app dashboard (unchanged by design).

### 7. Verification

Server restarted on the final files before the last runs. All three suites against the live server:

**Interaction suite** — `node .scratch/cost-dash/interact_local.mjs` → **41 PASS, 0 FAIL**, "no page errors, no console errors". New checks passing: theme flip → reload → still dark → flip back; `document.fonts.check('13px Inter')` true; 3 sparklines; tooltip content (`Tue, Nov 17 | This account $29.90 | Other accounts $11.80 | Total $41.70 | Credits −$41.70 · net $0.00`) and hide-on-leave; chart redraws on resize (790 → 586 px); stat bar reflows to 3 columns at 1100 px; delta pills (10 pills, 8 signed, first "0%" — ascending order); window control marks 90d active and the stat label states the covered days. Three initial failures were wrong assertions, not page bugs (the tooltip regex didn't allow line breaks between label and value; the first pill in ascending order is legitimately "0%"; the exact-sum assertion met the 48µ$ drift) — all corrected to match the contract the page actually keeps.

**Edge states** — `node .scratch/cost-dash/edge_local.mjs` → **8 PASS, 0 FAIL** on the re-themed page: the empty-db first-run state and the stale-run footer still render correctly with the new shell.

**Screenshots** — `shot_theme.mjs light|dark 1440 900` and `light 1280 720`: all four tabs in both themes, `{"inter":true}` each run, "no page errors, no console errors" every time. Reviewed by eye; caught and fixed en route: the `.bar` class collision (bars floating above the baseline), the sparkline end-plunge (arriving day), three captions truncating at 1280 px, and a screenshot-script race (full-page capture resizes the viewport → chart redraw → null bounding box; script now waits).

**Bugs found and fixed this round (in the page):** the `.bar` class collision; the sparkline arriving-day plunge; caption truncation at 1280. **Found and fixed in the scripts:** the tooltip regex, the pill expectation, the sum assertion, the screenshot race. **Found, recorded, not fixed (out of scope, server-side):** the 48µ$ rounding drift.

**Not run:** Firefox/Safari/touch/print; nothing against production.

## Continued — 2026-12-01 (6) — published as its own repository

### 1. Header

| | |
|---|---|
| Task | "I have to make this as a different repo.." |
| Date | 2026-12-01 |
| Repo | `AvanishProssima/cost-dashboard` — **private**, default branch `main`, https://github.com/AvanishProssima/cost-dashboard |
| Local | `/home/dust/uday-cost-local` (folder name unchanged); branch `master` renamed `main`; remote `origin` added |
| Changes | commit `11d5851` (continuations 4 + 5, previously uncommitted, + the README retitle below); **no source-code edits this round** |

### 2. What was asked / what was done

The operator chose (via the questionnaire): **personal account, private, name `cost-dashboard`**. The folder already was a git repo; the work was committing the two pending continuations as one commit, renaming the branch to `main` (the org convention), creating the private repo with `gh repo create --source --push`, and verifying the remote.

### 3. Walkthrough

No code changed. The one file edit: `README.md` retitled `# uday-cost-local` → `# cost-dashboard`, with a "clone anywhere — the folder name does not matter" line, since the repo name and the folder name now differ.

### 4. Architecture impact

```mermaid
flowchart LR
  local["/home/dust/uday-cost-local<br/>(working copy + running server :8317)"] -- "git push" --> remote["AvanishProssima/cost-dashboard<br/>private · main · 3 commits"]
  secrets[".env (real keys)<br/>cost.db · collect.log"] -. "gitignored — never pushed" .- local
```

Relationship to the monorepo: none — no shared files, no CI, no submodules. The change reports for this tool stay in the monorepo's `change-reports/` because that is where the sessions run.

### 5. Pros and cons

| Pros | Cons |
|---|---|
| Versioned off-machine; survives this box; clonable anywhere (README says so). | Personal account, not the org — a later `gh repo transfer prossima-ai/cost-dashboard` moves it if it should be company-owned. |
| Private by choice: the page and scripts name AWS accounts, services and budget figures. | No CI, no license file (private internal tool; the embedded Inter keeps its OFL note in-file). |
| Secrets verified absent on the remote (`.env` 404s). | The uncommitted-work risk from continuations 4–5 is gone, but future rounds must remember to commit. |

### 6. Risks & follow-ups

- **Transfer to the org** if it should live with `prossima-ai/*` — one command, links in this report.
- **`cost.db` history**: the ignore was in place before the first commit, so no data-bearing file is in history either — nothing to scrub.
- **Collaborators** would each need their own `.env` (placeholders in `.env.example`) and AWS profile; the README covers the runbook.

### 7. Verification

- `gh repo view`: `AvanishProssima/cost-dashboard  PRIVATE  main`.
- `git ls-remote --heads origin` → `11d5851` on `refs/heads/main`; local `main` tracks `origin/main`.
- Remote tree (`git/trees?recursive=1`): exactly `.env.example, .gitignore, README.md, collect.py, dashboard.html, serve.py` — `.env` returns 404, `cost.db`/`collect.log` absent.
- Secret scan over tracked files: one hit, `sk-[a-z0-9]{10,}` matching "ta**sk-definition**" — false positive; `.env.example` holds placeholders only.
