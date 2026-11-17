---
title: Automation
description: Lesson 09 of the Builder track — making agents act on their own with schedules, webhook triggers, and wake-ups.
order: 9
---

# Automation

*Track: Builder. Making agents act on their own: schedules, webhooks, and wake-ups.*

## Schedule triggers

A **trigger** is an event that automatically starts an agent run, managed in the agent builder's **Triggers section**. The most common is a **schedule**: describe it in plain words — "run every day at 9 AM" — and the **natural-language scheduler** generates the cron rule and previews the **next 5 occurrences** before you commit.

Each trigger has a name, an enable/disable switch, the **message sent on every run**, and the **Pod** where its conversations land. Triggers are **per-editor**: you manage your own, while others' stay visible but read-only. Scheduled-run conversations can clutter the sidebar — flip **"Hide triggered"** to tuck them away.

Learn more: [Schedules](../automation/schedules) · [Conversations in Pods](../pods/conversations)

## Webhook triggers

A **webhook trigger** ("Listen for") runs an agent when an external platform sends an event — a form submission, an alert. Optionally **include the raw payload in the prompt** so the agent can act on its contents, and add **payload filters** ("Run only when…") described in natural language so only matching events fire. Each trigger shows its **rate limits** (the daily request allowance it consumes), and a **request history** with statuses: Succeeded, Failed, Not Matched, Rate Limited.

Learn more: [Automation](../automation)

## Webhook sources (admin)

Admins configure **webhook sources** workspace-wide: provider presets or a **Custom Webhook** with secret signing. Each source ships **"How to Use This Webhook"** — ready-made signing instructions to hand to the sending system.

## Wake-ups & delegation

A **wake-up** schedules an agent to resume the *same* conversation later — "check back tomorrow" — with a banner and cancel button in chat. The **Run Agent** tool lets one agent invoke another mid-conversation (you'll see the handoff chip), and **convert to agent** ships a proven conversation as a scheduled agent.

Learn more: [Run Agent](../tools/run-agent) · [Steering conversations](../agents/steering)

:::tip Try it
Take one weekly chore you already do in chat and give it to a scheduled trigger — write the run message as if you were typing the request yourself.
:::
