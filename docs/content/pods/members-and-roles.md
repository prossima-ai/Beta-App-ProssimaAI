---
title: Pod members and roles
description: Inviting people and agents to a Pod, what Members and Editors can do, and how Restricted visibility works.
order: 1
---

# Pod members and roles

A Pod has two people-roles: **Members** and **Editors**. Everyone in either role can work in the Pod; only Editors can manage it.

| Can do | Member | Editor |
|---|---|---|
| See and join every conversation in the Pod | Yes | Yes |
| Start conversations and talk to agents | Yes | Yes |
| View and work tasks | Yes | Yes |
| Upload, rename, and organize files | Yes | Yes |
| Rename the Pod, edit its description | No | Yes |
| Switch Open / Restricted access | No | Yes |
| Invite, remove, promote, or demote people | No | Yes |
| Manage the Pod's knowledge and default agent | No | Yes |
| Archive or delete the Pod | No | Yes |

The creator of a Pod is always an Editor. Workspace admins hold admin rights over every Pod too — see [Admin controls](admin-controls).

:::note
A Pod always keeps at least one Editor. You can't remove or demote the last one — promote someone else first.
:::

## Inviting people

Open the Pod, go to **Settings → Manage** members, and search by name or email. Add each person as a **Member** or an **Editor**. Invitations show up in the member list until the person accepts.

When you invite someone to a **Restricted** Pod, they gain access on accepting. An **Open** Pod needs no invitation — anyone in the workspace can find it and join by themselves.

In a Pod conversation, you can also just ask an agent to add someone: *"Add priya@company.com to this Pod as an editor."* Agents invite, remove, promote, and demote members on an Editor's behalf.

## Adding agents to a Pod

Agents become part of a Pod in two ways:

- **Scope** — when an agent is made available to a Pod (in the agent builder), members can mention it in the Pod's conversations. See [Create your first agent](../agents/create-your-first-agent).
- **Default agent** — each Pod's settings pick which agent is pre-selected in its composer, so a new conversation starts with the right assistant.

You can also write **instructions for agents** in the Pod's settings: a short charter of house rules that every agent reads before acting in that Pod — naming conventions for files, escalation rules, tone, whatever the team agrees on.

## Removing members

Editors remove people from **Settings → Manage** at any time. Removed members immediately lose access to a Restricted Pod — its conversations, tasks, and files disappear from their view.

People can also leave a Pod themselves (right-click the Pod in the sidebar → **Leave**).

## Restricted visibility, precisely

Who sees what depends on the Pod's access setting:

| Access | Non-members | Members / Editors |
|---|---|---|
| **Open** | Can find the Pod, read along, and join whenever they want. | Full participation. |
| **Restricted** | The Pod doesn't appear for them — its conversations, tasks, and files are invisible. | Full participation; invisible to everyone else. |

This is the main reason to choose Restricted: sensitive material (a bid under preparation, HR documents, a customer escalation) stays inside the invited group, while agents working in the Pod still see everything the members see.

:::tip
Membership and permissions across the workspace — including Pods — is covered for admins in [Spaces](../admin/spaces) and [Governance](../admin/governance).
:::
