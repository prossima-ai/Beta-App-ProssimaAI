---
title: Roles, groups & permissions
description: What Admins, Builders, and Members can do in a Uday workspace, how groups work, and how restricted spaces limit access.
order: 2
---

# Roles, groups & permissions

Every member of a workspace has exactly one role. Roles decide what a person can manage; [spaces](spaces) decide what data and agents they can see. You need both to reason about access.

## Roles

| Role | Who it is for | What they can do |
|---|---|---|
| **Admin** | The people who run the workspace | Use and create agents, and manage settings, members, spaces, connections, tools, billing, and API keys. |
| **Builder** | People who build shared resources | Use and create agents, manage folders in the company space, and attach tools to spaces. |
| **Member** | Everyone else | Use agents and create their own agents in conversations. |

To change someone's role:

1. Go to **Admin > People**.
2. Click the role next to the member's name.
3. Choose the new role.

:::note Only Admins can make or unmake Admins
The Admin role can be granted, changed, or revoked only by another Admin. A workspace must always keep at least one Admin.
:::

Some workspaces also have a **Manager** role, which can manage members and view analytics without full administrative control. It appears in the role menu only where Prossima has enabled it for the workspace.

## Permission matrix

| Action | Admin | Builder | Member |
|---|---|---|---|
| Use agents in conversations | Yes | Yes | Yes |
| Create agents | Yes | Yes | Yes |
| Edit a shared agent | Any agent | If an editor of it | If an editor of it |
| Archive an agent | Any agent | If an editor of it | If an editor of it |
| Invite members and change roles | Yes | No | No |
| Connect workspace data sources | Yes | No | No |
| Add data to open spaces | Yes | Yes | No |
| Attach tools to a space | Yes | Yes | No |
| Remove tools from a space | Yes | No | No |
| Attach tools to **Company Data** | Yes | No | No |
| Create, rename, and delete spaces | Yes | No | No |
| Manage billing and buy packs | Yes | No | No |
| Create and revoke API keys | Yes | No | No |

For Builders and Members, editing a shared agent is tied to the agent, not the role: an agent can be edited by its author and by the people listed as its editors. Admins can open any agent for editing. See [Managing agents](agents-management).

## Groups

A group is a named set of members. Uday uses groups behind the scenes to decide who can reach a space:

- Every workspace has one group containing all members. It is what makes **Company Data** and open spaces visible to everyone.
- Each restricted space has its own group — the people you add as space members.
- Each agent has an editors group — the people allowed to change it.

You manage groups indirectly, by adding people to a space or to an agent's editors. API keys can also be scoped to the groups of specific spaces — see [API keys](api-keys).

## Restricted-space access rules

Restricted spaces are the one place where being an Admin does not mean seeing everything.

| Person | Can see the space's data | Can manage the space |
|---|---|---|
| Space member | Yes | Only if also an Admin |
| Admin who is a member | Yes | Yes |
| Admin who is **not** a member | No | Yes |
| Builder or Member who is not a member | No | No |

Two consequences are worth knowing:

- **Admins keep administrative rights on every restricted space.** An Admin who is not a member can still rename the space, change its membership, manage its tools, and delete it — but cannot read its contents. Uday asks for confirmation before you change a space you don't belong to, and records the change.
- **Non-members don't see the space at all.** It does not appear in their Spaces list, and its data never reaches their agents.

## How space membership gates agents

An agent can only use the data and tools of the spaces it draws from, and a person can only use an agent if they can reach all of those spaces.

- An agent built only on **Company Data** and open spaces is available to everyone.
- An agent that uses data or tools from a restricted space is available **only to that space's members**. Everyone else will not find it in the agent picker.

This is why an agent can work for you and be invisible to a colleague: the agent is not broken, your colleague is not in the space. Add them to the space, or rebuild the agent on data they can reach.

:::tip Plan spaces before agents
It is much easier to decide which data is restricted before you build agents on it than to untangle access afterwards. See [Spaces](spaces).
:::
