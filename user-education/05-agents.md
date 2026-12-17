# Module 05 — Agents

*Track: Builder. Creating, configuring, testing, and publishing agents — the core building blocks of Uday.*

## Managing agents

1. **Manage Agents page (`Builder → Agents`)** — The hub listing every agent with tabs All / Editable by me / Default (built-in) / Archived, plus search.
2. **Agents table columns** — Name, Model, Access, Editors, Tags, Usage, Feedback, and Last Edited at a glance.
3. **Row actions** — Edit, Copy agent ID, More info, Duplicate (New), and Archive from each agent's menu.
4. **Duplicate an agent** — Copy an existing agent's full configuration (and your own triggers) into a new one.
5. **Batch edit agents (admin)** — Select many agents to tag/untag, set their model, or delete in bulk.
6. **Default agents tab** — Uday-provided agents; admins can enable or disable each one workspace-wide.

## Creating an agent

7. **Create dropdown ("Create")** — The universal menu: agent from scratch, from template, from YAML file, or (for skill creators) a new skill.
8. **Template gallery ("Start with a template")** — Searchable grid of ready-made agent templates by function (Content, Data, Engineering, Finance…).
9. **Template preview ("Use this template")** — Inspect a template's description and instructions before adopting it.
10. **Agent from YAML** — Upload an agent definition file for power users.
11. **"Agent created!" dialog** — Celebration step offering "Start chat" or "Keep editing" right after creation.

## Instructions (the brain)

12. **Instructions editor** — The command/guideline text directing the agent's behavior; required before saving.
13. **Formatting toolbar** — Headings, bold/italic, lists, code blocks, and collapsible "XML tag" blocks for structured prompts.
14. **Slash-command block insert (/)** — Quickly insert headings, XML tags, or code blocks while writing instructions.
15. **Instructions version history & diff** — Compare past versions side-by-side and restore any of them; every save creates a version.

## Advanced settings

16. **Model picker ("Advanced")** — Choose among best-performing, recent, older, or custom models for the agent.
17. **Auto model ("Recommended")** — Let Uday pick the best currently-available model for balanced performance.
18. **Reasoning effort** — Set how hard the model thinks before answering, from fast to deep.
19. **Structured response format** — Paste a JSON schema so the agent always answers in a fixed, parseable structure.

## Scope: who can use it and what it knows

20. **"Visibility control and available data" (Spaces)** — Attach Spaces/Pods to restrict membership and grant the agent that data.
21. **Space selection sheet** — Searchable picker of Spaces and Pods with usage hints from other resources.
22. **Space removal guard** — Removing a Space warns which tools and skills depend on it before detaching them.

## Capabilities & knowledge

23. **"Capabilities and knowledge" section** — The grid where skills, tools, and data sources are attached to the agent.
24. **Capabilities selection sheet** — Filterable All / Skills / Tools picker with descriptions of each capability.
25. **Skill details page** — Inspect a skill's guidelines, knowledge, files, tools, and spaces before attaching it.
26. **Tool details & configuration** — View a tool's description, configure its name, per-tool settings, and extra parameters.
27. **Secret selection** — Bind a workspace-stored credential to a tool without ever seeing its value.
28. **Child agent selection** — Point a tool at another agent it should invoke.
29. **Knowledge configuration** — Attach data sources or tables as knowledge, choosing processing method, timeframe, and an extraction schema.
30. **Data source browser** — Navigate Spaces to select exact folders/documents as knowledge, with scoped search.
31. **Schema auto-generation** — "Re-generate from Instructions" writes the extraction JSON schema for you.
32. **Built-in tools** — Web Search & Browse, image generation, agent memory, interactive content, Slack, Gmail, Calendar and more, one click away.
33. **Personal connection dialog** — On save, connect any personal tools the agent needs (e.g. your Gmail) before first use.

## Triggers (see Module 09)

34. **Triggers section** — "Run agents based on events": add schedules or webhooks; only each editor's own triggers are editable.

## Settings & publishing

35. **Name & avatar picker** — Name the agent and pick a Droid, Spirit, emoji, or uploaded image as its face.
36. **AI-generated description** — The star button drafts the agent's description straight from its instructions.
37. **Editors & Access** — Add editors; only listed editors (or joining admins) can modify the agent.
38. **Published vs Unpublished** — Publish makes an agent visible & usable by all members; unpublished stays editor-only.
39. **Tags (with AI suggestions)** — Label agents for filtering; suggestions generated from the agent's content.
40. **Slack channel settings** — Set the agent as default responder in chosen Slack channels, optionally answering without @mention.
41. **Save & version semantics** — Every save creates a new immutable version; unsaved changes warn before you navigate away.

## Testing & improving

42. **Right panel (Sidekick / Preview / Insights)** — The builder's collapsible companion panel with three tabs.
43. **Sidekick** — Chat with the built-in builder co-pilot, which reads your draft and proposes edits.
44. **Instruction suggestions (accept/reject)** — Sidekick proposals appear as inline diffs with Accept/Reject per hunk or all at once.
45. **Preview tab** — Test the draft agent live without saving or publishing anything.
46. **Insights tab** — Charts of messages, users, latency, tool/skill usage, retrieval, feedback, and conversation sources.
47. **Feedback review** — Browse "Was this helpful?" answers per agent version, filterable to unseen only.
