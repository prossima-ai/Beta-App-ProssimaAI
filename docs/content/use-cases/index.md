---
title: Use cases & playbooks
description: Real workflows teams run on Uday today — tracking government tenders, collecting documents by email, comparative analysis — and how to adapt them.
order: 0
---

# Use cases & playbooks

These playbooks are not templates we imagined — they're workflows a team runs on Uday today, in production, for railway tender work: watching a procurement portal, chasing and filing the documents a bid needs, and turning the pile into a decision-ready comparison.

Each playbook page explains the problem, the moving parts (which agents, which tools, which schedules), and the honest limits. Copy the ones that fit; the skeletons are simpler than they look.

## The playbooks

| Playbook | One line | Core tools |
|---|---|---|
| [Tracking government tenders](tender-tracking) | An agent watches a procurement portal and your mailbox, and reports only what's *new*. | [Web sessions](../tools/web-sessions), [Agent memory](../tools/agent-memory), [Gmail](../tools/gmail) |
| [Collecting documents by email](tender-doc-collection) | An agent emails people for documents, sweeps the mailbox on a schedule, and files what arrives. | [Gmail](../tools/gmail), [Scheduled runs](../automation/schedules), [Agent memory](../tools/agent-memory) |
| [Comparative analysis](comparative-analysis) | An agent turns collected tender documents into a live comparison matrix in Google Sheets. | [Google Sheets](../tools/google-sheets), [Files](../tools/files) |

The three compose: the tracker finds the tenders, the collector gathers the paperwork, the analyst builds the matrix. One team runs all three off the same mailbox and the same set of agents.

## How to adapt them

The patterns are deliberately portal-agnostic where they can be:

- **Any watch-this-source job** is the tracker pattern: a recurring run, a ledger of what was already reported, and a strict *new-only* report. Swap the portal (see [Web sessions](../tools/web-sessions) for what's involved when a site needs a login) or make it email-only.
- **Any chase-this-document job** is the collector pattern: a request email, a scheduled sweep, an acknowledgment, a reminder cadence, and a ledger so nothing is asked for twice. The documents change; the skeleton doesn't.
- **Any turn-documents-into-a-decision job** is the analyst pattern: one row per item, one column per criterion, an agent that fills and re-fills the matrix as documents arrive.

To build the agents themselves, start at [Create your first agent](../agents/create-your-first-agent); for what makes these run unattended, see [Scheduled runs](../automation/schedules).
