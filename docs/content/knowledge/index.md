---
title: Knowledge & data
description: The kinds of knowledge agents can draw on in Uday — connected data, folders, conversation files, and websites.
order: 0
---

# Knowledge & data

Agents answer from what they can reach. In Uday, knowledge reaches an agent in a few different forms:

| Kind | What it is | In one line |
|---|---|---|
| **[Connections](connections)** | Live company data — Google Drive today | An admin connects a source and syncs it; the data is then shared into Pods. |
| **Folders** | Uploaded files and written documents | Curated collections of files and tables, attached where agents can use them. |
| **[Conversation files](conversation-files)** | Files attached to a chat | Per-conversation knowledge — the agent reads them right there. |
| **Websites** | Crawled public pages | Public web content, kept fresh on a crawl schedule. |

## How agents reach knowledge

Having data available isn't the whole story — agents retrieve from it in different ways depending on the task: searching across sources semantically, including recent documents directly in the prompt, or querying structured tables. The retrieval methods, and when each one shines, are covered in [Giving agents knowledge](../agents/knowledge).

## Who puts knowledge where

- **Admins** connect data sources and decide what syncs — see [Connection management](../admin/connections).
- **Builders** attach knowledge to agents and spaces — see [Giving agents knowledge](../agents/knowledge).
- **Anyone** can attach a file to a conversation — see [Conversation files](conversation-files).
