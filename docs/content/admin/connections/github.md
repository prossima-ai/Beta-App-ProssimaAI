---
title: GitHub connection
description: Admin setup for GitHub in Uday — the knowledge connection that syncs repositories, and the workspace tool connection that unlocks GitHub tools for agents.
order: 2
---

# GitHub connection

GitHub can be connected to Uday in two distinct ways, and it helps to keep them separate:

| | Knowledge connection | Tool connection |
|---|---|---|
| What it does | Syncs issues, discussions, and code into Uday so agents can search them | Lets agents use GitHub tools live — search, read, comment — through [GitHub tools](../../tools/github) |
| Where it's set up | **Spaces > Administration > Connections** | The GitHub tool's connect flow |
| Identity used | A GitHub App installation | Your choice: a shared workspace connection or each member's own account |

Both are OAuth-based: Uday stores tokens, never your GitHub password.

## Connect GitHub for knowledge sync

1. Go to **Spaces > Administration > Connections**.
2. Click **Add Connections** and choose **GitHub**.
3. GitHub asks you to install the Uday app. Choose the repositories it may see — or all repositories in the account.
4. Back in Uday, select which repositories' content should sync.
5. Add the synced repositories to a space, exactly as with any other connection.

:::note Installing on an organization
If the repositories belong to a GitHub organization, an organization owner must approve the app installation. If the approval dialog doesn't offer your organization, ask an owner to request or approve access for the Uday app first.
:::

## Connect the GitHub tool for agents

The GitHub tools — searching issues, reading code, commenting — only work once a connection exists. Without one, agents report that GitHub needs connecting and refuse rather than acting anonymously.

When connecting the tool, you choose whose identity agents act with:

| | Workspace connection | Personal connection |
|---|---|---|
| Who authorizes once | An Admin, for the whole workspace | Each member, for themselves |
| Identity agents use | The app installation's identity — a bot, not any person | The member's own GitHub account |
| `user:@me` searches resolve to | The installation, not a person | The connected member |
| Best for | Shared automations that must run without any one person | Anything where "me" should mean the person talking |

:::tip Org repos and the personal connection
A personal connection only reaches what that member's account can reach. If an agent must act on organization repositories — comment on org issues, read private org code — the organization needs to have granted access to the app, and for workspace-wide automations the workspace connection is usually the simpler choice.
:::

## What disappears for members once it's connected

With a workspace connection in place, the connect-first prompt members see when an agent tries to use GitHub tools goes away: agents stop asking and start acting. Members with their own personal connection keep acting under their own identity.

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| An agent says GitHub needs connecting | No workspace connection, and the member has no personal connection | Connect the tool — as Admin for everyone, or let the member connect personally |
| `user:@me` or org searches return nothing | The connection lacks that scope: a workspace connection resolves `@me` to the installation, or the org never granted access | Use a personal connection for `@me`; grant the app access to the organization |
| Tool calls fail with an authorization error | The token expired or was revoked | Reconnect from the same place the connection was made |
| Synced issues stop updating | The app installation was suspended or removed from the repository | Re-install or re-approve the app on GitHub, then reconnect |

## Related pages

- [GitHub tools](../../tools/github) — what agents can do with GitHub once connected
- [Connection management](../connections) — the shared second step: sharing synced data into spaces
