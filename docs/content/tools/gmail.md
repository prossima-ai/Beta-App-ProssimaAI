---
title: Gmail
description: Let agents search, read, label, and draft your Gmail — and send with your explicit approval each time.
order: 2
---

# Gmail

The Gmail tool lets an agent work directly in a Gmail mailbox: search it with Gmail's own query syntax, read threads, pull attachments into the conversation, manage labels, and prepare drafts. Sending happens only with your explicit approval.

## How it works

The agent sees the mailbox through Gmail's search — the same syntax as the search box in Gmail (`from:`, `has:attachment`, `is:unread`, `newer_than:7d`, …). Attachments the agent downloads land in the conversation as files you can open, and that other tools can use — for example, a PDF pulled from an email can be summarized or saved to [Google Drive](google-drive) in the same run.

## Connecting

Gmail connects through Google's consent screen and asks for three permissions: read your mail, compose and send mail on your behalf, and modify your mail (labels, read/unread state). Two ways to connect, covered in [Connecting tools](connecting-tools):

- **Personal** — connect your own Gmail; the agent reads and drafts in your inbox, acting as you.
- **Workspace** — an admin connects a shared mailbox (for example `tenders@yourcompany.com`); every agent with the Gmail tool then works on that same mailbox.

If you ask an agent to do something in Gmail before it's connected, the run pauses with a connect card in the conversation — connect, and the agent continues where it stopped.

## Actions

| Action | What it does | Approval |
|---|---|---|
| `get_messages` | Search the mailbox (Gmail query syntax); optionally include attachments. | None |
| `get_thread` | Read all messages in a thread. | None |
| `get_attachment` | Download an attachment from a message into the conversation. | None |
| `get_labels` | List all labels, system and custom. | None |
| `get_drafts` | List saved, unsent drafts. | None |
| `create_draft` | Create a new draft, or a reply draft on an existing thread (with attachment support). | Medium |
| `set_message_labels` | Add/remove labels: mark read or unread, star, archive, move in/out of the inbox. | Low |
| `send_mail` | Send an email immediately. | High |
| `delete_draft` | Delete a draft. | High |

Approval levels are explained in [Tools](.) — reads run automatically; **sending an email asks for your approval every single time**, so nothing ever goes out without you seeing it first.

## Examples

**Find an email by what's in it:**

```
@agent Find the email from Ravi with the GST certificate attached and give me the file
```

The agent searches (`from:ravi has:attachment gst`), opens the right thread, pulls the attachment into the conversation, and can then summarize it or file it in Drive.

**Draft, don't send:**

```
@agent Draft a reply to the tender query email — confirm we'll submit by Friday
```

The agent writes the reply draft on the original thread (quoted, properly threaded). You review it in Gmail and hit send yourself — or approve a send from the conversation if you want the agent to send it.

**Triage a mailbox:**

```
@agent Label everything from ireps.org as "IREPS" and mark it read if I've already got the attachment
```

Useful as a recurring sweep on a [schedule](../automation/schedules) against a workspace mailbox.

:::caution Not for bulk email
The Gmail tool is built for working *with* email — finding, reading, drafting, sending the occasional message with approval. It is not a bulk-mailing or newsletter tool. Large send loops will be slow, will ask for approval on every message, and may hit Gmail's own sending limits.
:::

## Limitations

- Sending (`send_mail`) and draft deletion always require per-action approval — that's by design.
- Attachment fetches return one attachment at a time; the agent loops for multiple files.
- Gmail search caps results per page; the agent paginates for larger searches (and can include attachments on at most 10 messages per page).
