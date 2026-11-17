---
title: Default agents
description: The agents every Uday workspace starts with — Uday, @help, Sidekick, analyst, deep-dive, and the model agents — what each is for and which can be turned off.
order: 7
---

# Default agents

Every workspace ships with a set of built-in agents. They need no setup, appear in the assistant picker from day one, and cover the basics: company-data questions, product help, agent building, usage analytics, and direct access to individual models. You can't edit them — but you can build on what they do (see [Create your first agent](create-your-first-agent)).

## The catalog

| Agent | What it's for | Notes |
|---|---|---|
| **Uday** | "An agent with context on your company data." The workspace's default assistant — any message that doesn't mention a specific agent goes to it. It searches your connected data sources. | Admins can set a different workspace default in workspace settings. Not editable. |
| **@help** | "Help on how to use Uday." Answers questions about the product itself, grounded in the official documentation, and links the pages it used. | Cannot be deactivated — ask it anything about Uday. |
| **Sidekick** | "An agent that suggests improvements for another agent." The builder's co-pilot: it reads your draft and proposes instruction edits you accept or reject. | Not mentioned in chat — it lives in the builder's right panel. Not editable. |
| **analyst** | "Admin-only agent that answers questions about how your workspace is being used." Usage questions: adoption, conversations, activity. | Visible to admins only, and only when workspace analytics is enabled. |
| **deep-dive** | "Conducts comprehensive, in-depth analysis across all company data, databases, and web sources — thorough investigation that may take several minutes." The engine behind the [Go Deep](go-deep) skill. | Not usually mentioned directly; reach it through Go Deep. |

## Model agents

Alongside the agents above, the picker offers **model agents** — one per model, for quick single-model access without building anything:

- Plain model agents: **gpt5.5**, **claude-sonnet**, **claude-haiku**, **gemini-pro**, **mistral**, and their variants (thinking/reasoning tiers, nano and mini sizes).
- The **uday-\*** family: the default knowledge agent pinned to one specific model or reasoning effort — for example *uday-glm* ("Same as Uday but running GLM-5"), *uday-deepseek*, or *uday-quick* for faster responses.

Which of these appear for you depends on your workspace's plan, enabled providers, and admin settings — an agent whose model isn't available in your workspace won't show. For what's behind the names, see [Choosing a model](choosing-a-model).

## Managing them

- **Admins** can enable or disable most default agents workspace-wide (Builder → Agents → **Default** tab) — @help is the exception that always stays on.
- **Everyone** can favorite or pin a default agent for quick access from the homepage.
- **None are editable.** If a default agent does 80% of what you need, build your own with the rest — or duplicate a published agent as a starting point — and let the builder's Sidekick help with the instructions.

:::tip The default you'll use most
@Uday (or whatever your admin set as the workspace default) handles every unmentioned message — most conversations never need another agent. Mention others only when their specialty matters.
:::
