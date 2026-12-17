# Module 09 — Automation

*Track: Builder. Making agents act on their own: schedules, webhooks, and wake-ups.*

## Schedule triggers

1. **What a trigger is** — An event that automatically starts an agent run; managed in the agent builder's Triggers section.
2. **Add a schedule ("Schedule")** — "Trigger this agent on a schedule" — the most common automation.
3. **Natural-language scheduler** — Describe the schedule in plain words ("run every day at 9 AM"); Uday generates the cron and shows the next 5 occurrences.
4. **Schedule options** — Name the trigger, enable/disable it, set the message sent each run, and choose which Pod the conversation lands in.
5. **Per-editor triggers** — Each editor manages their own triggers; others' are visible but read-only.
6. **Triggered conversations in the sidebar** — Hide or show scheduled-run conversations with "Hide triggered" (Module 02).

## Webhook triggers

7. **Webhook trigger ("Listen for")** — Run an agent when an external platform sends an event (e.g. a form submission or alert).
8. **Webhook payload in the prompt** — Optionally include the raw payload so the agent can act on its contents.
9. **Payload filters ("Run only when")** — Describe conditions in natural language; only matching events fire the run.
10. **Webhook rate limits** — Info box showing the daily request allowance the trigger consumes.
11. **Request history** — Recent webhook deliveries with statuses: Succeeded, Failed, Not Matched, Rate Limited.

## Webhook sources (admin)

12. **Webhook source administration** — Workspace-level sources: provider presets or a Custom Webhook with secret signing.
13. **"How to Use This Webhook"** — Ready-made signing instructions to hand to the sending system.

## Wake-ups & delegation

14. **Wake-ups** — Schedule an agent to resume the *same* conversation later ("check back tomorrow"); banner + cancel in chat.
15. **Run Agent tool** — Ambient tool letting one agent invoke another (shows as a handoff chip in chat).
16. **Convert to agent** — Ship a proven conversation as a scheduled agent (bridge from Module 02).
