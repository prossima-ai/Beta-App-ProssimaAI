---
title: Tools & integrations
description: Lesson 08 of the Builder track — adding tools agents can call, connecting accounts personally or workspace-wide, and controlling approvals.
order: 8
---

# Tools & integrations

*Track: Builder. Tools are capabilities agents call to act or fetch data — adding them, connecting them, and controlling approvals.*

## Concepts

A **tool** is what lets an agent retrieve data and take action — attached to agents, skills, or single messages. Some tools are **ambient** (always on for every agent): Search, Web Search & Browse, Create Images, Create Files, Run Agent, Agent Memory, Query Tables, Extract Data, Include Data, Wake-ups, Speech. When a tool needs an account, you choose the connection model: **personal** (each member logs in with their own credentials) or **shared** (one account for everyone).

Learn more: [Tools](../tools) · [Connecting tools](../tools/connecting-tools)

## Adding tools

The **"Add tools" dialog** is a searchable grid of every addable tool. Builders can add tools to a **Space**; non-builders **request** a tool (the request emails its last editor). Beyond the catalog, **connect any remote MCP server by URL** — Uday syncs it and becomes a universal client — or pick a **curated card** for popular hosted tools: Stripe, Linear, Asana, Supabase, Datadog, Notion, GitHub, Miro, Power BI, NetSuite, Amplitude, Canva and more.

Remote servers authenticate with **bearer tokens or custom headers**; OAuth tools let you **review and trim the requested scopes** before connecting. Some tools support **multiple instances** with custom names (two Jira accounts, say), and providers needing prep (NetSuite, Power BI, Snowflake — with its **keypair credentials** form) ship **guided setup instructions**.

Learn more: [Connecting tools](../tools/connecting-tools)

## Popular internal tools

The everyday workhorses: **Gmail** (read, send, draft, label, attachments), **Google Calendar** (events and availability), **Google Sheets** (read, update, append, format, create), **Google Drive** (browse and retrieve files), **Slack** (as yourself or the workspace bot), and **GitHub** (code, issues, PRs, discussions). **Web Session (Preview)** gives agents a logged-in browser for gated websites, and the catalog adds business suites (Salesforce, HubSpot, Zendesk, Freshservice, ServiceNow, Jira, Monday…) and **data warehouses** (Snowflake, Databricks, BigQuery).

Learn more: [Gmail](../tools/gmail) · [Google Drive](../tools/google-drive) · [Google Sheets](../tools/google-sheets) · [GitHub](../tools/github) · [Web sessions](../tools/web-sessions) · [Web search & browse](../tools/web-search-and-browse) · [Agent memory](../tools/agent-memory)

## Managing tools

The **tool details sheet** (Info / Sharing) edits name and description and manages availability: **all workspace members**, or only selected **Spaces**. **Per-tool approval settings** set the stakes — High (explicit approval), Medium (confirmations), Low (confirmations can be disabled), or Never ask. Admins see and manage **every tool workspace-wide** from the system Space's Tools tab, and members connect personal tools from their settings or on first use.

Learn more: [Connections (admin)](../admin/connections)

:::tip Try it
Add the Gmail tool to a scratch agent and ask it to draft a reply to your latest thread — then check the approval level before you send anything.
:::
