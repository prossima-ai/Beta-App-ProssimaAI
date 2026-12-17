# Change report — BYOK plan-flag revert (the "Configure Bedrock API key" banner)

**Task (user's words):** "Why i need to do this, bedrock was available for every workspace... Fetch me the api key" — the workspace showed *Your workspace is not operational / No provider credentials configured* and a *Configure Bedrock API key* sheet.
**Date:** 2026-12-03 · **Branch:** `ws-4/uday-docs-site` (ops task; no repo files changed)
**Changed:** prod DB `plans` rows (2), prod Redis cache keys (flushed) · scratch scripts only: `.scratch/byok-banner/{launch_bastion,db_check,db_check2,flip_isbyok}.py` (new, untracked)
**Diff:** no tracked-file diff; prod-state change documented below.

## What was asked / what was done

The user saw a BYOK bring-your-own-key surface (operational-warning banner, per-provider API-key sheets) and asked why, given Bedrock had always been platform-served, and asked for the API key. Investigation (read-only DB reads through an SSM bastion) found the prod plan rows `FREE_UPGRADED_PLAN` and `PRO_PLAN_120` flipped to `isByok = true` — the #400 mechanism executed even though #400 was closed as superseded-without-flip. Every active workspace (9) sits on one of those two codes, so all of them had silently switched into BYOK mode. The operator chose to revert the flip so every account keeps unblocked access to the platform-served models.

Revert executed as: guarded `UPDATE plans SET "isByok" = false WHERE code IN (...) AND "isByok" = true RETURNING` (2 rows), followed by a flush of every `cacheWithRedis-*subscription:active:workspaceId:*` key in the CACHE Redis — required because the subscription blob (which embeds the plan, including `isByok`) is cached **without TTL** (`cacheWithRedis` call passes no `ttlMs`; eviction is allkeys-LFU only), so hot workspaces would otherwise serve the stale flag indefinitely.

## Why the surface appeared (code-pinned)

- `Authenticator.fetchByokProvidersHealth` (front/lib/auth.ts:328) returns non-null `providersHealth` only when `subscription.getPlan().isByok`; non-null + empty map → the `UnhealthyCredentialsBanner` renders "No provider credentials configured" (front/components/navigation/AppStatusBanner.tsx:112).
- With `plan.isByok`, the Model Providers page renders `ProvidersConfigurationList` (key sheets) instead of the provider toggles (front/components/pages/workspace/model_providers/ModelProvidersPageContent.tsx:67).
- The "Configure Bedrock API key" sheet was dead UI: `bedrock` is not in `BYOK_MODEL_PROVIDER_IDS` = `[anthropic, openai, google_ai_studio, deepseek, z_ai]` (front/types/assistant/models/providers.ts:33), and the save route validates the provider against that enum (front-api/routes/w/[wId]/provider_credentials/[providerId]/index.ts:19) — any Bedrock key would 422. The card appears because `ProvidersConfigurationList` casts the full provider map (all model-bearing providers incl. bedrock/mistral/fireworks/xai) to `ByokModelProviderIdType`.
- The banner is stale relative to the overlay semantics (commit `ffea285c7c`, PR #404): platform-managed providers (`bedrock` via `UDAY_MANAGED_LITELLM_API_KEY`, `z_ai` via `UDAY_MANAGED_ZAI_API_KEY`, `deepseek` via the same LiteLLM key — `getUdayManagedProviderIds`, front/lib/api/provider_credentials.ts:29) stay whitelisted and serving on BYOK plans with zero stored keys. Chat was never broken; the banner only counts stored keys.
- Real degradation that did exist under the flipped flag: `hasHealthyProviders` on an empty map gates agent create/edit UI; and the embedding path asserts `OPENAI_EMBEDDING_API_KEY || OPENAI_API_KEY` (front/lib/api/provider_credentials.ts:203) with neither a stored key nor a staged platform OpenAI key — search/upsert would throw "[BYOK] This action requires OPENAI_EMBEDDING_API_KEY".

```mermaid
flowchart LR
  subgraph before["before revert"]
    P1[plans rows isByok=t] --> S[subscription blob<br/>cached in Redis, no TTL]
    S --> A[auth context: providersHealth non-null]
    A --> B[banner: workspace not operational]
    A --> C[Model Providers = key sheets<br/>Bedrock sheet dead UI]
    A --> D[agent create/edit gated]
  end
  subgraph after["after revert"]
    P2[plans rows isByok=f] --> S2[fresh subscription blob]
    S2 --> A2[providersHealth null]
    A2 --> E[no banner]
    A2 --> F[toggle UI back]
    A2 --> G[agent UI unblocked]
  end
  B -.operator decision.-> P2
```

## Walkthrough (scratch scripts — the only files created)

**`.scratch/byok-banner/db_check.py` / `db_check2.py` (new, read-only)** — the deepcheck-330 tunnel pattern (assume `ProssimaWorkspacesAdminRole`, port-forward bastion→RDS, local `psql`). Produced the diagnosis: plans map, per-workspace subscriptions, `provider_credentials` count (zero rows anywhere), and the full list of workspaces on BYOK-flagged plans.

**`.scratch/byok-banner/flip_isbyok.py` (new, the mutation)**

```diff
-  (nothing — prod rows were isByok=t)
+  UPDATE plans SET "isByok" = false
+  WHERE code IN ('FREE_UPGRADED_PLAN', 'PRO_PLAN_120') AND "isByok" = true
+  RETURNING code, "isByok";
```

- **Code:** single-column guarded UPDATE through the port-forward tunnel; the `AND "isByok" = true` predicate makes the statement idempotent (re-run flips 0 rows) and self-limiting to exactly the two drifted codes.
- **Logic:** restores the code-defined plan state (`pro_plans.ts`/`free_plans.ts` say `isByok: false` for these codes — future `upsertProPlans` runs converge to the same value, so the flip is self-healing, not drift-prone).
- **Technical:** bypasses the app's `invalidateCacheAfterCommit` path (raw SQL), which is why the paired Redis flush exists; `TimeoutSeconds=120` on the SSM command; process-group kill on the tunnel (`os.killpg`) because terminating the `aws ssm start-session` CLI alone orphans `session-manager-plugin`, which black-holes the local port (this actually broke the first two attempts — leaked orphan from the earlier bastion held 15432).
- Redis flush leg: pure-stdlib RESP client (fresh AL2023 bastion has no pip), TLS (`rediss://`) + `AUTH default <token>` from `REDIS_CACHE_URI` in `prossima-prod-secret-front`, `SCAN MATCH cacheWithRedis-*subscription:active:workspaceId:*` → `DEL` → re-`SCAN`. Config + script passed to the bastion as one base64 blob (this awscli build's `ssm send-command` CLI parser is broken — "badly formed help string" even for a minimal invocation — so the op drives the SSM API via botocore, and the vendored botocore returns `StandardOutputContent`/`StandardErrorContent`, not `Output`).

## Verification (actual outputs)

1. **Before:** `FREE_UPGRADED_PLAN|t`, `PRO_PLAN_120|t` (all other non-BYOK codes `f`).
2. **UPDATE … RETURNING:** `FREE_UPGRADED_PLAN|f` + `PRO_PLAN_120|f`, `UPDATE 2` — exactly the two drifted rows, nothing else.
3. **After:** full plans map shows only the code-defined BYOK plans (`FREE_BYOK`, `FREE_BYOK_TRANSITIONING`) at `t`.
4. **Redis flush:** first run `Status: Success` (output key unseen); re-run `AUTH: OK / MATCHED 0 / AFTER 0` — zero subscription cache keys remain (first run flushed them; re-run proves emptiness).
5. **Cleanup:** bastion `i-084d75d203e9742b8` terminated (waiter waited), no orphaned `session-manager-plugin`; earlier orphaned plugins for *this task's* bastions killed by exact PID (concurrent sessions' tunnels on 15433/24411 untouched).
6. **Not run:** browser-level confirmation. The banner/toggles re-render on the next auth-context fetch — reload the page; no deploy is needed (data-only change).

## Expected behavior after reload

- Banner gone (`providersHealth` → null), Model Providers page back to the provider toggle list (no Configure sheets).
- Agent create/edit UI unblocked (`hasHealthyProviders(null)` → true).
- All models keep serving exactly as before (platform floor was already serving them): Bedrock (Nova/GLM family via LiteLLM), UDAY Anant (Free) (z_ai), DeepSeek.
- The embeddings/upsert path: out of the crashed BYOK assert branch. (Its non-BYOK branch has no assert; whether embedding-dependent features had a serving OpenAI key staged is a separate pre-existing question, unchanged by this revert.)

## Risks & follow-ups

- **Who flipped the rows is unknown.** #400's close-out says the flip "became moot", yet the rows were `t` — either leftover drill state or a deliberate unrecorded change. If someone intended the BYOK rollout, this revert supersedes it again; the finish-the-surface work is: stage `UDAY_MANAGED_OPENAI_API_KEY` (embeddings floor), teach `UnhealthyCredentialsBanner` + `hasHealthyProviders` + `ProvidersConfigurationList` the platform floor, and drop non-BYOK providers from the BYOK card list (the dead Bedrock/Mistral/Fireworks/xAI sheets).
- The banner's "not operational" wording remains wrong whenever the platform floor serves every model — a pre-existing UI debt, now invisible again (null `providersHealth`), resurfacing only if BYOK is ever re-enabled.
- No incident of data loss was possible: the flip touched one boolean column on two plan rows; no credentials, conversations, or subscriptions were modified.

## Continued — 2026-12-03: per-workspace verification (the "what about my account" follow-up)

Operator asked whether accounts like `theycallmeavanish28` were still BYOK after the revert. Fresh read-only pass (`.scratch/byok-banner/verify_isbyok.py`, bastion `i-0104f0119b34f2ea6`, terminated after):

- Both `theycallmeavanish28` workspaces (id 3 `83Y0v2BA7q`, id 11 `4FO0I0L0Rg` — created today) resolve `FREE_UPGRADED_PLAN | isByok=f | active`.
- **Zero** workspaces resolve `isByok=true` on any active subscription.
- Only `FREE_BYOK` / `FREE_BYOK_TRANSITIONING` remain `isByok=true` as plan definitions, and **no subscription exists on either code** — inert rows.

Conclusion: no account remains in BYOK mode server-side. If a browser still shows the banner/key sheets, it's the client's cached auth context (SWR) — hard refresh or sign out/in; no deploy involved.
