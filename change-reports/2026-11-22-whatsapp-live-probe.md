# Change report — WhatsApp live probe executed (ticket #432 closed)

## 1. Header

| | |
|---|---|
| **Task** | Execute the live probe on the Meta test number — validate every locked decision against the real WhatsApp Cloud API (wayfinder frontier ticket #432). |
| **Dates** | 2026-11-19 → 2026-11-22 (interactive session with the operator driving the Meta console; agent driving the harness) |
| **Branch** | `ws-4/sbx-sts-chaining-fix` (probe artifacts untracked in `.scratch/whatsapp/probe/`) |
| **Range** | Uncommitted; no tracked repo file modified. Tracker: **#432 closed** with findings ([comment 7077720888](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/432#issuecomment-7077720888)); **spec #456 amended** ([comment 7077725581](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/456#issuecomment-7077725581)); **map #425** Decisions-so-far updated. |
| **Files** | Modified `.scratch/whatsapp/probe/probe.ts` (5 edits), created `evidence/{probe.jsonl, webhook-events.jsonl, stopped.json, inbound-*.ogg ×2}`, `.scratch/whatsapp/probe/ngrok.log`, `.scratch/whatsapp/issues/t432-resolution.md` |

## 2. What was asked / what was done

**Asked:** guide the operator through the Meta dashboard setup, then run the probe legs.

**Done:** Walked the operator through app creation (twice — the first app got deleted mid-probe), webhook configuration, recipient allow-listing, and token lifecycle. Root-caused three live blockers (stale-token scoping → debug-token; real-event silence → **missing `/subscribed_apps` subscription**; tunnel swap to ngrok). Then executed every probe leg live: template catalog (en+hi), async 131047 window gate, template send → delivered receipt with pricing metadata, inbound text + voice notes, in-window free-form reply, mark-read + typing, rate shaping, STOP (text + voice variants) with send-refusal. Ticket closed with 8 findings feeding the spec.

## 3. Walkthrough

### `probe.ts` — 5 edits through the session (harness fixes)

1. `loadConfig(requireAll)` — webhook receiver boots with only APP_SECRET+VERIFY_TOKEN so the tunnel precedes API-Setup collection.
2. `templates-create` example shape — `body_text` double-wrap fixed (Meta error #100 pinpointed it).
3. TEMPLATES + exampleVars — `task_reminder` replaced with the ratio-compliant, transactional body; `hello_world` case added (empty components).
4. `send-template` — templates without variables send without `components` (hello_world path).
5. `assertNotStopped` — compares normalized bare `wa_id` (the +prefix mismatch bug: stop-list stored bare, check used +E.164 → refusal silently skipped; exactly the normalization class the spec mandates for WA-1/WA-4).

Each edit was driven by a live error, verified by re-run. **Logic:** the harness ends the session as a faithful record of Meta's actual contract — every fix corresponds to a documented-or-undocumented behavior now in `research.md`-adjacent evidence. **Technical:** all legs append to JSONL evidence; secrets never logged.

### Live findings (the payload of this task) — posted verbatim on #432

**F1** 131047 fires asynchronously (200+wamid, then `failed` status webhook) → WA-1 typed errors + WA-6 re-opener key on the webhook path. **F4** — the root-cause catch: real events route ONLY to apps subscribed via `POST /{waba}/subscribed_apps`; the dashboard Configuration alone leaves a Meta internal app ("WA DevX Webhook Events 1P App") as sole subscriber — silent event black-hole until fixed. **F2** parameter-to-word-ratio rejection (subcode 2388293). **F3** live utility→marketing reclassification (silent 7.5× price flip) — and the validated counter: strictly transactional copy (task+assigner+due-date) accepted as UTILITY (`task_assigned_reminder` en+hi created UTILITY). **F5** STOP-via-voice-note ⇒ consent layer must honor transcribed intent. **F6** BSUID fields live (`user_id`/`recipient_logical_id`/`recipient_user_id`). **F7** dev-mode limits (no API-layer window rejection, no throttle). **F8** name+category deletion-propagation lock (subcode 2388025, >2 min observed).

**Code:** n/a (no product code). **Logic:** none of the findings reopen a locked decision — all eight are implementation-level amendments (recorded on #432, mirrored to spec #456 as a comment, and the map's Decisions-so-far updated with the probe outcome). **Technical:** evidence preserved (23 webhook posts, 0 duplicate payloads, dedupe key `wamid+status+timestamp` identified; two voice-note OGGs on disk); STOP-list left populated (`918874985341`) with the clear path documented.

## 4. Architecture impact

The probe de-risked the build and reshaped three implementation details:

```mermaid
sequenceDiagram
  participant P as Probe/WA-1 client
  participant M as Cloud API
  participant W as Webhook (WA-2/WA-6)
  P->>M: POST /messages (free-form, window closed)
  M-->>P: 200 + wamid  ← accepted (F1)
  M->>W: status=failed, code=131047 (async)
  W->>W: re-opener trigger (template path)
  Note over W: BEFORE the fix discovery:<br/>subscription F4 meant M→W never fired at all
```

- **WA-3** gains a mandatory step (F4: `/subscribed_apps` after Embedded Signup code exchange).
- **WA-1/WA-6** error model changes (F1: async 131047).
- **Catalog ops** (WA-1 `templates.ts`) gain authoring rules (F2/F3) and update mechanics (F8).

## 5. Pros and cons

**Pros**
- Every locked decision now has live-API evidence; zero decisions reopened — the map is validated, not just argued.
- F4 (subscription) was a silent black-hole class that would have cost days during WA-3/WA-6 integration; caught pre-build.
- F3's counter-example (transactional copy → UTILITY) converts a pricing risk into an authoring rule with proof.
- The harness itself is now a working reference client for the implementation tickets (WA-2 productized from it already).

**Cons**
- One checklist item not exercised (template quick-reply buttons) — deferred to pilot, recorded on the ticket.
- task_reminder MARKETING instances: deletion propagating at close-out; the transactional replacement exists under a new name (`task_assigned_reminder`) — old name reclaim is a follow-up.
- Rate shaping and API-layer window rejection remain dev-mode-untestable (F7) — production validation owed at pilot.
- The ngrok tunnel is session-scoped; resuming the probe requires receiver restart + callback re-verify (documented in the ticket's state section).

## 6. Risks & follow-ups

- **#431 (Meta runway) is now the only frontier item** — everything else is decisions-closed, spec-amended, tickets-ready (WA-1/WA-2 PRs #465/#466 await operator merge; WA-3 unblocks on merge).
- Reclaiming the `task_reminder` name after propagation; clearing `evidence/stopped.json` before sends to that number.
- Template approvals (8 instances PENDING at close-out) — watch via `templates-status`; the reclassification watch (`correct_category`) stays part of pilot ops.

## 7. Verification

- All leg outcomes in `.scratch/whatsapp/probe/evidence/probe.jsonl` (report tail shown in-session): window-gate async fail, template send 200 + delivered receipt, inbound text+audio, markread 200, rate 3×200, STOP captured + refusal exit 3 on both send paths, media downloads 200 (3,774 B + 2,745 B OGGs on disk).
- Webhook evidence: 23 posts, sigOk=true on all verified posts, 0 duplicate payloads.
- Tracker: #432 closed (findings comment posted); #456 amended; #425 map edited (both edits confirmed by tool success).
- The refusal-bug fix verified: post-fix refusal exits 3 on free-form AND template paths.
- Not run: production-mode validations (F7 list) — owed at pilot on a registered number.
