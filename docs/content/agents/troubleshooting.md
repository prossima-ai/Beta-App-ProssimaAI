---
title: Troubleshooting your agent
description: Symptom-to-fix table for agents — wrong or missing sources, hallucinated facts, inconsistent formatting, tool permission errors, and model errors.
order: 5
---

# Troubleshooting your agent

Most agent problems fall into five patterns. Find the symptom, apply the fix; if nothing here matches, [report the issue](../support).

## Symptom → cause → fix

| Symptom | Likely cause | Fix |
|---|---|---|
| **The agent can't find the right source** | The data isn't shared into a space the agent can see, or the wrong folder/labels are attached. | Check the agent's **Capabilities and knowledge** — is the right data source there? Verify the data lives in a [space](../admin/spaces) attached to the agent, and that labels/filters in its knowledge configuration aren't excluding it. See [Giving agents knowledge](knowledge). |
| **It found the source but missed the document** | Search is semantic — phrasing matters; heavily boilerplate documents can blur together. | Ask again with distinctive terms from the document (a name, a number, a heading). If a small set of recent documents must *always* be in context, switch that knowledge entry to "Include all data" — see [Include data](knowledge/include-data). |
| **Hallucinated facts or links** | The model answered from general knowledge instead of your data, or invented a URL. | Ask the agent to state its source for each claim — grounded answers cite documents it retrieved; invented ones go quiet. Then ground the workflow: restrict the instructions to "answer only from retrieved sources", and consider [include-data](knowledge/include-data) for must-have documents. |
| **Output format is inconsistent** | Instructions don't pin the shape, so each run improvises. | Add an explicit output format block to the instructions (see [Writing effective instructions](writing-effective-instructions)); for machine-read output, use the builder's structured response format. |
| **Tool permission errors** | The tool isn't connected, or the action needs your approval and the run is waiting. | Connect the account or approve the action — see [Connecting tools](../tools/connecting-tools). If the tool needs a workspace connection, ask an admin (see [Connections](../admin/connections)). |
| **Model errors** | The selected model is unavailable — provider unreachable, expired key, or removed from your workspace's set. | Pick a different model in the composer to continue now; change the agent's default under **Advanced → Model**. Admins check keys under **Model Providers**. See [Choosing a model](choosing-a-model). |

## A debugging loop that works

1. **Reproduce in the builder's Preview tab** — same question, live draft agent. Faster than testing in shared conversations.
2. **Ask the agent to narrate** — "show me which sources you searched and what you found" exposes retrieval problems immediately.
3. **Change one thing** — instructions, knowledge, or model. Each save versions the configuration, so you can compare and restore.
4. **Check Insights** — the builder's **Insights** tab shows retrieval and tool usage; a tool that's never called is usually a connection or permission problem.

:::note Still stuck?
Collect the conversation link and what you expected vs. got, then see [Support](../support) for how to report it.
:::
