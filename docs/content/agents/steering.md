---
title: Steering conversations
description: Control while an agent runs — watch each step live, redirect mid-run, stop without losing progress, run several agents in turn, and retry failures.
order: 4
---

# Steering conversations

An agent run isn't a black box you wait on. You watch every step, change direction while it works, stop it at any point, and retry when something went wrong — the conversation always stays intact.

## See the steps as they happen

While an agent runs, the conversation shows what it's doing live: each search of your data sources, each tool call, each intermediate thought, each generated file. Nothing happens invisibly, so you can judge early whether the run is on track.

## Redirect it mid-run

Send another message while the agent is still working — "focus on the 2026 tenders only", "skip the financials" — and the run takes the new direction as soon as it processes your message.

- If you're patient, the agent finishes its current step and picks up your instruction naturally.
- If you want it *now*, the stop button becomes **Skip**: it interrupts the current step and jumps straight to your pending message.

Either way, the agent sees the full conversation — your steering message included — for the rest of the run.

## Stop without losing progress

At any point, **Stop** halts the run (with several agents running at once, it's **Stop all**). Whatever the agent already produced stays in the conversation — partial answers, retrieved documents, drafted files — and you can continue from there, mention another agent, or start over with a sharper question.

## Several agents, one conversation

A conversation isn't limited to one agent. Mention several in a single message — `@tender-scout summarize the new notices`, `@bid-desk draft our eligibility view` — and each takes its turn, seeing what the others produced before it. That's the cheapest way to build a pipeline: one agent extracts, the next writes.

## Retry a failed run

If a run fails — a model error, an interrupted step — the error appears in the conversation with a **Retry** button. Fix what you can first (connect a missing tool, wait out a provider hiccup, see [Troubleshooting your agent](troubleshooting)), then hit **Retry** and the agent re-runs from that message. You can also re-run any completed agent reply from its message actions when you want a fresh take on the same question.

:::tip Steering is normal usage
Don't save corrections for later. The cheapest fix for a run going sideways is a message *now* — agents fold it in without losing what already happened.
:::
