---
title: Managing agents
description: The admin view of every agent in the workspace — search and filter, tags, batch edits, editors, hiding default agents, archiving, and what happens to schedules when members leave.
order: 4
---

# Managing agents

The **Manage agents** page is the workspace's agent inventory: every custom agent, every default agent, who edits them, and how much they are used. Open it from **Manage agents** in the conversation sidebar.

If you are looking for how to build an agent in the first place, start with [Create your first agent](../agents/create-your-first-agent).

## Find agents

The page opens with a search box and four tabs:

| Tab | Shows |
|---|---|
| **All** | Every custom agent in the workspace |
| **Editable by me** | Agents you created or are an editor of |
| **Default** | The default agents Uday ships with |
| **Archived** | Archived agents |

Search matches agent names and editors. Two filters narrow the list further:

- **Model** — show only agents on a given model.
- **Tags** — show only agents carrying a tag.

## The table

Each row shows the agent's name and description, its model, its access level, its editors, its tags, usage over the last 30 days, feedback, and when it was last edited. Click a row to open the agent's details; the menu at the end of the row holds the actions.

## Tags

Tags are labels you control. Use them for whatever grouping your team understands — by team, by workflow, by maturity.

- To tag agents in bulk: click **Batch edit** (Admins only), select rows, and pick tags from the bar that appears.
- To filter by tag: use the **Tags** filter above the table.

Tags are shared across the workspace: the ones you see are the ones everyone sees.

## Editors

Every agent has an author and, optionally, a list of editors — the only people besides the author who can change it. The **Editors** column shows who they are.

- To add or change editors, open the agent in the builder and update its editors.
- To take over an agent whose owner has left: as an Admin, use **Edit** in the agent's row menu. Admins can open any agent in the builder from this page, including to add themselves or a teammate as an editor.

## Hide a default agent

Default agents — the ones under the **Default** tab — can be hidden from your workspace if they are noise. Each default agent has a toggle in its row:

1. Switch to the **Default** tab.
2. Flip the toggle on the agent's row off. The agent disappears from everyone's picker.

Flip it back on to unhide. The support agent **@help** cannot be hidden. See [Default agents](../agents/default-agents) for what each of them does.

## Archive agents

Archiving removes an agent from use without deleting its history:

1. Open the menu on the agent's row.
2. Choose **Archive**.

Archived agents sit under the **Archived** tab and can be restored. You can archive any agent as an Admin; otherwise only agents you can edit.

:::caution Removing a member stops their scheduled agents
When you remove someone from the workspace — from **Admin > People** — every trigger and schedule they had created is deleted, including schedules on shared agents. The agents themselves keep running when used interactively, but nothing runs on their schedule anymore. If a departing member owned an important automation, re-create its schedule under someone who stays, via the agent's settings. See [Schedules](../automation/schedules).
:::

## Watch how agents are used

For questions like "which agents does the team actually use" or "where are credits going", ask **@analyst** — the admin-only agent that answers questions about workspace usage — or check **Admin > Analytics** for adoption across the workspace.
