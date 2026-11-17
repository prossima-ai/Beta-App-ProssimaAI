---
title: Include data
description: Putting recent documents directly into the agent's prompt — when it beats search, how the time range works, and the context-window cost.
order: 2
---

# Include data

The **Include all data** processing method does something simpler and stronger than search: when the agent runs, it retrieves the **most recent documents** from the selected sources — newest first, up to a retrieval limit — and puts their full content directly into the prompt. No retrieval decisions, no similarity matching: the documents are simply *there*, whole, every run.

## When to use it

| Situation | Why include data wins |
|---|---|
| A small set of documents must *always* be considered | Policies, specs, this quarter's price list — search can rank them second on an unlucky question; inclusion can't skip them. |
| The documents change often, and only the latest matters | Newest-first retrieval means the agent always sees the current version, without you re-curating anything. |
| Questions span the whole document, not a passage | "Summarize this notice" needs the full text anyway; search would return fragments. |

And when *not*:

- **Large or growing corpora** — inclusion is capped by size, so an archive of thousands of documents belongs in [content search](search) instead.
- **Spreadsheet/table data** — included documents don't carry table contents; use a table-based knowledge entry for structured data.
- **One-question-one-needle workloads** — search is cheaper and usually enough.

## Configuring it

In the agent builder, add a knowledge entry with the **Include all data** method, then:

1. **Select the sources** — the data sources (or folders within them) to pull from.
2. **Set the time range** — how far back "recent" reaches.
3. **Describe the data** — the description tells the agent what this injected context is and when to lean on it.

## The context-window cost

Every run pays for the included documents in full: they occupy context alongside the conversation, retrieved passages, and tool output, and every model has a finite window. A modest set of current documents is cheap; pointing inclusion at a firehose crowds out everything else the agent needs to do. Keep the time range tight and the sources few — if you find yourself widening the range to "catch everything", that workload wants [content search](search).

:::tip Combine both
Agents aren't limited to one method. A common shape: include the two documents that always matter (current policy, active spec) *and* attach content search over the full archive for everything else.
:::
