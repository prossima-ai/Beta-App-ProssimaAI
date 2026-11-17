---
title: Run agent
description: Let one agent delegate work to another — in the background as a sub-agent, or by handing the conversation over entirely.
order: 9
---

# Run agent

Agents can call **other agents as tools**. You add a *run agent* tool to an agent in the builder, pick which agent it delegates to, and choose how the delegation behaves. The tool then appears to the parent agent as `run_<agent name>` — one such tool per configured child.

## Two modes

The choice is made per tool in the agent builder, and it changes the mechanics completely:

| Mode | Builder label | What happens |
|---|---|---|
| **Background** (default) | *Agent runs in the background* | The child agent runs in its own separate conversation and passes its result back. The parent stays in control of the overall response and folds the result into its answer. |
| **Handoff** | *Agent responds in conversation* | The child takes over and responds directly in the conversation, handling the interaction from that point on. The parent tells you it's handing off before it steps aside. |

**Background** is for breaking down complex work: the parent delegates specific research or analysis subtasks and keeps the thread of the conversation. A background child's run happens in its own conversation, kept out of your conversation history — you see the delegation and the result where you asked the question.

**Handoff** is for routing: a front-door agent decides who should handle the request, then hands the whole interaction to the right specialist.

## What gets passed to the child

The parent controls what the child receives:

- **The query** — the actual instruction, plus a short reason for the delegation that shows in the run.
- **Extra tools** — the parent can grant the child additional toolsets for that run, on top of what the child already has configured.
- **Files** — the parent can forward files from the current conversation. Conversation files are copied into the child's run; files belonging to a shared [Pod](../pods) file system pass by reference, since the Pod's files are already shared across its conversations.

What the child does *not* get is the parent's conversation context — the child sees its own knowledge, its own tools, and what the parent passed. Put everything that matters into the query.

## When to split work across agents

- **Different specialties.** A general-purpose front agent delegates deep document analysis, number-crunching, or drafting to a specialist agent built for it.
- **Context hygiene.** A background child burns its own context window on the noisy parts (long documents, verbose tool output) and hands back only the conclusion, keeping the main conversation clean.
- **Routing.** One entry-point agent for the team, with handoffs to the right agent per request — the model of the [default agents](../agents/default-agents) many workspaces build on.
- **Different models.** The child can run on a different model than the parent — a fast parent delegating to a heavier [model choice](../agents/choosing-a-model) for the hard part.

## Visibility and approvals

Delegation itself needs no approval — but the child is a full agent run: its tool calls follow the same [approval levels](.) as anywhere else, and each run consumes credits from the workspace [wallet](../admin/billing/wallet). The child's own connection requirements apply too: a child that needs Gmail needs Gmail connected, whoever calls it.

## Building it

1. Open the parent agent in the [agent builder](../agents/create-your-first-agent).
2. In its tools section, add **Run agent** and pick the child agent.
3. Choose the execution mode — background or handoff.
4. Save and publish.

The child can be any agent you can build — a specialist you wrote, a duplicate of a published agent, or one of the [default agents](../agents/default-agents).

:::tip Keep chains shallow
A child can itself delegate further, but every hop is a fresh agent run that spends credits and adds a step where context can be lost. Prefer one level of delegation with a well-written query over chains of messengers.
:::
