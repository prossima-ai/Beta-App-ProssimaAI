---
title: Content search
description: How agents search your data semantically — what gets retrieved, filtering by labels, when agents choose search, and how to ask questions that retrieve well.
order: 1
---

# Content search

Content search is the default way an agent reaches a large body of documents. Instead of reading everything, it searches the selected data sources **semantically** — matching the *meaning* of your question against chunks of the documents — and works with the passages that come back. You see each search as a step in the conversation ("Searching data sources"), so it's always visible what was looked at.

## How it works, from the agent's side

When you attach a knowledge entry with the **Content search** method:

1. The entry's description tells the agent what this corpus is and when to search it.
2. At run time, the agent formulates a search query from your question (not your exact words — it paraphrases toward the vocabulary of your documents).
3. The search returns the most semantically similar passages, with each chunk's source and location.
4. The agent reads those passages and answers from them — or searches again with different terms if the first pass looks thin.

The important consequence: search retrieves *similar meaning*, not exact matches. A document can be found even if it uses entirely different words than your question — and conversely, phrasing that matches nothing in the corpus retrieves nothing useful.

## Filtering by labels

If your data sources use labels (tags), the agent can filter searches to them — "only documents labeled *tenders*", or "exclude anything labeled *archive*". Where dynamic tags are enabled, the agent can first list the available labels with their counts, then pick filters that match your request. Labels are set at the [data source](../../knowledge/connections) level; agents just use them.

## When agents choose search

An agent searches when the question is about *content* in its knowledge — "what's our policy on X", "summarize the eligibility terms in the recent notices", "which document mentions the GST exemption". For questions about *structure* over tables (counts, sums, comparisons), it uses table queries instead; for a small set of must-always-see documents, use [include data](include-data).

## Writing questions that retrieve well

| Do | Why |
|---|---|
| Use distinctive terms from the domain | "The EMD waiver for MSE bidders" retrieves better than "the fee thing for small companies". |
| Name the document or section if you know it | "the clause on liquidated damages in the standard contract" narrows retrieval sharply. |
| Add a time or source constraint | "in the 2026 tender notices", "in the policies folder" steers both query formation and label filtering. |
| Ask for sources | "answer with links to the documents you used" makes retrieval visible and verifiable. |

And avoid the classic: a question phrased as a keyword soup ("EMD MSE waiver clause??") retrieves *worse* than a sentence, because semantic search matches meaning, not keywords.

:::tip Watch a search live
Ask the agent "which sources did you just search, and with what query?" — it will show the query it formed and what came back. That's the fastest way to understand why something wasn't found. See [Troubleshooting](../troubleshooting).
:::
