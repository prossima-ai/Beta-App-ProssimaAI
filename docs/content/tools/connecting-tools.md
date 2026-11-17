---
title: Connecting tools
description: Personal vs workspace connections, how the connect prompt appears, who can authorize what, and fixing broken connections.
order: 1
---

# Connecting tools

Connection tools (Gmail, Google Drive, Google Sheets, GitHub) act on real external accounts, so they need authorization exactly once — after that, every agent that has the tool can use the connection. There are two kinds: **personal** and **workspace**.

This page covers the model that applies to every tool; tool-specific setup lives on each tool's page.

## Personal connections

A personal connection links a tool to **your own account** through the provider's consent screen (Google sign-in for the Google tools, GitHub authorization for GitHub). The agent then acts as you:

- Your Gmail — the agent reads your inbox and drafts as you.
- Your Google Drive and Sheets — the agent sees the files shared with you.
- Your GitHub — `@me` in searches means your account.

Personal connections are yours alone. Nobody else in the workspace uses them, and nothing you connect is visible to teammates. Each user connects their own accounts, and each person's agents then act with that person's access.

## Workspace connections

A workspace connection is authorized **once by an admin**, and every member of the workspace then uses it. Use this when the account is shared, not personal:

- A team mailbox (`tenders@yourcompany.com`) connected as the workspace Gmail — every agent that has the Gmail tool works on the same mailbox.
- A shared Drive for company documents.
- The workspace's GitHub integration, which acts as the workspace's GitHub app rather than any individual.

When an admin connects a tool for the workspace, they choose the workspace option in the connect flow, and the consent applies to everyone. Admins can review and manage these under [Connections](../admin/connections).

:::note Which one wins?
If both exist for a tool, agents set up for personal use use your personal connection; tools configured for the workspace use the shared one. When it matters whose account is in play — sending email, `@me` searches — say so in your message or check with the admin who configured the agent.
:::

## How connecting happens in practice

You don't usually go looking for connection settings — the work comes first:

1. You ask an agent to do something that needs a tool, e.g. *"find the email with the GST certificate attachment"*.
2. If the tool isn't connected yet, the run **pauses** and a connect card appears right in the conversation: *"Your agent is trying to use Gmail — **Connect your account to continue.**"* with a **Connect** button (and **Skip**, if you'd rather abandon it).
3. Click **Connect** and approve the provider's own consent screen — Google or GitHub — which lists exactly what will be accessible.
4. The agent picks up where it stopped. No re-asking, no lost context — and the connection persists for future conversations.

GitHub works slightly differently: until it's connected, every GitHub action is refused with a clear not-connected message telling you to connect and retry. See [GitHub](github) for that flow.

You can also connect a tool at any time without waiting to be prompted: open a space, go to the **Tools** tab, and use **Add Tools** / **Connect** on the tool.

Who can authorize what:

| Connection | Who can set it up | Who it serves |
|---|---|---|
| Personal | Any member, for their own account | Only that member |
| Workspace | Admins | Everyone in the workspace |

## Disconnecting

Open the same tool settings and disconnect. The authorization is removed and agents immediately lose access to that account. Disconnecting a workspace connection affects everyone in the workspace — coordinate before doing it. Admins can find all workspace connections in [workspace settings](../admin/connections).

## Troubleshooting

| Problem | What's going on / what to do |
|---|---|
| The agent says the tool isn't connected, but you connected it before | You probably connected a personal connection while the agent uses the workspace one (or vice versa). Check which kind the agent expects, or connect both. |
| A tool starts failing with authorization errors | The grant may have expired or been revoked — e.g. you changed your Google password or revoked access in the provider's account settings. Disconnect and reconnect the tool. |
| Connected the wrong account | Disconnect, then reconnect and pick the right account on the consent screen. |
| The tool doesn't appear for you at all | Your workspace may not have it enabled. Ask an admin — see [Connections for admins](../admin/connections). |
| `@me` searches return unexpected results on GitHub | On a workspace GitHub connection, `@me` is the workspace's app account, not you. See [GitHub](github). |

:::tip Ready to connect a specific tool?
Step-by-step details live on each page: [Gmail](gmail), [Google Drive](google-drive), [Google Sheets](google-sheets), [GitHub](github).
:::
