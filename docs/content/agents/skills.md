---
title: Skills
description: What skills are, what ships by default, how to create or import them, and how availability controls which agents can use them.
order: 9
---

# Skills

A skill is a reusable package of know-how: instructions, plus optionally reference files, tools, and other skills, wrapped with a description that tells agents *when* to use it. Attach the same skill to ten agents and all ten gain that capability — write the playbook once, use it everywhere.

Think of the split this way: an agent's [instructions](writing-effective-instructions) define what it always knows; a skill is something it can pull in when the task calls for it. Skills are managed at **Builder → Skills** — a workspace-wide library with views for all skills, those editable by you, defaults, and archived ones.

## What's in a skill

- **Agent-facing description** — the one line agents read to decide when to invoke the skill. The single most important field; the builder warns you when it's too similar to an existing skill's.
- **Instructions** — the playbook itself, in markdown. Typing `/` inside the editor attaches things by reference: knowledge nodes, tools, even other skills.
- **Files** — reference material that ships inside the skill (templates, checklists, examples) and becomes available in conversations where the skill is used.
- **Tools** — capabilities attached to the skill itself, so every agent using the skill gains them without each agent configuring them.

Skills keep the same governance model as agents: editors, spaces for visibility and data, and version history with side-by-side diffs you can restore from.

## Skills available by default

- **[Go Deep](go-deep)** — the flagship default skill: thorough multi-step research across company data, databases, and the web, with sub-agents working in parallel.
- **Discovery capabilities** — the default assistant ships with built-in skills for finding things as a task demands them: discovering knowledge across company data, discovering tools to extend its own capabilities, and discovering *workspace skills* — listing what the workspace has and enabling it for the conversation on the fly.
- **Skill writing** — agents can create and update workspace skills as they work ("save this as a skill"), which is one of the fastest ways to grow a library: see [self-improving skills](#self-improving-skills) below.

Default agents like the assistant are documented in [Default agents](default-agents).

## Creating and importing skills

From **Builder → Skills**, the **Create** dropdown offers:

| Option | When to use it |
|---|---|
| **Skill from scratch** | Blank skill in the builder. |
| **Import from repository** | Paste a Git repository URL; skills inside it are detected and imported with a checklist. |
| **Import from file** | Upload an exported skill archive (zip or `.skill`). |

Agencies for good first skills: any procedure your team repeats with slight variation — how a tender bid review is structured, your report house style, the qualification checklist for a lead. If it's already written down somewhere as a playbook, it's a skill waiting to happen.

:::tip Ask for a skill instead of writing one
In a conversation, ask the agent to save a proven procedure as a skill — it drafts the name, descriptions, and instructions, and you refine them in the builder. The builder's Sidekick can do the same from a blank page.
:::

## Making a skill available to agents

Each skill has an **availability** setting, set (and changed) in the skill builder:

- **Editors only** — only the skill's editors can use it. New skills start here where workspace governance is on.
- **All workspace members** — usable by anyone in the workspace, and attachable to agents by their editors.
- **Auto-discoverable** — on top of that, agents with skill discovery can find and enable the skill mid-conversation without anyone attaching it first.

Attaching is per-agent: in the agent builder, under **Capabilities and knowledge → Skills**, add the skills the agent should have (the [Go Deep](go-deep) flow is the worked example). You can also attach a skill to a *single message* from the conversation input's capabilities picker — useful for "do this one task with that one skill" without changing the agent.

Availability can be flipped for many skills at once from the skills table where your workspace allows it — the same governance model as [agents management](../admin/agents-management).

## Self-improving skills

Skills have an optional **self-improving** toggle: with it on, Uday periodically analyzes how the skill is being used in real conversations and proposes improvements to its instructions. Suggestions queue up in a panel in the skill builder, and each one is a concrete diff you accept or decline — nothing changes until you accept it. Over time this catches the drift between what the instructions say and what people actually need: a step everyone skips, a clarification the skill always has to be told, an edge case that keeps coming up.

Workspace admins control the feature at the workspace level, including spending caps for the analysis runs — see [Governance](../admin/governance).
