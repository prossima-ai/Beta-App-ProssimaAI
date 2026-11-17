---
title: Extract data
description: Schema-driven structured extraction — turning a pile of unstructured documents into records with the Advanced processing method.
order: 4
---

# Extract data

Extraction is the knowledge method for when the answer isn't *in* one document — it's *spread across* dozens of them. The agent runs a schema you define over a document set and pulls the same structured fields out of every matching document, returning records instead of passages. In the agent builder this is the **Advanced processing** method.

Use it when the output you want is a list: "every tender's EMD and due date", "each invoice's vendor and amount", "the eligibility criteria from every notice". When you instead want to *read* what documents say, [content search](search) is the right tool.

## How it works, from the agent's side

1. **The schema.** Extraction is driven by a JSON schema — the shape of one record. Something like: each item has a `tender_number` (string), a `department` (string), an `emd_amount` (number), and a `due_date` (date).
2. **The objective.** The agent carries the *point* of the extraction from your request — "build a deadline calendar from this month's notices" — so it extracts with intent, not just mechanically.
3. **Retrieval.** Documents are pulled from the data sources attached to the knowledge entry, newest first, so the latest information is always included. You can constrain this in the builder with a time frame (for example "last 2 months") and, where data sources use labels, the agent can filter by them.
4. **Extraction.** A dedicated extraction pass reads the retrieved documents and emits records matching the schema — as many as the documents support.
5. **The result.** Records land as a JSON file in the conversation, together with a count of how many documents were processed. The agent then answers from the structured data.

You see it in the conversation as a single "Extracting data from documents" step.

## Fixed schema or agent-designed

Two ways to run extraction, per knowledge entry:

- **You pre-configure the schema (and optionally the time frame)** in the builder when a recurring extraction has a stable shape — say, a weekly tender digest that always extracts the same five fields. The agent then uses exactly that schema every run.
- **You let the agent design it at run time** when the question is ad-hoc: "pull the GSTIN and registered address of every supplier in these emails". The agent drafts a schema that fits your request, validates it, and runs the extraction with it.

## An example

A bid desk receives tender notices as PDFs into a connected folder. With an **Advanced processing** knowledge entry over that folder, ask:

> "Extract every tender's number, issuing department, EMD, and closing date from this month's notices."

The agent runs the extraction and replies with the structured list — and the records are saved as a JSON file in the conversation. Ask it to also save them as a CSV, and that file becomes a queryable table you can slice with [table queries](table-queries) ("which of those close in November, sorted by EMD?"). This one-two punch — extract to records, then query the records — is the reliable pattern for "turn this pile of documents into a report".

## When to use which method

| Question sounds like | Method |
|---|---|
| "What does the policy say about EMD waivers?" | [Content search](search) — find the passage, read it. |
| "List the EMD and due date of every tender this month" | **Extract data** — same fields, many documents, records out. |
| "How many notices mention MSE preference, by month?" | Extract data, then [table queries](table-queries) over the result. |
| "Summarize the latest safety notice" | [Include data](include-data) or content search — it's about reading one recent document. |

## Limits and good practice

- **Extraction quality follows document quality.** Scanned or badly-parsed documents extract worse than clean text; check the document count in the result to see how much was actually processed.
- **Schemas stay simple.** Use standard JSON-schema building blocks (type, properties, required, description). The agent validates its schema before running — malformed structures fail early rather than extracting nonsense.
- **A time frame keeps it sharp.** On large corpora, pre-configure or request a time frame ("last 30 days") so retrieval spends its budget on the documents you actually mean.
- **Records, not prose.** The output is structured data. If you need narrative synthesis — "compare these tenders and recommend which to bid" — that's the agent's job after extraction, or a job for [Go Deep](../go-deep) on multi-source analysis.
