---
title: Tools
description: What agent tools are, which ones work out of the box, and which need a connection.
order: 0
---

# Tools

Tools are what let an agent *act*, not just answer: search the web, read your Gmail, update a spreadsheet, file a GitHub issue. Every tool call shows up live in the conversation, so you always see what the agent is doing.

## Tools that work out of the box

These are available to every agent with no setup and no connection:

- **Web search & browse** — the agent searches the web and reads pages. See [Web search & browse](web-search-and-browse).
- **Agent memory** — the agent remembers facts and preferences about you across conversations. See [Agent memory](agent-memory).
- **Knowledge search & extraction** — when your workspace has [data sources connected](../knowledge/connections), agents can search and extract from them. See [Knowledge](../agents/knowledge).

## Tools that need a connection

These tools act on external accounts, so someone has to authorize access first:

| Tool | What the agent can do | Page |
|---|---|---|
| Gmail | Read, label, draft, and send email | [Gmail](gmail) |
| Google Drive | Find, read, create, and edit Docs, Sheets, and Slides files | [Google Drive](google-drive) |
| Google Sheets | Create spreadsheets, read and write cells | [Google Sheets](google-sheets) |
| GitHub | Search, read, create, and comment on issues, PRs, and discussions | [GitHub](github) |

How connections work — your own account vs a shared workspace account — is covered in [Connecting tools](connecting-tools).

The exact set of tools available in your workspace depends on what your admins have enabled. Admins can see and manage everything under [Connections](../admin/connections).

## Adding tools to an agent

Tools are attached in the agent builder — open an agent to edit it, and add tools from its tools section. Tools can also be made available across a whole space (open the space, **Tools** tab, **Add Tools**) or company-wide by an admin.

For the full walkthrough of building an agent, see [Create your first agent](../agents/create-your-first-agent).

## Approvals

Agents don't get to do anything they want with your accounts. Every action has an approval level, and when the level requires it, the run pauses and shows you exactly what the agent is about to do — you approve or reject before it proceeds.

| Level | Behavior |
|---|---|
| **None** | Runs automatically — read-only actions like searching mail or listing files. |
| **Low** | Asks the first time; you can choose **Always allow** so it doesn't ask again for that tool. |
| **Medium** | Asks per set of argument values (for example, a specific group of email recipients); approving once covers identical future calls. |
| **High** | Asks every single time — sending an email, deleting a draft, submitting a PR review. |

Each tool page below lists the approval level for every action.

## Tool pages

| Page | Connection needed? |
|---|---|
| [Connecting tools](connecting-tools) | — the connection model explained |
| [Gmail](gmail) | Yes |
| [Google Drive](google-drive) | Yes |
| [Google Sheets](google-sheets) | Yes |
| [GitHub](github) | Yes |
| [Web search & browse](web-search-and-browse) | No |
| [Agent memory](agent-memory) | No |
| [Web sessions: portal login](web-sessions) | No — enabled per workspace |
| [Run agent](run-agent) | No |
| [Files](files) | No |
| [Wake-ups and reminders](wake-ups) | No |
| [The Computer](computer) | No |

:::tip Just ask
You rarely need to think about tools up front. Ask the agent for an outcome — "find the email with the GST certificate" — and it uses whatever tools it has. If something needs a connection or an approval, it tells you. See [Your first conversation](../start/first-conversation).
:::
