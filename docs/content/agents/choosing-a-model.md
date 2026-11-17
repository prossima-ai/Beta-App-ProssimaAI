---
title: Choosing a model
description: How model choice works in Uday — the agent's default, composer tiers, the models we serve, reasoning effort, and bringing your own provider key.
order: 2
---

# Choosing a model

Every agent runs on a model — the AI that reads the conversation and produces each step. Two places control it: the **agent's default model** (set once in the builder) and the **composer's model picker** (a per-conversation choice that overrides the default for your messages).

## The agent's default model

In the agent builder, under **Advanced → Model**, you pick what the agent runs on by default. The **Recommended** option lets Uday choose among the best currently available models — a sensible default for most agents. Or select a specific model and, where supported, its reasoning effort.

Agents that do heavy multi-step work benefit from a stronger default; agents that answer quick lookups are better on a fast one.

## The composer's model picker

In the conversation input bar you can override the model for what you're about to send. The picker offers three tiers, or a specific model:

| Tier | Best for |
|---|---|
| **Fast** | Quick, low cost — lookups, classification, short answers. |
| **Standard** | Best for most — the balanced default. |
| **Complex** | Slower, most capable — deep analysis and hard reasoning. |

Each tier is backed by a curated pool of models, so Uday picks a strong currently-available model in that class. Below the tiers you can also select an individual model and dial in its reasoning effort, same as in the builder.

:::note
The agent's configuration (instructions, tools, knowledge) never changes with the model — only the engine running it does.
:::

## The lineup we serve

This workspace's models are served through a managed gateway. The core families:

| Family | Strengths | Typical use |
|---|---|---|
| **DeepSeek** | Strong general-purpose model; the workhorse default for heavy day-to-day work. | Long agent runs, drafting, summarizing, everyday Q&A. |
| **GLM 5 / GLM 4.7** | Strong multi-step reasoning with large context windows (200k+). | Analysis, synthesis across many documents, structured tasks. |
| **GLM 4.7 Flash** | Fast, low-cost variant of GLM with the same large context. | High-volume, latency-sensitive, or budget-conscious runs. |
| **Nova Lite** | Amazon's fast, lightweight model. | Short utility work where speed matters most. |

Which models you actually see depends on your workspace's plan and settings — admins control the enabled set (see [Model providers](#bring-your-own-provider-key) below).

:::tip Not sure? Start with the Recommended pick
The Recommended option tracks what's currently available and performing well, so a new agent doesn't need a model decision up front. Specialize only when a real workload demands it.
:::

## Reasoning effort

Reasoning effort controls how much thinking a model does before answering: **None** (fastest responses), **Light** (faster responses), **Medium** (balances speed and quality), **High** (longer waits, higher quality on hard problems).

Set it in the builder (**Advanced**) as the agent's default, or adjust it in the composer's model picker for a single conversation. Not every model supports every effort — the picker only offers what the selected model supports.

## Bring your own provider key

Workspaces can add their own model provider API keys, making that provider's models available alongside the ones we serve. Admins manage this under **Settings → Model Providers**: paste a key, and the provider's models appear in pickers for everyone.

Supported providers: **Anthropic**, **OpenAI**, **Google AI Studio**, **DeepSeek**, and **z.ai** (shown as Anant).

:::note Adding never removes
Bringing your own key is an overlay — the models served by this deployment stay available. A key that fails validation won't surface its provider; fix or remove it on the same page.
:::

## When a model is unavailable

If a run fails with a model error — the provider is unreachable, a key expired, or the model was removed from your workspace's set — the agent stops with the error visible in the conversation. There is no silent fallback: pick a different model in the composer to continue immediately, and change the agent's default in the builder (**Advanced → Model**) if the problem persists. If you administer the workspace, check the provider's key under **Model Providers**.

See [Troubleshooting your agent](troubleshooting) for the full symptom table.
