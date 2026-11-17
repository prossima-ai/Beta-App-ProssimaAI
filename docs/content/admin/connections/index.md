---
title: Connection management
description: What connecting a data source does in Uday, where the connection list lives, and how to keep connections healthy.
order: 5
---

# Connection management

Connections are how Uday gets at data that lives outside the workspace. An Admin authorizes a source once, and everything you choose to sync becomes available to place in [spaces](../spaces) — where members and their agents can reach it.

## What connecting does

When you connect a source:

1. **You approve an OAuth consent screen.** You sign in to the source with your own account and grant Uday a defined set of permissions. Uday stores tokens, never your password.
2. **Uday starts syncing what you selected.** You choose the folders or repositories to include; Uday keeps them in sync automatically.
3. **The connection appears under Administration.** Until you add its content to a space, it is visible to admins only.

:::caution The connecting account's permissions set the boundary
A connection can only ever see what the account that authorized it can see. Connect with an account that has access to what you need — usually a shared or service account, not a personal one.
:::

## The connection list

All workspace connections live in one place:

1. Go to the **Spaces** tab.
2. Open **Administration > Connections**.

From here you can add a connection with **Add Connections**, or open an existing one to review and change what it syncs.

:::note Connections are workspace-level
One connection serves the whole workspace. Members never connect their own accounts for synced data — they see what the connection provides, through spaces. (Some agent tools work differently and can be connected per user; see [Tools & connections](../../tools).)
:::

## Sharing is a second step

A connection that syncs is not yet a connection that anyone can use.

| Stage | Who can see the data |
|---|---|
| Connected, not added to any space | Admins only |
| Added to **Company Data** or an open space | Every member |
| Added to a restricted space | That space's members only |

The per-connector pages walk through the whole sequence, including the sharing step:

- [Google Drive connection](google-drive)
- [GitHub connection](github)

## Connection health

Uday syncs connected sources continuously, but connections can degrade in two predictable ways:

| Symptom | What happened | What to do |
|---|---|---|
| Data stops updating | The authorization expired or was revoked on the source side | Open the connection and reconnect it |
| New content never appears | Permissions changed on the source, or the content was never in the selection | Re-check what the connection syncs; re-consent if the source demands it |
| An agent reports a source is missing | The content isn't in a space the agent can reach | Add it to the right space — see [Spaces](../spaces) |

Removing a member does not affect connections — only their access. Revoking the account that authorized a connection, however, breaks it for everyone.

## Connectors available today

| Connector | Syncs | Setup guide |
|---|---|---|
| Google Drive | Folders, files, and spreadsheets you select | [Google Drive connection](google-drive) |
| GitHub | Issues, discussions, and code from repositories you select | [GitHub connection](github) |

Gmail, Google Sheets, and web search work as tools rather than synced data — see [Tools & connections](../../tools).
