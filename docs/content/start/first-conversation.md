---
title: Your first conversation
description: Ask your first question in Uday — mention an agent, attach files, steer while it works, and share the result.
order: 2
---

# Your first conversation

This walkthrough gets you from "just logged in" to "an agent did real work for me" in about five minutes.

## 1. Open the composer

From the [homepage](homepage), click into the message composer at the top — the big input that says *"Ask anything…"*.

## 2. Mention an agent

Type `@` to open the assistant picker. You'll see the workspace's default knowledge agent plus everything published for you. Pick one — for a first run, the default knowledge agent is a good choice.

Your message now addresses that agent directly:

```
@knowledge What do we have on file about the IREPS tender process?
```

Press **Enter** to send.

## 3. Watch it work

The agent shows you what it's doing while it runs: searching data sources, calling tools, thinking through steps. You'll see each step appear live — nothing happens invisibly.

## 4. Steer while it runs

You don't have to wait for an agent to finish:

- **Add instructions mid-run** — send another message while it works ("focus on the 2026 tenders only") and it takes the new direction.
- **Stop it** — if it's going somewhere you don't like, stop the run; the conversation stays, and you can continue from wherever it got to.

See [Steering conversations](../agents/steering) for the full playbook.

## 5. Attach files

Drop files into the composer (or click the attachment icon) to give the agent material to work with — PDFs, spreadsheets, documents. The file becomes part of that conversation's knowledge, and the agent can read it, summarize it, or pull numbers out of it.

:::note
Files attached to a conversation are visible in that conversation. To make a document available to *all* conversations of an agent, add it to a folder the agent can see — see [Knowledge](../agents/knowledge).
:::

## 6. Share the conversation

Conversations can be shared with teammates — useful when an agent produced something worth reviewing. Open the conversation's menu and choose **Share**.

## 7. Files the agent generates

When an agent creates a spreadsheet or document (for example, via Google Sheets or file tools), the result appears right in the conversation — you can open or download it from there.

## Troubleshooting

| Problem | Fix |
|---|---|
| The agent says it can't find a data source | Your workspace may not have one connected yet — see [Connections](../knowledge/connections), or ask an admin. |
| A tool asks for permission | Some actions need your approval or a connected account — see [Connecting tools](../tools/connecting-tools). |
| The answer cites something odd | Ask the agent where each claim came from, and point it at the right source. See [Troubleshooting your agent](../agents/troubleshooting). |

:::tip Ready for more?
[Create your first agent](../agents/create-your-first-agent) — give an assistant your own instructions, knowledge, and tools.
:::
