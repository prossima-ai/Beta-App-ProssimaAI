---
title: API overview
description: The route groups of Uday's public /api/v1 surface — agents, conversations and messages, data sources, spaces, files, members, search, analytics, and webhooks.
order: 1
---

# API overview

Uday's public API lives under `/api/v1` on `https://api.prossimatech.com`. Workspace-scoped routes share the shape `/api/v1/w/{wId}/...` and authenticate with a Bearer API key (see [For developers](.)).

The authoritative reference is the **live OpenAPI spec** — every route, parameter, and schema:

```
GET https://api.prossimatech.com/api/doc
```

The groups below summarize what's there. Methods listed are the ones you'll use most; check the spec for the complete set per route.

## Agents

| Route | What it does |
|---|---|
| `GET /api/v1/w/{wId}/assistant/agent_configurations` | List agents; the `view` query parameter selects all, list, published, global, or favorites |
| `GET /api/v1/w/{wId}/assistant/agent_configurations/{sId}` | One agent configuration |
| `GET .../agent_configurations/search` | Search agents |
| `POST .../agent_configurations/import` · `GET .../{sId}/export/yaml` | Import agent definitions and export them as YAML |

## Conversations and messages

| Route | What it does |
|---|---|
| `POST /api/v1/w/{wId}/assistant/conversations` | Create a conversation |
| `GET /api/v1/w/{wId}/assistant/conversations` | List conversations |
| `GET · PATCH .../conversations/{cId}` | Retrieve or update a conversation (title, visibility) |
| `POST .../conversations/{cId}/messages` | Post a user message — `mentions` decides which agent(s) answer |
| `GET .../messages/{mId}/events` | Stream the answer as server-sent events |
| `POST .../conversations/{cId}/cancel` | Cancel an in-flight run |
| `.../feedbacks` · `.../files` · `.../content_fragments` | Rate answers, upload content, list conversation files |

A minimal agent run is three calls: create a conversation, post a message mentioning the agent's `sId`, then read or stream the resulting agent message.

## Data and files

- **Data sources** — `GET /api/v1/w/{wId}/data_sources`, and per source: `folders`, `documents`, `tables` (including rows and CSV), and `search` over its contents.
- **Data source views** — list and search the scoped views Spaces expose.
- **Spaces** — list spaces, and per space: members, conversations, data sources and views, project files.
- **Files** — upload (`POST /api/v1/w/{wId}/files`), retrieve, update, and delete workspace files.

## Workspace and usage

- **Members** — `GET /api/v1/w/{wId}/members` (and `emails` / `validate` helpers).
- **Skills** — list and create skills.
- **Search** — workspace-wide search across content and tools.
- **Usage & analytics** — `GET /api/v1/w/{wId}/usage` for programmatic spend, plus the analytics group and its CSV exports.
- **Webhook triggers** — `/api/v1/w/{wId}/triggers/hooks/...` endpoints for delivering signed webhook events to trigger agents; these authenticate with their own URL secret, not an API key.

## Authentication notes

- Session and API-key auth share the `Authorization: Bearer` header; API keys are `sk-`-prefixed.
- On **system keys only**, the header `x-api-user-email` attributes the call to a specific workspace member.
- Rate limits: 100 messages per minute and 3,000 per hour per actor (user or key) — see [For developers](.).

:::note
The spec at `/api/doc` is generated from the API's own source annotations, so it never drifts from the deployed routes. When in doubt, trust it over any summary — including this one.
:::
