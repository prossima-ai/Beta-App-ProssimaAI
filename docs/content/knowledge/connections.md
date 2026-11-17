---
title: Connections
description: How connected data works in Uday — an admin connects and syncs a source, then the data is shared into Pods before agents can see it.
order: 1
---

# Connections

Connections bring live company data into Uday — today, Google Drive. Setting one up is a two-step affair, and the distinction between the steps matters.

## Step 1: An admin connects and syncs

A workspace admin authorizes the source with OAuth — Uday stores tokens, never your passwords — and chooses **what syncs**: the whole Drive, or granular selections of specific folders and documents.

Connected data stays fresh on its own: syncing is continuous, at the minutes level. A document changed in Drive is visible to agents within minutes.

Setup details and per-source options: [Connection management](../admin/connections), with a step-by-step walkthrough for [Google Drive](../admin/connections/google-drive).

## Step 2: The data is shared into Pods

Synced data is not yet visible to any agent. The synced folders and documents must be **shared into a Pod** — that's what makes them available to the agents working there.

:::warning Synced is not shared
Connecting a source only brings data *into* Uday. Until it's shared into a Pod, no agent can see it. "I connected Drive but the agent finds nothing" almost always means this second step is missing.
:::

## Working with connections day to day

- **Selection is granular.** What syncs is a choice — admins add or remove folders and documents from the connection's selection at any time, and agents see the change as data re-syncs.
- **Health is visible.** Each connection shows its sync status; if one needs attention, admins see it in [connection management](../admin/connections).
- **Re-consent happens sometimes.** If the provider revokes or expires the token, the tool reports an authorization error until an admin reconnects it — see [Known limitations](../support/known-limitations).

Admins manage connections for the whole workspace: [Connection management](../admin/connections). To use Google Drive tools (not just search, but creating and editing files), see [Google Drive](../tools/google-drive).
