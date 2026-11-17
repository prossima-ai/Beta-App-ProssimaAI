---
title: Web search & browse
description: How agents search the web for current information and open pages to read them — no connection needed.
order: 6
---

# Web search & browse

Every agent can search the web and read what it finds. No connection, no setup — when a question needs current or external information, the agent searches, opens the promising results, and reads them like you would.

## How it works

**Search.** You ask in plain language; the agent derives the search query itself. *"What's the latest on the IREPS tender portal downtime?"* becomes a focused web query, not a dump of your sentence. If you want the search restricted to a site, say so — the agent uses `site:` targeting ("search the RBI site for the new e-mandate circular").

**Browse.** The agent then opens URLs — from its search results or ones you give it — and extracts the page text. It can open several pages in one step (up to 16), take a screenshot of what a page looks like (viewport or full page), and pull the outgoing links from a page when it needs to navigate further.

**Search and browse are visible steps.** Each one appears in the conversation while the agent works, with the query or URL it used — nothing is searched invisibly.

## When the agent searches vs. uses your knowledge

The agent reaches for the web when the answer lives outside your workspace:

| Need | Where the agent looks |
|---|---|
| "What's the current GST rate on steel?" | Web — current public information. |
| "What did we decide about the NH-47 bid?" | Your [knowledge](../knowledge) — internal documents and connected data. |
| "Check the tender portal's published FAQ" | Web, browsing to the exact page. |
| "Summarize this PDF I attached" | The [conversation's files](../knowledge/conversation-files) — no search needed. |

Good agents mix both: internal context for *what we know*, web for *what's true out there right now*.

## Examples

**Current awareness:**

```
@agent Any new railway tenders announced this week in Maharashtra? Just new ones — check what we've already tracked
```

(Skip-the-seen patterns like this work well with [agent memory](agent-memory).)

**Deep-dive a source:**

```
@agent Open the DPIIT site and pull the new export policy changes relevant to auto components
```

**Fact-check with receipts:**

```
@agent Is the Q3 freight subsidy extension confirmed? Find the official notification and quote it
```

## Limitations

- **Paywalled / login-walled content** — the agent sees what a logged-out visitor sees. Subscriber-only articles mostly won't come through.
- **Very fresh pages** — a page published minutes ago may not be in the search index yet; browse works if you have the URL.
- **Reading, not rendering** — the agent primarily reads extracted text. Screenshots capture appearance, but interactive content (maps, dashboards) doesn't translate.
- **The web is the web** — agents can land on outdated or wrong pages. For decisions that matter, ask the agent to cite the URLs it used. Questions about Uday itself are better asked of the @help agent than of the web.

## Restrictions

Workspace admins and agent builders can disable web search & browse for specific agents or across the workspace — for example, to keep agents grounded strictly in internal data. If it's disabled, the agent will say so when it would otherwise have searched.
