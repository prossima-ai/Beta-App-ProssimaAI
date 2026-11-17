---
title: Collecting documents by email
description: An agent emails people for the documents a bid needs, sweeps the mailbox on a schedule, files what arrives, and chases what doesn't.
order: 2
---

# Collecting documents by email

**The problem.** A tender submission needs documents from other people — the GST certificate from accounts, the EMD bank slip from the bank, sign-offs from partners. Chasing them by hand is a loop of "any update?" messages, an inbox to watch, and files scattered across threads.

**The shape of the solution.** One collector agent with a **ledger of open requests**, connected to the team mailbox, running three jobs: ask, sweep, remind. It's the second leg of the tender workflow — the [tracker](tender-tracking) finds what to bid, the collector gathers what the bid needs.

## The three jobs

**Job A — request (interactive).** You name the document and the person:

```
@doc-collector Ask Ravi in accounts for the latest GST certificate — needed for the EMD filing
```

The agent sends one polite, specific email from the team mailbox (signed by the team, stating what's needed and why), then writes a **request line** in its ledger: the document, the person, the date, the sent message's ID.

**Job B — collect (on a schedule).** Every hour during business hours, Monday to Saturday, the agent sweeps the mailbox:

- For each **open** request: search for replies from that sender with attachments.
- Plus one generic sweep for new messages with attachments — replies that arrive in unexpected threads still get caught.
- For every matching reply: pull each attachment into the run's conversation (this is the filing step — the file is stored, with sender and date recorded in the ledger), send a short acknowledgment on the same thread, mark the message read, and mark the request **filled**.

**Job C — remind (part of the sweep).** A request still open after two days gets a reminder — same thread, so the history is one click away — at most once every seven days. Every reminder is noted in the ledger, so nobody gets nagged on a loop.

## The ledger

Everything above runs across separate conversations (each scheduled sweep is its own run), so the ledger is what carries state between them — [agent memory](../tools/agent-memory) entries with fixed line formats the agent can parse back:

```
REQ  GST certificate      from ravi@…     sent 2026-11-12  msg a1b2c3
RECV GST certificate      from ravi@…     2026-11-13  file GST_Cert_FY26.pdf
REQ  GST certificate      FILLED 2026-11-13
NOTE reminder 1 → GST certificate   ravi@…   2026-11-15
```

Fixed formats are an instruction, not a feature: when you build the agent, pin the line shapes in its instructions so runs hours apart read each other's state reliably. "What's outstanding?" is then one recall away:

```
@doc-collector What's still outstanding?
```

## Where the files land

Attachments are stored **in the run's conversation** — each sweep's files stay with that run, findable later by the agent's file tools and openable by you (see [Files](../tools/files)). The ledger records what arrived, from whom, when; the conversation holds the actual document.

:::tip Conversations are the filing cabinet
Agent outputs stay in conversations by design — agents can't write into knowledge folders (the honest limit is documented in [Files](../tools/files)). For a shared, structured home, have the agent also log arrivals in a [Google Sheet](../tools/google-sheets), or copy durable documents into a [Pod](../pods) where the whole team — and later runs — reach them.
:::

## Guardrails worth copying

These limits live in the agent's instructions, and they're what makes it safe to hand over a mailbox:

- **Sweeps never initiate requests.** Only a human in the conversation starts a new ask.
- **Outgoing email is request, reminder, or acknowledgment — nothing else.** Anything else the agent wants to send becomes a draft for you to review.
- **The only label change is mark-read.** No archiving, deleting, or re-labeling other people's mail.
- **Sending follows Gmail's approval rules.** An approval prompt appears before mail goes out — [Gmail](../tools/gmail) explains the model. For fully unattended sweeps, tell the agent to leave acknowledgments as drafts instead of sending.

## Setting it up

1. Build the collector agent; pin the three jobs, the ledger formats, and the guardrails in its instructions.
2. Connect Gmail — a **workspace** mailbox (`tenders@yourcompany.com`) is the natural home, so requests come from the team identity and replies land where every run sees them ([connecting tools](../tools/connecting-tools)).
3. Add the [schedule](../automation/schedules): hourly sweeps on business hours is the proven cadence ("every hour from 9 to 18, Monday to Saturday" — the generator's hourly minimum is exactly this). Each sweep is a small run; check the [wallet](../admin/billing/wallet) when choosing the window.
4. First use in chat: make one request, watch the request email and the ledger line, and let the next sweep catch the reply.

## Adapting it

Any gather-documents-from-people workflow fits: onboarding paperwork from new hires, compliance certificates from vendors, sign-offs from stakeholders. What changes is the mailbox and the document names — the request/sweep/remind skeleton and the ledger stay as they are. When the documents are in, the [comparative analysis](comparative-analysis) turns them into a decision.
