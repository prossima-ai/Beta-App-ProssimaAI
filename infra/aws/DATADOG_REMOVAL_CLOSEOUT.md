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

The API key still works Datadog-side, and two **deregistered** task
definition revisions (`prossima-prod-temporal:5`, `:6`) embed it as plain
text in their definitions — inactive, but readable by anyone with
`ecs:DescribeTaskDefinition`. Revoke rather than wait.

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
merged `main` — with the loader verified absent — is handed over with the
upload steps in the #392 ticket thread. Hostinger flow, same as every
previous SPA deploy: extract over `public_html`, no `app/` wrapper.

## 5. Extension store re-release (only if the extension is published)

Installed extensions keep their old bundle until a new version passes store
review. The old bundle's Datadog init was inert (no token was ever baked
in), so this is cosmetic — but a re-release is the only way users get the
cleaner CSP manifest.

## 6. What was deliberately kept

- The Datadog **MCP-server catalog entry** (`remote_servers.ts`): product
  surface — users may connect their own Datadog account. Removing it is a
  product decision, not part of the removal.
- "Trusted by Datadog" logos/testimonial on the marketing site, the sparkle
  Datadog logo, Slack message-formatter fixtures, and `dd-privacy-mask`
  class names (the app's own privacy mode, unrelated to Datadog).
- Historical records: `Production Grade/*`, `AGENTS.md`, change reports,
  and the D8 history note in `README.md`.
