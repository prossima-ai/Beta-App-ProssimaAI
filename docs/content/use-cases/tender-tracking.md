---
title: Tracking government tenders
description: An agent watches a procurement portal and your mailbox, and reports only what's new — with corrigenda counting as new.
order: 1
---

# Tracking government tenders

**The problem.** A procurement portal (here: IREPS, the Indian Railways e-procurement system) publishes tenders and corrigenda continuously. Checking it by hand means either missing things or re-reading the same listings every day — and the one day you skip is the day the closing date changes.

**The shape of the solution.** One scout agent, run on a cadence, that answers exactly one question each time: *what's new since last time?* The entire playbook hangs on making that question answerable — which is a memory problem, not a fetching problem.

## The moving parts

| Part | Role |
|---|---|
| A **scout agent** | Does the fetching and the reporting. Its instructions pin the report format and the new-only rule. |
| [Web sessions](../tools/web-sessions) | Logs into the portal through the conversation (captcha + SMS OTP) and reads the authenticated listings. |
| [Agent memory](../tools/agent-memory) | The **fetched ledger** — the tender numbers already reported. |
| [Gmail](../tools/gmail) | The email intake: many tender notices and corrigenda arrive by mail too. |
| A [schedule](../automation/schedules) | Runs the sweep on business hours so nobody has to remember. |

## The fetched ledger — the part that makes it work

At the start of every run, the agent recalls its ledger of tender numbers it has already reported, then reports **only what's not on it**, plus a one-line note of how many it skipped ("14 already-known tenders skipped"). After presenting, it records the newly reported numbers.

Two deliberate wrinkles:

- **Corrigenda are new.** A revised closing date or a changed scope on an *already-reported* tender is new information — the agent reports it as "corrigendum for tender X", not filtered as a duplicate. This is the rule that saves you: the ledger dedupes *tenders*, never *changes*.
- **Explicit overrides skip the filter.** "Show previously fetched", "fetch everything again", "re-check tender 2026/RRB/417" — said in the conversation, honored for that run, ledger untouched.

The ledger is agent memory, so it's personal to each person who runs the scout — with one operator, that's exactly the shared truth you want. The [agent memory page](../tools/agent-memory) documents this exact pattern with the phrasing to set it up.

## The portal leg

The scout checks the portal only when the task actually needs it — an email-only question doesn't touch it. When it does, the agent first checks the session state; IREPS sessions are short-lived, so a typical portal run starts with the login relay: it asks for your registered mobile number (every time — never from memory), auto-solves the captcha unless you ask to read it yourself, and asks you for the SMS OTP. The full mechanics are in [Web sessions: portal login](../tools/web-sessions).

The login is a minute of your time per session. Keep it rare by preferring the email leg when the question allows it.

## What a run looks like

```
@ireps-scout Anything new today?
```

- New tenders: tender number, title, value band, closing date — one block each, only ones not on the ledger.
- Corrigenda on known tenders: "corrigendum for X — closing date moved to …".
- A closing line: how many known items were skipped, and the portal session state if it didn't need a login.

On a schedule, this arrives as a run in your conversations (or in a [Pod](../pods), if the team should see it) — most days a two-line "nothing new", which is the sound of a watcher doing its job.

## Setting it up

1. Build the scout agent — [create your first agent](../agents/create-your-first-agent) covers the mechanics; the instructions should pin the report format, the ledger rules above, and "ask for the mobile number, never guess".
2. Connect the tools: web sessions (per-workspace enablement), Gmail if the email leg is wanted — a workspace mailbox keeps tender mail out of personal inboxes.
3. Seed the ledger: the first run reports everything (nothing is "already known" yet), and the ledger fills from there.
4. Add the schedule: business hours, hourly at most (the schedule generator enforces an hourly minimum). Check the [credit wallet](../admin/billing/wallet) before going frequent — every run is a full agent run.

## Adapting it

- **Another portal** — the fetching works for any URL; the login relay needs the portal configured (IREPS is the one wired today), so ask before committing. Many sources also work email-only.
- **Another domain entirely** — job postings, grant calls, regulatory notices: same skeleton (recurring run + reported-ledger + corrigenda-count-as-new), different source.
- **Hand off downstream** — when a new tender looks relevant, the scout's report is where the [document collector](tender-doc-collection) and the [comparative analysis](comparative-analysis) pick up.
