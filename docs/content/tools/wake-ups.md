---
title: Wake-ups and reminders
description: Ask an agent to wake itself later — check back on something, remind you, or poll until a condition is met.
order: 11
---

# Wake-ups and reminders

A wake-up is an agent-scheduled callback: at a time you choose, Uday posts a message into the conversation that re-invokes the agent with the context it left for itself. It's how a conversation picks itself back up — "check tomorrow whether the EMD arrived", "remind me an hour before the bid deadline", "keep polling the portal until the status changes".

You don't configure wake-ups anywhere — you ask for them mid-conversation, and the agent schedules one:

```
@agent Check every weekday at 9 whether the tender closing dates changed, and tell me only if they did
```

The agent schedules the wake-up with a short, user-facing reason (you'll see it in the UI and in the wake-up message, so the agent knows why it woke), and shows up again each time it fires.

## When a wake-up can fire

The `when` of a wake-up takes three forms:

- **A relative duration** — "in 2h", "in 30m", "in 1d".
- **An absolute timestamp** — ISO 8601, e.g. `2026-12-01T09:00:00Z`.
- **A cron expression** — 5-field, e.g. `0 9 * * MON-FRI` for every weekday at 9. `#` and `L` qualifiers are not supported. Cron wake-ups need a timezone; if you don't name one, yours is used.

## Rules and limits

- **One active wake-up per conversation.** To schedule a new one, the agent cancels the old one first — ask it to "replace the reminder with …" and it handles both.
- **One-shot wake-ups reach at most 31 days out.** For anything longer-lived, use a schedule.
- **Recurring (cron) wake-ups stop after 32 fires.** They're for finite follow-ups, not forever-jobs — an unbounded recurring job belongs to a [scheduled run](../automation/schedules), which is configured in the agent builder with no fire cap.
- **Approvals.** Scheduling a wake-up asks for your approval — first time only (with an always-allow option) on credit-priced plans, every time on legacy plans. Listing and cancelling never asks.

## Managing wake-ups

Ask in plain language — the agent does the tool calls:

```
@agent What reminders do you have set?
@agent Cancel the portal-check reminder
```

`list_wakeups` shows each wake-up's status and schedule (including pending, fired, cancelled, and expired ones — useful for finding an ID), and `cancel_wakeup` stops one by ID. Cancelling an already-fired or expired wake-up is a harmless no-op.

## Actions

| Action | What it does | Approval |
|---|---|---|
| `schedule_wakeup` | Schedule the callback: `when` (relative, ISO timestamp, or 5-field cron), a user-facing `reason`, and a `timezone` for cron. | See above |
| `list_wakeups` | List wake-ups with status, schedule, and reason — and the IDs needed to cancel. | None |
| `cancel_wakeup` | Cancel a wake-up by ID. | None |

Approval levels are explained in [Tools](.).

## Wake-ups vs schedules

Both make an agent run later; they differ in who owns them:

| | Wake-up | [Scheduled run](../automation/schedules) |
|---|---|---|
| Created | Mid-conversation, by the agent | In the agent builder, by an editor |
| Scope | That conversation | The trigger editor's conversations, or a Pod |
| Lifetime | One active per conversation; cron capped at 32 fires | Runs until disabled or removed |
| Best for | Follow-ups inside a working session | Standing recurring jobs, unattended |

A typical split: a **schedule** drives the standing daily tender sweep, and a **wake-up** inside a conversation handles "ping me when the bank slip lands today".
