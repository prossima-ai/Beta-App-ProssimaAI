---
title: Pod tasks
description: The shared task list in a Pod — creating tasks, assigning them, and letting agents pick them up.
order: 3
---

# Pod tasks

A **task** is an assignable work item that lives in the Pod: a short description, one assignee, an optional deadline and priority, and a status. Tasks are how shared work becomes trackable — instead of "someone should chase the GST certificate", there's a task with a name and a date on it.

Tasks and conversations connect: when someone (or an agent) starts working a task, the work happens in a Pod conversation, and the task links back to it.

## The Tasks tab

The Pod's **Tasks** tab is the shared list. Each task shows its assignee, deadline, and priority, and you can filter by person and time period to see what's yours, what's overdue, and what's coming up.

## Creating tasks

Two ways:

- **By hand** — add a task in the Tasks tab: description, assignee, deadline, priority.
- **Through an agent** — in any Pod conversation: *"Create a task for Ravi to upload the EMD receipt by Friday, priority P1."* Agents can create several tasks at once, and can attach source links (the email thread, the issue) so the task carries its context.

Priorities run from **P0** (urgent) to **P3** (low). Tasks can also be left **unassigned** until someone picks them up.

## Assigning work

A task is assigned to a **person** — a Pod member. Anyone in the Pod can see every task; the assignee sees it in their filter.

To give the work to an **agent**, keep the person as the owner (or leave it unassigned) and let an agent do the task — that's the next section.

## Agents working tasks

In the Tasks tab, **Start working on a task** (or *"start working on the EMD task"* in a conversation) hands the task to an agent: it opens a conversation in the Pod with the task's description and any extra instructions you add, and the agent gets to work. The task links to that conversation, so the trail from *assigned* to *done* is one click deep. If the task already has a linked conversation, the agent reuses it instead of starting a new one.

The agent reports what it did, and when the task is finished it marks the task done — recording a short rationale so the list tells you not just *that* it closed, but *why*.

## Status flow

A task moves through three statuses:

| Status | Meaning |
|---|---|
| **To do** | Created, not started. |
| **In progress** | Someone — often an agent — is working on it. |
| **Done** | Completed, with a recorded rationale. |

Status changes come from people in the Tasks tab or from agents as they work.

## Agents working tasks on a schedule

The real leverage: combine tasks with [schedules](../automation/schedules). An agent that runs on a schedule inside the Pod can check the task list each run — pick up new tasks, chase overdue ones, close what's finished. The [tender document collection](../use-cases/tender-doc-collection) playbook runs exactly this loop: requested documents become tasks, and a scheduled agent keeps them moving until every request is filled.

:::note Experimental: suggested tasks
Pods can suggest tasks automatically. When **Suggest tasks** is on in the Pod's settings, the default knowledge agent periodically reviews the Pod's conversations and connected sources and adds suggested tasks to the list. Turn it off if you only want tasks you create yourself.
:::
