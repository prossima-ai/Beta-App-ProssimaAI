---
title: Scheduled runs
description: Give an agent a recurring job — describe the schedule in plain language, confirm the generated rule, and let it run.
order: 1
---

# Scheduled runs

A schedule trigger runs an agent for you on a recurring schedule — "every weekday at 9am, check for new tenders and summarize what changed". You describe the frequency in plain language; Uday turns it into a precise schedule rule and confirms it with you before saving.

## Create a schedule

1. Open the agent in the [agent builder](../agents/create-your-first-agent).
2. In the **Triggers** section, add a new **Schedule** trigger.
3. **Describe the frequency in plain language**, for example:
   - `every weekday at 9am Asia/Kolkata`
   - `every Monday at 10`
   - `every day at 18:30`
4. As you type, Uday generates the schedule and shows it back to you: the exact rule it will follow, the timezone it will use, and the **next five occurrences**. Check that they match what you meant. The timezone defaults to yours; name one explicitly if the schedule should follow another.
5. Give the trigger a **name** and, optionally, the **message each run starts from** — this is the agent's instruction for every run ("Check for new tenders and summarize what changed since yesterday").
6. Optionally, choose a **Pod** for the runs to land in (see below).
7. Save — and publish the agent when you're done editing.

:::note Hourly minimum
The plain-language generator won't create schedules more frequent than hourly — "every 30 minutes" is rejected with a clear message. Phrase recurring checks at hourly or coarser frequency.
:::

## Where runs appear

Each time the schedule fires, Uday creates a new conversation for the run:

- **By default**, runs land in the conversation history of the person who created the trigger.
- **When a Pod is selected** — and it's a project Pod — runs land inside that Pod, where the whole team can see them.

If the selected Pod becomes inaccessible, runs fall back to the editor's conversations.

## Whose trigger is it?

Schedules belong to their editor. Each editor manages their own triggers for an agent; other editors can see them but not change them. Removing the editor's membership from the workspace removes their triggers, and the runs stop.

## Editing, pausing, removing

- **Enable or disable** a trigger from the agent's Triggers section — a disabled schedule stops firing until re-enabled.
- **Edit** the schedule, the message, or the Pod at any time; changes apply to future runs.
- **Remove** the trigger to stop the runs permanently.

## Limits and cost

There is no fixed daily cap on runs — but every run is a full agent run that consumes credits from the workspace wallet, so a frequent schedule is a real cost decision.

:::warning Each run spends credits
Every scheduled run consumes credits. Before enabling a frequent schedule — hourly, or several times a day — check the wallet balance and what a typical run of the agent costs: [The credit wallet](../admin/billing/wallet).
:::

:::tip A real pattern: the document collector
A team here runs a document-collector agent on business hours: **every hour from 9:00 to 18:00, Monday to Saturday**. Each run sweeps the team mailbox for new messages with attachments, stores the attachments in the run's conversation, sends a short acknowledgment for expected replies, and reports only *new* items — the agent keeps a ledger of what it has already collected, so you never read the same summary twice.
:::
