---
title: Google Drive
description: Agents can search Drive, read Docs/Sheets/Slides, and create, edit, comment on, and share files.
order: 3
---

# Google Drive

The Google Drive tool gives an agent a full set of hands in Drive: find files, read them (Docs and Slides as text, Sheets as a spreadsheet, PDFs and Office files in original form), and create or edit Google Docs, Sheets, and Slides, including comments and sharing.

## How it works

The agent searches Drive with Google's own query syntax (`name contains 'tender'`, `fullText contains 'EMD'`, `modifiedTime > '2026-10-01'`, folders by type, …), then reads what it needs. Edits are expressed as operations — find/replace, insert, format — that the tool applies in one shot; the agent doesn't need to re-read the document between small changes.

## Connecting

Drive connects through Google's consent screen and asks for permission to see your Drive files and to create/edit files the agent works with. As covered in [Connecting tools](connecting-tools):

- **Personal** — your own Drive; the agent sees exactly what you see.
- **Workspace** — an admin connects a shared/team Drive; every agent with the tool works in the same files.

For the admin-side walkthrough, see [Google Drive for admins](../admin/connections/google-drive).

## Actions

**Reading and finding** (all run automatically, no approval):

| Action | What it does |
|---|---|
| `list_drives` | List the shared drives you can access. |
| `search_files` | Search files by name or content across My Drive and shared drives. |
| `get_file_content` | Read a file — Docs/Slides as text (paginated), Sheets as a spreadsheet, other formats (PDF, Office, images) downloaded and attached to the conversation. |
| `get_document_structure` | Full structure of a Google Doc — text, tables, headers, with element indices. |
| `get_presentation_structure` | Full structure of a Slides presentation, slide by slide. |
| `get_spreadsheet` | Metadata of a spreadsheet: sheets, sizes, IDs. |
| `get_worksheet` | Cell values from an A1 range. |
| `list_file_permissions` | Who has access to a file, and as what role. |
| `list_comments` | Comment threads (with replies) on a file. |

**Creating, editing, and sharing** (all ask approval; you can pick **Always allow** per tool):

| Action | What it does |
|---|---|
| `create_document` / `create_spreadsheet` / `create_presentation` / `create_folder` | Create a new Doc, Sheet, Slides deck, or folder, optionally inside a specific folder. |
| `copy_file` | Duplicate a file — the way to reuse a template with its formatting intact. |
| `update_document` | Edit a Doc: find/replace, insert/delete/format text, table edits, headers/footers. |
| `update_spreadsheet` | Edit a Sheet: write cells, format, find/replace, insert/delete rows and columns, add/remove sheets. |
| `append_to_spreadsheet` | Append rows at the end of existing data. |
| `update_presentation` | Edit a Slides deck: find/replace, shape text, tables, notes, add/remove slides. |
| `create_comment` / `create_reply` | Comment on a file, or reply to an existing comment. |
| `upload_file` | Upload a file from the conversation into Drive. |
| `share_file` | Share a file with a person, group, or your whole domain. |
| `update_file_permission` / `revoke_file_sharing` | Change or remove someone's access. |

Approval levels are explained in [Tools](.). Note that sharing actions change who can see a file — they're in the ask-first group too.

:::note Heavy spreadsheet work?
There's also a dedicated [Google Sheets](google-sheets) tool with richer spreadsheet actions (formatting, adding/removing/reordering tabs, clearing ranges). Agents often use both together: Drive to find and create files, Sheets for the cell-level work.
:::

## Examples

**Find and summarize:**

```
@agent Find the IREPS comparative analysis deck and summarize what's on each slide
```

**Create from conversation content:**

```
@agent Turn the vendor shortlist we discussed into a Google Doc — one section per vendor with pros/cons
```

**Reuse a template:**

```
@agent Copy the "Tender Proposal Template" doc, name it "Proposal — NH-47 Bridge", and fill in the scope section from our notes
```

**Collect files:**

```
@agent Save all the PDFs from this conversation into the "Tender Documents" folder in Drive
```

## Limitations

- File content is read in pages (very large files take several reads); original files above 64 MB can't be processed.
- Docs and Slides are exported as plain text — layout, images, and styling are not visible to the agent on read. Edits operate on structure and text, not pixel-perfect layout.
- Sheets read through Drive returns the spreadsheet as a file; for cell-range reads and writes the agent reaches for the [Google Sheets](google-sheets) tool.
- What the agent can see and change is bounded by the connected account's own permissions — it can't open files that account can't open.
