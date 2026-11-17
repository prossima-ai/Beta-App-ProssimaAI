---
title: The credit wallet
description: How Uday credits work — what the wallet funds, how to check balance and consumption, what happens at zero, and how packs stack.
order: 3
---

# The credit wallet

The wallet is the workspace's prepaid balance. Everything an agent does that calls a model draws from it, priced by token consumption in US dollars.

## What consumes credits

| Consumer | Examples |
|---|---|
| Conversations | Every message you send to an agent, and the model calls it makes answering |
| [Automations](../../automation/schedules) | Scheduled agents running on their own — these spend while nobody is watching |
| API usage | Anything launched with an [API key](../api-keys) |

Heavier models and longer runs with more tool calls cost more; lighter models cost less. See [Choosing a model](../../agents/choosing-a-model) for the trade-offs.

## Check the balance

Go to **Admin > Programmatic Usage**. The page shows:

| Element | What it tells you |
|---|---|
| **Available credits** | Total consumed out of total remaining, across all sources |
| **Purchased credits** | The pack credits, with the earliest expiry date shown |
| **Current credits** | One row per credit grant — each pack is a row — with amount consumed and expiry |
| **History** | Expired credit grants, for the record |
| **Usage chart** | Consumption over time, so you can see what a heavy week looks like |

A warning banner appears on the page once consumption crosses 80% of your credits.

## How credits expire and stack

- Each pack's credits are valid for **365 days** from activation.
- Buying a new pack **accumulates**: its credits are added to whatever remains.
- When agents spend, Uday consumes the credits that expire **first** — so nothing is lost to expiry while a later grant still has balance.

See [Credit packs](credit-packs) for buying more.

## When the balance runs out

What happens at zero depends on what is running:

| Consumer | At zero balance |
|---|---|
| API usage | Stops, with an explicit out-of-credits error, until the wallet is topped up |
| Conversations and automations | Metered and warned about; whether runs are also blocked at zero is a workspace setting — ask Prossima which applies to yours |

If something critical depends on schedules, keep an eye on the balance — or set a reminder for the 80% warning.

:::tip Automations spend without anyone watching
A scheduled agent that runs every thirty minutes makes ~48 runs a day off your balance. Before arming a schedule, check what one run costs with a few manual invocations. See [Schedules](../../automation/schedules).
:::
