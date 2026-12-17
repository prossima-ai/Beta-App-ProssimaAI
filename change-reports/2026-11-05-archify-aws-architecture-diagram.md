# Change report — AWS architecture diagram (archify)

| | |
|---|---|
| **Task** | "Using $archify, show me the whole AWS architecture then I will start counter questioning at each stage" |
| **Date** | 2026-11-05 |
| **Branch** | `ws-4/sbx-sts-chaining-fix` (artifacts are untracked; no repo code touched) |
| **Range** | Uncommitted, artifact-only. Fixed point: `39d1acef0e3de060718b9f93e4ba3e2d7b7da6ab` (HEAD, clean for all files below) |
| **Files** | `.archify/architecture-aws-prod-20261105-181957/` — 6 new files (`candidate.json`, `aws-prod.html`, 4 generated receipts) |
| **Counts** | +1 authored spec (~700 lines JSON), +1 delivered HTML, +4 generated receipts |

## What was asked / what was done

**Asked:** a whole-AWS-architecture view of the Prossima production deployment, as the map for an operator optimisation review (counter-questioning to follow stage by stage).

**Done:** traced the live Terraform under `infra/aws/` (vpc, alb, ecs_app, temporal, rds, elasticache, opensearch, qdrant, egress, s3, ecr, cloudfront, alarms, budget, kms, cloudtrail/account) plus the `terraform.tfvars` overrides (single-AZ RDS ×2, NAT 3→1, single-node Redis, read-replica OFF), authored an archify Architecture candidate of **31 components / 20 connections / 2 boundaries / 3 cards**, every node carrying `sources` (file + line ranges) pinned to HEAD, and ran the finalize gates until validate + deliver + strict check passed at `showcase` quality.

## Walkthrough

**`.archify/architecture-aws-prod-20261105-181957/candidate.json`** — the authored diagram spec (the only hand-written file).

- **Code:** archify Architecture JSON v1 — `meta.repository` pinned to `prossima-ai/Beta-App-ProssimaAI@39d1acef`; components with `pos/size/sublabel/sources`; boundaries `region` (ap-southeast-2, acct 372303522230) ⊃ `security-group` (VPC 10.42.0.0/16, 3 AZ); connections with label/variant/via; three cards (landed cost levers, open levers, runtime & deploy contracts).
- **Logic:** the map answers *optimisation* questions, so every node's sublabel carries its cost-relevant sizing (vCPU/GB per ECS service, node class per store, lifecycle/scan per bucket repo). Secondary traffic (front-api's Cloud Map fan to oauth/connectors/tika/web-session/litellm, RDS's 5 writer families, redis-main's 4 consumers, core+front → OpenSearch, CloudFront→uploads OAC) is deliberately carried by sublabels + the cyan card instead of edges, because front-api's drawn fan geometrically cannot cross the band structure without through-node/crossing defects (proven across 5 repair rounds). The LLM path keeps one edge (front-api→litellm is carded; litellm→Bedrock became a sublabel after Bedrock-as-node forced a route through three data-row boxes).
- **Technical:** evidence lines verified against committed bytes at HEAD (`repository-evidence/line-out-of-range` caught 3 overlong ranges on round 1 — fixed to file lengths). Two facts that shaped edges: `TEXT_EXTRACTION_URL` → tika is set on BOTH the connectors family (ecs_app.tf:1182) and front family (ecs_app.tf:1882) — connectors→tika edge drawn; `LITELLM_BASE_URL`/`WEB_SESSION_BASE_URL`/`EGRESS_PROXY_INTERNAL_URL` on front (ecs_app.tf:1942-1998). No TIKA-named env exists — tika's caller is via `TEXT_EXTRACTION_URL` only.

**`aws-prod.html`** — the delivered artifact (renderer output from the candidate; not hand-reviewed line-by-line — generated).

**Receipts** (`aws-prod.finalize.json`, `-summary.json`, `.delivery.json`, `.browser-check.json`) — generated evidence; the finalize receipts record the 5 validate rounds and the browser-gate attempt.

## Architecture impact

None on the codebase — no tracked file changed. The diagram's own structure:

```mermaid
flowchart LR
  users[Users] --> spa[SPA — Hostinger]
  spa --> alb[ALB api] --> fa[front-api] --> core[core]
  alb --> conn[connectors ×2]
  fa --> rds[(RDS app)] & litellm[LiteLLM → Bedrock]
  fw[front-workers] --> temporal[Temporal] --> rdst[(RDS temporal)]
  core --> rds & redis[(Redis main)] & qdrant[(Qdrant ×2)]
  conn --> nat[NAT ×1] & tika[tika]
  e2b[E2B] --> nlb[Egress NLB] --> proxy[egress-proxy] --> nat
  gh[GitHub Actions] -.OIDC.-> ecr[(ECR ×11)]
```

## Pros and cons

**Pros**
- Every asserted component/edge has a pinned source range at HEAD — counter-questions can be settled against `infra/aws/*` lines, not memory.
- Cost-relevant sizing on every node; the three cards pre-stage the optimisation conversation (landed levers, open levers, contracts).
- front-api's fan moved to the card only after 5 measured rounds proved the drawn fan cannot fit — the simplification is documented, not lazy.

**Cons**
- 8 nodes are intentionally edge-less (litellm, web-session, datadog-agent, opensearch, redis-cache, s3-app, secrets, observability) — their relationships live in sublabels/cards, so the map under-represents runtime traffic to them.
- Bedrock is a sublabel on litellm, not a node — the model-inference dependency is invisible as topology.
- Diagram is a snapshot of HEAD; out-of-band live state (e.g. front defs :30/:54 registered out-of-band) is not reflected.

## Risks & follow-ups

- **Browser gate never ran** (see Verification) — perceptual quality rests on one manual screenshot inspection, not the tool's browser-check.
- Manual-screenshot review noted minor top-right edge congestion (webhooks descent near NAT column) — cosmetic, below the validator's defect thresholds.
- If TF moves (razorpay trio apply, E-series rolls), node lines drift — regenerate rather than hand-edit.

## Verification

- `finalize … --quality showcase --json` ×6 rounds. Final: `validate: pass, deliver: pass, check: pass, browser-check: skipped → fail (viewer/chrome-unavailable)`. Intermediate rounds failed honestly: 3 line-out-of-range (round 1); edge-through-node / corridor / boundary / side-direction defects (rounds 2-4); desktop-readability scale (round 5, fixed by compacting pitch 240→228); Edge-as-Chrome attempt failed (`browser-check-runtime`).
- Manual fallback: rendered via Windows Edge headless (`--screenshot`), inspected the capture — boxes/labels/boundaries render clean, no clipping; noted minor top-right congestion. **Not** the tool's browser gate.
- Worktree dirty at HEAD with unrelated files (`front/lib/api/sandbox/s3/token.ts`, `token.test.ts`) — not cited as diagram evidence; all `sources` verified against committed bytes.
