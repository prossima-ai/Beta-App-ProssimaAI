---
title: For developers
description: Uday's API surface — workspace API keys, what you can build, a first request in curl, rate limits, and the JavaScript SDK.
order: 0
---

# For developers

Uday exposes an HTTPS JSON API at **`https://api.prossimatech.com`**. Most of what the web app does — starting conversations with agents, reading their results, listing agents and data sources — you can do from your own code with a workspace API key.

## Authentication

Requests authenticate with a **workspace API key** in the `Authorization` header. Keys are created in the admin panel under **Admin > API Keys**; they carry a scope (Member or Admin), a set of Spaces, and an optional monthly spending cap, and the full key is shown only once at creation.

```bash
curl -H "Authorization: Bearer sk-..." \
  https://api.prossimatech.com/api/v1/w/<wId>/assistant/agent_configurations
```

Keys start with `sk-`. `wId` is your workspace's short identifier — the same one you see in Uday's URLs when using the app.

Learn more: [API keys](../admin/api-keys) — creation, scopes, caps, and rotation.

## What you can build

- **Agents on autopilot** — create a conversation, post a user message mentioning an agent, and read the agent's answer back (or stream it). Triggering your workspace's agents from a cron job, a form handler, or another service is the most common integration.
- **Read access to knowledge** — list and search the workspace's data sources, query tables, and retrieve files produced in conversations.
- **Agent configuration management** — list, search, import, and export agent configurations, including YAML round-trips.

The full, always-current reference is the **OpenAPI specification served live by the API itself**:

```
GET https://api.prossimatech.com/api/doc
```

It documents every public route with parameters, request bodies, and response schemas. See [API overview](api) for a summary of the route groups.

## Rate limits and spend

Message posting is rate-limited **per actor** (a user or an API key): at most **100 messages per minute** and **3,000 messages per hour**. When you exceed the limit, message requests fail with a rate-limit error rather than queueing.

API-key usage is also billed in credits against the workspace pool: a key's optional **monthly cap** (set at creation) and the workspace-level API limit act as hard spending ceilings. Retry `429`/rate-limit responses with backoff, and treat the caps as budget guards, not targets.

## The JavaScript SDK

The platform ships a typed JavaScript/TypeScript client — package **`@uday-tt/client`** ("Client for Uday API") — built alongside the product in its monorepo and used by Uday's own front end; its npm scope is an internal legacy name, so don't rely on finding it in any public registry. The API types the SDK exports (conversations, messages, agent configurations) are the same shapes the HTTP API returns, which makes it a handy reference even if you call the API directly from another language.

## First request checklist

1. An admin creates a key at **Admin > API Keys** — start with **Member** scope and a cap.
2. Copy the key when it's shown (it won't be shown again).
3. Make the `agent_configurations` call above with your `wId`.
4. Explore the rest against the live spec at [`/api/doc`](https://api.prossimatech.com/api/doc).

:::tip
Ask [@help](../support) in the app if a route surprises you — @help answers from these docs and can point you to the right page.
:::
