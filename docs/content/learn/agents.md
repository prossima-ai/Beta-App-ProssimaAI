---
title: Agents
description: Lesson 05 of the Builder track — creating, configuring, testing, publishing, and managing agents, the core building blocks of Uday.
order: 5
---

# Agents

*Track: Builder. Creating, configuring, testing, and publishing agents — the core building blocks of Uday.*

## Managing agents

The **Manage Agents page** (Builder → Agents) lists every agent with tabs All / Editable by me / Default / Archived. The table shows **name, model, access, editors, tags, usage, feedback, and last edited**; each row offers **Edit, Copy agent ID, Duplicate, and Archive**. Admins can **batch edit** agents (tags, model, delete), and the **Default tab** toggles the built-in agents workspace-wide.

Learn more: [Agents](../agents) · [Agents management](../admin/agents-management)

## Creating an agent

The **Create dropdown** covers every path: from scratch, **from a template** (a searchable gallery by function — Content, Data, Engineering, Finance…, each with a preview), **from a YAML file** for power users, or a new skill for skill creators. The **"Agent created!"** dialog celebrates with "Start chat" or "Keep editing".

Learn more: [Create your first agent](../agents/create-your-first-agent) · [Templates](../agents/templates)

## Instructions — the brain

The **instructions editor** is the text that directs the agent's behavior, required before saving. The **formatting toolbar** gives you headings, lists, code blocks, and collapsible **XML tag blocks** for structured prompts; typing **/** inserts blocks quickly. Every save creates a version — **version history & diff** compares any two side by side and restores either.

Learn more: [Writing effective instructions](../agents/writing-effective-instructions)

## Advanced settings

Pick the **model** (best-performing, recent, older, or custom) or leave **Auto ("Recommended")** to let Uday choose. **Reasoning effort** sets how hard the model thinks before answering, from fast to deep. A **structured response format** takes a JSON schema so the agent always answers in a fixed, parseable shape.

Learn more: [Choosing a model](../agents/choosing-a-model)

## Scope, capabilities & knowledge

**"Visibility control and available data"** attaches Spaces and Pods — restricting who can use the agent while granting its data, with a guard that warns before removing a Space that tools depend on. The **"Capabilities and knowledge"** grid is where you attach **skills**, **tools** (with per-tool configuration, **secret selection** that binds a credential without revealing it, and even **child agents**), and **knowledge**: data sources, folders, or tables with a processing method, timeframe, and extraction schema — and **schema auto-generation** writes the schema from your instructions. On save, a dialog helps you **connect any personal tools** the agent needs.

Learn more: [Giving agents knowledge](../agents/knowledge) · [Skills](../agents/skills) · [Tools](../tools)

## Triggers

The **Triggers section** ("Run agents based on events") adds schedules or webhooks; each editor manages only their own. The full story is [Lesson 09 — Automation](automation).

## Settings & publishing

Name the agent and pick its face (Droid, Spirit, emoji, or upload); the **star button drafts its description** from the instructions. **Editors & Access** controls who can modify it; **Publish** makes it visible and usable by all members while unpublished stays editor-only. Add **tags** (with AI suggestions), set it as a **Slack channel** responder, and remember: **every save is a new immutable version**.

## Testing & improving

The builder's **right panel** has three tabs: **Sidekick** (the co-pilot that reads your draft and proposes instruction edits as inline diffs), **Preview** (test the draft live, unsaved), and **Insights** (messages, users, latency, tool usage, feedback). The **feedback review** collects "Was this helpful?" answers per version.

Learn more: [Troubleshooting your agent](../agents/troubleshooting) · [Default agents](../agents/default-agents)

:::tip Try it
Open any agent in the builder, click Preview, and ask it something it should know from its knowledge — before you change a thing.
:::
