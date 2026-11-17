---
title: API keys
description: Creating and managing Uday API keys — scopes, per-key monthly caps, the shown-once rule, and rotation.
order: 8
---

# API keys

API keys let other systems call Uday on your workspace's behalf: starting conversations, running agents, reading their results. Keys live in the admin panel and are managed only by Admins.

## Create a key

1. Go to **Admin > API Keys**.
2. Click **Create API Key**.
3. Fill in the form:

| Field | What to choose |
|---|---|
| **API Key Name** | Something that identifies the system using it — you'll thank yourself during rotation |
| **Spaces** | Which spaces the key can reach. **Company Data** is always included; add specific spaces for anything restricted |
| **Access scope** | **Member** — create conversations, read agents and data sources. **Admin** — also create and modify resources and administer the workspace |
| **Monthly cap** | An optional spending ceiling in US dollars per month. Leave empty for unlimited |

4. Click **Create**.

Start with the **Member** scope and a cap; widen later only if the integration genuinely needs more. A capped, narrow key that leaks is a nuisance — an unlimited admin key that leaks is an incident.

:::caution The key is shown once
The full key is displayed immediately after creation and remains visible for only 10 minutes. Copy it into your secret manager right away — Uday cannot show it to you again. If the window closes before you copied it, revoke the key and create another.
:::

## What keys can do

The scope decides the key's reach:

| | Member scope | Admin scope |
|---|---|---|
| Start conversations and run agents | Yes | Yes |
| Read agents and data sources | Yes | Yes |
| Create and modify resources | No | Yes |
| Workspace administration (members, analytics export) | No | Yes |

Within its scope, a key also only reaches the spaces selected at creation — a key without a restricted space can never read that space's data.

## Caps

The monthly cap limits what the key may spend from the wallet each month, in US dollars. When a key hits its cap, calls made with it stop for the rest of the month — the wallet itself is unaffected for everyone else.

To change a cap later, use the key's edit action on the list and enter the new value.

## Rotate or revoke a key

- **Revoke** removes a key's access permanently. Use the revoke action on the key's row in the list.
- **Rotate** means: create the new key, move the consuming system onto it, then revoke the old one. Doing it in that order avoids downtime.
- A key cannot be re-displayed or un-revoked. If you need it again, create a new one.

:::caution Revoking is immediate and permanent
Every system using the key starts failing the moment you revoke it. Rotate first, revoke second.
:::

## Where keys are used

Keys authenticate calls to the Uday API — the same API the app itself uses. The **Read the API reference** button at the top of the API Keys page opens the reference. Everything an API key runs draws from the workspace wallet, under its cap — see [The credit wallet](billing/wallet).
