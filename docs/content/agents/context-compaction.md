---
title: Context compaction
description: What happens when a conversation grows long — the context indicator, compaction summaries, where the full history goes, and why answers stay grounded.
order: 11
---

# Context compaction

Every conversation runs inside a context window — the span of text the model can see at once. A long working session eventually fills it. Uday manages this in two layers: silently trimming what doesn't need to be there, and — when a conversation truly runs long — letting you **compact** it: replace the early history with a structured summary while keeping the full transcript safe as a file.

## The context indicator

Next to the message input there's a small circular gauge showing how much of the context window the conversation is using. Three thresholds matter:

| Usage | What you see |
|---|---|
| From one-third | A **Compact now** option becomes available near the gauge. |
| ~80% | The gauge turns to a warning state and a banner appears: the context is almost full. |
| ~90% | Sending is paused — "Context is full, compact to continue." Compaction is now the way forward. |

Nothing here is lost data — it's a prompt that the conversation is carrying a lot.

## What compaction does

When you press **Compact now**, a compaction run starts and its message appears in the conversation thread:

1. **A structured summary is written** — not a vague digest. The summary is organized into explicit sections: primary requests and intent, key topics, information exchanged, key files and resources, issues and how they were resolved, pending tasks, the current state of the work, and which skills had been enabled (so the agent knows what it might need to re-enable).
2. **The full history is saved first.** The complete conversation transcript, exactly as it was, is written to a history file in the conversation. Nothing is deleted.
3. **The conversation continues from the summary.** The model now sees: the compaction summary, plus the most recent exchanges kept verbatim — the last few interactions, not just the last sentence.

You can't compact while an agent reply is running or another compaction is in progress, and after a successful compaction you send a new message before compacting again — these guards keep the history the summary is built from stable.

## Why answers stay grounded after compaction

Compaction is designed so a working session doesn't lose its thread:

- **The recent past stays verbatim.** The last few interactions are preserved word-for-word — the active part of any working session is untouched.
- **The summary is a handover document, not a shrink.** Its sections (pending tasks, current state, key files, user feedback and corrections) are exactly what an agent needs to continue someone else's work accurately.
- **Files and results don't need the transcript.** Documents, query results, and generated files live in the conversation's file space — compaction doesn't touch them, and the summary points at the important ones by name.
- **The full transcript is still there.** If the agent ever needs a detail the summary compressed away, it can consult the history file in the conversation.

If a compacted answer ever seems to have dropped a nuance, steer it back — "check the full history file for what we decided about X" — the same way you'd [steer](steering) any conversation.

## The invisible first line of defense

Before compaction is ever needed, the platform prunes the model's view of already-consumed tool results — old raw outputs the model has already acted on — targeting roughly 60% context utilization. You don't see this; it just means long tool-heavy sessions keep running smoothly well before the gauge gets alarming.

Two related behaviors complete the picture:

- **Branching compacts.** When you branch a conversation from an earlier message, the new branch is initialized with a compaction of everything up to that point — so a branch is a fresh start with the full story summarized, rather than a truncated copy.
- **Compaction is per-conversation.** Other conversations with the same agent are unaffected, and the agent's configuration — instructions, knowledge, skills — is never compacted away.
