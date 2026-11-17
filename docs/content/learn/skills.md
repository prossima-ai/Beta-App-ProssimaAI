---
title: Skills
description: Lesson 06 of the Builder track — reusable packages of instructions, files, and tools that any agent can be given.
order: 6
---

# Skills

*Track: Builder. Skills are reusable packages of instructions, files, and tools that any agent can be given.*

## Skill concepts & management

A **skill** is a "reusable package of instructions and tools" that teaches agents a repeatable capability — how to write your reports, run your tender checks, format your newsletters. The **Manage Skills page** (Builder → Skills) lists them with tabs All / Editable by me / Default / Archived; the table shows name, access, editors, **"Used by"** (which agents and skills), and last edited. Click a row for the **details sheet**: guidelines, knowledge, files, tools, and spaces, with archive/restore.

**Availability** sets who gets a skill: editor only, all workspace members, or **auto-discoverable** — usable on the fly by agents with the Discover Skills tool. Admins can **batch set access**, and **suggested skills** proposes ideas based on your workspace, one card at a time.

Learn more: [Skills](../agents/skills)

## Creating & importing

Start **from scratch**, or open **"From existing"**: paste a **GitHub repository URL** and skills inside are auto-detected and imported with a checklist, or **import a zip / .skill archive**. The recycle path: **fold a proven conversation into a skill**, packaging what already worked.

## The skill builder

Write the **agent-facing description** — what the agent reads to decide *when* to use the skill; a similarity check warns about **similar skills** so you don't create near-duplicates. The **user-facing description** has a one-click **Generate** from the guidelines. The **instructions editor** supports **/** to attach knowledge nodes, tools, or other skills as references; past 40,000 characters a **large-skill warning** teaches the context-window cost. Then pack the skill: **upload files**, **add tools** (every using agent gains them), set **spaces & visibility** and **editors**, and compare any two **versions** with per-field restore. An **auto-discovery status** shows whether Discover-Skills agents can pick it up.

## Self-improving skills

Flip the **self-improving toggle** and Uday analyzes how the skill performs, proposing instruction improvements over time. The **suggestions panel** lists pending proposals with per-suggestion accept/decline. Admins control the feature workspace-wide: toggle, batch-processing mode, and per-skill or global spending caps.

Learn more: [Skills](../agents/skills) · [Governance](../admin/governance)

:::tip Try it
Find a task you've explained to an agent twice — package that explanation as a skill and attach it instead of retyping.
:::
