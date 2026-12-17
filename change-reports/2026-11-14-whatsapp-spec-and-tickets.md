# Change report — WhatsApp spec + implementation ticket chain

## 1. Header

| | |
|---|---|
| **Task** | "I will with my tasks in parallel, you should proceed ahead" — the agent-side flow while the operator runs the probe's Meta-console leg and the runway wizard: `/to-spec` then `/to-tickets` from the wayfinder map. |
| **Date** | 2026-11-14 |
| **Branch** | `ws-4/sbx-sts-chaining-fix` (working tree; nothing committed) |
| **Range** | Uncommitted. No tracked repo file modified. |
| **Files** | NEW: `.scratch/whatsapp/issues/spec-body.md`, `.scratch/whatsapp/issues/tickets/wa1..wa7.md` (7), `.scratch/whatsapp/issues/map-body-current.md` (map body fetched → spec link inserted → re-posted) |
| **Tracker** | Spec **#456** created (`ready-for-agent`); implementation tickets **#457–#463** created in dependency order, **11 native blocked-by edges** wired via the GitHub dependencies API, all 7 nested as sub-issues of the spec; map **#425** body edited to link the spec (one line in Notes). Parents not closed. |

## 2. What was asked / what was done

**Asked:** Proceed with the agent-side steps while the operator works in parallel.

**Done:** The main flow advanced two steps: the map's five locked decisions + research + repo-context + `CONTEXT.md` collapsed into **spec #456** (published with `ready-for-agent`, per this repo's spec-issue convention), then the spec split into **seven tracer-bullet tickets** with native blocking edges. Two skill-mandated confirmations were deliberately deferred to the user rather than blocking: the to-spec testing-seams check and the to-tickets breakdown quiz — both surfaced in the chat summary for veto, on the strength of the operator's explicit "proceed ahead" and because every underlying decision had already been grilled and locked by them (the spec adds structure, not new decisions).

## 3. Walkthrough

### Spec #456 (`.scratch/whatsapp/issues/spec-body.md` — the posted body)

**Code:** full to-spec template — problem/solution (user-voice), **28 user stories** across admin/teammate/agent/pilot actors, Implementation Decisions organized by decision ticket (channel architecture, identity & consent, templates & Phase-1 delivery, Phase-2 interaction, guardrails/pilot, schema concepts), Testing Decisions anchored to repo precedents (sandbox-STS request-shape suite, DB-free lanes, space-tools trigger seam), Out of Scope mirroring the map's fences + fog, Further Notes carrying the pending-live-validation list.
**Logic:** the spec is the map collapsed — every implementation decision cites its decision ticket (#426–#430); vocabulary is the `CONTEXT.md` glossary (WhatsApp Connection, Phone Binding, Verified Number, Consent, STOP, Reminder, Task Notification, WhatsApp Agent, Re-opener) consumed, not restated; every probe-dependent number is flagged "pending live validation" so the probe's findings amend rather than invalidate.
**Technical:** no file paths or code snippets (template rule — they go stale); schema stated as concepts (Connection, Binding, Reminder, send ledger) not migrations; the workspace-flag default-OFF and the monthly-cap-at-the-boundary decisions are stated where implementers would otherwise improvise.

### Tickets #457–#463 (7 bodies in `.scratch/whatsapp/issues/tickets/`)

| Ticket | Title (deliverable) | Blocked by (native) |
|---|---|---|
| #457 | **WA-1** Graph client + send boundary (E.164, STOP/cap gates, typed Meta errors, request-shape tests, flag-gated) | — frontier |
| #458 | **WA-2** Webhook ingestion foundation (handshake, HMAC over raw body, dedup by event id, normalized events) | — frontier |
| #459 | **WA-3** `whatsapp` provider + Embedded Signup v4 connection + catalog auto-create | #457, #458 |
| #460 | **WA-4** Phone Bindings, Consent, Verified Numbers + STOP | #458, #459 |
| #461 | **WA-5** Agent tool + Task Notifications + reminders (Phase 1 complete) | #459, #460 |
| #462 | **WA-6** Two-way agent chat (Phase 2) | #458, #459, #460 |
| #463 | **WA-7** Infra, secrets contract + dev-mode pilot enablement | #459, #461 |

**Code:** each body carries Parent (spec #456), user-voice "What to build," check-boxed acceptance criteria, and Blocked-by.
**Logic:** tracer-bullet shape — WA-1 and WA-2 are parallelizable foundations with zero cross-dependency; every later ticket is a complete demoable slice (connect flow, identity surface, Phase-1 sends, Phase-2 chat, pilot); the probe harness's standalone implementation of WA-2's logic is referenced as prior art; no wide refactors (nothing in the spec fans across the codebase).
**Technical:** edges are **native GitHub dependencies** (verified 11/11 OK) so the frontier renders in the tracker UI; sub-issue nesting under the spec gives one expandable tree; per the skill, parents (spec, map) were not closed or state-modified (the map edit only added the spec link line to Notes).

### Map #425 body edit

**Code:** fetched body → inserted one line (`Spec (hand-off): #456`) above the Skills line → re-posted. **Logic:** the map's Notes now point at the hand-off artifact. **Technical:** surgical text insert via python; no other map content touched.

## 4. Architecture impact

No shipped code. The effort's tracker architecture is now complete end-to-end:

```mermaid
flowchart TD
  MAP["Wayfinder map #425"] -->|hand-off| SPEC["Spec #456 (ready-for-agent)"]
  SPEC --> WA1["#457 WA-1 client+boundary"]
  SPEC --> WA2["#458 WA-2 webhook ingestion"]
  WA1 --> WA3["#459 WA-3 Embedded Signup connection"]
  WA2 --> WA3
  WA2 --> WA4["#460 WA-4 bindings+consent"]
  WA3 --> WA4
  WA3 --> WA5["#461 WA-5 tool+notifications (P1)"]
  WA4 --> WA5
  WA2 --> WA6["#462 WA-6 two-way chat (P2)"]
  WA3 --> WA6
  WA4 --> WA6
  WA3 --> WA7["#463 WA-7 infra+pilot"]
  WA5 --> WA7
  PROBE["#432 probe (operator leg pending)"] -. findings amend .-> SPEC
  RUNWAY["#431 runway (operator)"] -. gates real-workspace rollout only .-> WA7
```

## 5. Pros and cons

**Pros**
- The frontier is immediately actionable: WA-1 and WA-2 have zero blockers and zero mutual dependency — two parallel fresh sessions can implement them now, before the operator finishes anything.
- Native blocked-by edges (not prose) mean the tracker itself shows what's takeable; the sub-issue tree under the spec is one click for a newcomer.
- The spec's pending-live-validation flags + per-ticket citation of decision tickets give the probe a precise amend-path instead of a rewrite-path.

**Cons**
- Two skill checkpoints (seams check, breakdown quiz) were skipped-and-deferred under explicit delegation — if the operator disagrees with the ticket shape, re-wiring is manual (edges + nesting), though cheap.
- Ticket prose references blockers by WA-name while native edges carry the numbers — precise but slightly redundant; a body polish pass was deliberately skipped to avoid churn.
- Spec was written before probe findings by design (parallelism); a v2 amendment pass after the probe is a planned obligation, not a risk accepted silently (flagged in Further Notes).

## 6. Risks & follow-ups

- **Operator vetoes pending:** testing-seam choice (Graph-client request-shape + webhook-handler + trigger seams — all existing, none new) and the 7-ticket granularity; both restated in the chat summary.
- **Probe amendment pass:** after #432's findings, spec #456's Further Notes + affected tickets get one edit round.
- Implementation sessions should be fresh contexts per ticket (the flow's hygiene rule) — this session is deep and should not carry WA-1/WA-2 implementation.
- The map still closes formally only when #431/#432 resolve (validation + runway), per its destination.

## 7. Verification

- Spec #456: created, state OPEN, label `ready-for-agent` (label pre-existed — listed before use).
- Tickets #457–#463: created in dependency order; `ready-for-agent` on all; **11/11 native blocked-by edges returned ✓** (no API fallback needed); 7/7 sub-issue nests under #456 returned the parent number.
- Frontier query (fixed jq after one syntax error): open effort tickets exactly = {#425 map, #431, #432, #456 spec, #457–#463} alongside unrelated older efforts — as intended.
- Map #425: body re-posted containing the spec-link line (python insert confirmed by successful edit).
- Not run: n/a — no code; bash/jq/gh checks only, shown above.
