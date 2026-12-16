# Datadog removal — operator closure checklist (epic #386)

Status: **all code legs merged and live.** What remains are actions only a
human with Datadog / GitHub / Hostinger access can perform. Nothing here is
urgent for the platform's correctness — every service runs without Datadog —
but items 1–3 close the security tail (old keys remain valid Datadog-side
until revoked).

| Leg | Ticket | Where |
|---|---|---|
| Server-side code + StatsD/tracer | #391 | merged Nov 2026 (PR #410) |
| FireLens → plain awslogs revert | #388 | merged Nov 2026 |
| Agent infra destroyed (live) | #389 | merged 2026-12-15 (PR #544) |
| DB schema + role dropped (live) | #390 | merged 2026-12-15 (PR #545) |
| Browser/SPA/extension/marketing | #392 | merged 2026-12-15 (PR #546) |
| Docs + this checklist | #393 | this branch |

Live verification (2026-12-16, via the ECS API): all 11 services run the
plain `awslogs` driver, no FireLens sidecar anywhere, and **no active task
definition references a Datadog secret or environment key** (167 env
entries + 112 secret refs inspected by name). Revoking the keys below
cannot break a running service.

## 1. Revoke the Datadog keys (Datadog UI)

**Before revoking, spend five minutes on the exposure audit** — it is the
one step that cannot be done later: while the org is still open, check
Organization Settings → Audit Events (and the Usage page for anomalous
volume) for any use of the API key you cannot attribute. The key has two
real exposure paths: it sat in **pushed git history** (the rebrand env
backups — see `UDAY_REBRAND_CUTOVER.md`'s exposure inventory) and it is
embedded in two **deregistered** task-def revisions (`prossima-prod-
temporal:5`, `:6`). Once revoked, the evidence is unreachable; once the
org closes (step 2), it is gone. If the org's plan has no audit trail,
note that and proceed.

The API key still works Datadog-side, and the deregistered revisions
above are readable by anyone with `ecs:DescribeTaskDefinition` — revoke
rather than wait.

- **API key**: Organization Settings → API Keys → *Revoke* icon on the key
  (`app.datadoghq.eu/organization-settings/api-keys`). A revoked API key
  stays listed for **7 days** and can be restored in that window; after
  that it is gone.
- **Client tokens** (if any exist): Organization Settings → Client Tokens →
  *Delete* icon. Deletion is immediate and not recoverable — none of ours
  is in use anywhere.
- **Application keys** (if any exist): Organization Settings → Application
  Keys → *Revoke*. No restore path.
- Optional pre/post check: `curl -s -o /dev/null -w '%{http_code}\n' -H
  "DD-API-KEY: <key>" https://api.datadoghq.eu/api/v1/validate` — `200`
  while live, `401`/`403` once revoked. (Paste the key only into the
  terminal,
  never into chat or a ticket.)

Reference: Datadog docs — [API and Application Keys](https://docs.datadoghq.com/account_management/api-app-keys/).

## 2. Close the Datadog organization (Datadog support)

There is **no self-service org deletion**. Per Datadog's account-management
docs: *"To disable your Datadog organization account, contact [Datadog
support](https://docs.datadoghq.com/help/)."* If the org is on a paid plan,
ask support about cancellation/proration in the same ticket. Do this after
step 1 — a closed org invalidates its keys anyway, but explicit revocation
first keeps the 7-day audit trail clean.

Reference: [Account Management](https://docs.datadoghq.com/account_management/).

## 3. Delete the GitHub secret + local env entries

No workflow reads either secret since PR #546 merged.

```bash
gh secret delete DD_API_KEY --repo prossima-ai/Beta-App-ProssimaAI
# (DD_CLIENT_TOKEN does not exist in the repo — verified 2026-12-15.)
```

Then edit the local operator file `.env.aws-prod-d2.local` (main checkout)
and delete all **three** Datadog entries:

- `DD_API_KEY` — the ingestion key, revoked in step 1.
- `DATADOG_DB_APP_PASSWORD` and `DATADOG_DB_TEMPORAL_PASSWORD` — dead
  credentials: the `datadog` DB role they authenticated was dropped from
  all 8 databases by #545. They fed the secret payload that
  `populate_d2_secrets.sh` no longer has a family for (the script ignores
  extra entries, so leaving them would not break anything — deleting them
  is the point).

## 4. Re-upload the SPA (the visible change)

Until this is done, the **live** `index.html` at uday.prossimatech.com still
loads `datadog-rum.js` from the Datadog CDN on every visit (the removal is
in the repo, not yet in the uploaded bundle). The flat tarball built from
merged `main` — with the loader verified absent — is handed over in the
#392 ticket thread. Exact steps (the same flow as every previous SPA
deploy):

1. Download the verified tarball from the #392 thread.
2. hPanel → Websites → File Manager → open `public_html` (the docroot the
   site + the `uday` subdomain serve).
3. Upload the tarball, then Extract it **flat** — the tarball root IS the
   docroot content; there is no `app/` wrapper to strip.
4. If replacing `.htaccess` 409-conflicts (hPanel refuses renames onto an
   existing hidden file): delete the old one first, then rename.
5. Verify: view-source of `https://uday.prossimatech.com` — `index.html`
   must no longer reference `datadog-rum.js`, and the asset hash must
   differ from the previously served bundle.

## 5. Extension store re-release (only if the extension is published)

Installed extensions keep their old bundle until a new version passes store
review. The old bundle's Datadog init was inert (no token was ever baked
in), so this is cosmetic — but a re-release is the only way users get the
cleaner CSP manifest.

## 6. What was deliberately kept (the complete residual list)

A repo-wide `grep -il datadog` after this PR matches only the files below,
grouped by why they stay. If a future sweep finds a Datadog mention not on
this list, it is a regression — if it finds one that IS on the list, leave
it alone.

**Product surface — users may connect their OWN Datadog:**

- The MCP-server catalog entry (`remote_servers.ts`,
  `front/lib/api/marketing/integrations.ts`) and the sparkle Datadog logo
  + registry entries that render it.
- "Trusted by Datadog" logos/testimonial and the other Datadog mentions in
  marketing copy (`marketing/…TrustedBy.tsx`, hero cards, about page).
- Example copy that names Datadog as a generic third party a user might
  integrate: the onboarding quick-reply examples (`onboarding.ts`
  "Summarize Datadog digest"), the Slack-tool comment "(Datadog, Zendesk,
  …)" (`slack_personal/tools/index.ts`), agent-suggestion fixtures
  (`agent_suggestions_shared.ts`), the sidekick seed template
  (`templates.json` "Error monitoring dashboards (Datadog, Sentry)").
- `dd-privacy-mask` class names — the app's own privacy mode, unrelated.

**Guard tooling — the removal's own regression tests:**

- `front/config/datadog_guard.test.ts` (wiring tripwire),
  `front/config/cors.test.ts` + `front/vitest.cors.config.mjs` (the
  x-datadog-* header-block assertions; the vitest config runs both).

**Test/eval fixtures** (sample payloads and eval scenarios, not wiring):
Slack message-formatter fixtures (`front/lib/api/actions/servers/slack/`,
`connectors/…/slack/`), dedup-eval and sidekick-eval scenarios
(`front/tests/{dedup-evals,sidekick-evals}/`).

**History comments — naming what left and when** (kept so the next reader
knows why the shape is what it is): `infra/aws/{ecr,ecs_app,temporal}.tf`,
`infra/aws/tf.sh`, `check_d2_secret_contract.sh`, `front/logger/
clientLogger.ts`, `marketing/logger/clientLogger.ts`,
`front/lib/resources/storage/index.ts`, `front/start_worker.ts`,
`sparkle/src/lib/reportClientError.ts` — mostly comment sites this PR
rewrote; the rewrites name Datadog once, as the thing that went away.

**Operational records:**

- `infra/aws/scripts/check-datadog-dbm.sql`, `drop-datadog-dbm.sql`,
  `test-drop-datadog-dbm.sh` — the #390 DB-drop scripts, kept as the
  record of how the schema was removed.
- `infra/aws/scripts/test_deploy_gate.sh` case 7e — asserts deploy_gate
  REJECTS the destroyed `datadog-agent` family (removal regression test).
- `cli/uday-sandbox` header filter (`rewrite_policy.rs`) — strips
  `x-datadog-*` trace headers defensively; harmless with no producer.
- Historical docs: `Production Grade/*`, `AGENTS.md`, `change-reports/`,
  `UDAY_REBRAND_CUTOVER.md`, the README D8 history note, this file.
- `x/adrsimon/mobile/SparkleTokens` — vendored third-party reference
  checkout, not part of any product build.
