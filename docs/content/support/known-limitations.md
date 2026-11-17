---
title: Known limitations
description: An honest registry of Uday's current limitations — what you'll see, the workaround, and whether it's by design.
order: 1
---

# Known limitations

This page is maintained by the Uday team — last updated 2026-11-14.

An honest list of things Uday doesn't do, does only under certain conditions, or does with a quirk worth knowing. Each entry says what you'll see and how to work around it.

| Limitation | What you'll see | Workaround | Status |
|---|---|---|---|
| **External portal sessions expire** | An agent working with an external portal (for example IREPS) reports that login is needed again. | Re-run the login flow with the agent — provide the mobile number and OTP when asked. | By design — portal sessions are deliberately short-lived. |
| **Scheduled runs land in your conversations** | A schedule's runs appear in the trigger editor's conversation history, not in a Pod. | Select a Pod when creating the trigger — runs land in the Pod when it's a project Pod. | Known behavior. |
| **Agent memory is personal** | A teammate's agent doesn't see the notes your agent remembered, and vice versa. | Memory is per-user. Share conclusions in the conversation or in a document instead. | By design. |
| **Sending email is gated** | An agent's send-mail action asks for your explicit approval every time. | Approve the send when prompted. Gmail is not a bulk-email tool — use drafts for review workflows instead. | By design. |
| **Tool connections can need re-consent** | A tool stops working with an authorization error after the provider revokes or expires its token. | Reconnect the tool — from the error prompt or your personal settings; admins reconnect workspace tools. | Provider-side. |
| **Deep research costs more** | [Go Deep](../agents/go-deep) runs take longer and consume more credits than a regular answer. | Use Go Deep when depth matters; keep routine questions on the default flow. | By design. |
| **Plain-language schedules are at least hourly** | Describing a schedule as "every 30 minutes" is rejected — the generator enforces an hourly minimum. | Phrase schedules at hourly or coarser frequency ("every hour from 9 to 18"). | By design. |

Something behaving unexpectedly that isn't on this list? See [Support](../support) — @help and the support team both work from this registry.
