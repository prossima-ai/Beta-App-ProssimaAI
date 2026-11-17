# Uday agent-tools full audit + Computer-fix deploy (PR #411)

**Task:** "The tools are not working fine. Check all the tools and make sure every
of them is working fine as per their intended purpose." (operator, 2026-11-04;
scope clarified: **Uday's agent tools** — never "Dust App".)
**Date:** 2026-11-04 → 2026-11-05 · **Runner:** ZCode session on `ws-4/gates-on-wsl2`
**Repo changes:** merged PR #411 (`0bcd0711`, brings `51a951ab`) onto main@`c12aff62`
— 4 files, **+156 / −28** (authored by the concurrent sandbox-fix session; reviewed,
green-checked, merged, built, and deployed by this session).
**Live-ops changes (no repo diff):** 1 GitHub Actions cache entry deleted, ECS front
pair rolled, 1 SSM bastion launched + terminated. Scratch: `/tmp/tools-audit/` (no secrets at rest).

---

## What was asked / what was done

**Asked:** verify every Uday agent tool works as intended, fix what doesn't.

**Found (live-evidenced, not guessed):** the tool layer was ~95% healthy — the two
real faults were (1) **the Computer's `sandbox__bash` executed 0-for-9** with
`SERVICE_ACCOUNT is required but not set` (the sandbox staged the **GCS** mount
adapter on an **S3** deployment), and (2) **`files__list` 0-for-2** with
`scope: expected object, received string` (deepseek-chat emits JSON-string args).
Both were already root-caused and fixed on branch `ws-4/sandbox-s3-mount-adapter`
by a concurrent session — but the PR was **blocked by a broken CI cache** (every
PR's DangerJS dying in `Setup Node Dependencies` with `tsgo: not found` after a
poisoned 30 MB `workspaces-node-modules` cache entry replaced a real install).

**Done:** full live audit of every tool family (deployment state, DB action
outcomes, per-provider probes) → CI cache poison root-caused + evicted → PR #411
re-verified green and merged → build-aws `0bcd071` images → `deploy_gate.sh deploy
front-api front-workers` (gate 3/3 → roll → stable → post-deploy) → post-verify
(digests == ECR latest, healthz 200, 0 alarms) → morning live traffic confirms the
Gmail/memory/files chains succeeding post-roll.

## Tool-by-tool verdict (the audit of record)

| Tool family | Evidence | Verdict |
|---|---|---|
| websearch | Firecrawl `/v1/search` 200 (live key probe); 14/14 `web_search_browse__websearch` succeeded in 3 d | ✅ |
| web browse | sidecar `/status` → `browserless.ok=true`; 6-8 `webbrowser` calls succeeded | ✅ |
| Computer (skill enable) | `skill_management__enable_skill` succeeded live (the #385 fix, deployed 19:25Z Nov 4) | ✅ |
| Computer (`sandbox__bash`) | 0/9 succeeded — `SERVICE_ACCOUNT is required but not set` | ❌ → **fixed by this deploy** (not yet re-exercised by an agent run at report time) |
| files (`create`/`cat`) | succeeded live pre- and post-deploy | ✅ |
| files (`list`) | 0/2 — `scope` JSON-string args | ❌ → **fixed by this deploy** (same) |
| toolsets | `toolsets__list` 2/2 + `toolsets__enable` 1/1 succeeded live (the DUST_PROD_API fix works) | ✅ |
| GitHub toolset | enabled + exercised live: `search_advanced` 6/6, `list_issues`/`list_pull_requests` OK; 1 `get_issue` error = nonexistent issue #1 (model args) | ✅ |
| Gmail | connection `con_W10jrC6izk…` → oauth token → `users/me/profile` 200 (23,766 msgs); post-deploy `get_messages`/`get_labels`/`create_draft`/`send_mail` all succeeded live | ✅ |
| send_mail gate | 6× `blocked_validation_required` in scheduled runs = the interactive confirmation gate working **as designed** | ✅ (by design) |
| IREPS web_session | sidecar healthy, `otpBudgetExhausted=false`; `state=none` = not logged in (expected since Oct 4; login relay available on demand) | ✅ idle |
| agent_memory | `retrieve`/`record_entries` succeeded live (incl. post-deploy) | ✅ |
| pod tools | `list_pods`/`list_tasks`/`list_members`/`create_tasks` succeed; `get_information`/`semantic_search` errors = `dustPod.uri` arg-validation + honest "no data source in scope" | ✅ (model-args class) |
| visualization | no invocations in 3 d — nothing to audit; code deployed | ⚪ unexercised |

**Reading rule for the remaining errors:** every non-sandbox/files error in the
3-day window is (a) malformed model arguments rejected by schema validation with
the agent self-correcting on retry, (b) honest no-data answers, or (c) by-design
user-confirmation gates. Those are tools working *as intended*.

## Walkthrough — PR #411 (`51a951ab`), the diff this session merged

### `front/lib/api/file_system/dust_file_system.ts` (+59/−4 net, 2 hunks)

**Hunk 1 — new `selectSandboxAdapter` factory (module level):**

```diff
+export function selectSandboxAdapter({ workspaceId, storageBackend, mounts, sandboxOnlyMounts }): SandboxMountAdapter {
+  if (storageBackend === "s3") {
+    return new S3FileSystemBackend(workspaceId).createSandboxAdapter(mounts, sandboxOnlyMounts);
+  }
+  return new GCSFileSystemBackend(workspaceId, fileStorageConfig.getPrivateUploadsBucket())
+    .createSandboxAdapter(mounts, sandboxOnlyMounts);
+}
```

- **Code:** a pure factory that instantiates the S3 backend (which stages
  mount-s3 + STS credentials, the E1 machinery) when `storageBackend === "s3"`,
  else the GCS backend (gcsfuse + GCP tokens), and returns its sandbox mount adapter.
- **Logic:** the sandbox mount adapter is storage-specific while the data plane is
  storage-neutral (FileStorage follows `STORAGE_BACKEND` anyway); this makes the
  adapter follow the **same flag** instead of hard-wiring GCS — the exact
  invariant whose absence produced `SERVICE_ACCOUNT is required but not set` on
  this S3 deployment.
- **Technical:** S3FileSystemBackend is used **only** for `createSandboxAdapter`;
  its data-plane methods stay deferred (fail loudly if ever reached), so no
  data-plane behavior shifts. Cost: one backend instantiation per adapter build
  (negligible). Contract: E1 STS session scoping applies to every sandbox mount.

**Hunk 2 — `DustFileSystem.createSandboxAdapter()` now routes through the factory:**

```diff
+  private createSandboxAdapter(): SandboxMountAdapter {
+    return selectSandboxAdapter({
+      workspaceId: this.auth.getNonNullableWorkspace().sId,
+      storageBackend: fileStorageConfig.getStorageBackend(),
+      mounts: this.mounts, sandboxOnlyMounts: this.sandboxOnlyMounts,
+    });
+  }
```

- **Code:** the private helper reads the workspace sId + `STORAGE_BACKEND` and
  delegates; call sites unchanged.
- **Logic:** single choke-point — every sandbox mount construction now goes
  through the flag-aware selection.
- **Technical:** no API/env change; behavior flips only on deployments where
  `STORAGE_BACKEND=s3` (this one), which is precisely the fix.

### `front/lib/api/actions/servers/files/metadata.ts` (+61/−22 net, 1 hunk)

```diff
+function coerceJsonStringArg<T extends z.ZodTypeAny>(schema: T) {
+  return z.preprocess((value) => {
+    if (typeof value === "string") { try { return JSON.parse(value); } catch { return value; } }
+    return value;
+  }, schema);
+}
+export const LIST_SCOPE_SCHEMA = coerceJsonStringArg(z.discriminatedUnion("type", [ …unchanged arms… ]));
```

- **Code:** a `z.preprocess` wrapper that JSON-parses string inputs before
  validating; non-JSON strings fall through untouched so the normal validation
  error still fires.
- **Logic:** weak models (deepseek-chat) emit nested object args as JSON strings
  (`scope: "{\"type\":\"conversation\"}"`); the tool should accept the model's
  serialization instead of dying on `expected object, received string` — the
  exact 0/2 `files__list` failures in the audit window.
- **Technical:** applies to the `files__list` scope arg only (wrapper is local
  and reusable); parse cost negligible; non-JSON strings keep the old error
  message, so no contract loosening beyond the coercion.

### Tests (new, part of the commit)

- `front/lib/api/file_system/sandbox_adapter_selection.test.ts` (+39): asserts
  S3 flag → S3 adapter, else GCS adapter.
- `front/lib/api/actions/servers/files/metadata.test.ts` (+25): JSON-string
  scope accepted, garbage string still rejected.

### Mechanical/none

No other files changed in the PR.

## The ops legs (no repo diff, listed for reconstruction)

1. **CI cache poison (root cause + fix).** After the #410 merge rotated
   `hashFiles('package-lock.json')`, PRs from 21:42Z failed DangerJS in
   *Setup Node Dependencies* with `sh: 1: tsgo: not found` — exact-key cache
   restore of a **30 MB** partial `node_modules` (a real install is ~670 MB+;
   the healthy entry was 670 MB, created 20:16Z, last accessed 20:25Z — never
   touched by the failing runs). Fix: deleted the exact-key entry
   (`workspaces-node-modules-Linux-node24.16.0-8f3015a8…`, ref `refs/pull/410/merge`,
   id 10020828002) via `DELETE /repos/…/actions/caches?key=…&ref=…`; PRs then
   fell back to a clean `npm ci` and went green.
2. **Merge + build + deploy.** PR #411 merged (`0bcd0711`); build-aws run
   41921867305 SUCCESS (~22:07Z pushes, images tagged `0bcd071` → `latest`);
   `deploy_gate.sh deploy front-api front-workers` → gate 3/3 (core/connectors/front
   migrate exit 0) → roll → services-stable → front post-deploy migrations
   (connectors family correctly SKIPPED — its consumers weren't in the roll).
3. **Bastion** `i-06fd9e32fc96ffb96` (SSM, app-task SG) launched for DB/internal
   probes; **terminated** at end. DB creds fetched per-round from Secrets Manager
   and shredded on the host after each round (`shred -u /tmp/uri`).

## Architecture impact

```mermaid
flowchart LR
  subgraph before["Before (broken)"]
    A1[sandbox exec] --> B1[DustFileSystem sandbox mount]
    B1 -->|hard-wired| C1[GCS adapter<br/>gcsfuse + GCP token]
    C1 -->|no SERVICE_ACCOUNT on S3 deploy| E1[❌ SERVICE_ACCOUNT is required]
  end
  subgraph after["After PR #411 (deployed)"]
    A2[sandbox exec] --> B2[DustFileSystem.createSandboxAdapter]
    B2 --> F{STORAGE_BACKEND}
    F -->|s3| C2[S3 adapter<br/>mount-s3 + STS (E1)]
    F -->|gcs| C3[GCS adapter<br/>gcsfuse + GCP token]
    C2 --> OK[✅ mounts pod state bucket]
    C3 --> OK2[✅ unchanged on GCS deployments]
  end
```

- **Layers touched:** `front/lib/api/file_system` (sandbox staging), `front/lib/api/actions/servers/files` (arg validation). Consumers: every `sandbox__bash` / sandbox tool execution, and every `files__list` call. Deployed surface: front-api + front-workers (both carry `front/lib`).
- **Deploy order honored:** migrations run pre-roll via the gate; no schema change in this PR; connectors post-deploy migrations deferred until connectors consumers roll (warned, by design).
- **Env/flags:** reads existing `STORAGE_BACKEND` via `fileStorageConfig` — no new env vars, no new secrets. The E1 STS minting path is exercised per mount (role `prossima-prod-sandbox-storage-mount-role`, unchanged).

## Pros and cons

**Pros**
- `sandbox__bash` unbroke without touching the data plane (adapter-only selection) — smallest possible blast radius (`dust_file_system.ts` hunk 1).
- `files__list` now tolerates the model serialization actually observed in prod (DB-pinned), with garbage still rejected (`metadata.ts` hunk).
- Tests lock both behaviors at the unit seam; CI verified the full gate set before merge.
- Cache eviction restored CI for *all* open PRs, not just #411.

**Cons / trade-offs**
- `coerceJsonStringArg` accepts any JSON-parseable string where the old code demanded an object — a model could pass `"null"`/`"[]"` and now gets the schema's field errors instead of a type error (marginally noisier validation messages).
- S3 backend instantiation for adapter-only use leaves its data-plane methods deferred — a future caller might hit loud failures if someone starts using it for file ops without implementing them (documented in-code).
- The CI cache fix is remediation, not prevention: nothing stops a future partial-install job from re-poisoning a fresh key (see Risks).

## Risks & follow-ups

1. **Cache poison can recur** — any run whose `npm ci` dies mid-install saves a partial `node_modules` under the exact key. Follow-up worth a ticket: save the cache only on job success (`if: success()` on the post step) or add a `tsgo --version` sentinel after restore.
2. **`sandbox__bash` not yet re-exercised post-deploy** — the fix is deployed and unit-verified, but no agent ran it between the roll (~22:35Z) and this report; the operator's next Computer use is the live confirmation (watch `agent_mcp_actions` for `sandbox__bash` + `succeeded`).
3. **Model-args error class remains** (pod `dustPod.uri` regex, Gmail `to` email validation, github issue numbers): schema validation rejects them correctly and agents mostly self-correct, but weak-model arg discipline is a quality lever, not an infra fix.
4. **Visualization tool unexercised** in the audit window — no evidence either way.
5. Connectors post-deploy migrations remain SKIPPED until the next connectors-family roll (no schema change pending; gate warns on purpose).

## Verification (commands + actual results)

- Deployment state pre-audit: running front digests == `451d0e3` tag (ECR `describe-images`); task defs `:30`/`:54` carry `DUST_PROD_API=https://api.prossimatech.com` + Firecrawl secret; `DISABLE_SANDBOX_TOOLS` absent from env; `curl /api/healthz` → **200**.
- Firecrawl: `POST /v1/search` → **200, success=true, 1 result**.
- DB (bastion psql): 3-day action census → 103 succeeded / 49 errored / 7 blocked; per-tool join (via `agent_step_content_tool_executions`) isolated `sandbox__bash` **0/9**, `files__list` **0/2**, `websearch` **14/14**, toolsets 3/3, github 8/9.
- Error texts (`agent_mcp_action_output_items`): 9× `SERVICE_ACCOUNT is required but not set`; 2× scope `expected object, received string`; remainder = arg-validation/no-data classes.
- Sidecar: `/status` → `{"status":"ok","browserless":{"ok":true,…}}`; `/login/status?site=ireps` → `{"state":"none","otpBudgetExhausted":false}`.
- Gmail chain: oauth `access_token` → `GET gmail/v1/users/me/profile` → **200** `avanishupadhyay633@gmail.com`, `messagesTotal: 23766`.
- DangerJS after cache eviction: PR #411 checks → `danger-front pass`, `tsgo pass ×4`, `format-check pass`, `front`/`front-api` suites pass (rerun 41918777591).
- Deploy: gate `core-migrate OK / connectors-migrate OK / front-migrate OK (exit 0)` → roll → `DEPLOY COMPLETE … EXIT=0`.
- Post-deploy: front-api running digest `e08b9d83c4879` == ECR latest; front-workers `a23668782d2ac` == ECR latest; healthz **200**; CloudWatch **0 alarms not OK**.
- Post-deploy live traffic (04:14–04:50Z Nov 5): `get_messages`, `get_labels`, `create_draft`, `send_mail`, `record_entries`, `files__cat` all **succeeded**; the 4 Gmail errors in that window were arg-validation with successful retries.
- Not run: a fresh agent-driven `sandbox__bash` execution (see Risk 2); end-to-end IREPS login (needs OTP; by design).
