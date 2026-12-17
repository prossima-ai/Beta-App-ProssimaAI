# Slack deploy-notification app

The deploy workflows (`deploy.yml`, `deploy-spa.yaml`, `deploy-spa-preview.yaml`,
`deploy-spa-production.yaml`, `build-canary-image.yml`, `revert.yml`) post
deployment notifications through `.github/actions/slack-notify` and gate
deploys on the channel topic through
`.github/actions/slack-check-deployment-blocked`. Both need two repo secrets
this fork never had — on 2026-09-15 the first run without `skip_slack: true`
failed at `notify-start` with `Missing input! A token must be provided`.

This directory holds everything needed to create the Slack app that backs
those secrets.

## Files

- `app-manifest.yaml` — paste into the Slack "create from manifest" UI
- `app-manifest.json` — same manifest for `apps.manifest.create` (API path)
- `scripts/check_slack_manifest.py` — validates both against the Slack schema
  and the scopes the workflows actually use; run it after any edit

## Scope → workflow usage

| Scope | Method | Where |
| --- | --- | --- |
| `chat:write` | `chat.postMessage` | all deploy/failure/success notifications |
| `users:read.email` | `users.lookupByEmail` | resolves the commit author to a @mention (falls back to the plain GitHub handle if the email doesn't match a Slack account) |
| `channels:read` / `groups:read` | `conversations.info` | deploy-block gate reads the channel topic (public/private channel) |

## Operator runbook

One-time setup, ~10 minutes, free Slack plan is sufficient. The interactive
wizard automates this runbook (opens each page, captures the values, verifies
the token against the Slack API, sets the GitHub secrets, and can dispatch the
verification run):

```bash
scripts/setup_slack_deploy_app.sh
```

The same steps by hand:

1. **Workspace** — use your existing Slack workspace, or create one
   (slack.com → Get started). Sign in at `api.slack.com` with the same account.
2. **Create the app** — <https://api.slack.com/apps> → *Create New App* →
   *From an app manifest* → pick the workspace → paste `app-manifest.yaml`
   (YAML tab; if the UI rejects it, paste `app-manifest.json` on the JSON tab)
   → review → *Create*.
3. **Install** — left sidebar *Install App* → *Install to Workspace* → allow.
4. **Bot token** — the *OAuth & Permissions* page now shows the
   **Bot User OAuth Token** (`xoxb-…`). Copy it.
5. **Channel** — create or pick a deployments channel (e.g. `#deployments`).
   Open channel details → the **Channel ID** is at the bottom (`C…`).
6. **Invite the bot** — in that channel: `/invite @uday-deploy`
   (required for `chat.postMessage`).
7. **GitHub secrets** — on `prossima-ai/Beta-App-ProssimaAI` → Settings →
   Secrets and variables → Actions:
   - `SLACK_BOT_TOKEN` = the `xoxb-…` token
   - `SLACK_CHANNEL_ID` = the `C…` channel ID
8. **Verify** — re-run *Deploy SPA to Cloudflare Workers* **without**
   `skip_slack`: `notify-start` must pass and the 🚀 message must land in the
   channel.

For @mentions of the deploy author: `users.lookupByEmail` needs the Slack
account's email to match the `.authors` entry
(`AvanishProssima: avanish.upadhyay@prossimatech.com`). Mismatches are
non-fatal — the notification falls back to the plain GitHub handle.

## Gotchas

- **Token rotation must stay off** (`token_rotation_enabled: false` in the
  manifest). The `xoxb-` token is the `SLACK_BOT_TOKEN` secret; enabling
  rotation expires it and every deploy workflow fails until the secret is
  updated.
- **Scope changes require re-install**: edit the manifest (validate with
  `python3 scripts/check_slack_manifest.py`), update the app
  (api.slack.com/apps → your app → *App Manifest*), then *Reinstall App*.
  Reinstalling does not change the bot token.
- A **private** deployments channel works (`groups:read` is in the manifest),
  but the bot must still be invited to it.
- The deploy-block gate greps the channel topic for `:x: <component>` —
  that's an operator-run feature, not required for basic notifications.
