# WA-7 — WhatsApp keys in the deploy path (secrets contract)

| | |
|---|---|
| **Task** | "Infra, secrets contract + dev-mode pilot enablement" — ticket #463, the code and infrastructure part |
| **Date** | 2026-11-24 |
| **Branch** | `ws-4/whatsapp-wa7` (worktree `/home/dust/dust-wa7`) |
| **Range** | `ab1857450dcb` (origin/main) `..` `be09ac950b45` — four commits |
| **Files** | 8 — **+502 / −8** |
| **Status** | Complete and verified offline. **Open as a draft: it must not be merged before the WhatsApp keys are staged in the live secrets.** Nothing was applied; no secret was read into AWS or written. |

One commit of the range (`0db9cb755d`) was made by a parallel session while this one was working: it committed the edits authored here in the working tree, added three steps this session had not reached yet (the operator-file template, the ignore rule, a path fix in the check script) and pushed. Its content was reviewed before this session built on it; the three additions are marked below.

## What was asked / what was done

**Asked.** Every WhatsApp key the code references must be populated by the deploy path — "no #278-class boot block" (a task definition that points at a secret key which is not there fails the task at start, and in the worst case every deploy). Plus a rollout document for a real workspace. The ticket's other two criteria — connecting the test number through the product and recording live pilot evidence — are operator steps.

**Found.** The code reads six WhatsApp keys; the deploy path carried none. And the deploy path itself had two defects that would have blocked the staging this ticket needs:

1. The populate script staged the Firecrawl key under its pre-rebrand `DUST_` name while Terraform and the code use `UDAY_`. A populate run would have written a front secret without a key every front task needs.
2. The populate script could not run at all from the operator file as documented: `WORKOS_ZOHO_CONNECTION_ID` says "stage an empty string", the file carries it empty, and the build treated an empty value as a missing one.

**Done.** The five secret keys are injected where they are read and staged from one operator file; the offline contract check proves both directions (Terraform ↔ populate list, and code → deploy path for `WHATSAPP_*`); both defects are fixed; a README section and a rollout document describe the order of operations.

## Architecture impact

```mermaid
flowchart LR
  File[".env.aws-prod-whatsapp.local<br/>(operator file, 0600)"]
  Pop["populate_d2_secrets.sh<br/>REQUIRED_FRONT +3 · connectors +2"]
  Sf[("secret: prossima-prod-secret-front")]
  Sc[("secret: prossima-prod-secret-connectors")]
  Tf["front-api task definition<br/>d2_front_api_whatsapp_secrets"]
  Tc["connectors task definition<br/>d2_connectors_whatsapp_secrets"]
  Code["front/lib/api/config.ts<br/>connectors/src/lib/api/config.ts"]
  Check["check_d2_secret_contract.sh"]

  File --> Pop
  Pop --> Sf
  Pop --> Sc
  Sf --> Tf
  Sc --> Tc
  Tf --> Code
  Tc --> Code
  Check -. "Terraform == REQUIRED lists" .-> Pop
  Check -. "code reads => Terraform provides" .-> Code
```

**Who is affected**

- `front-api` task definition: three new secret references. `connectors`: two. No other task definition changes.
- The populate script now **requires** the operator file; without it every run stops with a message naming the three missing front keys.
- The contract check is still manual (not wired into CI), as it was.

**Order of operations — not optional**

```mermaid
flowchart LR
  A["1. operator file<br/>created and filled"] --> B["2. populate<br/>(rewrites every family)"]
  B --> C["3. apply the two<br/>task definitions"]
  C --> D["4. roll connectors,<br/>front-workers, front-api"]
  B -. "keys are in the secret before<br/>anything references them" .-> C
```

Done the other way round, every new `front-api` and `connectors` task fails at secret resolution. Because merging this PR changes the Terraform on `main`, and the next deploy of those services registers task definitions from it, **the merge itself belongs after step 2**.

## Walkthrough

**`infra/aws/ecs_app.tf`** (+46 / −2) — two new lists, two `concat`s

```diff
+  d2_connectors_whatsapp_secrets = [
+    { name = "WHATSAPP_APP_SECRET", valueFrom = "${aws_secretsmanager_secret.d2["connectors"].arn}:WHATSAPP_APP_SECRET::" },
+    { name = "WHATSAPP_VERIFY_TOKEN", valueFrom = "${aws_secretsmanager_secret.d2["connectors"].arn}:WHATSAPP_VERIFY_TOKEN::" },
+  ]
 …
-      secrets = local.d2_connectors_common_secrets
+      secrets = concat(
+        local.d2_connectors_common_secrets,
+        local.d2_connectors_whatsapp_secrets,
+      )
 …
+  d2_front_api_whatsapp_secrets = [
+    { name = "WHATSAPP_META_APP_ID", valueFrom = "${aws_secretsmanager_secret.d2["front"].arn}:WHATSAPP_META_APP_ID::" },
+    { name = "WHATSAPP_META_APP_SECRET", valueFrom = "${aws_secretsmanager_secret.d2["front"].arn}:WHATSAPP_META_APP_SECRET::" },
+    { name = "WHATSAPP_META_CONFIG_ID", valueFrom = "${aws_secretsmanager_secret.d2["front"].arn}:WHATSAPP_META_CONFIG_ID::" },
+  ]
 …
-      secrets = local.d2_front_common_secrets
+      secrets = concat(
+        local.d2_front_common_secrets,
+        local.d2_front_api_whatsapp_secrets,
+      )
```

**Code:** the `connectors` task definition gains two secret references; the `front_api` task definition gains three. The other task definitions that share the common lists (`connectors_workers`, `connectors_migrate`, `front_workers`, `front_migrate`) are unchanged.
**Logic:** each key goes only where it is read. The three Meta keys are read by the connect flow, served by front-api (`connection_service.ts`); the two webhook keys by the webhook receiver, served by connectors (`webhook_whatsapp_bot.ts`). The comment in the file records why they are not in the front common list: that list is shared with front-migrate, and a key missing from the live secret there fails the D4 pre-deploy gate — every deploy.
**Technical:** `WHATSAPP_MONTHLY_SEND_CAP` is deliberately not set in Terraform: the cap gate counts the ledger from every service that sends, and a value on one container would give front-api and front-workers different caps. It is listed in the check script's allowlist with that reason. The blast radius of an unstaged key is therefore "new tasks of one service fail to start", not "no deploy can run".

**`infra/aws/scripts/populate_d2_secrets.sh`** (+73 / −5)

```diff
+    ".env.aws-prod-github-actions.local", ".env.aws-prod-gdrive.local",
+    ".env.aws-prod-whatsapp.local",
 ):
 …
+env_whatsapp = load(".env.aws-prod-whatsapp.local", False)  # WhatsApp Cloud API (front + connectors families)
 …
+EMPTY_OK_KEYS = frozenset({"WORKOS_ZOHO_CONNECTION_ID"})
 …
+    if key in ("WHATSAPP_META_APP_ID", "WHATSAPP_META_CONFIG_ID") and not v.isdigit():
+        sys.exit(f"FATAL: {key} must be numeric (a Meta app id / Embedded Signup config id)")
+    if key == "WHATSAPP_VERIFY_TOKEN" and len(v) < 16:
+        sys.exit("FATAL: WHATSAPP_VERIFY_TOKEN is shorter than 16 characters (generate: openssl rand -hex 24)")
 …
+def from_whatsapp(k):
+    return env_whatsapp.get(k), ".env.aws-prod-whatsapp.local"
+def from_whatsapp_app_secret(k):
+    return env_whatsapp.get("WHATSAPP_META_APP_SECRET"), ".env.aws-prod-whatsapp.local"
+def from_firecrawl(k):
+    v, src = val("UDAY_MANAGED_FIRECRAWL_API_KEY")
+    return (v, src) if v else val("DUST_MANAGED_FIRECRAWL_API_KEY")
 …
-    "DUST_MANAGED_FIRECRAWL_API_KEY",
+    "UDAY_MANAGED_FIRECRAWL_API_KEY",
 …
+    "WHATSAPP_META_APP_ID", "WHATSAPP_META_APP_SECRET", "WHATSAPP_META_CONFIG_ID",
 …
+     "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN"],
 …
+        elif key in required and key not in EMPTY_OK_KEYS:
+            errors.append(key)
+        elif key in required:
+            payload[key] = ""
+            manifest.append((key, src + " (EMPTY stand-in)"))
 …
+        elif k in ("WHATSAPP_META_APP_ID", "WHATSAPP_META_CONFIG_ID", "WHATSAPP_VERIFY_TOKEN"):
+            add(k, from_whatsapp)
+        elif k in ("WHATSAPP_META_APP_SECRET", "WHATSAPP_APP_SECRET"):
+            add(k, from_whatsapp_app_secret)
+        elif k == "UDAY_MANAGED_FIRECRAWL_API_KEY":
+            add(k, from_firecrawl)
```

**Code:** a new operator file joins the permission check and the loaders. Two resolvers read from it; the app-secret resolver always returns the `WHATSAPP_META_APP_SECRET` line, whichever of the two payload names asked. `REQUIRED_FRONT` gains three keys and changes one (`DUST_` → `UDAY_` Firecrawl); the connectors family gains two. The build accepts an empty value for the keys in `EMPTY_OK_KEYS` and writes it as `""`. Two shape checks run on the staged values.
**Logic:** one file feeds both families so the Embedded Signup exchange and the webhook HMAC cannot run on different apps — the pattern the script already uses for LiteLLM and Browserless. The Firecrawl fix changes the payload key to the name Terraform references and lets the operator file keep its existing spelling, so it needs no operator edit. The empty stand-in fix makes the script do what its own comment promises: the key must exist in the payload (the task definition references it) and an empty string is the documented value until the Zoho connection exists.
**Technical:** the shape checks stop a pasted app *secret* in the app-id slot and a weak verify token, which gates the webhook handshake. An empty value is still refused for every other required key. The script rewrites every family's secret on each run (unchanged behaviour), so all operator files must be present.

**`infra/aws/scripts/check_d2_secret_contract.sh`** (+79 / −1) — a second direction

```diff
+CODE_ENV_PREFIXES = ("WHATSAPP_",)
 …
+CODE_OPTIONAL_KEYS = {
+    "WHATSAPP_MONTHLY_SEND_CAP",
+}
+repo_root = os.path.abspath(os.path.join(os.path.dirname(os.environ["D2_TF_FILE"]), "..", ".."))
+GETTER = re.compile(r"EnvironmentConfig\.get(?:Optional)?EnvVariable\(\s*[\"']([A-Z0-9_]+)[\"']")
 …
+            for m in GETTER.finditer(text):
+                if m.group(1).startswith(CODE_ENV_PREFIXES):
+                    lineno = text.count("\n", 0, m.start()) + 1
 …
+for key in sorted(set(code_env) - provided - set(CODE_OPTIONAL_KEYS)):
+    code_failures.append(f"{key} is read by the code ({code_env[key]}) but ecs_app.tf provides it nowhere …")
+for key in sorted(set(CODE_OPTIONAL_KEYS) - set(code_env)):
+    code_failures.append(f"{key} is allowlisted as optional but no code reads it …")
+for key in sorted(provided - set(code_env)):
+    code_failures.append(f"{key} is provided by ecs_app.tf but no code reads it (dead inventory)")
```

**Code:** after the existing Terraform ↔ REQUIRED-list comparison, the script walks the TypeScript sources under `front/` and `connectors/src/`, collects every key read through `EnvironmentConfig` under the watched prefixes, and compares that set with what Terraform provides (secret references and plain env entries) plus an explicit allowlist. Three mismatches fail: read but not provided; allowlisted but not read; provided but not read.
**Logic:** the first direction only proves two files agree with each other. Until now nothing tied either to the code — which is how six WhatsApp keys existed in the code and in neither file. The allowlist is deliberately short, and an entry that stops being read fails too, so it cannot become a dumping ground.
**Technical:** the match spans lines, because the key often sits on the line after the getter call (the first version scanned line by line and could not see `WHATSAPP_MONTHLY_SEND_CAP`, which is what commit `3f6e235569` fixed; the repository-root path in the first version pointed one level too high and was corrected in `0db9cb755d`). The scan takes well under a second. The prefix list is the place to add another feature's keys.

**`.env.aws-prod-whatsapp.local.example`** (new, 23; written in the parallel session's commit), **`.gitignore`** (+1, same commit), **`.env.aws-prod-d2.local.example`** (+7)

**Code:** a tracked template for the operator file with one commented entry per value (app id, app secret, Embedded Signup config id, verify token and how to generate it); the real file is ignored like its siblings. The d2 template gains the Firecrawl entry it never had, under the `UDAY_` spelling with a note that the old one is accepted.
**Logic:** the person staging the keys should not have to read the populate script to learn what goes in the file.
**Technical:** the template is tracked `0644`; the runbook copies it with `install -m 600`, and the populate script fails closed on a group- or world-readable source.

**`infra/aws/README.md`** (+83), **`infra/aws/WHATSAPP_ROLLOUT.md`** (new, 190)

**Code:** a README section in Phase D2 — the key table (read by, injected into, source), why the keys avoid the common list, the staging order, what the check proves, and the two fixes. A standalone rollout document: the four switches and their order (keys, task definitions, the Meta app, per workspace), the production WorkOS audit-schema registration carried over from #473, the pilot evidence to record with Meta message ids, and rollback.
**Logic:** the order of operations is the whole safety story of this change; it is stated in three places (Terraform comment, README, rollout document) because each is where a different person will look.
**Technical:** the rollout document does not replace the Meta setup wizard of ticket #431, which is operator-held outside the repository; it says so.

## Pros and cons

**Pros**

- Each key is injected only into the service that reads it (`ecs_app.tf`): an unstaged key fails new tasks of one service instead of blocking every deploy.
- One operator file feeds both families, with the app secret resolved from one line (`from_whatsapp_app_secret`): the two halves of the same Meta app cannot drift.
- The contract check now ties the code to the deploy path for `WHATSAPP_*` (`check_d2_secret_contract.sh`), in both directions, with a reason required for every exception.
- Two latent deploy-path defects are fixed with no operator action (`from_firecrawl`, `EMPTY_OK_KEYS`).
- Shape checks on the staged values (`check`) catch the two mistakes a paste invites.

**Cons**

- **Merging arms a trap.** From the merge on, the next deploy of `front-api` or `connectors` needs the keys in the live secret (`ecs_app.tf`). That is why the PR is a draft with a checklist; it remains a sharp edge for as long as the keys are unstaged.
- **The check is still manual.** Nothing in CI runs `check_d2_secret_contract.sh`, so the new direction protects only those who run it.
- **The populate script now refuses to run without the WhatsApp file** (`REQUIRED_FRONT`, the connectors list) — by design, but it makes a missing file block every unrelated key change until it is created.
- **The monthly cap is not a Terraform knob** (allowlisted in the check): changing it means a code change or the same plain env value on every front container.
- **The first version of the new check had two bugs of its own** (a line-by-line scan that missed wrapped keys; a repository-root path one level too high) — both caught by running it, both fixed in the range.

## Risks & follow-ups

1. **Order of operations.** Stage the keys (populate) before this PR is merged and before any deploy of `front-api` or `connectors`. Recorded in the Terraform comment, the README, the rollout document and the PR.
2. **Which Meta app.** The rollout needs a decision the code cannot make: the app that owns the business number, and whether the pilot runs on the dev-mode test number first. The values come from ticket #431's wizard.
3. **Production WorkOS audit schemas are unverified** (carried over from #473). The eight WhatsApp audit actions must be registered in the production WorkOS environment; the rollout document lists the command.
4. **The local operator file had the Zoho key empty** and the script could not run from it. That is fixed for the Zoho key; any future "stage an empty string" instruction must add its key to `EMPTY_OK_KEYS` or the script will refuse it again.
5. **No live proof of this change.** The populate script, the Terraform apply and the roll are operator steps and were not executed.
6. **A second session is active on this branch.** One commit of the range was made by a parallel session. Whoever continues here should fetch before editing.

## Verification

All offline, on 2026-11-24, at `be09ac950b45`.

| Check | Command | Result |
|---|---|---|
| Secret contract, both directions | `bash infra/aws/scripts/check_d2_secret_contract.sh` | **OK** — "D2 secret contract OK: ecs_app.tf secrets blocks == populate-script REQUIRED lists" (front 42, connectors 9, core 4, oauth 9, datadog 1, datadog-db 2, litellm 1, web-session 1, egress-proxy 1) and "Code -> deploy path OK for ('WHATSAPP_',): 6 key(s) read by the code, all provided or allowlisted" |
| Same check on main | run in a worktree with main's infra files | **FAILS** — `[front] … ['DUST_MANAGED_FIRECRAWL_API_KEY']` / `['UDAY_MANAGED_FIRECRAWL_API_KEY']` |
| Red proof 1 | the `WHATSAPP_VERIFY_TOKEN` Terraform line removed, check re-run, file restored (`cmp` identical) | **exit 1** — "populated-but-not-referenced in ecs_app.tf … ['WHATSAPP_VERIFY_TOKEN']" |
| Red proof 2 | a probe file reading `WHATSAPP_PROBE_KEY` added under `front/lib/whatsapp/`, check re-run, file deleted | **exit 1** — "WHATSAPP_PROBE_KEY is read by the code (front/lib/whatsapp/zz_wa7_contract_probe.ts:2) but ecs_app.tf provides it nowhere" |
| Terraform format | `terraform fmt -check -diff infra/aws/ecs_app.tf` | **exit 0, no diff** (main's file: also clean) |
| Terraform validation | `terraform init -backend=false` then `terraform validate` | **"Success! The configuration is valid."** (the `.terraform` directory this created was removed) |
| Shell syntax | `bash -n` on both scripts | **OK** |
| Populate build step | the script's embedded Python run against the real operator files with a fabricated outputs file (no AWS, nothing written, key names only) | see the four scenarios below |

**The build step, four scenarios** (this branch):

| Scenario | Result |
|---|---|
| A. No WhatsApp operator file | `FATAL [front]: required values missing: WHATSAPP_META_APP_ID, WHATSAPP_META_APP_SECRET, WHATSAPP_META_CONFIG_ID` |
| B. A non-numeric app id | `FATAL: WHATSAPP_META_APP_ID must be numeric (a Meta app id / Embedded Signup config id)` |
| C. A well-formed file | `payloads built OK`; the `front` manifest lists the three Meta keys and `UDAY_MANAGED_FIRECRAWL_API_KEY`, the `connectors` manifest the two webhook keys, each sourced from the file the design says; the front payload carries both Firecrawl spellings; "one app secret feeds both payload keys: True" |
| D. An 8-character verify token | `FATAL: WHATSAPP_VERIFY_TOKEN is shorter than 16 characters (generate: openssl rand -hex 24)` |

**The same harness on main's script:** every scenario ends `FATAL [front]: required values missing: WORKOS_ZOHO_CONNECTION_ID`. With that key filled in, main's front payload carries only `DUST_MANAGED_FIRECRAWL_API_KEY`; this branch's carries both spellings and the WhatsApp keys.

**Not run**

- `populate_d2_secrets.sh` for real — it assumes the deploy role, reads the Terraform state and rewrites all eight secrets. Operator step.
- `terraform plan` or `apply` for the two task definitions, and the roll. Operator step.
- CI on the PR: it had not been opened when this section was written.
