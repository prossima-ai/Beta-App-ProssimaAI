---
title: Files
description: How files work in conversations — what you attach, what agents generate, and the file tools agents use to read, create, and move them.
order: 10
---

# Files

Files move in two directions in Uday. **You attach** — drop a document into the composer and it becomes that conversation's knowledge. **The agent produces** — a spreadsheet it builds, a text file it writes, an attachment it pulls out of an email — and the result lands in the conversation, where you can open or download it.

Around both sits a small set of file tools every agent has, for reading and working with the files within reach of the conversation.

## Files you attach

Attachments become part of that conversation: the agent can read them, summarize them, quote them, and pull numbers out of them. PDFs, documents, spreadsheets and CSVs, images, and audio are all supported, with size limits — the details are in [Conversation files](../knowledge/conversation-files).

Attachments belong to a single conversation. To give an agent a document it can always reach, don't re-attach it every time — put it where the agent can see it from every conversation, as described in [Giving agents knowledge](../agents/knowledge).

## Files agents generate

When an agent creates something — a file written with the tools below, a [Google Sheet](google-sheets) it built, a document in [Drive](google-drive) — the result appears in the conversation and you can open or download it from there ([your first conversation](../start/first-conversation) shows what this looks like). Generated files are ordinary conversation files: other tools can pick them up in the same run, and they stay with the conversation.

## The file tools

These are available to every agent, with no setup:

| Action | What it does | Approval |
|---|---|---|
| `list` | List files in reach, with each file's path, type, and size. Defaults to the current conversation; can list a Pod's shared files. | None |
| `cat` | Read a file — text with line numbers, images directly, binary documents after `extract_text`. | None |
| `grep` | Search a text file for lines matching a pattern, with line numbers to jump back into `cat`. | None |
| `extract_text` | Extract the text from a binary document (PDF, DOCX, PPTX, XLSX…) into a readable sibling file. | None |
| `create` | Create or overwrite a **text** file — UTF-8 content only, up to 50 KB. | None |
| `edit` | Make a targeted change to a text file by replacing an exact string match. | None |
| `upload_from_url` | Download a file from a public HTTPS URL into the conversation — the sanctioned way to store binary files. | None |
| `copy` / `move` | Copy or move a file between conversations and Pods (move = copy, then delete the source). | None |
| `resolve` | Turn a file ID (from another tool's output) into the path the other file tools take. | None |
| `delete` | Delete a file permanently. | Low |

Approval levels are explained in [Tools](.).

:::caution Binary files can't be written by hand
`create` accepts UTF-8 text only — an agent can't assemble an image, PDF, or spreadsheet byte-by-byte. To share an image with you it returns it in its output (it renders in the conversation automatically); to store a binary file it uses `upload_from_url`.
:::

## Where files live

Every file has a scope, and the path says which:

- `conversation-<id>/…` — that conversation's files. What attachments and generated files are.
- `pod-<id>/…` — the shared file system of a [Pod](../pods), visible to every conversation in the Pod.

An agent can copy a file from a conversation into its Pod to share it with the team — the pattern used for collected documents that later runs need to reach. Conversely, Pod files are already visible everywhere in the Pod, so they're passed around by reference.

## The honest limitation: agents can't write to folders or data sources

Knowledge — folders, connected drives, managed data sources — is **read-only** for agents. The tools agents have for that side (browsing folders, searching content, reading documents by node) are all reads; there is no write path into them. Deliberate: connected knowledge is governed data, not scratch space.

So agent outputs stay in the conversation (or a Pod, via `copy`). When you want the output somewhere durable and shared, point the agent at a tool built for it: [Google Sheets](google-sheets) for a comparative matrix, [Google Drive](google-drive) for documents. The [document-collection playbook](../use-cases/tender-doc-collection) shows the pattern end to end — attachments stored per run conversation, with a ledger remembering what arrived.
