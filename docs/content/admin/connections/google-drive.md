---
title: Google Drive connection
description: Admin setup for the Google Drive connection — consent, selecting what syncs, sharing folders into spaces, and fixing expired tokens.
order: 1
---

# Google Drive connection

Connecting Google Drive makes your Drive content searchable by agents: pick folders once, and Uday keeps them in sync. Setup takes about five minutes, most of it choosing folders.

## Before you start

- You must be an **Admin** of the workspace.
- Sign in to a Google account that can see everything you want to sync — usually a shared team account rather than a personal one. The connection can never see more than that account can.

## Connect Drive

1. Go to **Spaces > Administration > Connections**.
2. Click **Add Connections** and choose **Google Drive**.
3. Approve Uday's access request on the Google consent screen.

:::note The consent is read-only
Uday asks for read access to the files you select, their metadata, and their labels. It does not request permission to write or delete anything in your Drive, and syncing never modifies your files.
:::

## Choose what syncs

After consent, pick the folders Uday should sync. Selection is granular: you can include an entire shared drive, one folder, or a single document, and spreadsheets inside the selection are included.

Two rules of thumb:

- **Select less than you think you need.** Everything selected must be appropriate for every space it might reach. You can always widen the selection later.
- **Prefer shared drives for team content.** Content in a shared drive stays reachable even if a personal account leaves the company.

Changes sync automatically — new files added inside a selected folder appear in Uday without any re-upload, and files removed from Drive are cleaned out of the index.

## Share it into a space

Syncing is not sharing. Until you complete this step, the data is visible to Admins only.

1. Open the space that should hold the Drive content — **Company Data** for the whole company, or a [restricted space](../spaces) for a smaller group.
2. Add the connection's folders to the space.

:::caution Synced is not shared
The single most common Drive setup problem is stopping after the consent screen. If members report that an agent can't find a document you know was synced, check that its folder was added to a space both the agent and those members can reach.
:::

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Data stops updating | The authorization expired or was revoked on the Google side | Open the connection under **Administration > Connections** and reconnect it |
| Reconnecting doesn't restore the data | The consenting account lost permission to the content, or a different account was used | Reconnect with an account that can see the content; Google will ask for consent again |
| A folder never appears | It sits outside the selected folders | Edit the connection's selection to include it |
| An agent can't see Drive data a member can | The folder is in a space the agent doesn't draw from | Add the folder to a space the agent uses — see [Spaces](../spaces) |

## Related pages

- [Google Drive as a tool](../../tools/google-drive) — letting agents browse and fetch Drive files on demand
- [Google Sheets](../../tools/google-sheets) — reading and writing spreadsheets as a tool
- [Giving agents knowledge](../../agents/knowledge) — the full picture of what agents can read
