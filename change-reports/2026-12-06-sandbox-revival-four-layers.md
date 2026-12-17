# Change report — Sandbox/Computer revival: four stacked prod failures fixed live, verified through the real tool path, converged into Terraform

**Date:** 2026-12-06 (work performed 2026-12-05..06)
**User's ask:** "i am not able to use my sandbox, i tried reading jpg image with sandbox/computer - it is not working.. Why?" → grew into "confirm everything till the end that sandbox is working and can work with me at any situation provided not just image, make sandbox working and healthy."
**Repo changes:**

| Branch / location | Fixed point | Files | +/- |
|---|---|---|---|
| `ws-4/sandbox-prod-env-fixes` (worktree `/home/dust/dust-sbxtf`, off `origin/main` = `36baf75ca5`) | `36baf75ca5` | `infra/aws/ecs_app.tf`, `infra/aws/egress.tf`, `infra/aws/scripts/populate_d2_secrets.sh` | `+25 / −2` (commit `0e116aee15`, local only) |
| main checkout (`ws-4/uday-docs-site`, uncommitted) | — | `AGENTS.md` (work-history entry) | untracked-diff docs |
| `.scratch/sbx-diag/` (untracked, not shipped) | — | `harness.ts`, `run_harness.py`, `live_ops.py`, `env_matrix.py`, `e2b_sandboxes.py`, probes | scratch |

**Live (out-of-band, no repo diff) changes:** ECS task-def revisions `prossima-prod-front-api:36`, `prossima-prod-front-workers:60` (+`UDAY_SANDBOX_JWT_SECRET` secret ref), `prossima-prod-egress-proxy:4` (+`EGRESS_PROXY_ALLOWED_DOMAINS`) and `:5` (image swap `dust/egress-proxy`→`uday/egress-proxy`), all rolled; E2B template `uday-base_0-8-61` rebuilt (template `e3z2ngp8yu9naz2813au`); E2B template-era ECR/Live-ops via `.scratch/sbx-diag/live_ops.py`.

---

## 1. What was asked / what was done

**Asked:** diagnose why the Computer/sandbox fails in prod, fix it, and this time verify *everything* to the end — not one layer at a time — because previous sessions kept declaring victory early ("The Computer is working now" while `sandbox__bash` threw on the very next call).

**Done:** found **four independent stacked failures**, any one of which alone kills the sandbox; fixed all four in prod out-of-band; verified the whole chain by running the **actual production tool code** (`runSandboxBashTool`) inside a one-off ECS task against the user's own conversation; converged the task-def changes into Terraform on a dedicated branch (not applied — #532); root-caused the separately-reported "upload just loading" symptom on the way (ticket #530).

The four layers:

| # | Failure | Live evidence | Fix (live) | Fix (repo) |
|---|---|---|---|---|
| A | E2B template `uday-base_0-8-61` absent → every `Sandbox.create` 404 | E2B API listed no such template; DB sandbox rows stuck | Rebuilt template from patched registry (`e3z2ngp8yu9naz2813au`) | (pre-existing follow-up: reproducible-build PR for `registry.ts` binary fetch) |
| B | `UDAY_SANDBOX_JWT_SECRET` referenced by NO task def → `generateSandboxExecToken` throws after sandbox creation | agent transcript: "requires … UDAY_SANDBOX_JWT_SECRET"; in-container preflight UNSET on :35/:59 | `front-api:36` / `front-workers:60` (+1 secret each), rolled | this branch: secret into `d2_front_common_secrets` + `REQUIRED_FRONT` |
| C | egress proxy on pre-rebrand image (`dust/egress-proxy`, digest `0eff4306…`, expects `iss/aud dust-*`) → `invalid_claims` on every `uday-*` token → all sandbox egress dead since ~2026-11-06 | proxy logs `invalid_claims`; running digest ≠ ECR `uday/egress-proxy:latest` (`624a293b…`) | `egress-proxy:5` image swap, rolled (167s stable) | already in TF (`egress.tf` pointed at `uday/egress-proxy:latest`); drift resolved by the roll |
| D | `EGRESS_PROXY_ALLOWED_DOMAINS` never set anywhere; policy bucket empty → even with C fixed, `api.prossimatech.com` = `proxy_denied` | TF env block had no such key; S3 policy bucket 0 objects | `:4`/`:5` env `EGRESS_PROXY_ALLOWED_DOMAINS=api.prossimatech.com` | this branch: env entry in `egress.tf` |

## 2. Walkthrough (repo hunks)

> **`infra/aws/ecs_app.tf` — hunk 1 (comment block, `local.d2_secrets.front` doc)**
>
> ```diff
>       # (Optional keys the script may also carry - unreferenced, inert until
>       # a task-def secrets entry exists: E2B_DOMAIN,
> -      # VIZ_JWT_SECRET, UDAY_SANDBOX_JWT_SECRET.
> +      # VIZ_JWT_SECRET.
> +      # UDAY_SANDBOX_JWT_SECRET moved to REQUIRED + referenced (sandbox
> +      # exec-token signing, 2026-12-05 out-of-band fix converged here).
> ```
>
> **Code:** documentation-only; moves the key's classification in the operator comment.
> **Logic:** the old comment asserted the secret was "unreferenced, inert" — that assertion was itself the bug's camouflage (nobody wiring it because TF said it was optional). The comment now states the new contract.
> **Technical:** comments in `locals` are the operator's staging checklist; a stale one re-introduces the gap on the next refactor.

> **`infra/aws/ecs_app.tf` — hunk 2 (`d2_front_common_secrets` list)**
>
> ```diff
>      { name = "E2B_API_KEY", valueFrom = "${aws_secretsmanager_secret.d2["front"].arn}:E2B_API_KEY::" },
> +    # Sandbox exec-token signing (HS256) for the /sandbox/actions callback
> +    # routes (2026-12-05): every sandbox__bash call mints an sbt- JWT with
> +    # this and the dsbx CLI inside the sandbox presents it back. Absent =>
> +    # the bash tool throws "UDAY_SANDBOX_JWT_SECRET is required but not set"
> +    # after the sandbox is already created (the live failure this wiring
> +    # converges; staged out-of-band as front-api:36 / front-workers:60).
> +    { name = "UDAY_SANDBOX_JWT_SECRET", valueFrom = "${aws_secretsmanager_secret.d2["front"].arn}:UDAY_SANDBOX_JWT_SECRET::" },
> ```
>
> **Code:** adds the secret entry to the shared list consumed by the `front-api`, `front-workers` and `front-migrate` container definitions (`secrets = local.d2_front_common_secrets`), so ECS injects the Secrets Manager JSON key `UDAY_SANDBOX_JWT_SECRET` of `prossima-prod-secret-front` as an env var at task start.
> **Logic:** makes Terraform's desired state identical to what is already running (:36/:60). The value itself was already in the secret payload (54 keys) — only the *reference* was missing everywhere.
> **Technical:** on the next `terraform apply`, the front task defs re-register with this entry — converging to the running revisions instead of stripping them (the #278 boot-block class). Front-migrate also gains the var (harmless — it doesn't mint tokens).
>
> **`infra/aws/scripts/populate_d2_secrets.sh` — hunks 1+2 (REQUIRED_FRONT += key, OPTIONAL_FRONT −= key)**
>
> ```diff
>      "EGRESS_PROXY_JWT_SECRET",
> +    # Sandbox exec tokens (2026-12-05): HS256 signing secret for the sbt-
> +    # JWTs the bash tool mints and /sandbox/actions verifies. Referenced by
> +    # d2_front_common_secrets; the live value is already in the secret
> +    # (staged with the out-of-band front-api:36/front-workers:60 fix).
> +    "UDAY_SANDBOX_JWT_SECRET",
> ```
> ```diff
>  OPTIONAL_FRONT = [
>      "E2B_DOMAIN",
> -    "VIZ_JWT_SECRET", "UDAY_SANDBOX_JWT_SECRET",
> +    "VIZ_JWT_SECRET",
> ```
>
> **Code:** the populate script's REQUIRED list gains the key; the OPTIONAL list drops it.
> **Logic:** REQUIRED keys are validated present-and-nonempty before any `put-secret-value`, so a future re-population can never silently ship a payload without the secret while the task defs reference it (the exact boot-block the REQUIRED contract exists to prevent).
> **Technical:** `check_d2_secret_contract.sh` enforces REQUIRED-list == TF secrets-blocks; moving the key in lockstep keeps it green (verified: `[front] 41 keys - contract OK`).

> **`infra/aws/egress.tf` — hunk (egress-proxy container env)**
>
> ```diff
>        { name = "EGRESS_PROXY_POLICY_BUCKET", value = aws_s3_bucket.app["egress-policy"].id },
> +      # Default-allowlist domains (2026-12-05): the platform API host the
> +      # sandbox itself must reach — dsbx child-action callbacks (UDAY_API_URL
> +      # -> ${local.public_urls.api}) and the egress-token issuer's own health
> +      # path. Without an entry here the ONLY allow source is the S3 policy
> +      # bucket (empty by default), so every sandbox network call - including
> +      # the call back into the platform - dies as proxy_denied. The
> +      # InvalidDomains env parses comma-separated; no port component (bare
> +      # hostname — public_urls.api is a full URL, hence the app_domain form).
> +      { name = "EGRESS_PROXY_ALLOWED_DOMAINS", value = "api.${local.app_domain}" },
> ```
>
> **Code:** sets the proxy's `DefaultAllowlist` env (`config.rs` parses comma-separated bare hostnames) to `api.prossimatech.com`, derived from the same `local.app_domain` (`"prossimatech.com"`) that builds `public_urls.api`.
> **Logic:** the sandbox's in-VM forwarder routes ALL agent-uid traffic through this proxy; the only allow sources are (1) this env default and (2) per-owner policy files in S3 (empty). Without (1), the dsbx CLI's call-back to `${UDAY_API_URL}/api/v1/w/…/sandbox/actions` — the child-tool loop — can never pass the gate.
> **Technical:** one hostname, no wildcard, no port. `api.${local.app_domain}` (not `local.public_urls.api`) because the latter carries `https://` and the proxy parses bare domains. Matches the live `:5` env byte-for-byte in effect.

> **`AGENTS.md` (main checkout, uncommitted docs)** — new work-history entry summarizing the four layers, the harness method, tickets #529–#533 and the gotchas (CW log dedupe, pino level-string patterns, E2B REST list, files-table has no sId column).

> **`.scratch/sbx-diag/` (untracked scratch, the reusable tools)** — `live_ops.py` (idempotent plan/register/preflight/roll/status over task defs, never prints secret values), `harness.ts` + `run_harness.py` (ships the real-tool harness into a one-off ECS task via gzip+base64 container override; masks tokens in output), `env_matrix.py` (effective sandbox-related env of any task-def revision, secret values only checked for presence), `e2b_sandboxes.py` (E2B REST sandbox list), plus read-only probes (`sandbox_probe.ts`, `read_exec_output*.ts`, `verify_template.ts`, log readers `cw.py`/`insight.py`).

## 3. Architecture impact

```mermaid
flowchart LR
  subgraph agent-loop[front-workers tool activity]
    bash[runSandboxBashTool]
  end
  bash -->|1 ensureConversationSandboxReady| e2b[E2B sandbox uday-base_0-8-61]
  bash -->|2 mint sbt- JWT| sec[(Secrets Manager: UDAY_SANDBOX_JWT_SECRET)]
  bash -->|3 exec wrapCommandWithCapture| dsbx[dsbx CLI in sandbox]
  dsbx -->|4 HTTPS via in-VM forwarder| proxy[egress-proxy :5 uday/egress-proxy]
  proxy -->|5 allow: DefaultAllowlist env + S3 owner policy| gate{domain allowed?}
  gate -->|api.prossimatech.com| api[front-api /sandbox/actions]
  gate -->|anything else| deny[deny log -> network_proxy_logs]
  api -->|6 verifySandboxExecToken| sec
  api -->|7 create child action| loop[agent loop runs it]
  dsbx -->|8 poll GET /actions/:aId| api
```

Each numbered edge was verified live this session: 1 (create/wake + S3 remount logs), 2+6 (token accepted — `dsbx tools` listed servers), 3 (exec + output capture), 4+5 (healthz 200 / example.com denied with `<network_proxy_logs>`), 7+8 (`dsbx tools files list` full round trip, 4.3s).

- **Env → deploy coupling:** the TF branch changes only *infra inputs*; no application code changed. Until #532's apply, prod runs ahead of main's TF — an unrelated front-family apply from stale main would strip layer B/D (the recorded risk).
- **Consumers of the secret:** `generateSandboxExecToken`/`verifySandboxExecToken` (front-api AND front-workers — both needed it; the tool mints in workers, the callback verifies in api).
- **Scope of the allowlist:** one domain; agent-requested domains still flow through `add_egress_domain` → owner policy file → S3 (unchanged path, untested live — workspace setting `sandboxAllowAgentEgressRequests` was off in the test workspace).

## 4. Pros and cons

**Pros**
- Root-cause fix at every layer, not a workaround; each layer independently evidenced (digests, log lines, in-container preflights) before acting.
- Verification runs the *real* code path in the *real* environment — no mocks, no "absence of errors" reasoning (the mistake of the previous session).
- TF convergence committed with the contract check green, so the live state is reproducible, not folk knowledge.
- The harness is reusable for any future sandbox regression (`run_harness.py front-api bash <w> <c> '<cmd>'`).

**Cons**
- The live fixes are out-of-band until #532's apply — a window where another infra apply from stale main reverts layers B/D (same class as #278).
- The TF branch is local-only (not pushed/PR'd) per the commit-only-when-asked rule.
- Front-migrate now also receives `UDAY_SANDBOX_JWT_SECRET` (shared list) — inert there, one more env var in every front-family container.
- `EGRESS_PROXY_ALLOWED_DOMAINS` hardcodes only the API host; any future in-platform callback host (e.g. a dedicated sandbox functions host) must remember this list.
- The egress-proxy image-swap drift existed because deploys of that family are manual; nothing in CI catches "running digest ≠ TF image" (pre-existing gap, unchanged).

## 5. Risks & follow-ups

1. **#532** — targeted TF apply owed for `ws-4/sandbox-prod-env-fixes`; until then the live revisions are drift. Branch not pushed.
2. **#529** — `conversation_files`/`query_tables`/folder-search tools **not callable from inside the sandbox** (`create_child_action.ts` resolves servers with `attachments: []`; the GET route uses real ones). Agents can still read files via the `/files` mount (verified), so impact is contained.
3. **#530** — upload race: a losing duplicate/aborted content POST can `markAsFailed` a file another request already readied → UI infinite loading (the user's symptom; storage intact, row failed).
4. **#531** — storage objects written without ContentType → `files__cat` vision path sees `application/octet-stream` and never emits an image block; the model can't *see* uploads directly (sandbox/PIL path works). Likely the residual "agent can't read my image" experience even with the sandbox fixed.
5. **#533** — `/api/app-status` 500s (`STATUS_PAGE_API_TOKEN` unset).
6. Reproducible template build (authenticated binary fetch in `registry.ts`, version bump, `sandbox-image-ack` label, `registry.test.ts` expectation) — the one-off patch lives in `.scratch/sbx-diag/one-off-registry.patch`.
7. Pause-for-approval path (`pending_approval`) was read-verified in code but not exercised live this session.

## 6. Verification (commands + actual results)

| Check | Result |
|---|---|
| `live_ops.py plan` (post-everything) | all three families `intended delta: NONE` |
| `live_ops.py status` | front-api `:36`, front-workers `:60`, egress-proxy `:5`; all rollouts COMPLETED; desired=running=1 |
| `aws ecs wait services-stable` | exit 0 (egress 174s, front pair 216s) |
| healthz ×4 over the session | HTTP 200 (0.9–1.0s) |
| alarms | 0 in ALARM throughout |
| egress-proxy boot log | new task, `starting egress proxy`, listeners up, no `invalid_claims` after |
| in-sandbox via real tool: `curl api healthz` | `HTTP 200 in 1.14s` |
| in-sandbox: `curl example.com` | HTTP 000, curl 35, `denied example.com:443 (blocked by egress allowlist)` |
| in-sandbox: PIL | all 4 conversation images open (PNG 1797×898, 1538×769, 328×948) |
| in-sandbox: toolchain | python 3.14.7 (pandas 3.0.1/numpy 2.4.3/cv2 4.13.0/openpyxl 3.1.5), node v24.16.0, dsbx 0.1.38 |
| in-sandbox: timeout path | `timeout 3 sleep 6` → exit 124 |
| child-action loop | `dsbx tools files list` → 4 files, exit 0, 4.3s round trip |
| `dsbx tools conversation_files list` | **fails** — 400 "Tool is not available" → #529 (known, ticketed) |
| `check_d2_secret_contract.sh` | `[front] 41 keys - contract OK` … `D2 secret contract OK` |
| `terraform fmt -check` / `terraform validate` | exit 0 / `Success! The configuration is valid.` |
| upload diagnosis | rows 99/100 `failed` with 500s `File upload timed out.` (125100ms) and `Error: Request aborted`; storage holds original+processed → #530 |

**Not run:** real in-app conversation test by the user (owed — see summary), `add_egress_domain` approval flow, pause-for-approval live exercise, pod (space) sandbox path.

---

## Continued — 2026-12-06 (PR #534: ContentType + OCR shipped, 0.8.62 template saga, front-api:37/front-workers:61 live)

**PR #534 (user-authored, reviewed in-session, merged `981b2b54`)** fixed both #531 halves + more: S3 list ContentType enrichment (HeadObject fan-out, concurrency 10, degrade-on-missing), opt-in image OCR in `files__extract_text` (Tika full image has tesseract; disjointness tripwire keeps ingestion lists clean), and sandbox `0.8.62` (tesseract-ocr + hin traineddata + pytesseract). Review verified live: stored objects DO carry `image/png` (list-side defect only — corrected #531's framing); disjointness tripwire test; request-shape tests in two new DB-free vitest lanes.

**The 0.8.62 template build saga (4 mechanisms untangled):** (1) my WSL2 flaps killed E2B SDK uploads mid-stream → builds registered but context-incomplete → `waiting` forever; (2) each NEW build request errors the previous queued one (supersede chain visible in timestamps); (3) the ONE attempt with full uploads errored server-side 2m23s in (no logs on free tier) — later proven transient: the same recipe eventually went `ready`; (4) my ECS in-task build attempt (512MB) died OOM before its request landed. **Resolution:** a retry-loop attempt survived uploads and built clean (`bacf45d9 = ready`) — no bisect needed; the AWS-side build path (payload via presigned S3 URLs into a one-off front-api task) was prepared but not needed beyond diagnosis. S3 scratch payload + local ECR-creds copy deleted after.

**Deployed + verified live:** front-api:37 / front-workers:61 (digests 2f4bb5e1/0bd5598, tags `981b2b54f4…`), healthz 200, 0 alarms. Live proofs: files__list shows `(image/png, N KB)`; `files extract_text` OCR'd the uploaded screenshot to a 2 KB `.extracted.txt`; fresh 0.8.62 sandbox created IN the user's conversation via the app's kill-request recovery path (`SandboxResource.requestKill` → next bash recreates) with **tesseract 5.3.4 + pytesseract reading rendered text**; egress + S3 mount healthy on the new sandbox.

**New gotchas:** ECS run-task one-off tasks at 512MB OOM on heavy node scripts — override cpu/memory or use a bigger family revision; E2B builds: client death mid-upload = forever-`waiting` husk, next request supersedes+errors it (harmless but noisy); `describe-task-definition fam:latest` is rejected — use the service's current ARN; E2B free-tier build logs are EMPTY — status transitions via GET /templates/{id}/builds are the only diagnostic; `finishedAt` on a `building` build shows the START time, not completion.
