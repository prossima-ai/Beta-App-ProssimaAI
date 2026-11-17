---
title: Table queries
description: How agents answer questions over structured data — where tables come from, how question-to-SQL works, what the results look like, and the limits.
order: 3
---

# Table queries

Table queries are how an agent answers questions about *structure* — counts, sums, comparisons, trends — over your structured data. Instead of searching documents for passages, the agent inspects the tables attached to it, writes SQL for your question, runs it, and reads the results. You see each step in the conversation ("Listing available tables", "Getting database schema", "Executing database query"), so the work is always visible.

This is the **Analytics (tables, spreadsheets…)** processing method in the agent builder. For questions about *content* — "what does the policy say about X" — use [content search](search) instead.

## Where tables come from

An agent can only query tables that exist in its workspace's data. Tables appear there from three places:

| Source | What becomes a table |
|---|---|
| **Uploaded spreadsheets** | CSV and TSV files become a table each. An Excel workbook becomes one table per worksheet, named "workbook — worksheet". |
| **Google Sheets** | Spreadsheets synced through a [Google Drive connection](../../tools/google-drive) land as tables — each tab of a spreadsheet becomes one. |
| **Conversation files** | A spreadsheet dropped into a conversation is served to the agents in it as a queryable table — no configuration needed. |

In the agent builder, attach the ones the job needs: under **Capabilities and knowledge**, add a knowledge entry with the **Analytics** method and pick exact tables (or whole data sources) from the browser. Each entry gets a **Query description** — a signpost the agent reads to decide *when* to query these tables, so write it like "Tender register: one row per tender, filtered views by department and status".

If the agent has no tables attached, it will tell you plainly: edit its Query Tables configuration to add tables, or remove the entry.

## How it works, from the agent's side

1. **Discover** — the agent lists the tables configured for it, with their names and identifiers.
2. **Inspect** — for the tables it needs, it reads the schema: columns, types, sample rows, and relationships between tables.
3. **Query** — it writes one SQL query that answers your whole question — joins, filters, aggregations, subqueries as needed — guided by the schema it just inspected.
4. **Read results** — the query runs and the agent works with the returned rows.

Queries run in a SQLite-compatible engine, and only `SELECT` statements — the agent reads your data, it never modifies it.

## An example

A tender-tracking workspace keeps a CSV register of every tender: number, department, EMD amount, due date, status. With that table attached, you can ask in plain language:

> "How many open tenders close in the next 30 days, grouped by department — and what's the total EMD for each?"

The agent inspects the register, writes one query with a date filter, a `GROUP BY`, and a `SUM`, and answers with a small table plus the numbers. The same register in [content search](search) would only retrieve fragments of rows — structure questions belong here. See [Tender tracking](../../use-cases/tender-tracking) for the full playbook.

## Where the results go

Query results are saved back into the conversation as a CSV file you can open, share, or download — and the agent can query its own results in later turns, so a filtered extract becomes a table for follow-up questions. Queries that return nothing say so honestly ("no results, no files generated") rather than leaving you guessing.

## Limits and good practice

- **Read-only, row-capped.** Queries are SELECT-only; row-returning queries are capped at 2,048 rows (higher for pure aggregations like counts). For huge exports, ask for a filtered or aggregated view rather than the whole table.
- **One query per question.** The agent answers with a single query — complex questions are handled with subqueries and CTEs, not query chains. If a question is really three questions, expect better results asking them separately.
- **Garbage in, garbage out.** The agent reads column names and sample rows to infer meaning. A header row that says `tender_no`, `emd_inr`, `due_date` queries far better than `A`, `B`, `C` — or a spreadsheet whose first rows are title text rather than data.
- **Messy values are handled, not fixed.** Numbers stored as text like "$1,200,345" are cleaned during querying — but consistently typed columns still give the most reliable sums and sorts.

:::tip Watch a query live
Ask "which tables can you see, and what query did you just run?" — the agent will show the tables and the SQL. That's the fastest way to understand a wrong number. See [Troubleshooting](../troubleshooting).
:::
