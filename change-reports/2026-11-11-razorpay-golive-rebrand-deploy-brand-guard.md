# Change Report — Razorpay go-live + rebrand-cutover deploy + brand-tripwire restoration

**Date:** 2026-11-10 → 2026-11-11 · **Branch:** `fix/bm25-list-members-rank` (#420), `fix/brand-guard-polarity` (#421), `fix/execution-role-legacy-pull` (#422), plus the `ws-4/pod-uri-github-hardening` merge resolution (#415) — all merged to `main`.
**Fixed point:** `54866626` (main before this session's merges) → `main` after #422.
**Files touched (code):** 12 files, `+113 / −99` across four PRs (detailed below).
**Live-state changes (no diff):** Secrets Manager ×3 writes, two targeted TF applies, four PR merges, one ECS rolling deploy.

---

## What was asked / what was done

**Asked:** Operator had Razorpay credentials; the plan was: stage keys → merge queued PRs (zcode/GitHub hardening) → deploy everything (Razorpay live keys, #415 pod-uri/github hardening, the #330 deep-rebrand code that had never been deployed, dust-link removal). Mid-flight the operator added: *check the failing CI, root-cause it, make the next run succeed, re-run only what failed (cost-efficient)* — and later: a ZCode API key will be provided to seed directly into AWS (not yet received at close).

**Done:** (1) Razorpay LIVE keys staged into the prod front secret and API-verified; (2) three distinct CI failure classes root-caused and fixed (ECR IAM denial — infra-only fix; BM25 rank flip — #420; brand-guard polarity inversion — #421) with main green end-to-end for the first time since #330 merged; (3) the never-executed rebrand cutover was safely half-landed for the front family (secret dual-write + execution-role compat grants + defs `:32/:56/:16` + rolling deploy onto `uday/*` images, zero downtime); (4) post-deploy migrations green; (5) a fleet-wide CannotPull incident class was caught in the plan and defused (#422); (6) a **pushed-credentials exposure** in git history was verified real and surfaced for operator rotation.

---

## Walkthrough

### 1. PR #420 — `front/lib/api/actions/servers/pod_manager/metadata.ts` (+5/−3)

```diff
     name: LIST_MEMBERS_TOOL_NAME,
     description:
-      "List all people in the Pod, including members and editors. " +
-      "Each entry includes user ID, name, email, and role or status " +
-      "within the Pod.",
+      "List all people in the Pod with their role — every member and " +
+      "every editor of the Pod, including pending invitations. Each entry " +
+      "includes user ID, name, email, and role (member or editor) or " +
+      "status within the Pod. Read-only roster: to invite, add, remove, " +
+      "promote or demote a member or editor, use update_members instead.",
```

- **Code:** the `list_members` tool description string is enriched; nothing else in the file changes.
- **Logic:** #415 added `POD_URI_HINT` ("copy the uri verbatim from a **list_pods** or create_pod result") to every `udayPod` parameter. The BM25 corpus (`bm25.ts` → `buildDocs`) indexes *parameter descriptions*, so `update_members` gained the token `list`, flipping the corpus tripwire query `"list all members and editors in this pod"` — `editor` (idf 5.03, tf 6-vs-1) dominated everything else. The new description truthfully concentrates the roster semantics (`member`/`editor`/`list`/read-only/route-to-`update_members`), restoring rank 1. Bisected: green at `54866626`, red at `de586736` — caused by #415's hint, not #420's merge.
- **Technical:** description-only change ⇒ no runtime behavior except tool-selection prompts (this text IS model-visible). 795/795 locally; the corpus tripwire stays strict (no expectation loosened). Risk: description text is now load-bearing for BM25 — future edits to either tool re-run the corpus test (that is the tripwire working).

### 2. PR #421 — brand-guard polarity restoration (3 files, +49/−49)

`branding_guard.ts` (restored from the #412-reviewed `135aa908`, adapted), `branding_guard.test.ts` (same source + path fix), `helper_prompt.ts` (one line).

**Hunk 2a — patterns flipped back (`branding_guard.ts`)**

```diff
-export const UDAY_IDENTIFIER_PATTERN = /\buday\b|uday[-_]/i;
+export const DUST_IDENTIFIER_PATTERN = /\bdust\b|dust[-_]/i;
```

- **Code:** the tripwire's regex family again matches the *upstream* brand `dust` (standalone word or kebab/snake prefix, case-insensitive); prompt-tag and kebab-token patterns (`DUST_PROMPT_TAG_PATTERN`, `DUST_NAME_TOKEN_PATTERN`) likewise.
- **Logic:** #330's global `dust→uday` sed swept this file, **inverting protector and protected**: the guard banned the platform's own brand (flagging the entire `uday-*` agent catalog — 128 violations, red since #330 merged, unseen because every front-suite run since was red/cancelled) while `dust-*` identifiers would have *passed*. The guard's own comment was semantically incoherent post-sed ("a uday identifier makes agents ground answers in the wrong product's documentation").
- **Technical:** the exported names changed `UDAY_*`→`DUST_*` — verified no other importers exist (grep: only the test). The allowlist's structural-tag/flag entries (`<uday_system>`, `uday_agent_*`) are **dropped** in the restoration: post-rename they are the platform's own identifiers and cannot match the dust patterns — keeping them would trip the drift-sync leg. Entries removed: 4 structural tags + 2 flag names; kept: the sanctioned non-affiliation rule (retargeted, below).

**Hunk 2b — the sanctioned rule (`helper_prompt.ts`)**

```diff
-...(such as Uday) - never describe Uday using other products' documentation...
+...(such as Dust) - never describe Uday using other products' documentation...
```

- **Code/Lens:** the help agent's non-affiliation rule again names the actual upstream (Dust) — the sed version had Uday disclaiming itself.
- **Technical:** the allowlist entry's `match` string byte-pins this sentence (drift-sync leg) — the restoration restores both sides together.

**Hunk 2c — test path fix (`branding_guard.test.ts`)**

```diff
-      "lib/api/assistant/global_agents/configurations/dust/dust.ts",
-      "lib/api/assistant/global_agents/configurations/dust/deep-dive.ts",
+      "lib/api/assistant/global_agents/configurations/uday/uday.ts",
+      "lib/api/assistant/global_agents/configurations/uday/deep-dive.ts",
```

- **Code:** the prompt-catalog scan leg points at #330's renamed folder (`ENOENT` otherwise).
- **Logic/Technical:** keeps scanning the real prompt sources; the legs re-enforce "no `dust` identifiers in the model-visible layer" — which is precisely #330's own goal, now actually enforced.

### 3. PR #422 — `infra/aws/ecs_app.tf` (+12/−1)

```diff
           Resource = [for repo in each.value.images : aws_ecr_repository.main[repo].arn]
+          # LEGACY COMPAT (rebrand cutover window): pre-rebrand task defs
+          # still pull dust/* images — keep their ARNs until every service
+          # has rolled onto uday/* (remove with the dust/* repos,
+          # UDAY_REBRAND_CUTOVER.md step 9; mirrors the ecr_repositories
+          # legacy list).
+          Resource = concat(
+            [for repo in each.value.images : aws_ecr_repository.main[repo].arn],
+            [for repo in each.value.images :
+              aws_ecr_repository.main["dust/${basename(repo)}"].arn],
+          )
```

- **Code:** each family's `PullOwnImages` IAM statement now lists **both** the `uday/*` repo ARN and its legacy `dust/*` twin (both exist in `aws_ecr_repository.main`'s for_each over `local.ecr_repositories`, which already carries the legacy list).
- **Logic:** the rebrand TF swapped the image list `dust/*→uday/*` for **all 9 families**, but 7 of 9 services still run pre-rebrand task defs pulling `dust/*`. Applying the rebrand (required for the front deploy) would strip their pull permission → any recycle before a family's own cutover = `CannotPullContainerError` (the #249 incident class, armed fleet-wide). This mirrors at the IAM layer what `ecr_repositories` already does at the repo layer.
- **Technical:** additive-only grant; `ecr:GetAuthorizationToken` unchanged; removal rides cutover step 9 with the `dust/*` repos. Verified in the plan JSON: for all 9 families, `dust/*` ECR ARNs moved from *removed* to *kept*, `uday/*` added.

### 4. #415 merge resolution (merged into `main` as `de586736`) — 8 conflict hunks, one rule

Every hunk (`input_schemas.ts` ×2, `pod_manager/metadata.ts` ×4, `pod_manager/helpers.ts` ×2) resolved as **#330's names + #415's semantics**: pattern `pod://uday/...` scheme with #415's widened `[^/]+` segments; `udayPod`/`UDAY_POD`/`UdayPodConfigurationType`/`@uday-tt/client` renames carrying #415's `POD_URI_HINT`, `.describe(...)` wiring, and `truncate` import. The parser (`pod_configuration_uri.ts`) shares the exported pattern, so widening flowed through. Stale pre-rebrand identifiers in branch-owned tests were swept (`dustPod→udayPod`, `DUST_POD→UDAY_POD`, `pod://dust→pod://uday`, one `@dust-tt/client` import). Gates: tsgo 0, biome clean, focused suites 19/19 after resolution.

---

## Architecture impact

```mermaid
flowchart LR
  subgraph "Secrets Manager — prossima-prod-secret-front (51 keys)"
    RZP["RAZORPAY_* (LIVE values, v4ef8ea26)"]
    DW["DUST_* keys + UDAY_* aliases (dual-write, v ab3ab420)"]
  end
  subgraph "ECS front family (cluster prossima-prod-ecs)"
    API["front-api :32\nuday/front-api@508e8c46"]
    WRK["front-workers :56\nuday/front-workers@479efad4"]
    MIG["front-migrate :16"]
  end
  DW -->|valueFrom| API & WRK & MIG
  RZP -->|valueFrom| API & WRK & MIG
  API -->|"GET /api/razorpay/webhook → {success:true}\nPOST bad-sig → 403"| ALB[api.prossimatech.com]
  ALB -->|payment_link.paid| RZPD[Razorpay live webhook<br/>verified active via API]
```

- **Deploy ordering dependency established:** post-#330 code reads `UDAY_*` env names *exclusively* (0 `DUST_` refs left in `config.ts`); the secret dual-write is now the bridge that lets both def generations resolve. `FRONT_DATABASE_URI` (no prefix) never renamed ⇒ **no DB-rename coupling** for this roll — the `dust_*`→`uday_*` database renames remain a later maintenance-window item (runbook step 3) with the dual-write already in place for it.
- **Consumers shifted:** the front pair now runs post-rebrand code (rebrand, #415 github-refusal/pod-uri self-heal, #420/#421 guard fixes, Razorpay handler with live keys). Other 7 services untouched, still on pre-rebrand defs — protected by #422's grants.
- **CI:** build-aws now pushes `uday/*` only (workflow renamed by #330); the gha_build role covers 10×`uday/*`+10×`dust/*` (targeted TF apply, live-verified).

```mermaid
sequenceDiagram
  participant Op as Operator (dashboard)
  participant RZ as Razorpay
  participant API as front-api :32
  Op->>RZ: pays ₹2,499 pack (hosted link)
  RZ->>API: POST /api/razorpay/webhook (payment_link.paid, HMAC sig)
  API->>API: verify sig vs RAZORPAY_WEBHOOK_SECRET (raw body)
  API->>API: grantCreditPackForPayment → wallet/plan
```

## Pros and cons

**Pros**
- #420: minimal, truthful, model-visible improvement; tripwire stays strict (#248 precedent).
- #421: restores the guard's actual purpose; drops dead allowlist entries; fixes a *live* prompt bug (help agent disclaiming its own product).
- #422: additive-only; defuses a fleet-wide launch-failure class the rebrand TF shipped; plan-verified.
- Zero-downtime cutover of the front family (rolling deploy, dual-write bridging both env generations).

**Cons**
- #421 leaves the platform one `dust`-word away from red in help-prompt prose (that is by design, but the byte-pinned allowlist is brittle to copy edits).
- #422 widens every execution role's pull surface to two repos until step 9 removes it (accepted window).
- The dual-write was staged surgically (not via `populate_d2_secrets.sh`, whose local operator sources are incomplete — 7 required keys missing, dry-run FATAL). The local files remain incomplete: the next populate still fails until backfilled from the live secret. Deliberate: less secret-handling this session; recorded as follow-up.
- `connectors-migrate:2` (an old revision) ran during post-deploy because the gate ran both families; exit 0/idempotent, but the family-scoping note printed by the gate deserves a second look (follow-up).
- Razorpay went LIVE without the TEST-mode drill (operator's explicit choice); the first real purchase is the first end-to-end proof of the grant path.

## Risks & follow-ups

1. **Credentials pushed to GitHub history (CRITICAL, operator leg):** commit `ee01cafe` (root of the rebrand branch, reachable from `main`) carries 4 operator env backups — 127 keys incl. AWS keys, all DSNs with passwords, GitHub App material, WorkOS, Google, Browserless, LiteLLM master. `UDAY_REBRAND_CUTOVER.md` Step 0 says "rotate regardless"; no record of rotation. Rotate AWS keys first (they also drive this box's tooling — pick a window), then providers; audit CloudTrail from Oct 26.
2. **Razorpay:** flip `prepaid_packs_razorpay` per workspace (or globally) — currently default-OFF, so no purchase UI exists yet; first real purchase + dashboard webhook-delivery check closes the loop. The handler's `chargeback.created` case never fires — Razorpay's live event name is `payment.dispute.created` (follow-up ticket).
3. **Remaining rebrand cutover:** core/oauth/connectors/tika/litellm/web-session/egress still pre-rebrand; DB renames (`dust_*`→`uday_*`) need the scale-to-zero window (runbook steps 3-9); read-replica catalogs do NOT follow primary renames — the replica DSN handling needs attention at that step.
4. **SPA:** live Hostinger build is the Nov-2 hide-dust-links one; `UPLOAD-ME-uday-54866626-zai-FLAT.tar.gz` is *stale* vs current main (predates #420/#421/#422-era code — though those are API-side; a fresh build is cheap insurance before upload).
5. **ZCode API key:** not yet received; when provided it goes into the front secret via the same surgical pattern (masked read-back).
6. **tf state:** the front-roll apply also swept ~60 tag-only `Repo: dust→uday` updates (benign); `front-migrate:16` replaced `:15` (which still referenced STRIPE secret keys — now converged to the merged TF shape).

## Verification

- `gh pr checks`: #420 all green; #421 all green; #422 4 passing gates then merged. Main @ `f6687005`: **front suite, front-api, typechecks, build-aws ALL success** (first fully-green main since #330).
- Local gates: BM25 corpus 795/795; brand tripwire 7/7 (was 5 failed/2 passed at `54866626` AND `84f026ec`); tsgo exit 0 ×3; biome clean.
- Secret: version `4ef8ea26` (Razorpay LIVE values, read-back match=True ×3, key count stable 41) → `ab3ab420` (dual-write, 51 keys, 10 aliases, 0 mismatches, razorpay intact).
- Razorpay API: `GET /v1/payment_links` → 200 (live keys valid); `GET /v1/webhooks` → active, URL exact, events `payment_link.paid|cancelled`, `payment.failed|captured`, `refund.processed` all true.
- TF: ECR-policy plan/applied — live policy 10×uday + 10×dust; front-roll plan enumerated (3 defs replace, 2 services taskdef-only, 9 policies additive, ~60 tag-only) before apply.
- Deploy: services stable (api run=1 pend=0 ×2 checks; workers same); running digests `508e8c46…`/`479efad4…` == `uday/*:latest`; `healthz` 200; webhook GET `{"success":true}`; bad-signature POST → 403 with the live log line `[Razorpay Webhook] Signature verification failed`; post-deploy gate: connectors-migrate exit 0, front-migrate `:16` exit 0.
- Not run: TEST-mode drill (skipped by operator decision); E2E real purchase (flag still OFF); GitHub OAuth connect (operator browser leg).

## Continued — 2026-11-13: UDAY Anant (Free) consolidation (PR #435)

Operator directive: the Z.ai surface is exactly ONE model — UDAY Anant (Free) (glm-5p3, the staged platform key) — everywhere, with the legacy GLM models re-grouped to their serving providers.

**Changes (follow-up on top of #434's roll):**
- `glm-5p3-flash` removed from the catalog entirely: types config + export, `STATIC_MODEL_IDS`, token-pricing (global / reasoning-efforts / tiers), the llms provider class + stream endpoint + registries, the model_constructors provider + endpoint + registries + setup, client/config tests, marketing snapshots (models list, provider label, pricing entry). Pre-checked in prod DB: **0** `agent_configurations` reference `glm-5p3-flash`.
- Legacy GLMs re-grouped: bedrock `glm-5` (**71 live agents**), `glm-4-7`, `glm-4-7-flash` and fireworks `glm-5p2`/`glm-5` drop `modelMaker: "zai"` → fall back to `providerId` → picker groups "From Bedrock" / "From Fireworks". Grouping-only; availability, pricing and existing agents untouched.
- Labels `z_ai`/`zai` "Uday Anant" → **"UDAY Anant (Free)"**: provider display name, maker display name, error labels, marketing mirror.
- Chat-composer picker verified to ride the same availability list (`InputBarModelPicker → useModels → isModelEnabled` predicates) — no separate gate.

**Verification:** tsgo 0, biome clean, 18/18 focused (config/client/pricing); main green on `058d54ff` (front, front-api, typechecks, build-aws); force-rolled — running digests `5cde3bda`/`415ed525` == ECR latest (pushed 08:19Z), services stable, healthz 200.

## Continued — 2026-11-13b: picker UX (flat Anant row, no icon) + provider card + stale-SPA diagnosis (PR #436)

Operator verification screenshots exposed two gaps plus a root cause:
1. **Stale SPA bundle on Hostinger** — the app's static front-end predated all Anant work (model *data* is server-driven, hence correct names in the flyout, while *group labels* render from the stale bundle: "From Z.ai"). API rolls never update it — a fresh SPA tarball is the fix.
2. **Fourth label map** — `PRETTIFIED_PROVIDER_NAMES` (Admin → Model Providers card titles) still said "Z.ai".
3. **Picker UX** — Anant rendered as a brand group with hover flyout + Z logo; grilled requirement: it is a MODEL, not a provider.

**Changes (PR #436, merged; main green on 9f9a982c; API rolled, digests f32f5989/24cd3130 == ECR latest):**
- `ModelSelectionSubmenu` (builder): zai maker group renders its single model as a direct radio row — no hover flyout; `ModelRadioItem` drops the maker logo for the zai maker.
- `ModelPickerMoreModels` (chat): same flat-row treatment (desktop + search paths); zai rows icon-free; Bedrock stays the only brand trigger.
- `PRETTIFIED_PROVIDER_NAMES.z_ai` → "UDAY Anant (Free)".
- **Pre-merge verification layer (new):** two render tests (`ModelSelectionSubmenu.test.tsx`, `ModelPickerMoreModels.test.tsx`) pin every requirement in rendered DOM with real model configs — "From Z.ai" absent, no Anant flyout trigger, Anant row `data-has-icon="no"`, Bedrock/Fireworks triggers + logos present (positive controls). The harness immediately caught a real mistake: the branch had been cut from a stale origin/main (rebuilt).

**SPA artifact:** `.scratch/UPLOAD-ME-uday-anant-9f9a982c-FLAT.tar.gz` (94 MB, flat layout, built from main 9f9a982c with CI-identical env mapping). Bundle fingerprinted: `"UDAY Anant (Free)"` ×3, zero "Z.ai". Operator uploads to Hostinger (public_html, flat extract) — the earlier zai-era tarball (54866626) is superseded.

## Continued — 2026-11-13c: Anant tops the Best list + Uday mark (PR #437)

Post-upload feedback: (1) the Model Providers card showed the Z.ai "Z" icon; (2) Anant must LEAD the "Best performing models by providers" list.

- `MODEL_PROVIDER_LOGOS.z_ai` + `getModelMakerLogo("zai")` → `UdayLogo` (no surface renders the upstream Z for Anant; picker rows stay icon-free per the earlier grill).
- `getModelsCategorization` now **sorts** `bestGeneralModels` by the `BEST_PERFORMING_MODELS_ID` array position — previously the array order was ignored (API input order silently won). `glm-5p3` leads the array → Anant is row 1 of the best list, and the zai maker group disappears from Other models (flat-row guard branch stays inert).
- Render test updated: Anant pinned first (compareDocumentPosition vs gpt-5.6-terra), trigger set pinned exactly `[Custom model, From Bedrock, From Fireworks]`, `maker-logo-zai` pinned absent.

**Verification:** 3/3 render tests, 18/18 focused set, tsgo 0, biome ci clean, all PR gates green; merged (main 38d18c7f). SPA rebuilt from 38d18c7f with CI-identical env → **`.scratch/UPLOAD-ME-uday-anant-38d18c7f-FLAT.tar.gz`** (94 MB; bundle main-BuJkqnW9: Anant ×3, Z.ai strings 0). SPA-only change — no API roll needed. **This tarball supersedes the 9f9a982c one.**

**Process change (operator directive):** solo PRs are too CI-cost-heavy (each main merge = one build-aws ~96-min hosted matrix run; each PR front-suite serializes the single self-hosted runner). Going forward: related tweaks batch into one PR; SPA-only changes skip the API roll; build-aws runs once per batch.
