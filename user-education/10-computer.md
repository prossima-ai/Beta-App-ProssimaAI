# Module 10 — The Computer

*Track: Builder. The Computer is the agent's sandboxed machine for running code and creating files — and its safety rails.*

## What users see in chat

1. **What the Computer is** — A sandbox where agents execute commands and work with files; branded "Computer" in Uday (may be disabled by your admin).
2. **"Execute command" action card** — Shows each command the agent runs with collapsible stdout, stderr, exit code, and network logs.
3. **"Request access to {domain}"** — In-chat card where the agent asks permission to reach a new domain, with its reason.
4. **Computer status chip** — "Computer running / sleeping / waiting for approval / expired" at a glance in the files panel.
5. **Mounted Files tab** — Browse and search the files living inside the agent's Computer filesystem.
6. **Working Files vs Mounted Files** — Conversation-generated files versus files inside the sandbox — where things live and how they differ.
7. **Generated code content** — Frames created by code (charts, dashboards) open in the interactive viewer with code/rendering toggle (Module 02).
8. **Browsing the web cards** — Web-browse actions show visited URLs, titles, and any generated files — the agent's visible research trail.
9. **Querying tables cards** — SQL runs against connected tables render their results inline.

## Admin controls (Developers → Computer)

10. **Allowed domains (egress allowlist)** — Workspace-wide list of hostnames/wildcards the Computer may reach; changes apply in ~60s.
11. **Agent-requested domains** — Let agents request extra domains mid-conversation, each gated by your approval.
12. **Environment variables (config)** — `DSBOX_`-prefixed values mounted on every Computer.
13. **HTTPS secrets (`DSEC_`)** — Write-only encrypted values injected only into calls to whitelisted domains; promote a config var or edit scopes.
14. **Per-Pod network allowlist** — Additional domains for a specific Pod's shared Computer (Module 03).
