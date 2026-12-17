# Change report — Datadog removal: planning (spec + tickets)

| | |
|---|---|
| **Task** | "I want to remove Datadog now and make it as previous only… make a plan using matt-pocock skills, and stop using Datadog from now" |
| **Date** | 2026-11-02 |
| **Branch** | ws-4/gates-on-wsl2 (no repo code touched — planning session) |
| **Range** | Untracked new files only; `git status` unchanged otherwise |
| **Files** | `.scratch/datadog-removal/SPEC.md`, `.scratch/datadog-removal/issues/01…07-*.md` (8 files, 178 lines total) |
| **Tracker** | Spec #386 + tickets #387–#393 created on prossima-ai/Beta-App-ProssimaAI, all labeled `ready-for-agent` |
| **Counts** | +178 / −0 (repo); 8 issues created (tracker) |

## What was asked / what was done

**Asked:** Remove the Datadog integration from the Uday platform entirely, revert to the previous observability state, stop using Datadog from now on — planned via the matt-pocock flow.

**Done:** The full flow's front half in one unbroken context: `ask-matt` → `grill-with-docs`/`grilling` (7-question frontier, all answered) → `to-spec` (published as #386) → `to-tickets` (breakdown approved by the operator, published as #387–#393 with blocking edges). The evidence base is a 54-tool-call Explore-agent inventory of the entire Datadog footprint plus two fact-checks (CW retention = 30d; 4 workflows consume DD GitHub secrets). No code, Terraform, or CI was modified — the next step is `/implement` on the frontier tickets.

## The settled decisions (grilling round 1 — the operator's answers)

1. **Scope: full purge** — infra + app code + CI + `tools/datadog-log-exporter`; not infra-only.
2. **Baseline: uniform revert** — temporal (wave 1, 2026-08-20) goes back to plain awslogs too; every app container on awslogs.
3. **Historical logs: accepted loss** — no pre-closure export, even though the exporter CLI exists.
4. **DBM footprint: dropped** — `datadog` role + schema out of all 7 RDS databases (standing pg_monitor/SECURITY DEFINER surface removed).
5. **Browser leg: in this effort** — SPA/extension/marketing purge included; operator re-uploads the SPA to Hostinger as the tail.
6. **Datadog org: closed after verified cutover** — GH secrets `DD_API_KEY`/`DD_CLIENT_TOKEN` deleted last.
7. **Execution: straight through** — staged applies, explicit operator Go at each, following the cost-wave precedent.

Two invariants encode the whole sequencing: **no registered task definition ever references a destroyed secret** (the #278 boot-block class), and **no log gap during cutover** (rewire+roll first, Datadog merely starves).

## Walkthrough (per artifact)

> **`.scratch/datadog-removal/SPEC.md` (+118) → tracker issue #386**

**Code:** the spec body per the to-spec template — problem, solution, 20 user stories, implementation decisions, testing decisions, out-of-scope, further notes. Published verbatim as the issue body.
**Logic:** the implementation decisions carry the stage order as the core design (rewire → destroy → DB drop → code/CI purge → operator closure), because both invariants live in the ordering, not in any single resource change. Testing decisions pin the seams to the repo's existing tripwires only (resolver harness, deploy-gate harness, secret-contract check, plan-JSON enumeration, tsgo) — no new seams.
**Technical:** explicit out-of-scope fence around OTel→Langfuse (not Datadog), CW alarms (already plain CloudWatch — untouched), retention (stays 30d), and the scratch audit dir. The Further Notes section pre-arms the three plan hazards: the exec-role for_each shrink (a past destroy-scare site — destroy now intended but plan must show nothing else), the imported temporal router group (never destroy via TF; retention ages it out), and the GH-secrets-last ordering.

> **`.scratch/datadog-removal/issues/01-d8-fleet-revert.md` (+22) → #387 (no blockers)**

**Code:** acceptance criteria for the D8 revert: delete the (4b) locals (firelens log config, log-router, agent sidecar, tracer secret) and every per-family reference incl. egress-proxy and the front pair's DD env; drop `datadog` from every exec-role family map; live roll; CW-stream + describe-task-definition evidence.
**Logic:** this is the log-continuity stage — Datadog intake stops by starvation, nothing is destroyed, so the invariant holds by construction.
**Technical:** the family CW groups already exist (they host `firelens/` router streams today), so the revert reuses them — no group create/delete in the plan.

> **`.scratch/datadog-removal/issues/02-temporal-revert.md` (+18) → #388 (no blockers)**

**Code:** wave-1 revert for temporal's own stack: awslogs, sidecars out, DD env out, exec-role policy trimmed, agent-only SG ingress out, populate/contract scripts updated — and the temporal secret deliberately survives.
**Logic:** the secret's destroy is moved to the destroy ticket so the "roll stable first, destroy second" gate applies to temporal exactly as to the fleet.
**Technical:** parallel with #387 by disjoint resources; its `import`-ed router log group is explicitly not destroyed (retention ages it out).

> **`.scratch/datadog-removal/issues/03-destroy-datadog-infra.md` (+16) → #389 (blocked by #387, #388)**

**Code:** the entire destroy set in one ticket: DBM agent stack, `datadog-agent` exec-role key, the three secrets, the ECR repo, remaining SG ingress — plus the agent-image CI machinery (Dockerfile + conf + secret-backend script + its wire-protocol harness, matrix entry, resolver component + harness cases, deploy-gate KNOWN_SERVICES + case, contract/populate entries).
**Logic:** infra destroy and the CI machinery that builds the agent image are one lifecycle — splitting them leaves a window where CI rebuilds an image for a destroyed ECR repo.
**Technical:** plan-JSON enumeration before apply is an acceptance criterion, and the destroy set is enumerated ticket-side so the diff is against intent, not memory.

> **`.scratch/datadog-removal/issues/04-drop-dbm-db-footprint.md` (+10) → #390 (blocked by #389)**

**Code:** idempotent drop script (schema with SECURITY DEFINER helpers, then role), executed live on all 7 databases, post-check listing neither anywhere.
**Logic:** gated on the destroy so nothing reconnects to a dropped role; idempotent because the bootstrap it reverses ran per-database by hand.
**Technical:** the only database mutation in the program — application tables and migrations untouched.

> **`.scratch/datadog-removal/issues/05-server-side-code-ci-purge.md` (+13) → #391 (no blockers)**

**Code:** tracer loader, StatsD utils + call sites, DD config accessors, connectors dd-trace imports, dd-trace/hot-shots deps + root override + SDK browser-field stub out; front/connectors Dockerfile sourcemap stages + `DATADOG_API_KEY` args/guards out; DD env out of aws-build/canary/deploy workflows + build action.
**Logic:** server leg and browser leg are split at the npm-package boundary; `dd_client_token` references are fenced to the browser ticket so the two PRs don't fight over the same workflow lines.
**Technical:** runs parallel to the infra chain — a tracer-less image deploying onto a not-yet-reverted task def is harmless (env present, code ignores), which shortens the critical path.

> **`.scratch/datadog-removal/issues/06-browser-purge-spa-tarball.md` (+12) → #392 (blocked by #391)**

**Code:** browser-logs/RUM init out of SPA/extension/marketing, webpack alias out, marketing CSP trimmed, `NEXT_PUBLIC_DATADOG_*` out of Dockerfile/workflows/action, deploy-spa sourcemap-upload job deleted; flat SPA tarball rebuilt and verified free of Datadog intake references.
**Logic:** "stop using Datadog from now" includes client telemetry — a half-purge with browsers still phoning Datadog is the inconsistency the operator ruled out.
**Technical:** the Hostinger upload remains the operator's tail (the established flat-tarball flow); server-side stages never wait on it.

> **`.scratch/datadog-removal/issues/07-docs-closeout-operator-checklist.md` (+12) → #393 (blocked by #389, #390, #392)**

**Code:** README D8 section replaced, migration-manual DD steps out, work-history + change report written, operator checklist (close org, delete the two GH secrets, Hostinger upload), final repo-wide zero-reference sweep.
**Logic:** GH secrets deleted only here because `DD_CLIENT_TOKEN`'s last workflow reference disappears in #392 — deleting earlier breaks those workflows.
**Technical:** the sweep exception list is named (audit scratch dir, the checklist itself) so "zero references" is a decidable criterion, not a vibe.

## Architecture impact

No runtime architecture changed this session — this report covers the plan that will. The target-state transition the tickets encode:

```mermaid
flowchart TD
  subgraph NOW["Current (D8 + wave1 + DBM)"]
    APP[app containers<br/>awsfirelens] -->|logs| FL[fluent-bit router sidecar]
    FL -->|HTTPS| DD((Datadog))
    AG[datadog-agent sidecars ×4] --> DD
    DBA[datadog-agent ECS service] -->|DBM| RDS[(7 RDS dbs)]
    BR[SPA / extension / marketing] -->|browser-logs/RUM| DD
    CI[CI sourcemap uploads] --> DD
  end
```

```mermaid
flowchart TD
  subgraph AFTER["Target (post #387-#393)"]
    APP2[app containers<br/>awslogs] -->|logs| CW[(CloudWatch family groups,<br/>30d retention)]
    ALARM[CW alarms - unchanged] --> CW
  end
  spec386[Spec #386] --> t387[#387 D8 fleet revert]
  spec386 --> t388[#388 temporal revert]
  spec386 --> t391[#391 server purge]
  t387 --> t389[#389 destroy infra+CI]
  t388 --> t389
  t389 --> t390[#390 drop DBM roles]
  t391 --> t392[#392 browser purge + tarball]
  t389 --> t393[#393 docs + operator closure]
  t390 --> t393
  t392 --> t393
```

Consumers that shift behavior at implementation time: every ECS service's log destination (Datadog → CW), the four agent-sidecar families (sidecars gone), CI image builds (no DD args/uploads), end-user browsers (no telemetry), the 7 databases (monitoring role gone), and the operator (closure checklist).

## Pros and cons

**Pros**
- Stage order makes both invariants structural (rewire-before-destroy encoded as ticket edges #387/#388 → #389), not procedural discipline.
- #391 parallel to the infra chain shortens the critical path — the longest chain is 4 tickets (#387→#389→#390→#393).
- All verification rides existing tripwire seams (resolver harness introspects Dockerfiles — a dangling agent reference fails it by construction).
- Secrets destroy is a single plan (#389) with the destroy set enumerated ticket-side — diffable against intent.
- No replacement observability introduced: CW Logs + the untouched CW alarm net were the pre-Datadog state, so "as previous" is literal.

**Cons**
- Historical logs (2026-09-04 → cutover) exist only in Datadog and are forfeit (operator decision — recorded, but it is a real loss on incident retro).
- #389 bundles TF destroy + CI machinery deletion; larger blast radius per ticket than a purist split (kept together deliberately so CI can't rebuild an image for a destroyed ECR repo).
- APM/RUM/DBM capability is lost, not replaced — log search beyond 30 days and per-request traces disappear with the account.
- #391-onward deploys tracer-less images onto possibly not-yet-reverted task defs; harmless (env ignored) but means a transient mixed fleet during the window.

## Risks & follow-ups

- **Plan hazards pre-flagged for #389**: the exec-role for_each shrink (past destroy-scare site — destroy now intended, plan must show nothing else) and the `import`-ed temporal router group (must never be destroyed via TF; retention ages it out). Both are written into the spec's Further Notes and the tickets.
- **GH secrets deletion before #392 merges** would break workflows still reading `DD_CLIENT_TOKEN` — ordering is edge-encoded (#392 → #393).
- **The operator's three manual tails**: Hostinger SPA re-upload (#392 artifact), Datadog org closure, GH secret deletion (#393 checklist). The platform side is done without them; "stop using Datadog" externally completes only when the org is closed.
- **Untested assumption**: the inventory's "7 databases" for the DBM drop comes from the DBM T3 run record; #390's implementation must enumerate the live DB list itself before dropping.
- Not done in this session: any implementation. The frontier is #387, #388, #391 (all unblocked, all `ready-for-agent`).

## Verification

| Check | Result |
|---|---|
| Explore-agent footprint inventory | Complete — 54 tool uses; TF, secrets, sidecars per family, npm deps, CI, docs, scratch audit, pre-Datadog shape verified via `git show cbcac2bc^` |
| Fact-check: CW retention | 30 days confirmed (`ecs_app.tf:228`, `temporal.tf` — all groups) |
| Fact-check: GH secret consumers | 4 workflows confirmed (build-canary, deploy, build-aws, package-extension via `secrets.DD_*`) |
| `ready-for-agent` label exists | Confirmed via `gh label list` before issue creation |
| Spec published | #386 created, body = SPEC.md, labeled — URL returned |
| Tickets published | #387–#393 created sequentially in dependency order; every `Blocked by` references a real issue number captured at creation (T1=#387 … T7=#393 echoed by the script) |
| Parent untouched | Spec #386 not closed/modified after creation (per to-tickets rule) |
| Code gates (tsgo/biome/tf fmt/harnesses) | **Not run — no repo code changed**; n/a for a planning session |

## Follow-on

Next step per the flow: `/implement` on the frontier — #387 (D8 fleet revert), #388 (temporal revert), #391 (server-side purge), each in a fresh context, blockers-first, live applies on the operator's explicit Go.
