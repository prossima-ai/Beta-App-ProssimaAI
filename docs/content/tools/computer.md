---
title: The Computer
description: Agents can run code and shell commands in a sandboxed Linux environment — with outbound network access gated by an allowlist you approve.
order: 12
---

# The Computer

The **Computer** is a sandboxed Linux environment an agent can run commands in — parse a 200-page PDF, crunch a spreadsheet, transform messy exports, verify a calculation with real code. It's how agents do compute instead of guessing arithmetic in their heads.

It reaches agents as the **Computer skill**: present on every agent, and turned on by the agent itself the moment a task calls for code — you'll see the steps appear in the conversation as command executions. The environment persists for the duration of the conversation, so state built in one command (extracted data, intermediate files) is there for the next.

:::note Preview feature
The Computer is new and still marked preview. If an agent doesn't reach for it when it should, say "use the Computer" and it will.
:::

## Running commands

The agent executes shell commands with a stated reason for each — you always see *what* runs and *why*. Commands have a working directory (default `/tmp`), a default timeout of 60 seconds, and a hard cap of 120 seconds per command; anything longer needs to be split or checkpointed to a file.

The environment comes with a fixed set of preinstalled tools and language runtimes — the agent can list exactly what's available (via `describe_toolset`) and is instructed to use only that. **Installing packages is not possible**: the environment is deliberately read-only beyond the working files, so behavior is reproducible and nothing persists after the conversation.

## Network access is allowlisted

The Computer has no open internet. Outbound HTTPS goes through a proxy with an **allowlist**:

- **Workspace defaults** cover the domains your team's work needs.
- **Anything else must be approved by you, per domain.** When a command's network attempt is denied, the denial shows in the command output, and the agent can ask you to allow that one exact domain — `api.example.com` as exactly that domain, no wildcards in requests. (Admins can also set workspace-wide allowlist entries, wildcards included, which apply without asking.)
- An approval lasts for the conversation (across environment restarts). In a [Pod](../pods), an approval is Pod-wide — every conversation in the Pod and the Pod's shared sandbox get the domain, so the agent will say so when asking.

Each allowlist request is high-stakes: your explicit approval, every time, with the reason shown in the prompt.

## What it's good for

- **Working over attached files** — extract tables from a PDF, reconcile two spreadsheets, normalize CSVs (see [Files](files)).
- **Verifying numbers** — recompute a quotation or eligibility total with real arithmetic instead of model arithmetic.
- **One-off transformations** — scripts you'd otherwise paste into a terminal: data reshaping, format conversion, quick analysis.
- **Processing tool output** — when a fetched page or export is too long to reason over, the agent can script the parsing.

```
@agent Here's the BOQ export — use the Computer to recompute the extended totals and flag rows where they don't match the stated grand total
```

## Limitations

- Commands cap at 120 seconds; long jobs must be split or checkpointed.
- No package installation — only the preinstalled toolset.
- Outbound access only via the allowlist; each new domain needs your approval, exact-match only.
- The Computer works on files within reach of the conversation — it doesn't browse the web (that's [web tools](web-search-and-browse)) and it doesn't write to knowledge folders (see [Files](files) for the write model).
