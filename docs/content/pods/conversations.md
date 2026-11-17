---
title: Conversations in a Pod
description: How conversations work inside a Pod, who sees them, and why scheduled agent runs land in Pods.
order: 2
---

# Conversations in a Pod

Conversations are where the work happens. A Pod conversation is just like a normal [conversation](../start/first-conversation) — mention an agent, attach files, steer it while it runs — with one difference: it lives in the Pod, so the whole team sees it and agents can draw on everything the Pod knows.

## The Conversations tab

The Pod's **Conversations** tab lists its conversations grouped by date. You can:

- filter by **Mine**, **Group**, or **All**;
- search across titles and content;
- **mark all as read** after a few days away.

## Starting a conversation

Type into the Pod's composer — *"Get work done in <Pod>"* — and mention an agent with `@`. The conversation is created inside the Pod, and you can drag files straight into the composer. The agent mentioned first is the one that answers; the Pod's default agent is pre-selected when you don't choose one.

Agents can also start conversations in the Pod themselves. When you ask *"have an agent summarize today's tender updates and post it in this Pod"*, the agent creates a new Pod conversation, hands the work to the right assistant, and the result lands where the team will see it — not buried in your private chat.

## Who sees a conversation

| Pod access | Who sees its conversations |
|---|---|
| **Open** | Everyone in the workspace can read along and join. |
| **Restricted** | Only Pod members and Editors. |

Nothing extra to configure: visibility follows the Pod's access setting (see [Members and roles](members-and-roles)).

## Scheduled runs land in Pods

When an agent runs on a [schedule](../automation/schedules), its runs need somewhere to live. If the schedule targets a Pod, every run creates its conversation **inside that Pod** — next to the team's other work, searchable, and visible to everyone who can see the Pod.

If the schedule isn't attached to a Pod, runs land in the personal conversations of the person who owns the schedule.

:::tip
This is the pattern behind the [tender document collection](../use-cases/tender-doc-collection) playbook: a scheduled sweep runs in a Pod, and each run's conversation — with the files it collected — is right there for the team.
:::

## Files in Pod conversations

Files that come up in a conversation behave like this:

- **Attached files** (dragged into the composer) belong to that conversation.
- **Files the agent generates** — a spreadsheet, a report — appear inline in the conversation, where you can open or download them.
- **Saved to the Pod** — anything worth keeping for the whole team can be written to the Pod's files, where every conversation in the Pod can use it. See [Files](files).

If a useful conversation ends up in the wrong place, it can be moved into the Pod — or out of it to your personal conversations — by asking an agent in that conversation to move it.

## The Pod banner

A Pod can pin one generated artifact — a dashboard, a status frame — as a **banner** that displays at the top of the Conversations tab for everyone. Ask an agent in the Pod to pin a generated frame, or clear the banner the same way.
