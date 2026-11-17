---
title: Create your first agent
description: A seven-step walkthrough of the agent builder — instructions, capabilities, model, preview testing, naming, access, and publishing.
order: 1
---

# Create your first agent

The agent builder is where you turn a recurring need — "summarize new tenders every morning", "draft replies to supplier emails" — into an assistant anyone on your team can mention. This walkthrough builds one end to end; expect about fifteen minutes for a first useful version.

## 1. Start the agent

Open **Builder → Agents** (from the left navigation) and click **Create**. You have three ways to start:

| Option | When to use it |
|---|---|
| **Agent from scratch** | You know what you want and want a blank page. |
| **Agent from template** | You want a working starting point — the template gallery is searchable by function (Content, Data, Engineering, Finance…), and you can inspect a template's description and instructions before adopting it with **Use this template**. |
| **Agent from YAML** | You have a definition file from another workspace or a teammate. |

:::caution Importing from YAML
An imported definition lands as-is: fields can carry values the builder UI wouldn't have set that way, and later edits in the builder may not cover every imported field. Always open each section — instructions, capabilities, model, access — and review what came in before you publish.
:::

## 2. Write the instructions

Instructions are the agent's brain — the text it re-reads on every run. They're required before you can save. The editor gives you headings, lists, code blocks, and collapsible XML-tag blocks for structure (type `/` to insert them quickly).

Write them well: this is the single biggest lever on quality. See [Writing effective instructions](writing-effective-instructions) for the framework and a worked example.

:::note
Every save creates an immutable version. You can compare past versions side by side and restore any of them — so experimenting is cheap.
:::

## 3. Add capabilities and knowledge

The **Capabilities and knowledge** section is the grid where you attach the agent's skills, tools, and data:

- **Tools** — what it can act with: Gmail, Google Drive, Google Sheets, GitHub, web search & browse, agent memory, and more. Each tool can be renamed and configured; some need a credential bound to a workspace-stored secret, and some need a personal connection (your own Gmail, for example) — the builder prompts you to connect those when you save.
- **Knowledge** — data sources or tables the agent can reach, with a processing method per entry. See [Giving agents knowledge](knowledge).
- **Skills** — packaged capabilities like [Go Deep](go-deep) that an agent can invoke when a task calls for it.

If your agent uses tools that act on accounts, connect them once here and they're ready on day one — see [Connecting tools](../tools/connecting-tools).

## 4. Pick the model

Under **Advanced**, choose the model the agent runs on. The **Recommended** pick lets Uday choose among the best currently available models; or select a specific model and set its **reasoning effort** — how hard it thinks before answering, from fast to deep.

For what each option means and when to pick what, see [Choosing a model](choosing-a-model). The default is fine for a first agent; refine later once you see real usage.

## 5. Test in the Preview panel

The builder has a collapsible right panel with three tabs: **Sidekick**, **Preview**, and **Insights**.

- **Preview** — chat with your draft agent live. Nothing is saved or published; iterate on the instructions and test again immediately.
- **Sidekick** — the built-in builder co-pilot. It reads your draft and proposes instruction edits as inline diffs you accept or reject per hunk. Great when you're staring at a blank instructions box.
- **Insights** — usage charts (messages, latency, tool and retrieval use, feedback) once the agent is live.

Test with the real questions your team will ask. If the agent searches the wrong sources or calls the wrong tool, fix it here — not in production conversations.

## 6. Name, describe, and tag

- **Name and avatar** — the name is the `@mention` handle. Pick an avatar: a preset, an emoji, or an uploaded image.
- **Description** — one or two lines about what the agent is for. The star button drafts it from your instructions automatically.
- **Tags** — labels for filtering in the agents table; suggestions are generated from the agent's content.

The description matters more than it looks: it's what teammates (and other agents) use to decide whether to mention this agent.

## 7. Set access and publish

- **Editors & Access** — add editors. Only listed editors (and workspace admins) can modify the agent.
- **Spaces** — "Visibility control and available data": attach spaces to restrict who can use the agent and to grant it that data. Removing a space warns you which tools and skills depend on it first.
- **Publish** — publishing makes the agent visible and usable by all workspace members; unpublished agents stay editor-only.

When you publish, the **Agent created!** dialog offers **Start chat** or **Keep editing**.

## Use your agent

In any conversation, type `@` and pick your agent by name — or find it in the assistant catalog. Every message you send it runs with the configuration you just built.

From here:
- Give it a recurring job with a [schedule](../automation/schedules).
- Watch usage in the builder's **Insights** tab and iterate on instructions.
- Duplicate the agent (row menu → **Duplicate**) to build a variant without touching the original.

:::tip Ready for depth?
[Writing effective instructions](writing-effective-instructions) is the next skill to build — it's what separates a demo from an agent people rely on.
:::
