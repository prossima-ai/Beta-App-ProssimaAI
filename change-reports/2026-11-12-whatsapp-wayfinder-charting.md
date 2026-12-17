# Change report — WhatsApp integration: wayfinder charting

## 1. Header

| | |
|---|---|
| **Task** | Grilling + wayfinder charting for the WhatsApp feature (follows the research task): name the destination, resolve the decision tree live, chart the map on the tracker. |
| **Date** | 2026-11-12 |
| **Branch** | `ws-4/sbx-sts-chaining-fix` (working tree; nothing committed here) + pushed `research/whatsapp-docs` @ `6174a34d` |
| **Range** | Uncommitted local files + tracker artifacts. No tracked repo file modified. |
| **Files** | Created `CONTEXT.md` (+39 lines), `.scratch/whatsapp/issues/{map-body,d1..d5-body,d1..d5-resolution,t1-body,t2-body,briefing-body}.md` (13 files, +~420 lines). GitHub: 3 labels, 8 issues (1 map + 7 tickets), 5 tickets closed with resolution comments. |
| **Counts** | Local untracked: +~460 / −0. |

## 2. What was asked / what was done

**Asked:** Run the grilling for the WhatsApp feature via the wayfinder skill, and give the team clarity on what is and is not possible in WhatsApp interactions.

**Done:** Three grilling rounds (destination → breadth → loose ends; 20 questions total, every one answered live by the operator) resolved the entire decision tree — the frontier is empty. The wayfinder map was charted on GitHub Issues with the five decision records closed and two task tickets open, the team briefing published as its own issue, the research docs pushed to a `research/` branch for team-readable links, and the crystallized domain terms captured in `CONTEXT.md`.

## 3. Walkthrough

### `CONTEXT.md` — new file (domain glossary)

**Code:** glossary-only file per the domain-modeling skill; nine WhatsApp-domain terms defined. **Logic:** every term was contested or ambiguous during grilling ("tagged" vs assigned, verification vs consent) and is now pinned; future sessions challenge against this file. **Technical:** deliberately free of implementation detail (the skill's hard rule); it is untracked for now — committing it belongs to the spec/implementation effort that consumes it.

### `.scratch/whatsapp/issues/*.md` — 13 staging files

**Code:** the exact bodies posted to GitHub (map body, 5 question bodies + 5 resolutions, 2 task-ticket checklists, briefing). **Logic:** staging as files (not inline `--body`) preserves the artifacts in-repo and made the sed number-substitution for real issue links trivial; `map-body-final.md` is the posted variant. **Technical:** scratch-only; the GitHub issues are the system of record, these are the drafts of record.

### Branch `research/whatsapp-docs` @ `6174a34d — 2 files pushed

**Code:** `git worktree add -b research/whatsapp-docs origin/main`, copy the two research files into `.scratch/whatsapp/`, commit (nvm PATH exported first — the lefthook-127 gotcha), push, worktree removed. **Logic:** the map and briefing link these via blob URLs; the team reads them without cloning. **Technical:** throwaway branch by wayfinder convention; the current working tree and branch were never touched; worktree cleaned up (verified via `git worktree list`).

### GitHub tracker artifacts

- **Labels** `wayfinder:map` / `wayfinder:grilling` / `wayfinder:task` (created `--force`, idempotent).
- **Map issue "WhatsApp integration (reminders, two-way agent chat, task notifications)"** (#425): Destination (locked decision set → spec written later), Notes (grounding links, skills, standing facts), Decisions so far (5 one-line gists linking the closed tickets), Not yet specified (6 fog patches), Out of scope (5 fences).
- **5 decision tickets** (#426–#430, `wayfinder:grilling`): each created with its Question body, closed with a full resolution comment (decision + rationale + research.md section evidence). Charting-grilling resolutions recorded as closed tickets so each decision lives in exactly one place (the map only gists).
- **2 open task tickets** (#431 Meta runway, #432 live probe) — the frontier: open, unblocked, unclaimed. No blocking edges exist (the two are independent: the probe needs only a dev-mode app; the runway gates real-workspace onboarding only).
- **All 7 tickets attached as native sub-issues of the map** via the sub_issues API (verified count = 7).
- **Briefing issue** (#433): the what's-possible/isn't table from the session, self-contained for the team, back-linked to the map and both research docs.

**Code:** n/a (tracker). **Logic:** the map is an index, not a store — every gist links to the ticket holding the detail; fog stays coarse until the pilot probe sharpens it. **Technical:** research subagents were fired for zero tickets (none are research type — docs research predated charting; both open tickets need operator/Meta-console legs, HITL).

## 4. Architecture impact

No shipped code touched. The charted design's target shape (researched seams + decided surfaces):

```mermaid
flowchart LR
  subgraph Uday[Uday — existing seams]
    WS[Workspace + admin]
    MCP[internal MCP tool server pattern<br/>gmail mold]
    TASKS[pod_tasks + due-date sweep]
    NOVU[Novu notification workflows]
    BOT[Slack-bot channel pattern<br/>webhook→mapping→conversation→DustAPI]
  end
  subgraph MetaW[Per-workspace Meta assets — decided]
    ES[Embedded Signup v4 flow]
    WABA[Workspace WABA: number,<br/>templates en+hi, quality, billing]
    WHK[Meta webhooks<br/>phone_number_id→workspace]
  end
  WS -->|connects own number| ES --> WABA
  MCP -->|utility template sends| WABA
  TASKS -->|assignment/due events| NOVU -->|template ping/digest| WABA
  WHK -->|wa_id→user binding| BOT -->|default agent + re-opener| WABA
```

Solid = existing code seams (repo-context.md); the Meta-side boxes are decided surfaces, not built.

## 5. Pros and cons

**Pros**
- The whole decision tree closed in one session (20 questions, zero left silently assumed); the spec effort starts from a locked map, not a fog.
- Decisions live in closable, linkable tickets — the map stays a one-screen index; the briefing gives the team the possibility-space clarity the operator asked for.
- The two open tickets are genuinely parallelizable and independent (probe ≠ gated by Meta review), so validation can start immediately.
- Per-workspace Embedded Signup choice was stress-tested against its costs (Tech-Provider runway became an explicit ticket rather than a surprise).

**Cons**
- Two grilling answers carry recorded caveats rather than certainty: admin-attested consent (policy risk if Meta quality-rating objects) and the dev-mode 5-recipient cap (community-sourced, not doc-pinned) — both flagged inside their tickets.
- Decision tickets closed at creation deviates from the usual "resolve over time" rhythm; acceptable because the live grilling (HITL) produced them, but a reader auditing "who decided" should look at this session's record.
- `CONTEXT.md` is untracked — if the spec effort forgets to commit it, the glossary drifts.

## 6. Risks & follow-ups

- **#431 (Meta runway) is the long pole for real customers** — App Review + Business Verification timing is outside our control; INR billing deadline 2026-12-31 rides it.
- **#432 (live probe) can invalidate locked decisions** — any doc claim that fails live reopens the relevant decision ticket before the spec is written; its checklist names which claim tests which decision.
- **India rates still secondary-corroborated** (₹0.115/₹0.8631) — verify in WhatsApp Manager during the probe; cost modeling waits on it.
- Next step after both tickets close: the spec effort (to-spec/to-tickets), consuming the map + CONTEXT.md.

## 7. Verification

- `gh issue view 425` → OPEN, label `wayfinder:map`, sub-issues count = 7 (API check).
- `gh issue list --label wayfinder:task --state open` → exactly [#431, #432]; `--label wayfinder:grilling --state closed` → exactly #426–#430.
- Briefing #433 → OPEN with back-link to the map; map body carries real links to all five decisions + briefing (sed substitution verified by edit success).
- Branch: `research/whatsapp-docs` pushed @ `6174a34d` (both research files committed); worktree removed (`git worktree list` shows only pre-existing worktrees).
- Labels: three created via `--force` (idempotent upsert; no error output).
- Not run (n/a): tests/typecheck/lint — no code changed.
