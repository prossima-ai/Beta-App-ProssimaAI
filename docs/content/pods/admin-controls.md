---
title: Pods for admins
description: Who can create Pods, how Restricted Pods behave for admins, and what archiving or deleting a Pod does to its content.
order: 5
---

# Pods for admins

Pods are designed to be created by the people doing the work, with admins keeping oversight. This page covers the controls that matter from the admin seat.

## Who can create Pods

Any workspace **member** can create a Pod — no admin role required. Creation doesn't need a ticket; people spin up Pods as work demands, choose Open or Restricted themselves, and invite their teams.

If your organization needs tighter control over who can open shared spaces, that's part of the wider [Spaces](../admin/spaces) model — and the trade-offs are discussed under [Governance](../admin/governance).

## Admin visibility and Restricted Pods

Workspace admins hold **admin rights over every Pod**, including Restricted ones they're not a member of — enough to manage, archive, or delete any Pod in the workspace.

What admins don't automatically get is the day-to-day member view of a Restricted Pod's conversations; those belong to the invited team, which is the point of the setting. To follow the work inside, join the Pod — or ask its Editor to add you.

Membership itself stays with the Pod's Editors: they invite, remove, and promote or demote members. There's no separate admin approval step for membership changes; oversight happens through your workspace's [governance](../admin/governance) practices.

## Open Pods and workspace policy

Any Editor can flip a Pod between Open and Restricted. Open Pods are subject to workspace policy — everything in an Open Pod is readable by the entire workspace, so treat that as the default exposure when teams share sensitive material. When in doubt, guide teams toward Restricted for anything confidential.

## Archiving a Pod

**Archive** takes a Pod out of everyone's way without throwing anything away:

- the Pod disappears from the sidebar and Pod lists;
- its conversations, tasks, and files stay stored — nothing is deleted;
- its settings can't be changed while it stays archived.

**Unarchive** brings the Pod back exactly as it was. Archive is the right move for finished projects you might revisit — a closed tender, last quarter's review.

## Deleting a Pod

**Delete** is permanent and removes the Pod with everything in it:

- its **conversations** are deleted;
- its **tasks** are deleted;
- its **files** are deleted;
- agent **runs** still working in the Pod are stopped;
- the Pod's knowledge disappears from agents that referenced it.

There is no undo. Only Pod Editors or workspace admins can delete a Pod, and the Pod's settings ask for explicit confirmation first.

:::caution
Prefer archiving. Delete only when the content itself must go — retention cleanups, data that must not exist anymore. For retention policy across the workspace, see [Governance](../admin/governance).
:::

## Where admins manage Pods

Admins can see the workspace's spaces and agents in the [admin section](../admin): [Spaces](../admin/spaces) for the space model, [Agents management](../admin/agents-management) for which agents exist and where they're available, and [Connections](../admin/connections) for the connected accounts (Gmail, Drive, …) that Pod agents may rely on.

:::tip Need help?
The [@help](../support) agent answers product questions inside the app.
:::
