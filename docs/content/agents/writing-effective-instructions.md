---
title: Writing effective instructions
description: A framework for agent instructions — role, task, constraints, output format — with a worked example, anti-patterns, and how to iterate with the Sidekick.
order: 3
---

# Writing effective instructions

Instructions are the text your agent re-reads on every run — its standing orders. Everything else (tools, knowledge, model) is capability; instructions decide what it actually *does* with that capability. A good agent usually owes more to well-written instructions than to any other setting.

## When to invest

Write careful instructions when the agent has a recurring job with a repeatable shape: report on new tenders, triage a support inbox, draft weekly summaries. For loose, one-off questions, a default agent in a plain conversation often beats a purpose-built one.

## The framework

Four blocks, in this order. Use the editor's headings and XML-tag blocks (type `/`) to keep them visually separate — the model reads the structure too.

| Block | What it answers | Example line |
|---|---|---|
| **Role** | Who the agent is, for whom. | "You are the tender-tracking assistant for the bid desk." |
| **Task** | What it does, step by step, when invoked. | "When asked for new tenders: recall the ledger, fetch notices, report only ones not previously reported." |
| **Constraints** | The rules it must never bend. | "Never initiate outgoing email except acks and reminders. One reminder per request per 7 days." |
| **Output format** | The exact shape of its answers. | "A table with columns: tender no, title, closes, value, link. Then one line: how many known tenders were skipped." |

Two habits make the framework work:

- **Read your instructions as a new contractor would.** If a stranger couldn't follow them without asking you a question, the model can't either.
- **Be literal about boundaries.** "Be concise" is a wish; "reply in at most 10 bullet points, one line each" is an instruction.

## Worked example: a tender-tracking agent

Here's the shape of a real working agent that reports government tender notices arriving by email — the kind of recurring job Uday is built for:

```text
<role>
You track tender notices for the bid desk. You maintain a fetched-tender
ledger in agent memory and are the single source of truth for what has
already been reported.
</role>

<task>
When asked for new tenders:
1. Recall the fetched-tender ledger.
2. Search the connected mailbox for tender notices from the last 7 days.
3. Report ONLY tenders whose number is not already in the ledger.
4. Append one line per reported tender to the ledger: number, title, close date.
Corrigenda or changed dates for known tenders count as new information —
report them as "corrigendum for <tender no>".
</task>

<constraints>
- Never report a tender already in the ledger unless explicitly asked for
  previous data.
- Do not draft or send outgoing email; summarize only.
- If the mailbox search returns nothing, say so in one sentence — never
  invent notices.
</constraints>

<output_format>
A markdown table: | Tender no | Title | Closes | Value | Link |
Then one line: "<N> previously reported tenders skipped."
</output_format>
```

Notice the pieces: the ledger gives it state across conversations, the constraint against inventing notices matters more than cleverness, and the fixed output format is what makes the report pasteable into the team's workflow.

## Anti-patterns

| Anti-pattern | Why it fails | Do instead |
|---|---|---|
| Keyword-style instructions | "tender summary daily INR report" gives the model nothing to follow | Full sentences, imperative voice, one rule per line |
| Everything in one paragraph | The model can't tell task from constraint | The four blocks, visually separated |
| Vague quality words | "be helpful, be thorough" changes nothing measurable | Numeric, checkable limits ("max 10 bullets", "one reminder per 7 days") |
| Burying the exception | Rules stated once at the top get lost in long runs | Repeat critical constraints at the end of the instructions |
| No output format | Every run shapes the answer differently | Fix the structure; consider a structured response schema for machine-read output |
| Over-broad knowledge | More data isn't better retrieval — a wide net dilutes search | Attach the spaces and folders the job actually needs |
| Prompting in the chat, forever | Every conversation re-teaches what the agent should already know | Promote repeated chat guidance into the instructions |

## Iterating with the Sidekick

You don't have to write alone. In the builder's right panel, the **Sidekick** tab is a co-pilot that reads your draft configuration and proposes instruction edits — shown as inline diffs you accept or reject per hunk. Useful prompts for it:

- "Tighten these instructions into role / task / constraints / output format."
- "Add constraints so it never sends email without confirmation."
- "Draft an output format for a weekly summary table."

Between edits, use the **Preview** tab to test with real questions, and remember every save versions your instructions — compare versions side by side and restore when an experiment regresses. Once live, the builder's **Insights** tab shows feedback and usage telling you which version people actually liked.

:::tip The one-sentence test
If you can't say in one sentence what your agent is for, the instructions aren't done — and neither is the description your teammates will read.
:::
