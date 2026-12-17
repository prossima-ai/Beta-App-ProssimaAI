# pr-review run on PR #511 — Cost & Architecture dashboard

**Task:** `$pr-review pr#511` — full review loop (post gaps → fix → reply → repeat) on the Cost & Architecture dashboard PR.
**Date:** 2026-11-29 · **Branch:** `ws-4/cost-architecture-dashboard` (worktree `/home/dust/dust-costdash`) · **Range:** `06d19b81cf..e26a513b1c` (12 commits, all `fix(pr-review #N)`) · **15 files, +406 / −104.**
**PR state at start:** single squashed feature commit `06d19b81cf` on merge-base `b4fbae93dc`; CI green except Danger (ack labels). **At end:** 17-gap ledger on the PR — 12 fixed and pushed, 5 open question gaps for the operator; the fix layer is the diff explained here.

## What was asked / what was done

**Asked:** reviewer treatment of PR #511 per the pr-review skill — find every gap against spec #505 + tickets #506–#509 (Spec axis) and CODING_RULES (Standards axis), post each as a numbered PR comment, fix what is locally fixable, reply with evidence, leave decisions to the operator.

**Done:** two parallel review sub-agents (Spec / Standards) + my own PR-surface pass (claims-vs-diff, test-count claims, CI) produced 15 gaps; all 15 posted. The 10 fix gaps were each fixed red-first (10 commits), pushed, and replied to with verification. A self-review pass over the fix layer itself then produced gaps 16–17 (one real behaviour cliff my gap-7 fix had introduced), fixed the same way. Along the way the post-push CI failure was root-caused to a poisoned Actions cache and repaired out-of-band. 5 gaps remain as operator questions (labels authorization, spec-wording amendments, retention knob, refactor deferral).

## Walkthrough

Fixed point for every hunk below: `06d19b81cf` (the feature commit as pushed by its author).

### 1. `front/temporal/cost_collector/client.ts` + `client.test.ts` (new) — Gap 1

```diff
-// One workflow id for every on-demand run: Temporal refuses a second start while
-// the first is still running, so "Run now" can never stack collections.
+// One workflow id for every on-demand run, with ALLOW_DUPLICATE reuse
+// (the SDK default, stated for intent): Temporal refuses a start only while
+// an execution with this id is open, so "Run now" can never stack
+// collections — but it can run again once the previous one has finished.
...
-      workflowIdReusePolicy:
-        WorkflowIdReusePolicy.WORKFLOW_ID_REUSE_POLICY_REJECT_DUPLICATE,
+      workflowIdReusePolicy:
+        WorkflowIdReusePolicy.WORKFLOW_ID_REUSE_POLICY_ALLOW_DUPLICATE,
```

**Code:** `launchCostCollectorWorkflow` starts the manual run under the fixed id `cost-collector-workflow`; the reuse policy changes from REJECT_DUPLICATE to ALLOW_DUPLICATE. The new `client.test.ts` (3 tests) mocks `@app/lib/temporal` (kill_requester precedent) and asserts the request shape.
**Logic:** REJECT_DUPLICATE refuses a start whenever *any* prior execution with the id exists — running **or closed** — so after the first manual run finished, every later "Run now" threw `WorkflowExecutionAlreadyStartedError` → 409 "already running" (false) until namespace retention purged the id. ALLOW_DUPLICATE keeps the no-stacking guarantee (start fails while open) and permits restart after close. The daily schedule is unaffected either way (its action sets no workflow id).
**Technical:** request-shape test is the repo's sanctioned seam for SDK clients (sandbox-S3 precedent); red-first confirmed — the policy assertion failed against REJECT_DUPLICATE before the edit. This is the fix a reader most wants to trust: the primary operator control was one-use-per-retention-window.

### 2. `front/lib/api/costs/allocation.ts` (+ test) — Gap 2

```diff
+        } else {
+          // A live service the topology does not declare (drift): its share
+          // is spend no node accounts for. Keep it in unmapped so the
+          // reconciliation — nodes + unmapped = measured — holds and the
+          // drift is visible in dollars, not dropped.
+          unmapped.push({
+            service: fargateLines[0].service,
+            usageType: `Fargate: unmapped service ${serviceName}`,
+            usageQuantity: 0,
+            usageMicroUsd: shareMicroUsd,
+          });
+        }
```

**Code:** in `allocateUsageToNodes`'s Fargate split, a share whose live service maps to no topology node becomes a synthetic `UsageLine` in `unmapped` instead of vanishing.
**Logic:** the module header promises "nodes + unmapped = input"; the dropped-share branch broke exactly that invariant in the drift case (#508's reconciliation AC). The synthetic line names the service so the architecture tab's "spend no node accounts for" list carries the dollars.
**Technical:** `usageQuantity: 0` — the per-service hour split is not derivable honestly; the tab renders only usageType/service/amount, so the zero is invisible. Test adds a drifted `prossima-prod-experimental` service; reconciliation assertion was red pre-fix.

### 3. `infra/aws/ecs_app.tf` — Gap 3

```hcl
+      {
+        # Identifies the account Uday runs in ("Uday account" vs "other
+        # accounts"). AWS serves GetCallerIdentity to any authenticated
+        # principal without an explicit allow — this statement exists so the
+        # policy remains the complete manifest of the collector's calls.
+        Sid      = "StsCallerIdentityReadOnly"
+        Effect   = "Allow"
+        Action   = ["sts:GetCallerIdentity"]
+        Resource = "*"
+      },
```

**Code:** seventh statement on `aws_iam_role_policy.d2_front_task_cost_collector`.
**Logic:** the collector makes five AWS call families; the policy named four. AWS needs no allow for `GetCallerIdentity`, so this is manifest-honesty, not a behaviour change.
**Technical:** read-only, additive, no task-def change → still no D4 gate/roll; apply stays in the operator window per the PR's deploy plan. `terraform fmt -check` clean.

### 4. `front/components/pages/workspace/cost/platform_details.ts` (new) + `platform_details.test.ts` (new) + `CostPlatformsTab.tsx` — Gaps 4, 5, 10, 17

`describeDetails` moved verbatim from the component into a pure co-located module (so it is testable), then gained:

```ts
case "browserless": {
  if (details.shapeRecognized !== false) { return []; }
  const payloadPreview = Object.entries(details)
    .filter(([key]) => key !== "shapeRecognized")
    .slice(0, PAYLOAD_PREVIEW_FIELDS)          // 6
    .map(([key, value]) => `${key}: ${value}`)
    .join(", ");                               // capped at 240 chars + …
  return ["Usage received — response shape not recognized",
          `Payload kept for inspection: ${truncated}`];
}
// Manual platforms owe no facts line:
case "hostinger": ... case "deepseek": return [];
default: { assertNeverAndIgnore(platform.id); return []; }
```

plus `const numOf = (key) => isNumber(details[key]) ? details[key] : null;` replacing ten `typeof x === "number" ? x : null` copies.

**Code:** the tab imports `describeDetails` from the new module; per-case bodies are one template line each through `numOf`.
**Logic:** the adapter stores `shapeRecognized:false` + sanitized payload, but no browserless case existed — the spec's promised "usage received, shape not recognized" report never reached the operator (Gap 4). Exhaustive enumeration + `assertNeverAndIgnore` makes a new platform id a compile error, and the ignore path is itself tested (Gap 5, GEN6/REACT5). `isNumber` from `@app/types/shared/utils/general` replaces an `as number` cast (Gap 17, BACK8/GEN4).
**Technical:** truncation caps keep a hostile/odd payload from flooding the row (bounded test added). The browserless red test failed on the extracted-but-caseless function first — red-first evidence held.

### 5. `front/lib/api/costs/dashboard.ts` — Gap 5

```diff
-      default: {
+      case "api": {
         const snapshot = snapshots.platforms.find(...)
...
+      default:
+        return assertNever(platform.kind);
```

**Code:** the snapshot-reading branch is now an explicit `case "api"`; the default is `assertNever` (server-side variant).
**Logic:** a fourth `CostPlatformKind` previously compiled straight into snapshot behaviour; now it is a type error.
**Technical:** `assertNever` (throws) is correct here per GEN6's split — server-side, internal union, missing case is a bug.

### 6. `front/components/pages/workspace/cost/CostArchitectureMap.tsx` — Gap 5

`anchorOf` gains `case "bottom"` explicitly; default becomes `assertNever(side)`. **Code:** identical geometry, exhaustive switch. **Logic:** `"bottom"` was silently swallowed by default. **Technical:** `NodeSide` is a locally computed union (not API data), so the throwing variant is the rule's own choice; a new side can only appear via a code change that tsgo then gates.

### 7. `front/lib/api/costs/architecture.ts` — Gap 6

```diff
-  const service = ... context.services.find((candidate) =>
-          candidate.serviceName.endsWith(`-${node.ecsService ?? ""}`)) ...
+  const service = ... context.services.find(
+          (candidate) => findNodeForEcsService(candidate.serviceName) === node) ...
```

(both `toNode`'s lookup and `missingServices`)

**Code:** both hand-rolled copies of the suffix-match rule now call the canonical `findNodeForEcsService` and compare by reference equality.
**Logic:** the rule existed in three places (allocation.ts + two here); a convention change would have desynced them. Reference equality additionally gives each service exactly one owning node even where suffixes could overlap (`-workers` vs `-front-workers`).
**Technical:** `findNodeForEcsService` returns elements of the same `TOPOLOGY_NODES` array `toNode` maps over, so `===` is sound; O(services × nodes) unchanged. Verified against the full `ecsService` list in topology.ts — no realistic name changes match (self-review agent checked every entry).

### 8. `front/lib/api/costs/collector.ts` — Gaps 7, 16

```diff
 function readPreviousState(snapshots) {
+  const read = readCostSnapshots(snapshots);
+  if (read.rejectedRowCount > 0) { logger.warn({...}, "..."); }
-  for (const row of snapshots) { /* hand-parsed payload fields */ }
+  return {
+    currentAccountIds: new Set(read.accounts.flatMap((a) =>
+      a.isCurrentAccount ? [a.accountId] : [])),
+    lastSuccessDayByPlatform: new Map(read.platforms.flatMap((p) =>
+      p.lastSuccessDay === null ? [] : [[p.platformId, p.lastSuccessDay]])),
+  };
 }
```

**Code:** the collector's previous-state read is built from the dashboard's zod-validated reader instead of a second hand parser.
**Logic:** one parser for one storage format (Gap 7); the warn log makes skipped rows observable.
**Technical:** **this fix introduced Gap 16** — whole-row rejection is stricter than the old field-mining: an account row without `description` lost its `isCurrentAccount` marker, and a coincident identity-fetch failure would rewrite every account to `false` permanently ("Uday account" attribution destroyed). Caught by the post-fix self-review; closed in the same loop (see next hunk). Replace-style writes keep one row per (kind, key), verified in `cost_resource.ts` before rewiring, so no multi-day semantics changed.

### 9. `front/lib/api/costs/snapshots.ts` (+ test) — Gap 16

```diff
 const AccountSchema = z.object({
+  // Tolerant on purpose: the current-account marker is load-bearing (the
+  // collector keeps it when the identity fetch fails), so a row written
+  // without a description must not be rejected wholesale.
-  description: z.string().nullable(),
+  description: z.string().nullable().default(null),
   isCurrentAccount: z.boolean().optional(),
 });
...
-      description: item.value.description,
+      description: item.value.description ?? null,
```

**Code:** absent description parses as `null`; the reader maps the `ZodType`-erased `undefined` explicitly.
**Logic:** the marker survives schema validation; red-first test seeds a description-less row and asserts `rejectedRowCount: 0` + marker preserved (was rejected before).
**Technical:** zod 3.25's `.default()` fills at runtime but the `ZodType<T>` generic erasure keeps `undefined` in the static type — hence the `?? null` map (pre-commit tsgo caught exactly this).

### 10. `front/lib/api/costs/platforms.ts`, `allocation.ts` — Gap 8

Deleted `getCostPlatform` and `listEcsTopologyNodes` (zero callers repo-wide, re-confirmed immediately before deletion). **Logic:** unused exports on a new module are surface invented before its first consumer. **Technical:** tsgo proves nothing referenced them; trivially recoverable from git.

### 11. `front/components/pages/workspace/cost/CostPlatformsTab.tsx` — Gap 9

```diff
-/** The alert thresholds the backend derives its alerts from. */
-const QUOTA_WARNING_RATIO = 0.75;
-const QUOTA_CRITICAL_RATIO = 0.9;
+import { QUOTA_CRITICAL_RATIO, QUOTA_WARNING_RATIO } from "@app/lib/api/costs/alerts";
```

**Code:** the bar-colour thresholds import from the derivation site instead of re-declaring. **Logic:** bar colour and alert strip can no longer drift apart. **Technical:** alerts.ts is pure (type-only imports), safe for the SPA bundle; alerts.test.ts pins the values.

## Architecture impact

The fix layer touches no public contracts, no DB schema, no API shapes — it is correctness + consolidation inside the feature's own modules, plus one TF statement and one Temporal launch policy. Consumers that shift behaviour:

- **"Run now"** (`POST /cost/collect` → `launchCostCollectorWorkflow`): repeat presses now succeed sequentially instead of 409-ing forever after the first — the operator-visible fix.
- **The dashboard's Architecture tab**: in the presence of live-but-unmapped ECS services, unmapped spend now includes their Fargate shares (previously understated); everything else identical.
- **The Platforms tab**: browserless rows in the unrecognized-shape state now show the explanation + payload preview.
- **Deploy order**: unchanged from the PR's plan — the TF statement rides the same targeted apply; no migration, no task-def change.

```mermaid
flowchart LR
  subgraph run-now["Run now (fixed)"]
    UI[CostDashboardPage<br/>Run now] -->|"POST /cost/collect"| route[collect.ts]
    route --> launch[client.ts<br/>launchCostCollectorWorkflow]
    launch -->|"<b>ALLOW_DUPLICATE</b> + fixed id"| temporal[(Temporal)]
    sched["daily schedule 06:15 UTC<br/>(server-generated ids — unaffected)"] --> temporal
  end
  subgraph collector["daily/manual collection"]
    act[collectCosts activity] --> prev["readPreviousState<br/>→ readCostSnapshots (zod)"]
    prev --> snap[(cost_snapshots)]
    act --> alloc["allocateUsageToNodes<br/>unmapped shares preserved"]
    alloc --> facts[(cost_aws_facts)]
  end
  temporal --> act
```

## Pros and cons

**Pros**
- The two correctness bugs fixed (Gap 1 run-now, Gap 2 reconciliation leak) were both in the PR's flagship operator surfaces; both now have red-first regression tests.
- Gap 16 is the loop working as designed: the self-review caught a cliff *introduced by my own gap-7 fix* before merge — permanent loss of account attribution.
- Consolidations (one match rule, one snapshot parser, one threshold source, exhaustive switches) shrink the surface future drift must desync.
- Every fix is small, separately committed, and anchored to its gap comment — the PR thread is the audit trail.

**Cons**
- `readPreviousState` remains stricter than the original hand parser for *platform* rows (a malformed `details` value still drops `lastSuccessDay`); consequence is a missing "read on" day, not data loss — accepted, now logged.
- The unmapped Fargate synthetic line carries `usageQuantity: 0` — honest (the per-service split isn't derivable) but a future consumer summing quantities would under-count.
- `platform_details.ts` extraction adds a file to keep `describeDetails` testable — the stringly `details` contract itself (Root cause, Gap 10's "full cure") is untouched.
- The TF statement is inert until the operator's apply window — the manifest is honest in code before it is in IAM.

## Risks & follow-ups

- ~~**Gap 11 (open):** Danger red pending ack labels.~~ Resolved mid-run: the operator added `migration-ack`, `documentation-ack`, `sdk-ack`, `raw-sql-ack`; danger green.
- **Gaps 12–15 (open questions):** collect-route return shape vs spec wording; manual amounts month-only vs "selected period"; the collector's unsanctioned retention deletes (62+365d facts, 14d-stale snapshots) — my recommendation recorded on each; DayRange refactor deferred post-merge.
- **CI cache poisoning class:** a concurrency-cancelled run saved a 29 MB partial `node_modules` cache under the merge-ref lockfile key; every later restore skipped install → exit-127 tsgo / missing grit. Fixed by deleting cache id 11250281213 via the Actions API. The class remains: cancelled runs can still poison keys. Candidate hardening (not in this PR): save cache only on success, or key on more than the lockfile hash.
- Two workflows (`front-api`, `connectors` Lint & Build & Test) were not re-runnable after the workflow-file changed on the ref; the final push's fresh runs cover them.

## Verification

- **Focused suites (accumulated fixes):** front cost suites **159/159** (13 files: costs lib, components, navigation, platform details, temporal client) + API route suite **29/29** (auth matrix, idempotency, isolation). After gaps 16–17: snapshots+collector **15/15**, platform_details **5/5**.
- **Typecheck:** `npm run tsgo` — front **0 errors**, front-api **0**, front-spa **0** (run after each structural fix; pre-commit `front-typecheck` + `biome` green on every one of the 12 commits — it caught two real mistakes mid-loop: a missing vitest import and the zod `undefined` erasure).
- **Red-first evidence:** Gap 1 policy assertion, Gap 2 reconciliation, Gap 4 browserless facts, Gap 16 marker survival — each observed failing before its fix, numbers in the fix replies.
- **Terraform:** `terraform fmt -check infra/aws/ecs_app.tf` clean; policy enumerates 7 Sids.
- **Test count math:** PR claimed 180 new tests; counted 151 front + 29 route before this loop; the loop adds **10** (3 client, 1 allocation drift, 5 platform details — truncation included — 1 marker survival).
- **CI:** first post-push batch failed in setup (exit 127) — root-caused to the poisoned cache above, cache deleted, final push re-ran everything: **all checks green on head e26a513b1c** (danger ×2 incl. the four ack labels the operator added mid-run, tsgo ×6, format-check, tests, react-doctor, audit).
- **Not run:** full front/front-api shards locally (label-gated on PRs; the merged-tree backstop runs them on merge), TF plan/apply (operator window).
