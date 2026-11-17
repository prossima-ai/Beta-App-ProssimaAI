---
title: Spaces
description: How open and restricted spaces work in Uday — the default Company Data space, creating spaces, adding data, managing members, and what deleting a space does.
order: 3
---

# Spaces

A space is a container for data and tools. Spaces are how you decide who — and whose agents — can reach what. Getting them right early saves you from untangling access later.

## Open and restricted spaces

| | Open space | Restricted space |
|---|---|---|
| Who can see its data | Every member of the workspace | Only the members you add |
| Who can add data | Admins and Builders | Members of the space |
| Who can manage it | Admins | Admins |
| Where it appears | Under **Open Spaces** for everyone | Under **Restricted Spaces**, for its members and for Admins |

Use open spaces for knowledge the whole company should share. Use restricted spaces for anything sensitive: finance, HR, a single client's documents.

## The default space: Company Data

Every workspace starts with one space named **Company Data**. It has three properties worth remembering:

- **Everyone is a member.** Anything you put in it is readable by every member and usable by their agents.
- **It cannot be deleted or made restricted.**
- **Only Admins can attach tools to it**, because a tool attached there becomes available workspace-wide.

:::caution Company Data means the whole company
Before you add a connection to **Company Data**, check that every folder in it is appropriate for every member — including people who join later.
:::

## Create a space

Only Admins can create spaces.

1. Go to the **Spaces** tab.
2. In the sidebar, find the **Open Spaces** or **Restricted Spaces** heading, depending on the kind you want.
3. Click **New** next to it.
4. Enter a name. Space names must be unique in the workspace.
5. For a restricted space, leave **Restricted access** on and add at least one member. Uday adds you automatically.
6. Click **Create**.

You can switch a space between open and restricted later from its settings.

## Add data to a space

A space can hold two kinds of data:

| Kind | What it is | How it gets there |
|---|---|---|
| **Connections** | Content synced from a connected source such as Google Drive or GitHub | An Admin connects the source, then adds it to the space |
| **Folders** | Files you upload directly | Created and filled inside the space |

For connections there are always two steps, and the second is easy to forget:

1. **Connect** the source in **Spaces > Administration > Connections**. See [Connection management](connections).
2. **Add** the folders you want to the space where people should see them.

:::caution Synced is not shared
A connected source is invisible to members until you add it to a space. If an agent "can't find" a document you know was synced, check that its folder was added to a space the agent — and the person using it — can reach.
:::

The same folder can be added to more than one space. Add a narrow selection to each space rather than the whole source to all of them.

## How spaces gate what agents can see

An agent has no access of its own. It reads through the spaces its knowledge and tools come from, on behalf of the person talking to it.

- Data in **Company Data** or an open space is available to any agent, for any member.
- Data in a restricted space is available only to agents built on that space, and those agents are usable only by the space's members.

So moving a folder into a restricted space does two things at once: it hides the data from non-members, and it hides every agent that depends on that data from them too. See [Roles, groups & permissions](governance) for the full rules.

## Manage members of a restricted space

1. Open the space and open its settings — the sheet is titled **Space Settings**.
2. Under **Restricted access**, add or remove members.
3. Click **Save**.

Removing someone takes effect immediately: they lose the space's data and every agent that depends on it.

As an Admin you can manage the membership of a restricted space you don't belong to. Uday asks you to confirm first and logs the change. You still won't be able to read the space's contents unless you add yourself as a member.

## Rename or delete a space

Open **Space Settings** to rename a space. Renaming is safe: agents, data, and membership are unaffected.

Deleting is not safe.

:::caution Deleting a space cannot be undone
Deleting a space permanently removes it and everything that was added to it. Agents that rely on its data or tools are affected. Before you confirm, Uday shows how many agents depend on the space — read that number, and re-home those agents first.
:::

To delete a space:

1. Open **Space Settings**.
2. Click **Delete space**.
3. Review the warning about affected agents, then confirm.

Only Admins can delete spaces, and **Company Data** cannot be deleted.
