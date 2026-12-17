# Change report — PR #331 two-axis review: findings posted, gaps implemented, AGENTS.md half recovered

- **Task (user's words)**: "Point out the gaps which are not implemented into this or any improvement for this… After analysing errors, comment into pr's — implement it and post the solution into it and move to next gap."
- **Date**: 2026-10-26
- **Branch**: `ws-4/tender-agents-docs` (PR #331) · fixed point `f487d50c` (the PR's sole commit) → this fix commit
- **Files touched**: `AGENTS.md` (the tender-program work-history entry the PR promised but never shipped — +109 lines, committed by the concurrent v14 session's `72fe68cf` which absorbed the unstaged edit, plus this session's v14-applied rewrite of its final paragraph) · the four PR reports (header/format corrections, lens completions, fact fixes — see walkthrough) · this report (new). The PR also gained `change-reports/2026-10-26-v14-fit-as-team-confirmations.md` (the concurrent session's, +59) mid-review.
- **PR surface**: review comment [issuecomment-6416914458](https://github.com/prossima-ai/Beta-App-ProssimaAI/pull/331#issuecomment-6416914458) (11 numbered findings), resolution comment posted after push, PR title/body corrected

## What was asked / what was done

**Asked.** Review PR #331 (docs-only: 4 change reports for the tender-workspace agent program) as a reviewer, find gaps and improvements using the repo's two-axis review flow, then close each gap the same way: post it to the PR, implement, post the solution.

**Done.** Ran the code-review skill (Standards + Spec sub-agents in parallel), verified every finding against repo state myself before posting — including reflog archaeology that reconstructed what really happened to the missing `AGENTS.md` half of the PR — posted one consolidated 11-finding review comment, then implemented all fixes: the consolidated AGENTS.md program entry (v1→v13 + the memory-tools P1 + sheets activation + model allocation + v14-pending), corrected all four reports (branch/headers, exact totals, missing three-lens walkthrough entries, the broken cross-ref, the superseded sheets-scope framing, the dishonest mermaid node, the §4 commit story), corrected the PR title/body, and posted the resolution.

## Walkthrough

### 1. `AGENTS.md` — new tender-program entry (+110)

**Code:** one `## TENDER AGENT PROGRAM COMPLETE…` block inserted at the top of Work history, in house style (ALL-CAPS title, dense paragraphs, gotchas). **Logic:** the PR's four reports all listed `AGENTS.md` hunks (+45/+34/+42/+40) that existed nowhere — the session's original commit (`21f13c36`, reflog-only: made on `ws-4/selfhosted-ci`, then reset away) carried only a +60 CI entry; this entry is the reconstructed record the reports point at. Covers the v1→v13 arc (v2–v7 known until now only from `.scratch/doc-collector/` generator docstrings), the **memory-tools ambient-assembly P1** (v6: `ALWAYS_PREFETCHED_MCP_SERVERS` excludes `agent_memory` on this fork → every "saved to memory" was narration only, 0 rows workspace-wide — explicitly corrects the Oct-12 entry's claim), comparative-analyst v1→v3, the Oct-17 sheets views staging, the Oct-20 login probes, the model allocation, the v12/v13 folder saga, and v14 drafted-not-applied. **Technical:** future sessions reading the entry inherit the corrected ambient-tools fact and the generator gotcha classes. Mid-review, the concurrent session applied v14 (row 144, drilled msg 320) and its commit swept the unstaged entry into `72fe68cf` — this session's follow-up edit rewrote the v14 paragraph from "pending" to the applied contract (and folded in the regenerate-post-check-constants lesson the v14 report attributes to AGENTS.md).

### 2. The four reports — fact and format corrections

- **All headers** (4 files): `# Change Report —` → `# Change report —` (house exemplar case); metadata re bulleted to the exemplar field set; branch lines corrected from `ws-4/docs-ireps-scout-email (uncommitted)` to the truth (session uncommitted in the main checkout on `ws-4/selfhosted-ci`; shipped on `ws-4/tender-agents-docs` as PR #331); exact `+N/−0` totals per file (142/87/99/74) replacing "+~450 across artifacts" / absent counts.
- **Report 1** (`doc-collector-v8`): §1 AGENTS.md hunk annotated as consolidated-into-the-program-entry (the session's +45 never shipped); the dangling "see AGENTS.md 2026-10-19" reference repointed at the real "SSM tunnels die with their shell" gotcha.
- **Report 2** (`l1-removal`): broken cross-ref fixed ("see Risks for its one live bug" → the bug lives in Walkthrough §1, and the header line now names it); the three unlensed bullets (JOB E deletion, JOB C, HARD LIMITS) given full Code/Logic/Technical treatment; both sheets-scope statements ("Option A pending", "until the fix + re-connect") corrected to the recorded 2026-10-22 truth — the code fix landed (PR #325), what's owed is the **deploy + re-connect**; the mermaid `SHEET` node relabeled PLANNED/does-not-exist-yet (the report's own not-run list says no live append happened); the not-run line's "blocked by the scope bug" softened to "blocked until the scope fix is deployed".
- **Report 3** (`model-allocation`): §1 gained the lens paragraph (Code = version rows with only provider/model changed; Logic = cheap-tier-for-volume allocation riding the Oct-13 servability finding; Technical = no deploy, per-agent rollback); both §2 instruction hunks lensed; supersession notes added wherever `pod/org-papers/` appears (header Note, both bullets, the mermaid label + prose) pointing at the same-day org-docs correction; the next-steps line now says scope-fix **deploy** + re-connect, not "sheets scope fix".
- **Report 4** (`org-docs`): §4 "Commit + PR" rewritten from the false "Committed on `ws-4/docs-ireps-scout-email`, pushed, PR opened" to the reflog-true story (commit made on the wrong branch, reset away, PR re-cut from main reports-only, AGENTS.md recovered by this fix commit); §2/§3 lensed (the v12 substring-anchor failure mode; v13 verbatim-anchor structural immunity); the Verification "Commit/PR" row updated to match.

### 3. PR surface

Title adjusted (v1→v13 arc now actually included; "change reports + AGENTS.md program history"); body corrected: "5 agents to glm-4-7-flash" → four to flash + daily-standup to nova-lite; "Every swap … behaviorally drilled via one-shot trigger fires" → post-checked for all, drilled for doc-collector legs only (model swaps + analyst v3 explicitly not drilled, as their reports' not-run lists state).

## Architecture impact

Docs-only; no runtime surface. The load-bearing effect is on the **agent-facing memory layer**: AGENTS.md is what future sessions read first, and the entry fixes an active falsehood (memory tools ambient) that would otherwise repeat the P1. The reports become the committed template for `change-reports/` (the directory's first commits — previously all reports were untracked), so their format now defines the house pattern.

```mermaid
flowchart LR
  R[Review: 2 sub-agents + self-verification] --> F[11 findings posted to PR 331]
  F --> A[AGENTS.md program entry +110]
  F --> E[4 report corrections]
  F --> P[PR title/body corrected]
  A & E & P --> C[fix commit pushed] --> S[resolution comment]
```

## Pros and cons

**Pros** — the PR's self-description now matches its contents (the blocking class of finding); the memory-tools P1 correction reaches future sessions; every superseded claim (org-papers, Option A, drill coverage) now carries an explicit pointer instead of relying on read order; exact counts replace estimates.
**Cons** — the AGENTS.md entry reconstructs v2–v7 from scratch docstrings + timestamps rather than session-time records (each version's detail is thinner than the v8+ reports); the v14 note is point-in-time and may go stale the moment the concurrent session applies v14; header alignment stops short of renaming files (dates in filenames stay as-is).

## Risks & follow-ups

- **Concurrent session (materialized, not just risked):** another session committed `72fe68cf` on this PR branch mid-review — absorbing the unstaged AGENTS.md entry into its v14 commit and adding the v14 report. Staging here was limited to this session's exact files; the v14-paragraph rewrite reconciled the entry with the applied state. Any further racing edit to AGENTS.md surfaces as a conflict for whoever commits second.
- The untracked sibling reports (selfhosted-ci, wsl-disk-cleanup, etc.) still claim "uncommitted by convention" while this PR commits five — the convention question (commit reports or not) is unresolved repo-wide.

## Verification

| Check | Method | Result |
|---|---|---|
| Findings vs repo state | reflog (`21f13c36`, branch resets), `git diff origin/main...HEAD --name-only`, scratch mtimes, docstrings | all 11 findings confirmed before posting; 0 findings retracted |
| Review comment | `gh pr comment 331` | posted: issuecomment-6416914458 |
| Report edits | fence-balance grep (2 fences ×4), stray-ref grep (`docs-ireps-scout-email`/`Option A`/`see Risks for` zero hits in the four files), title-case grep | clean |
| Counts | `wc -l` ×4 → totals lines updated (142/87/99/74); AGENTS.md entry +109 in `72fe68cf` + this session's v14-paragraph rewrite | consistent |
| AGENTS.md entry facts | scratch cross-check (make_v2..make_v7 docstrings, applied_*.json mtimes, add_scout_memory.py, enable_sheets.py, no applied_v14.json) | every dated claim traced to an artifact |
| Commit/push | staged exactly `AGENTS.md` + 4 reports + this report on `ws-4/tender-agents-docs` | see PR |
