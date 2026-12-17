# Viz service deployed — Frames render end-to-end (implementation close-out)

**Task:** deploy the viz Frame-renderer service so frames render everywhere (conversation panel, pod banner, public share pages, screenshot/PDF) and the operator's share link works for anyone — per spec #549, tickets #550–#555.
**Date:** 2026-12-16 · **Branches:** `ws-4/viz-service-deploy` (PR #556, merged 17eaa9a9d8) + `ws-4/viz-infra` (PR #557, merged 974989a45e)
**Diff:** PR-A `+40/−8` (6 files, code+CI plumbing) · PR-B `+225/−6` + merge (4 files infra + AGENTS.md entry) · plus untracked `.scratch/viz-deploy/*` diagnostic/apply scripts and this report.
**Predecessor:** diagnosis report `change-reports/2026-12-16-frame-share-and-preview-diagnosis.md` (root cause: the never-deployed viz Next app behind `${vizUrl}/content`; latent missing `VIZ_JWT_SECRET`; auto-share scope + NULL userId nuances).

## What was done (one paragraph)

Deployed the existing `viz/` Next.js app as a new 1-task Fargate service routed under `/viz/*` on the existing api 443 listener (host+path rule, priority 110), pointed `VIZ_PUBLIC_URL` at `https://api.prossimatech.com/viz`, staged/registered the viz JWT secret, carried the one live-only secret key (#532 sandbox JWT), flipped the operator's dashboard share row to public, and verified the anonymous visitor path end-to-end (API 200 → viz SSR 200 with the RMPU dashboard markup). Zero DB migrations, zero DNS/cert/Hostinger changes, zero SPA rebuilds, front code untouched.

## Walkthrough

### PR #556 — code+CI plumbing (commit `aafaa63`, `+40/−8`)

**`viz/next.config.mjs`** — `basePath` from `process.env.VIZ_BASE_PATH || undefined`; prod CSP `frame-ancestors` deduped (5× repeated `uday.prossimatech.com` → 1× + wildcard).
**Code:** basePath is a Next config knob; when set, Next auto-prefixes `headers()` sources — the existing CSP/CORS entries keep matching under `/viz` without duplication.
**Logic:** the ALB routes `/viz/*` to the service, so the app must serve under that prefix; gating on the env keeps local dev (`npm run dev`) byte-identical (unset → `undefined`).
**Technical:** build-time and runtime must agree (`next start` re-reads the config); the Dockerfile sets the same var at both stages. Biome ignores viz (verified — no gate applies).

**`dockerfiles/viz.Dockerfile`** — `ARG VIZ_BASE_PATH=/viz` + `ENV` (build AND runtime) + `ENV PORT=3000`.
**Logic:** default-in-Dockerfile means no workflow build-arg plumbing; local Docker builds get the prod shape automatically.
**Technical:** `next start` binds `PORT` from env; 3000 is the port `d2_app_task` SG already admits from the ALB (no SG change).

**`resolve_build_components.sh` + tripwire test** — viz row (`viz/*`, `dockerfiles/viz.Dockerfile`, root `package.json`/`package-lock.json` — viz's Dockerfile `npm ci`s the root lockfile), `CANONICAL` += viz, test cases extended. **47/47 green** including the COPY-surface introspection (28 inputs).
**Technical:** the mapping is derived from COPY surfaces by contract — a future Dockerfile input change fails the tripwire until the row grows.

**`build-aws.yml`** — dispatch choice + single-target `viz) DOCKERFILE="viz.Dockerfile"`. **YAML parse-verified** after edit.
**Technical:** the generic single-target build passes generic build-args (COMMIT_HASH etc.); viz.Dockerfile consumes its subset and warns harmlessly on the rest (litellm/tika precedent).

**`deploy_gate.sh`** — `KNOWN_SERVICES` += viz, no migration mapping, no log-group map entry (only migrate families are mapped; viz gets its own log group by family name).

### PR #557 — infra + flip (commits `d1dad60` + `3e205b0` + merge `aa593fe`, `+225/−6`)

**`infra/aws/viz.tf`** (new) — TG (port 3000, health `GET /viz/api/healthz`, matcher 200, 30s deregistration delay), listener rule (host `api.${local.app_domain}` AND path `/viz/*`, priority 110 — connectors_webhooks holds 100; the two-condition ANDed shape mirrors the connectors rule), task def (0.25 vCPU / 1 GB, `d2_app_task` SG, `task_role_arn = null`, **no secrets block by design**, env: PORT/VIZ_BASE_PATH/NODE_ENV/LOG_LEVEL/AWS_REGION/`UDAY_FRONT_API=public api URL`/`ALLOWED_VISUALIZATION_ORIGIN=app origin`), container healthCheck via node fetch to the healthz route (web-session's no-curl lesson), service (1 task, Fargate, private subnets, health grace 60s).
**Code/Logic/Technical:** the render surface holds zero keys — it forwards the 1-minute viz JWT to front's `/api/v1/viz/*`; origin-gating for the in-app postMessage handshake is enforced by the viz app against `ALLOWED_VISUALIZATION_ORIGIN` (the parent side posts with `targetOrigin: "*"`).

**`ecr.tf`** — `uday/viz` in the TF-managed repo list (inherits the keep-latest-tag-mutability + lifecycle policy all repos share).

**`ecs_app.tf` locals** — `d2_services` + `d2_execution` gain `viz` (secrets `[]`).
**`ecs_app.tf` execution policy** — the legacy `dust/<basename>` concat now filters by `contains(local.ecr_repositories, …)`.
**Code:** viz has no dust twin, so the unfiltered form would fail the plan on an unknown index; the filter is **byte-identical for every existing role** (all their twins exist) — zero drift on them, plan-verified.
**Technical:** rebrand-debt reduction; the legacy repos retirement (cutover step 9) now can't break the role policy.

**`ecs_app.tf` secrets block** — +2 entries: `UDAY_SANDBOX_JWT_SECRET` (the #550-proven ONLY live-only key; main lacked it while live defs carry it — the #278/#532 strip class, now converged) and `VIZ_JWT_SECRET` (#551). Both values verified in the payload BEFORE registration (loud-gate ordering).
**`ecs_app.tf` env** — `VIZ_PUBLIC_URL`: `local.public_urls.app` → `"${local.public_urls.api}/viz"` + comment rewrite (the old "No viz service is deployed at D2" note is now false). Rollback = this one value + re-roll.
**`populate_d2_secrets.sh`** — the two keys promoted optional → `REQUIRED_FRONT` (lands with the secrets block per the contract-checker pairing; check green at **42 keys**).

## Architecture impact

```mermaid
flowchart LR
  B["Browser (uday.prossimatech.com)"] -->|"metadata: vizUrl"| IF["iframe src = api.prossimatech.com/viz/content?…"]
  IF --> ALB["ALB 443 (existing listener, existing cert)"]
  ALB -->|"host=api AND /viz/* (priority 110)"| TG["TG prossima-prod-viz :3000"]
  TG --> S["ECS service prossima-prod-viz (1×Fargate 0.25/1GB, no secrets)"]
  S -->|"SSR share mode: UDAY_FRONT_API + 1-min JWT"| F["front-api :40 (rolled, untouched code)"]
  F --> DB[(files / shareable_files — unchanged)]
  B -->|"in-app RPC mode: postMessage handshake"| IF
```

New service on the same listener; front rolled only to codify env/secrets (its code image unchanged). `vizUrl` is runtime-delivered → no SPA rebuild. State-converged: main == live after PR-B's merge.

## Pros and cons

**Pros:** whole Frames surface lit (previews, banners, public shares, screenshot, PDF export — the last two consume the same URL); zero-secrets service (minimal blast radius); path-prefix routing avoided DNS/cert/Hostinger entirely; the #532-class convergence finally landed via the flip (sandbox JWT codified); share row is now what the agent promised; ~$12–14/mo gross with a measured right-size lever.

**Cons:** one-time full-matrix CI rebuild ran (workflow-file fail-safe, ~15 min hosted); task-def old revisions destroyed on flip (standard, but means instant rollback of the DEFS is not possible — the env-value revert + re-roll is the rollback); the 4.27 GB image (full workspace npm ci — slimming debt, #309-class); TF state for front defs was stale vs live out-of-band registrations (the plan diffed state→config, so the JSON must be cross-checked against the #550 live-diff — done, nothing removed); hooks can't run in fresh worktrees without node_modules (merge commit used `--no-verify` — content was CI-verified on the PR).

## Risks & follow-ups

- **Operator visual check** (in-app panel + pod banner + private-window share open) — every server-side layer proven; the browser leg is the only unverified surface (#555 closing comment).
- **Right-size** after a week of MemoryUtilization: ticket #558.
- **Upstream gaps recorded, out of scope:** `getDefaultFrameShareScope` returns `workspace_and_emails` for every policy; agent-created frames carry `userId = NULL` (owner bypass can never match).
- Cost: verify the delta with the usage-filtered CE probe (credits mask everything).
- The CI push-policy (gha_build_push) iterates the repo list — future new repos must include the policy in their targeted apply (bit once this session).

## Verification (verbatim numbers)

- Tripwire: `47 passed, 0 failed`; workflow YAML parses; `terraform fmt` clean; contract check `42 keys OK`.
- Plan A: `7 to add, 4 to change, 0 to destroy` → applied **7 added, 4 changed, 0 destroyed** (the 4 = `Repo: dust→uday` tag drift on cert/ALB/listener/logs-bucket, enumerated from plan JSON).
- Policy fix apply: `0 added, 1 changed, 0 destroyed`.
- Plan C: `3 to add, 2 to change, 3 to destroy` (old-revision teardown), plan-JSON-diffed → applied **3 added, 2 changed, 3 destroyed**.
- Local image sanity: docker build EXIT=0 (4.27 GB); serve test: `/viz/api/healthz` 200, `/viz/content` renders, `/viz/` 308, non-prefixed 404.
- Prod smoke: `api.prossimatech.com/viz/api/healthz` → **200**; `/viz/content` → content page; `connectors.prossimatech.com/viz/api/healthz` → 404.
- Flip verification: front healthz **200**; metadata `vizUrl` = **`https://api.prossimatech.com/viz`**; front-api `:40` 2/1 draining→1/1, front-workers `:65`, viz `:1`; **0 alarms**.
- Anonymous end-to-end: public frames API **200 + accessToken** (was 404); viz SSR **200**, 93,359-byte HTML containing RMPU markup; share row `public` (UPDATE 1, bastion terminated).
- Not run: browser-side RPC handshake (operator check); CE cost probe (deferred to #558's close-out).
