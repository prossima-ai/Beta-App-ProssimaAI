---
title: The Computer
description: Lesson 10 of the Builder track — the agent's sandboxed computer for running code and creating files, and the guardrails around it.
order: 10
---

# The Computer

*Track: Builder. The Computer is the agent's sandboxed machine for running code and creating files — and its safety rails.*

:::note Availability
The Computer is not enabled on every workspace — availability depends on your workspace. If you don't see it in conversations, ask your admin or [@help](../support).
:::

## What users see in chat

The **Computer** is a sandbox where agents execute commands and work with files. Every command surfaces as an **"Execute command" action card** with collapsible stdout, stderr, exit code, and network logs — full visibility into what ran. When the agent needs to reach a new website, a **"Request access to {domain}"** card asks your permission, with the agent's reason attached.

The **status chip** in the files panel tracks the sandbox at a glance — running, sleeping, waiting for approval, expired. Its **Mounted Files tab** browses and searches the files living inside the sandbox, distinct from the conversation's **Working Files**: generated-in-chat versus inside-the-Computer is the difference that matters when you're looking for a file.

## What the Computer produces

Code the agent runs becomes **generated content**: charts and dashboards open in the **interactive viewer** with a code/rendering toggle. Other actions leave visible trails too — **browsing cards** show visited URLs, titles, and any generated files; **querying-tables cards** render SQL results against connected tables inline.

Learn more: [Files](../tools/files) · [Conversation files](../knowledge/conversation-files) · [Table queries](../agents/knowledge/table-queries)

## Admin controls (Developers → Computer)

Admins hold the guardrails. The **allowed-domains egress allowlist** sets which hostnames and wildcards the Computer may reach — changes apply in about 60 seconds — and **agent-requested domains** let agents ask for more mid-conversation, each gated by your approval. **Environment variables** (`DSBOX_`-prefixed) mount on every Computer, while **HTTPS secrets** (`DSEC_`) are write-only encrypted values injected only into calls to whitelisted domains. Per-Pod network allowlists (Lesson 03) add domains for a specific Pod's shared Computer.

Learn more: [Admin controls](../pods/admin-controls) · [Known limitations](../support/known-limitations)

:::tip Try it
If your workspace has the Computer enabled, ask an agent to analyze a CSV and chart the result — then open the code view behind the chart.
:::
