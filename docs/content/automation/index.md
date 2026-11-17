---
title: Automation
description: Agents that run without you — scheduled runs today, webhook triggers documented soon.
order: 0
---

# Automation

Agents don't only answer when you write to them. Uday can start an agent on its own:

- **[Scheduled runs](schedules)** — an agent runs on a recurring schedule you describe in plain language: every weekday at 9, once a week on Monday morning, hourly through business hours.
- **Webhook triggers** — an agent runs when an external system sends it an event, like a form submission or an alert. Webhook triggers work in the product; their page in these docs is coming.

## What every automation has in common

- **Each run is a real conversation.** When a trigger fires, Uday starts a new conversation with the agent, opening with the message you configured. You can open the run, read what the agent did, and reply to it.
- **Runs land where the trigger says** — by default in the trigger editor's conversation history, or inside a Pod when one is selected. See [Scheduled runs](schedules).
- **Each run spends credits.** An automated run is a normal agent run — it consumes credits from the workspace wallet, so frequent schedules cost more: [The credit wallet](../admin/billing/wallet).
