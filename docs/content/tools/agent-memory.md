---
title: Agent memory
description: Agents remember facts, preferences, and ledgers about you across conversations — ambient, private to you, and editable any time.
order: 7
---

# Agent memory

Agents can remember things about you between conversations — your preferences, standing instructions, the state of recurring work. Memory is **ambient**: every agent has it from the start, with no setup and no connection. When you come back tomorrow, the agent picks up where it left off instead of starting from zero.

## How it works

During a conversation, an agent can save entries to its memory — one concise note per fact — and recall them at the start of later runs. It typically records:

- **Preferences** — "quotes in INR", "summaries as bullet points, max five".
- **Standing context** — "we bid only on railway tenders above ₹5 Cr".
- **Working state** — ledgers of what's already been done, so recurring jobs don't repeat themselves.

## Memory is personal to you

Memory entries belong to the pair **you + that agent** — not to the workspace. Each person who talks to an agent builds their own memory with it: your teammate's memory with the same agent is separate from yours, and nothing you ask an agent to remember about yourself leaks into someone else's conversations.

You always have the final say:

```
@agent What do you remember about me?
```

Ask that any time — the agent lists its memory entries, numbered. Then edit them in plain language: *"forget entry 3"*, *"update the pricing preference to USD"*, or *"remember that EMD deadlines go on my calendar"*.

## Actions

These run quietly as part of the agent's work (no approval prompts — memory is the agent's own notebook about you):

| Action | What it does |
|---|---|
| `retrieve` | Recall the current user's saved memory entries. |
| `record_entries` | Save new entries — one concise string per preference, fact, or note. |
| `edit_entries` | Rewrite an entry by its displayed index. |
| `erase_entries` | Delete entries by index — "forget this". |
| `compact_memory` | Deduplicate and tighten entries when memory grows repetitive. |

## Examples

**The fetched-tenders ledger** (a real pattern from this product):

```
@agent From now on, track every tender you've already reported to me. Each time I ask for new tenders, show only ones NOT already reported — plus a note of how many you skipped
```

The agent records each reported tender number in memory, filters against the ledger on every run, and mentions what it skipped. When a *corrigendum* arrives for an already-reported tender, that counts as new — the agent reports it as an update. Explicit overrides ("show everything again", "re-check tender 2026/RRB/417") bypass the filter for that run.

:::note Shared agent, separate ledgers
Because memory is per-user, a ledger like this is yours alone. If two teammates run the same tender-scout agent, each gets their own "already reported" list — usually what you want, but worth knowing.
:::

**Preferences that stick:**

```
@agent Remember that all cost estimates for me should be in INR crore, and I always want the EMD amount called out separately
```

**Clean up:**

```
@agent Forget what you saved about my formatting preferences — we're changing the template
```

## Limitations

- Memory is scoped to you *and* the specific agent — a brand-new agent starts empty, and memory doesn't transfer between agents.
- Agents record what's useful, not transcripts — memory holds distilled entries, not full conversation history.
- Very long-running ledgers benefit from an occasional *"tidy up your memory"* — the agent deduplicates and compacts entries.
