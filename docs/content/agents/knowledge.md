---
title: Giving agents knowledge
description: The four ways an agent reaches your data — content search, include-all-data, table queries, and extraction — plus conversation files and folders.
order: 6
---

# Giving agents knowledge

Knowledge is the data half of an agent: the documents, folders, and tables it can reach beyond the conversation it's in. You attach it in the agent builder under **Capabilities and knowledge**, picking exact data sources or folders (or whole tables), and choosing a **processing method** per entry — which decides *how* the agent gets at that data.

Nothing lives in the agent itself: knowledge always points at data managed in spaces. If the agent can't see a document, the fix is usually in the space or the knowledge configuration, not in the agent's instructions.

## The processing methods

| Method | How the agent gets the data | Best for |
|---|---|---|
| [**Content search**](knowledge/search) | Semantic search over the selected sources — retrieves the passages most similar to the question. | Large, growing corpora where the agent should find the few relevant chunks. |
| [**Include all data**](knowledge/include-data) | Recent documents from the selected sources are injected whole into the prompt. | Small, current document sets that must always be in context — latest policies, this quarter's notices. |
| **Analytics (tables, spreadsheets…)** | The agent turns questions into SQL over the attached tables and reads the results. | Structured data — counts, sums, trends over tables. |
| **Advanced processing** | The agent runs an extraction schema over documents to pull structured fields. | Turning unstructured documents into records. |

Each knowledge entry also gets a short description ("What's the data?") — that's what the agent reads to decide *when* to use it, so write it like a signpost: "IREPS tender notices from the bid desk mailbox, 2026 onward".

:::tip Less is more retrieval
The wider the net, the more ordinary passages compete with the needle. Attach the spaces and folders the job actually needs — an agent with three sharp sources usually beats one searching thirty vague ones.
:::

## Beyond processing methods

- **Conversation files** — files dropped into a conversation are readable by the agents in it, no configuration needed. See [Conversation files](../knowledge/conversation-files).
- **Folders** — inside a space, knowledge can be scoped to specific folders or documents rather than the whole data source, using the data source browser in the knowledge configuration.
- **Connections** — before any of this, someone has to connect the data: Google Drive, uploads, and so on live at the workspace level. See [Connections](../knowledge/connections).

## Where to go next

- [Content search](knowledge/search) — how semantic retrieval sees your data, and how to ask questions that retrieve well.
- [Include data](knowledge/include-data) — when recent documents belong *in* the prompt rather than searched.
- [Troubleshooting](troubleshooting) — when the agent looks in the wrong place.
