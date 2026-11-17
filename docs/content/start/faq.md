---
title: FAQ
description: Frequently asked questions about Uday — accounts and data, agents, models and pricing, troubleshooting.
order: 4
---

# FAQ

Quick answers, each linking to the full page. Something missing? Ask **@help** in the app, or see [Support](../support).

## General questions

### What can I connect to Uday?

Google Drive, Gmail, Google Sheets, and GitHub today, plus web search & browse, agent memory, and file attachments. Admins connect the workspace-level data sources; some tools (like Gmail) can also be connected per-user. See [Tools & connections](../tools).

### Which models does Uday use?

Uday serves a curated model lineup — the GLM model family, DeepSeek, and Amazon Nova — through a managed gateway, with reasoning-effort control per agent. You can also bring your own provider key for supported providers. See [Choosing a model](../agents/choosing-a-model).

### What does Uday cost?

Workspaces are prepaid: you buy credit packs (Pro Pack and Max Pack) in INR through Razorpay; each pack also includes a period of its plan tier. Credits fund model usage and are spent as agents run. See [Billing, packs & the wallet](../admin/billing/credit-packs).

### Where is my data?

Uday is operated by Prossima on its own infrastructure. Content you upload and conversations stay in your workspace. Tool connections (Google, GitHub) use OAuth — Uday stores tokens, not your passwords.

### Do agents have internet access?

Yes, when the workspace enables it — agents can search the web and browse results. Some workspaces restrict this; if a search fails, ask your admin. See [Web Search & Browse](../tools/web-search-and-browse).

### Does Uday work in Hindi and other languages?

Yes. The models Uday serves are strongly multilingual — write in Hindi, English, or mix both; agents respond in the language of the conversation.

## Managing agents

### How do I create or edit an agent?

Open the agent builder from the assistant catalog. Editing instructions, tools, or knowledge applies to a new version — publish when ready. See [Create your first agent](../agents/create-your-first-agent).

### What data can an agent see?

Exactly what it's given: connected data sources shared into spaces the agent can access, folders you attach, files in the conversation, and anything it fetches with tools. See [Giving agents knowledge](../agents/knowledge).

### Can an agent send email or write to my Drive?

Yes, with the right tools connected — and with guardrails: risky actions like sending mail ask for your approval first. See [Gmail](../tools/gmail) and [Google Drive](../tools/google-drive).

### How do I find an agent's ID?

Open the agent in the builder — the identifier is in the agent's details. API consumers use this ID with the conversations API.

### Can I use two agents in one conversation?

Yes — mention several agents in a message and they collaborate. Each contributes in turn.

## Troubleshooting & limitations

### I can't log in

Sign-in goes through your workspace's identity provider (email code or SSO, configured by Prossima). Check you're using the email address your invite was sent to; if SSO is enforced for your domain, the generic email-code path won't appear. Still stuck? See [Support](../support).

### The agent cited a link that doesn't work

Model-generated links can be hallucinated. Ask the agent for the source document it used instead — when the answer comes from your connected data, it links the actual document.

### The agent forgot something from a previous conversation

Conversations don't automatically share memory. Agents use **agent memory** to persist notes across conversations — mention explicitly that you want something remembered, or check the agent's description for its memory habits. See [Agent memory](../tools/agent-memory).

### Results feel slow

Long tasks with many tool calls take time by design. Model choice also matters — heavy reasoning models are slower and spend more credits. See [Choosing a model](../agents/choosing-a-model).

### Is Uday down?

Check the [known limitations](../support/known-limitations) page for known incidents, or contact support. Model-provider hiccups can affect one model but not others — switching models in the composer often works.

### Known limitations

We maintain an honest registry of what doesn't work yet: [Known limitations](../support/known-limitations).
