# Change report — PR #579 review round (3 gaps found, 3 fixed, 0 open)

**Task:** `/pr-review pr#579` — "make sure nothing gets lost in this things - nothing on codeside, nothing on my data side."
**Date:** 2026-12-17 · **Branch:** `ws-4/cost-400-phase3b-egress-azpin` (PR #579) · **Range:** `3473efb732..2a40099baf` (review fixes only; the reviewed PR content itself is `5bf7d868d5..3473efb732`, 4 authoring commits)
**Files touched by this round:** `infra/aws/egress.tf` (+23/−9), `AGENTS.md` (+9), plus tracker artifact issue #580 (not a file). **Total +32 / −9.**

## What was asked / what was done

The operator asked for a full pr-review loop on PR #579 (egress-proxy subnets pinned to the NLB's two AZs + `force_new_deployment` on the four FARGATE_SPOT services) with explicit emphasis that nothing gets lost — neither on the code side nor on the data side. The review ran the two-axis pass (Spec: PR body claims + the change report's declared follow-ups; Standards: repo conventions for infra records and AGENTS.md memory), plus a dedicated loss audit (code-side: mergeability, append-only docs hunks, concurrent-main clobber risk; data-side: live-apply implications of every TF hunk, statelessness of every touched service, the recorded snapshot deletions, durability of open follow-ups).

Result: the PR's engineering content is correct (the pin's AZ math verified against `aws_eip.egress`, `aws_subnet.private`'s per-index AZ ordering, and the NLB node mapping; the root-cause narrative verified honest — NLB health checks are AZ-local, cross-zone governs routing only; the "four FARGATE_SPOT services" census verified exact; the audit claim "egress was the only case" verified against both LBs and all target groups). Three gaps were found and all three are closed in this round.

## Walkthrough

### `infra/aws/egress.tf` — hunk 1 (the shared AZ-count local, gap 1)

```diff
   egress_hostname = "sandbox-egress.${local.app_domain}"
+
+  # THE one number for the egress AZ spread: ...
+  egress_az_count = 2
 }
```

**Code:** a new scalar local in egress.tf's existing `locals` block. It is consumed by `aws_eip.egress` `count` (hunk 2) and the egress-proxy service `subnets` expression (hunk 3). Terraform resolves it at config load; it appears in no state path of its own.
**Logic:** the NLB block's long-standing comment promised that restoring the 3-AZ spread at the post-soak review is "one number here" (the EIP count) — but the review-found pin (`[aws_subnet.private[0].id, aws_subnet.private[1].id]`, literal pair from the PR) silently broke that promise: bumping the EIP count to 3 would add an AZ-c NLB node while tasks would still never place in AZ-c (today's never-healthy bug resurrected by config, with green plan output), and dropping it to 1 would leave AZ-b tasks permanently unhealthy. The local makes the promise literal: one number moves EIPs, NLB nodes and the service pin together.
**Technical:** value-neutral today (2 == 2 — expression-only change, no instance churn, no live apply needed; the PR's live state was already applied and this lands the config-of-record). If the local is ever set above `var.az_count`, `slice()` fails loud at plan time. `subnet_mapping`'s `for_each` over `aws_eip.egress` keys ("0","1") is index-stable, so the NLB node → `public[count.index]` mapping is untouched.

### `infra/aws/egress.tf` — hunk 2 (EIP count driven by the local)

```diff
 resource "aws_eip" "egress" {
-  count  = 2
+  count  = local.egress_az_count
```

plus its comment rewritten to name the local (the "one number here plus the allowlist/DNS pin" sentence now points at `local.egress_az_count` and states that EIPs, NLB nodes and the service pin move together).
**Code:** the resource's `count` meta-argument now reads the local. **Logic:** removes the hand-sync burden the reviewed pin had introduced (its comment said "Keep this in sync if aws_eip.egress count changes"). **Technical:** Terraform compares count *values* (2 == 2) — no EIP instance is created/destroyed; the allowlist/DNS contract (EIP addresses) is unaffected since addresses don't move on a count-expression change with equal value.

### `infra/aws/egress.tf` — hunk 3 (the service pin becomes a slice)

```diff
-    # lucky. Keep this in sync if aws_eip.egress count changes.
-    subnets          = [aws_subnet.private[0].id, aws_subnet.private[1].id]
+    # lucky. Count comes from local.egress_az_count: the EIP/NLB node
+    # spread and this pin move together, so the service ALWAYS sits in
+    # AZs that have an NLB node.
+    subnets          = slice(aws_subnet.private[*].id, 0, local.egress_az_count)
```

**Code:** `slice()` over the splat of the count-based `aws_subnet.private` resource (splat preserves index order, and `vpc.tf` binds `availability_zone = local.az_names[count.index]`, so index order == AZ order). Resolves to exactly `[private[0].id, private[1].id]` today — byte-identical resolved value to the reviewed literal.
**Logic:** the service's subnets now derive from the same number that sizes the NLB's AZ spread — the PR body's invariant ("pin to the LB's AZs") is enforced by construction instead of by comment.
**Technical:** resolved-value-neutral (no service update on apply); plan-time loud failure if the local exceeds `az_count`; no new dependencies (the local and subnets are already in-file).

### `AGENTS.md` — gotcha (5) appended (gap 3)

```diff
 (4) ECS split deployments (ROLL_FORWARD + ACTIVE) mean a failing new def
 does NOT take the service down — ...
+(5) Member-account snapshot cleanup (operator word, same day): 9
+`cost400-pre-terminate` EBS snapshots ... + 2 RDS finals deleted (−$11/mo
+→ projected gross ~$385/mo); **KEPT `po-management-final-20261217`** (the
+po-management rollback, ~$1.9/mo until the operator drops it). API catch
+worth keeping: automated `rds:database-1-*` dailies are RETENTION-MANAGED
+— they SURVIVED their instance's deletion and `delete-db-snapshot` CANNOT
+remove them; they self-expire on the 7-day clock (~one/day, gone by
+~Dec 24, ~$0.50/day until then — expect a ~$4 CE gap vs projections that
+week).
```

**Code:** a text append to the phase-3b work-history entry, continuing the entry's numbered wave-apply gotcha list.
**Logic:** the PR's change report recorded a real data-side action (snapshot deletions) and one durable AWS API fact, but only in the archive doc; AGENTS.md is the cross-session memory layer, and the entry stopped one record short of the repo's own convention (every cost-wave entry carries its durable gotchas). The kept-snapshot decision is the single record that must survive — it is the only rollback for the deleted po-management project.
**Technical:** none (documentation). The ~$4 CE-gap note prevents a future session from misreading the Dec-24 delta as an anomaly.

### Tracker artifact — issue #580 (gap 2, not a file)

One consolidated issue owning the five open rows this PR created as prose: the 24 h spot/arm/CE watch, the member-account EIP ENI release verification, the `po-management-final-20261217` drop decision (operator call), the 8 automated RDS dailies' Dec-24 self-expiry, and the partial-span-LB subnet-pin audit invariant (verified true today: app ALB spans `public[*]` = 3 AZs; connectors rides the ALB :443 listener; egress is the only partial-span case). Each row closes with evidence in a comment on #580.

## Architecture impact

```mermaid
flowchart LR
  subgraph "one number: local.egress_az_count = 2"
    L[local.egress_az_count] -->|count| EIP[aws_eip.egress ×2]
    EIP -->|subnet_mapping for_each| NLB[aws_lb.egress_nlb nodes public 0..n-1]
    L -->|slice private\[\*, 0, n\]| SVC[aws_ecs_service.egress_proxy subnets]
    NLB -->|health checks AZ-local| SVC
  end
```

Before this round the service pin was a literal pair whose only link to the NLB's AZ spread was a comment instruction; after, all three legs derive from one local, so the "service AZs ⊆ NLB AZs" invariant holds by construction at any future spread (2, 3, or 1). Layers touched: infra config-of-record only — no task defs, no env/secret surface, no app code, no data stores. The AGENTS.md entry extends the memory layer; issue #580 extends the program tracker (#265 → #312 → #572 → #579 → #580).

## Pros and cons

**Pros:** the sync trap closes in both directions (grow and shrink) with loud plan-time failure; the PR body's declared invariant becomes structural; the record layer (AGENTS.md) and the tracker (#580) now carry everything the change report knew; resolved values are byte-identical to the reviewed pin — zero live-apply risk carried by this round.

**Cons:** `slice(..., 0, n)` is marginally less readable than the literal pair (mitigated by the four-line comment naming the invariant); the quota-math comment now lives in the locals block rather than beside the EIP resource (cross-reference added in both places); one extra indirection (the local) between reading the service block and knowing its AZs (mitigated by the in-place comment).

## Risks & follow-ups

- The `egress_az_count` local is still human-controlled: nothing stops someone from adding a 4th private subnet or moving the NLB subnets off `public[count.index]` — the invariant holds only while the subnet resources keep their index↔AZ ordering (that ordering is itself load-bearing for `public`/`private` everywhere in this fleet, so it is already a fleet-wide assumption, not a new one).
- All follow-ups now tracked on #580 (watch cadence, ENI release, the ~$1.9/mo rollback drop decision, the Dec-24 RDS-daily expiry, the audit invariant for future LBs).
- Known non-issue investigated and dropped: the authoring worktree's `infra/aws/.terraform/terraform.tfstate` (1.5 KB) — read-only inspection showed 0 resources, no serial/lineage: an `init` artifact beside the real S3 backend, no divergence hazard.

## Verification

- `terraform fmt -check -diff .` (worktree `infra/aws`) → exit 0, no diff output.
- `terraform validate` → `Success! The configuration is valid.` (provider cache reused from the authoring session's `.terraform`; no state read or written).
- CI on the new head `2a40099baf`: `gh pr checks 579` → audit PASS, react-doctor PASS, danger-connectors PASS, danger-front PASS, format-check PASS (the skipped jobs are the no-React/no-deploy gates).
- Mergeability re-checked at review start: `MERGEABLE` / `CLEAN`, branch exactly on the then-main tip; both docs hunks in the reviewed PR verified append-only (0 deletions), so no concurrent-main content is clobbered.
- Self-review pass over `3473efb732..2a40099baf`: no new findings.
- Not run (deliberately): a live `terraform plan` — the change is expression-only/value-neutral, and a plan would require assuming the deploy role for a no-op confirmation; `validate` + resolved-value equivalence is the honest evidence for a config-of-record landing.
