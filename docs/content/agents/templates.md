---
title: Agent templates
description: Starting an agent from a template — browsing the gallery, what a template gives you, and turning it into your own agent.
order: 10
---

# Agent templates

A template is a ready-made agent definition: instructions, description, and a suggested setup for a specific job. Starting from one swaps a blank page for a working draft — you edit it into your own agent instead of writing from zero. Templates are one of the three ways to start an agent, alongside from-scratch and importing a YAML definition (see [Create your first agent](create-your-first-agent)).

## Where templates come from

The template gallery is maintained by the platform and ships with the workspace: published templates tagged by function — engineering, data, sales, support, marketing, recruiting, and more. In **Builder → Agents → Create → Agent from template** you land in a searchable grid: filter by tag or search by what you're trying to get done.

What's in the gallery tends toward well-understood, repeatable jobs — a code reviewer that gives constructive feedback on pull requests, a test writer, a support-ticket triager, a marketing copywriter, a data analyst. None of them will be exactly your version of the job; all of them are a professional starting point.

:::tip Ask the Sidekick for ideas
In the builder, the Sidekick (the built-in co-pilot) can suggest templates when you describe your use case — "I need help triaging support emails" — and it searches the same gallery.
:::

## Using a template

Every template card opens a preview showing its description *and its actual instructions* — read both before adopting. That matters: the instructions are what the agent will re-read on every run, and a template whose approach you disagree with is not improved by adopting it.

**Use this template** creates a new agent in the builder, pre-filled with the template's setup. From there it's ordinary agent-building:

1. **Rewrite the instructions for your context.** The template was written for a generic version of the job; put your company's specifics in — the systems you use, your terminology, your standards. This is where a template becomes *your* agent.
2. **Attach your capabilities and knowledge.** Point it at your data sources, folders, and tables, and connect the tools it needs — the template suggests the shape, you supply the instances ([knowledge](knowledge), [connecting tools](../tools/connecting-tools)).
3. **Test in the Preview panel** with your real questions, then [name, set access, and publish](create-your-first-agent).

## Templates are starting points, not links

Adopting a template copies it — the new agent is fully independent, appears in your agents table, and later edits to it touch nothing but itself. There's no ongoing connection: if you improve the agent, your improvements stay yours; the template stays untouched. To build a variant of an agent you already have, [duplicate it](create-your-first-agent) instead.

When does a template beat from-scratch? When the job is common enough that a good generic version exists and your value-add is context. When the job is unusual — "monitor our tender portal and reconcile it against the mailbox" — a from-scratch agent with careful [instructions](writing-effective-instructions) usually lands closer.
