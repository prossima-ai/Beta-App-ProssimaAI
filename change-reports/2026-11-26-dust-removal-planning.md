# Dust removal — implementation plan drafted (19 tickets, nothing implemented, nothing published)

- **Date:** 2026-11-26
- **Asked (your words):** "I will upload the tarball, create an implementation plan for this to proceed.."
- **Repo state:** branch `ws-4/uday-docs-site` @ `1be501e381`. **No tracked file changed.** No production system touched in this task.
- **Files created (untracked, 644 lines):**
  - `.scratch/dust-removal/PLAN.md` — the plan: goal, non-goals, where your upload fits, 19 tickets in 7 phases, gates, safety pattern, decisions with defaults
  - `.scratch/dust-removal/SPEC.md` — the parent-issue text for the tracker
  - `.scratch/dust-removal/issues/01-…` … `19-…` — one draft ticket per slice, in the tracker's format
- **Files edited:** `change-reports/2026-11-26-dust-residue-inventory.md` (5 corrections, listed below)
- **Process:** the repo's `to-tickets` flow — draft slices with blocking edges, check the breakdown with you, publish only after approval. This report covers steps up to the check.

## What was asked / what was done

**Asked:** an implementation plan to carry out the dust-removal inventory. You upload the SPA tarball yourself.

**Done:** the inventory was turned into 19 tracer-bullet tickets with explicit blocking edges, in dependency order, each sized for one working session and each verifiable on its own. Seven tickets can start immediately. Before drafting, the facts the tickets depend on were checked against the code and the live system, and five places where the inventory was wrong or incomplete were corrected.

## What changed in my understanding while planning (these corrected the inventory)

| Fact checked | How | Result → effect on the plan |
|---|---|---|
| Where the rename's cutover actually stopped | Read the runbook's version from before the mechanical rename (`e15bf97d85`) | Steps 3 (database renames), 6 (connectors schema), 7 (data backfills) and 9 (close the window) never ran. The tracked copy of the runbook is garbled. → Phase 7 is "finish steps 3, 6, 7, 9"; ticket 12 restores the runbook. |
| What the existing wire-type rewrite covers | Read the script on main | It rewrites only `files` and `content_fragments` — both already clean. The 683 legacy rows are in `agent_mcp_action_output_items`, which it never touches. → Inventory C2's proposed fix was wrong; ticket 08 is now "check on screen first, rewrite only types with a current counterpart". |
| Whether legacy result types have current counterparts | Searched main for each type name | Most (`browse-result`, the pod input, pause-prompt, toolset-list) exist in **neither** spelling any more; only web-search does. → Confirms that a blind rewrite would create names the app does not know. |
| Are the `DustSystemKey` names visible? | Read the keys API handler | No — it lists non-system keys only. → Inventory A4 overstated; renamed to "data residue, not displayed". Stays in ticket 02 as a cheap completeness fix. |
| Are the SPA builds true production builds? | Scanned both bundles for React build markers | **No.** Both the live build and the new one bundle React in *development* mode (dev runtime, dev-only warnings, 18.4 MB of JS). The ~13,400 build paths are dev-runtime metadata. → Inventory A5 upgraded; tickets 09–10 fix the cause and the packaging. |
| Does CI have a correct packaging step? | Read the SPA workflow | It uploads source maps to Datadog then deletes them — but it deploys to Cloudflare Workers, which this deployment does not use. Hostinger packages are made by hand. → Ticket 10 adds the missing scripted package. |
| Is a shared identity seam available for the rule? | Located where every agent's instructions are assembled | Yes (`generation.ts`). → Ticket 04 writes the rule once for all agents. |
| Could a task-definition change boot-block a service? | Repo history (the `#278` class) | Yes if a required key is missing. → Added as a pre-check to tickets 06 and 15. |

## Walkthrough

### `.scratch/dust-removal/PLAN.md` (new)

**Code:** the document that people read first. Goal, explicit non-goals, how your upload fits, the 19-ticket table grouped in seven phases (each row: type, blockers, what it delivers), critical paths, four gates, the safety pattern, five decisions with defaults, and two items outside the plan.
**Logic:** ordered by *exposure* rather than by system — what people see first, then what agents see, then what only machines see — so the visible problem shrinks fastest and the riskiest work (database renames) sits last behind an explicit GO.
**Technical:** the three independent critical paths (identity, connectors, clean build) can run in parallel; nothing in Phases 1–6 depends on Phase 7, so the machine-only rename can be dropped without stranding anything.

### `.scratch/dust-removal/SPEC.md` (new)

**Code:** the parent-issue text: problem, goal, non-goals, program map (19 rows of blocking edges), gates, standing rules.
**Logic:** gives the tracker one place to read the whole program, the way the WhatsApp spec (#456) does for its tickets.
**Technical:** its edge column is kept identical to the ticket files (cross-checked by script — see Verification).

### `.scratch/dust-removal/issues/01–19` (new, one file per ticket)

Each file: role, phase, type, "What to build" (end-to-end behaviour), acceptance criteria, "Blocked by". No file paths or code snippets, per the ticketing convention.

**Phase 1 — independent clean-ups**
- **01 Hostinger cleanup.** Operator deletes from lists the agent produces; agent verifies. *Logic:* the app host is the only place outside the repo where a fix needs your hands. *Technical:* adds the deployed build's source maps to the deletion list and a note that the edge cache must be purged if a deleted path still answers 200 (assets are cached there for a year).
- **02 Database legacy names.** Two conversation titles and three system-key names. Snapshot, dry-run, one transaction. *Logic:* cheap and safe; included for completeness, not visibility.
- **03 External surfaces checklist.** A wizard-style checklist for everything outside the repo. *Logic:* I cannot see or change those surfaces; a checklist is the only way they get covered.

**Phase 2 — agents**
- **04 Identity rule.** *Code:* one rule in the shared instruction assembly, so workspace agents get it too. *Logic:* your case was a model agreeing with a leading question, so the fix is an instruction, and its wording must be proven against your models rather than chosen by taste — generic wording preferred, naming Dust only as fallback. *Technical:* the live model test needs the model proxy reached from a short-lived bastion (the existing probe pattern); a rule that is too strong could make agents refuse ordinary questions, so that is an explicit criterion.
- **05 Roll front-api + front-workers.** *Logic:* one rollout carries the rule and closes the five-day gap with the SPA you uploaded. *Technical:* gate G1 is defined numerically (6 of 6 refusals).

**Phase 3 — connectors**
- **06 Secrets + task definitions, no rollout.** *Logic:* the rebranded image reads `UDAY_*` names and today's definitions provide only `DUST_*`, so this half must exist before the rollout. *Technical:* secrets are written as full payloads (no key dropped) and every required key must resolve before a definition is registered.
- **07 Rollout + schema rename.** *Logic:* this is what removes the 67 user-facing strings. *Technical:* a four-week code jump plus an instant, catalog-only rename; queues drained first; reverse renames written down before starting.

**Phase 4 — old conversations**
- **08 Check, then repair.** *Code:* you check a nine-conversation shortlist; the agent then rewrites the stored agent id and the system tag; result types only with a proven counterpart. *Logic:* the on-screen effect was never confirmed, so the ticket separates what is safe regardless (id, tag) from what depends on evidence (result types). *Technical:* history text is never modified.

**Phase 5 — clean build**
- **09 Fix React development mode.** *Logic:* fixing the cause removes the build paths at their source instead of hiding them. *Technical:* root cause not yet known — recorded as the first deliverable.
- **10 Scripted package with checks.** *Logic:* makes a bad package impossible to produce, so this cannot regress by hand again. *Technical:* the checks are proven by running them against today's tarball, which must fail.
- **11 Upload + browser QA (operator).** *Technical:* production React instead of development React changes how the app runs, so it gets a real browser pass.

**Phase 6 — repair what the rename broke**
- **12 Runbook + scripts.** **13 CI references (optional).**

**Phase 7 — machine-only rename (optional, gated)**
- **14 Rehearsal + GO/NO-GO** (no production change) → **15 remaining services** → **16 database renames** → **17 close the window**, **18 residual data** → **19 final audit.**

### `change-reports/2026-11-26-dust-residue-inventory.md` (edited)

| Hunk | Change | Why |
|---|---|---|
| A4 | `DustSystemKey` keys: "shown on the API Keys page" → "not displayed" | The keys API lists non-system keys only. |
| A5 | Added that both builds bundle React in development mode; fix changed to root-cause + scripted packaging | Found while planning; a larger issue than the paths alone. |
| C2 | Stated that the existing rewrite script does not cover these rows and that most types have no counterpart; fix changed to "verify on screen first" | The proposed fix would not have worked. |
| §4 | Pointed to the plan; narrowed item 5 | Keep the two documents consistent. |
| §6 | Added the security note about credentials in pushed branch history | Surfaced by the recovered runbook; outside the dust work, but it should not be lost. |

## Architecture impact

No runtime code, configuration or data changed in this task. The diagram is the dependency graph the plan proposes:

```mermaid
flowchart LR
  01[01 Hostinger cleanup] --> 11
  02[02 DB names]
  03[03 External checklist]
  04[04 Identity rule] --> 05[05 Roll front-api/workers]
  06[06 Connectors secrets/taskdefs] --> 07[07 Connectors rollout]
  08[08 Old conversations] --> 12[12 Runbook + scripts repair]
  09[09 SPA production build] --> 10[10 Scripted package] --> 11[11 Upload clean build]
  12 --> 14[14 Rehearsal + GO/NO-GO] --> 15[15 Remaining services] --> 16[16 Database renames] --> 17[17 Close window]
  07 --> 17
  15 --> 18[18 Residual data]
  13[13 CI references]
```

When executed, the plan touches: the app host (files), three production databases, two AWS rollouts (front pair; connectors pair), the SPA build configuration, and agent prompts.

Ticket 19 (final audit) depends on every other ticket and is left out of the drawing for readability. "Run 07 after 05" is a recommendation, not a hard edge, so it is not drawn.

## Pros and cons

**Pros**
- Ordered by exposure: the 67 live strings, the public Dust files and the identity rule land before anything risky.
- Every production change has snapshot, dry-run, one step, verification and a rollback — the pattern already proven on the avatar repair.
- Phase 7 is isolated behind a rehearsal and your GO; dropping it costs nothing visible.
- The plan corrected three inventory items before they could turn into wrong work (C2's fix, A4's visibility, A5's scope).

**Cons**
- 19 tickets is a lot for "remove a word"; six of them are the optional machine-only rename.
- Ticket 08 contains a manual browser step in the middle, so it cannot complete in one sitting.
- Tickets 05 and 07 are real production rollouts; each is a few minutes of risk even with the gate.
- Ticket 09's root cause is unknown, so its size is unknown.
- The identity rule cannot be fully proven in advance against every model a workspace might select.

## Risks & follow-ups

- **Rolling connectors (07)** jumps four weeks of code and renames schema objects. The drain-first order and the written reverse-rename are mandatory, not optional.
- **Any task-definition registration (06, 15)** can boot-block a service if a required secret key is missing. Both tickets carry the pre-check.
- **Production React (09–11)** may expose behaviour that development mode masked. That is why 11 has a browser QA list rather than an HTTP check.
- **The identity rule** may be weaker on models not tested, or may over-refuse. Both are acceptance criteria in 04.
- **Outside the plan:** credential rotation (runbook step 0) — status unknown; two idle diagnostic servers still billing.
- **Open until you answer:** Phase 7 scope, wording preference, whether to roll the API before your upload, and permission to publish.

## Verification

- Dependency edges: a script compared the "Blocked by" section of all 19 ticket files against the tables in `PLAN.md` and `SPEC.md` — **0 mismatches**, 0 forward references, 19 rows parsed in each; start frontier = 01, 02, 03, 04, 06, 08, 09, 13.
- Tracker and format: confirmed on the real tracker (label vocabulary; ticket format from #459; operator-only tickets unlabelled, as #455).
- Facts in the table above were each checked against main or the live system with the method named in the row.
- `git status`: no tracked file changed.
- **Not done, deliberately:** nothing published to the tracker; no ticket started; the model test for the identity rule not run (it belongs to ticket 04).
