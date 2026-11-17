---
title: Go Deep
description: The Go Deep skill — handing a question to thorough multi-step research across company data, databases, and the web, and what it costs.
order: 8
---

# Go Deep

Go Deep is a skill that turns any agent into a researcher. When it kicks in, the question is handed to deep-dive capabilities: a planning agent breaks the work into parallel research tasks, sub-agents execute them across your company data, databases, and the web, and the findings come back together in your conversation. Thorough — and honest about it: runs "may take several minutes".

## When to use it

Reach for Go Deep when the question genuinely spans sources and steps:

- "Compare this tender's technical requirements against our last three bids — where do we usually lose points?"
- "Research how the new procurement rules changed EMD waivers, and check our policies folder for conflicts."
- Any multi-part analysis where a single answer would feel thin.

Skip it for quick lookups — a direct question with content search answers in a fraction of the time and cost.

## Three ways it triggers

1. **The agent decides.** With Go Deep attached, agents are told to enable it for complex or research-heavy questions — and to switch it on *midway* when a run turns out bigger than it looked.
2. **You ask for it.** "Go deep on…" or "do a thorough analysis of…" in any conversation with an agent that has the skill.
3. **You attach it.** In the builder, add the **Go Deep** skill from the agent's capabilities — it then inherits everything the agent already knows (its knowledge sources carry over to the research).

## What happens while it runs

The conversation shows the work: sub-agents launching, searching your data sources, querying databases, browsing the web — several tasks can run in parallel. Pages read during the research are saved as files in the conversation, so the source material stays available after the run.

## What it costs

Go Deep trades time and usage for depth: runs take minutes instead of seconds, and each sub-agent is a full agent loop of its own — model calls, searches, queries. Use it where thoroughness pays for itself; for recurring simple questions, a well-instructed agent without it is cheaper and faster.

:::note Admins can turn it off
If Go Deep isn't available in your workspace, an admin may have disabled the deep-dive agent it rides on (Builder → Agents → **Default** tab). See [Default agents](default-agents).
:::

## Results come back into the conversation

When the research completes, the agent synthesizes the sub-agents' findings into one answer in your conversation — with the sources it used. From there it's ordinary conversation: challenge a conclusion, ask it to expand one branch, or steer a follow-up exactly like any other run (see [Steering conversations](steering)).
