# Module 06 — Skills

*Track: Builder. Skills are reusable packages of instructions, files, and tools that any agent can be given.*

## Skill concepts & management

1. **What a skill is** — A "Reusable package of instructions and tools" that teaches agents a repeatable capability (e.g. how to write your reports).
2. **Manage Skills page (`Builder → Skills`)** — Hub with tabs All / Editable by me / Default / Archived, plus the Create skill dropdown.
3. **Skills table** — Name, Access, Editors, "Used by" (which agents/skills), and Last Edited.
4. **Skill details sheet** — Read-only drill-in: Guidelines, Knowledge, Files, Skills, Tools, and Spaces; archive or restore from here.
5. **Skill availability (access levels)** — Editor only, All workspace members, or Auto-discoverable for agents with the Discover Skills tool.
6. **Batch set access** — Flip many skills' availability at once (governance-gated).
7. **Suggested skills** — Auto-generated skill ideas based on your workspace; add or dismiss each card.

## Creating & importing

8. **Skill from scratch** — Blank skill opened in the skill builder.
9. **Import from GitHub ("From existing" → Repository)** — Paste a repo URL; skills inside are auto-detected and imported with a checklist.
10. **Import from file (zip/.skill)** — Drop an exported skill archive to import it.
11. **Fold a conversation into a skill** — Reuse proven chat know-how by packaging it (taught alongside "Convert to agent").

## The skill builder

12. **Agent-facing description** — What the agent reads to decide *when* to use the skill; similarity checking warns about duplicates.
13. **Similar skills detection** — Live "Similar skills found" guard against creating near-duplicates.
14. **User-facing description (+ Generate)** — What humans see; one click drafts it from the guidelines and tools.
15. **Skill instructions (with / attach)** — Guidelines editor where typing / attaches knowledge nodes, tools, or other skills as references.
16. **Large skill warning** — Past 40,000 characters, a warning teaches the context-window cost of oversized skills.
17. **Skill files ("Upload files")** — Ship reference files inside the skill; deduped, sorted, individually removable.
18. **Skill tools ("Add tools")** — Attach MCP tools to the skill itself so every using agent gains them.
19. **Skill spaces & visibility** — Same "Visibility control and available data" model as agents.
20. **Skill editors** — Control exactly who can edit the skill.
21. **Skill version history & diff** — Compare any two versions across description, instructions, tools, and files; restore per field.
22. **Auto-discovery status** — Shows whether agents with the Discover Skills tool can auto-use this skill.

## Self-improving skills

23. **Self-improving skills toggle** — Let Uday analyze skill usage and propose instruction improvements over time.
24. **Improvement suggestions panel** — Resizable panel of pending suggestions with per-suggestion accept/decline.
25. **Self-improving settings (admin)** — Workspace toggle, batch-processing mode, and per-skill/global spending caps (Module 11).
