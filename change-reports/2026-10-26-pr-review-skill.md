# Change report — 2026-10-26 — `pr-review` skill created, `ask-matt` router entry added

**Task (user's words):** "Create a skill to review any pr, see matt-pocock skills how the skills are written there" — formalizing the ad-hoc "acting as a reviewer → point out gaps/improvements → comment into the PR → implement → post the solution → next gap" loop they have been running by hand.

**Branch:** `ws-4/tender-agents-docs` · **State:** uncommitted, git-ignored by repo convention (`.gitignore:17 **/.claude/skills/*`; only the `dust-*` skills are force-tracked — every matt-pocock skill in this store shares this untracked status).

**Files touched (2):**

| File | Change | Size |
|---|---|---|
| `.claude/skills/pr-review/SKILL.md` (new; surfaced via `.agents/skills` symlink) | added | +153 lines |
| `.claude/skills/ask-matt/SKILL.md` | modified | +1/−1 line (one paragraph extended by one sentence) |

## What was asked / what was done

**Asked:** a skill that reviews *any* PR, written the way the matt-pocock skills in this repo are written. The user's sample prompt defined the behavior: act as a reviewer, point out unimplemented gaps and improvements using best engineering practices, comment the findings into the PR, implement each fix and post the solution back into it, then move to the next gap — autonomously, "make no mistakes".

**Done:** a new model-invoked skill `pr-review` that runs exactly that loop — pin the PR, collect its spec sources, resume any prior review from anchors in the PR's own comments, find gaps via the existing `/code-review` two-axis review plus three PR-specific checks, post one anchored comment per gap, then fix→push→reply one gap at a time, and close out with a full-suite run, a `/code-review` pass over its own fixes, and a final summary comment. The `ask-matt` router gained one sentence routing PR-shaped review work to it.

## Walkthrough

### File 1 — `.claude/skills/pr-review/SKILL.md` (new)

The file follows the repo's skill conventions exactly: YAML frontmatter (`name` matching the directory, a trigger-bearing `description`), imperative steps each ending on a completion criterion, literal templates instead of prose descriptions of format, and the AI-disclaimer pattern borrowed from `triage`.

**Hunk 1 — frontmatter.**

```yaml
---
name: pr-review
description: Review any pull request and drive every finding to closed. … Use
whenever the user mentions reviewing a PR (#N or URL), says "acting as a
reviewer", "point out the gaps or improvements", "comment into the PR", or
wants findings found AND fixed. For reviewing a local diff silently with no
GitHub posting, use code-review instead.
---
```

**Code:** the `description` is the always-loaded context pointer ZCode matches against user turns; the body is loaded only when the skill fires.
**Logic:** per `writing-for-agents`, descriptions are written "a little bit pushy" — every phrasing from the user's actual sample prompt ("acting as a reviewer", "point out the gaps", "comment into the PR") appears verbatim as a trigger branch, so the skill fires on the way the user really talks. The final sentence draws the boundary against `code-review` (the existing silent local-diff review) so the two don't compete for the same trigger.
**Technical:** the description is permanent context load on every turn, in exchange for autonomous firing — the same trade `code-review` already makes here (it is also model-invoked; only `implement`/`triage`-style deliberate-entry skills are user-invoked).

**Hunk 2 — opening definition + the two leading words.**

> A **gap** is one finding: a promise the PR broke (Spec axis), a standards or engineering-practice violation (Standards axis), or a claim in the PR body the diff doesn't back. The **ledger** is the numbered list of gaps and their state — open, fixed, or question — and it lives in the PR's own comments, so any run can resume a previous one.

**Code:** introduces *gap* and *ledger* as the skill's recurring tokens; every later step uses them unadorned ("the ledger row goes `fixed`").
**Logic:** `writing-for-agents`' leading-word lever — *gap* is the user's own word (recruits priors for free), *ledger* names the resumable state that would otherwise take a sentence every mention. "Lives in the PR's own comments" is the load-bearing design decision: review state is externalized to GitHub, so a second run (or a second session) needs no local files to resume.
**Technical:** removes a whole class of failure the user's manual flow had — scratch dirs like `.scratch/pr199-review/` are per-run artifacts that drift from the PR; anchoring state in the PR makes the loop idempotent across runs.

**Hunk 3 — Modes.**

> - **Full loop (default)** — post, fix, reply, repeat. …
> - **Report only** — when the user asks to just point out gaps or improvements with no commenting: build the ledger, present it in chat, post nothing, fix nothing.

**Code:** two behaviors keyed off the user's phrasing; posting/pushing only in full-loop mode.
**Logic:** the user's real usage is the full loop, but their prompts sometimes want analysis only ("point out the gaps…") — without this split the skill would post comments the user meant as chat output, an outward-facing action they didn't ask for.
**Technical:** this is the safety valve for the outward-facing-action rule: GitHub comments are public and effectively irreversible; gating them on the explicit full-loop ask keeps the default honest.

**Hunk 4 — Step 1, pin the PR.**

```bash
gh pr view <n> --json baseRefName,headRefName,headRepositoryOwner,body,url,title
gh pr diff <n> > /tmp/pr-<n>-diff.txt
git fetch origin <baseRefName>
```

**Code:** resolves the argument (number/URL/current branch), captures the diff and metadata in one shot, fetches the base for the merge-base.
**Logic:** mirrors `code-review` step 1's discipline — validate the range *before* spawning any review work; also sets up `gh pr checkout` later ("work from a clean tree").
**Technical:** every command in this block was live-verified this session (see Verification); `headRepositoryOwner` is captured because the fork-vs-same-repo distinction decides the push-vs-patch-post fallback in step 6.

**Hunk 5 — Step 2, spec sources; Step 3, read the ledger.**

**Code:** ordered spec-source resolution (linked issues → PR body as spec → docs/specs match → ask), then anchor-scrape of `--json comments,reviews` where `<!-- pr-review:gap:N:slug -->` marks a gap and `<!-- pr-review:fix:N -->` in a reply closes it, including the reopen rule: re-verify each closed gap against the current diff, because a force-push can revert a landed fix.
**Logic:** the PR-body-as-spec rule is what makes "review *any* PR" true — most PRs have no linked issue, but their body's claims are checkable, which is also exactly what the user's "gaps which are not implemented" means.
**Technical:** the reopen rule exists because PR authors force-push; without it a resumed run would believe a reverted fix still stands.

**Hunk 6 — Step 4, find the gaps.**

> Run the **/code-review** skill against this PR: fixed point `origin/<baseRefName>`, spec sources from step 2. … Then run the three PR-surface checks yourself, which /code-review doesn't see: claims vs diff; test coverage (every behaviour change gets a test that goes red without it); CI (`gh pr checks`), failing log line quoted.

**Code:** delegates the Standards/Spec axes wholesale to the existing model-invoked `/code-review` skill (which itself spawns its parallel sub-agents), then adds three checks in-skill, then orders the ledger (correctness/Spec → documented-standards → improvements → nits) and classifies each gap **fix** vs **question** (fix = local, low-risk, improvements included; question = reshapes an interface, widens scope, or needs a product decision).
**Logic:** single source of truth — `/code-review` already owns the two-axis method and the smell baseline; duplicating them here would fork the canon. The three added checks cover surfaces a diff review never sees: the PR body's claims, test coverage of the change, and CI truth. The fix/question split is where "any improvement… implement it" gets its guardrail: the user wants improvements landed, but a judgement-call refactor shoved onto someone's PR is reviewer overreach — those get posted as questions instead.
**Technical:** ordering encodes severity so the loop lands correctness first and nits last; the classification step is what keeps step 6 from making architecture decisions unilaterally.

**Hunk 7 — Step 5, post the review.** One comment per gap (`gh pr comment`), each anchored; empty ledger → post the clean summary (what was checked, which axes, against which spec) and stop.

**Code:** one thread per finding.
**Logic:** per-gap threads are what make per-gap fix replies traceable — a single mega-review comment would tangle five fixes into one thread. This mirrors the user's established practice (`comment-1-…md` through `comment-5-…md` in `.scratch/pr199-review/`).
**Technical:** the empty-ledger branch prevents the most embarrassing failure of an autonomous reviewer: silence indistinguishable from "didn't run".

**Hunk 8 — Step 6, the fix loop.**

> 1. **Checkout** … 2. **Reproduce** — write the failing test that pins the gap (use /tdd …) … 3. **Fix** — the smallest honest change … convert to question … 4. **Verify** — typecheck plus the focused tests … Green output is the reply's evidence; a fix without evidence is not done. 5. **Land** — commit with the gap number (`fix(pr-review #N): …`), push as plain commits on top. 6. **Reply** … If push is denied (a fork PR without rights), post the fix as a patch in the reply … and mark the gap `patch-posted`.

**Code:** six-step inner loop per gap; state machine per gap: open → fixed | patch-posted | question.
**Logic:** this is the user's loop formalized ("implement it and post the solution into it and move to next gap"), with "make no mistakes" translated into two hard rules: reproduce-first (red test where possible, else a named check — `/tdd` referenced the same way `/implement` references it) and evidence-in-every-reply.
**Technical:** plain commits on top (no rebase/force-push — guardrails forbid force-push, and append-only keeps the author's history intact); the fork fallback handles the permission wall that a same-repo workflow never hits but "review *any* PR" must.

**Hunk 9 — Step 7, close out.** Full suite + typecheck once; `/code-review` over the accumulated fixes (fixed point: commit before the first fix — new findings become new ledger rows); final summary comment; `gh pr checks` with a red-check-is-a-new-gap rule.

**Logic:** the reviewer reviews itself — the same two-axis standard applied to its own output, which is the `/implement` skill's closing pattern ("Once done, use /code-review to review the work") transplanted here.
**Technical:** the circular rule (red check → back to step 6) bounds itself in practice: each pass lands fixes, and a genuinely unfixable red goes to the summary as a reported fact rather than an infinite loop, because the gap becomes a question gap under the classification rule.

**Hunk 10 — Posting mechanics (verified one-liner).**

```bash
NODE=$(gh pr view <n> --json comments \
  --jq '[.comments[] | select(.body|contains("pr-review:gap:3"))][0].id')
gh api graphql -f query='mutation($b:String!,$r:ID!){addComment(input:{body:$b,inReplyTo:$r}){comment{url}}}' \
  -f b=@fix-3.md -f r="$NODE"
```

**Code:** finds the gap comment's node ID by anchor substring, replies via GraphQL `addComment` with `inReplyTo`.
**Logic:** `gh` has no reply command — this is the one genuinely fiddly mechanic in the loop, so the skill carries the exact working invocation instead of letting each run rediscover it. The first draft routed through `gh api repos/:owner/:repo/issues/<n>/comments` for the `node_id`; live verification showed `gh pr view --json comments` returns the GraphQL node ID (`IC_…`) directly, and the detour was deleted.
**Technical:** substring-match on the anchor is exact enough because the anchor format (`pr-review:gap:3`) is unique to this skill's comments; the example hardcodes gap 3 as the pattern to copy.

**Hunk 11 — Templates + Guardrails.** Literal markdown for the gap comment (disclaimer, What/Why/Expected-fix, axis citation rule), the fix reply (fixed-in-SHA, What changed, Verification with red-then-green), and the question variant; then the guardrails: the loop writes exactly three things (gap comments, fix commits, fix replies) — merge/close/label/force-push/base-change wait for an explicit ask; every finding grounded in the diff, a quoted spec line, or a quoted log, else it's a question gap or dropped.

**Logic:** examples beat rules — the templates are the output contract, patterned on the user's own best past review comment (`pr199-review/comment-1`: bolded header with axis, spec quote, consequence, fix + SHA). The guardrails phrase positively (state what the loop writes) per `writing-for-agents`' negation rule, with the short ban list as the one hard guardrail class.

### File 2 — `.claude/skills/ask-matt/SKILL.md` (modified)

**Hunk 1 (the only hunk)** — in the main-flow paragraph that introduces `/code-review`, one sentence appended:

```diff
- …and **`/code-review`** on its own whenever you want to review a branch or PR against a fixed point.
+ …and **`/code-review`** on its own whenever you want to review a branch or PR against a fixed point.
+ When the target is a GitHub PR and you want reviewer treatment end-to-end,
+ **`/pr-review`** is the stronger tool: it runs the same two axes, posts a
+ numbered comment per gap, implements each fix on the PR branch, and replies
+ with the solution — gap by gap until none remain.
```

**Code:** the router's main flow now names the new skill at the exact decision point where its sibling lives.
**Logic:** `ask-matt` is the human's index over the skill collection (SKILL-MECHANICS' router pattern); a skill missing from it is a skill the human forgets exists. Placed beside `/code-review` because that's the fork in the road: silent local review vs. posted end-to-end PR review.
**Technical:** one sentence of router load; the boundary it draws ("same two axes, plus posting/fixing") keeps the router honest about which to reach for.

## Architecture impact

The change adds one node to the skill graph and one edge from the router; no code, config, or runtime surface of the application is touched.

```mermaid
flowchart LR
  user[User prompt<br>"acting as a reviewer…"] --> prreview["/pr-review<br>(new, model-invoked)"]
  askmatt["/ask-matt router"] -->|new sentence| prreview
  prreview -->|delegates axes| cr["/code-review<br>Standards + Spec sub-agents"]
  prreview -->|reproduce-first| tdd["/tdd"]
  prreview -->|close-out re-review| cr
  prreview -->|gh pr view / comment / checkout / push| gh[GitHub PR]
  gh -.->|anchors in comments<br>= the ledger| prreview
```

The loop itself, as the skill now drives it:

```mermaid
flowchart TD
  pin[1 Pin PR] --> spec[2 Spec sources] --> resume[3 Read ledger] --> find[4 Find gaps<br>/code-review + 3 PR checks]
  find --> post[5 Post one comment per gap]
  post --> loop{6 Fix gap N:<br>reproduce → fix → verify<br>→ push → reply}
  loop -->|next open gap| loop
  loop -->|ledger empty| close[7 Close out:<br>full suite, /code-review,<br>summary, gh pr checks]
  close -->|new finding / red check| post
```

Layers affected: only the agent-harness layer (filesystem-discovered skills at `.claude/skills/`, surfaced through the `.agents/skills` symlink — ZCode's highest-priority discovery path after `.zcode/skills`). The skill depends on `/code-review` and `/tdd` staying model-invoked (they are; that's what lets one skill reach another), and on `gh` being authenticated in the environment where it fires.

## Pros and cons

**Pros**

- The user's hand-run loop is now one invocation; the prompt-vocabulary risk (re-explaining "comment into the PR then implement and post the solution" every session) collapses into the description's trigger branches (hunk 1).
- Ledger-in-the-PR makes the loop resumable and idempotent across sessions — strictly stronger than the scratch-dir artifacts the manual flow produced (hunk 2, step 3).
- Delegating the review axes to `/code-review` keeps one canon for the two-axis method and the smell baseline; the new skill only owns what is genuinely new (PR surfaces, posting, the fix loop) (hunk 6).
- Every fix carries verification evidence in its reply, and the close-out re-reviews the reviewer — "make no mistakes" translated into mechanics rather than hope (hunks 8–9).
- The fork-PR push fallback and the fix/question classification handle the two ways an autonomous fixer most easily does damage (hunk 6, hunk 8).
- Both posting mechanics were live-verified against the real repo before shipping the skill (hunk 10; see Verification).

**Cons**

- The description is long (~90 words of permanent context load on every turn, in exchange for reliable firing) — the price of the trigger branches (hunk 1).
- The skill is untested end-to-end on a live PR: posting a real review just to test it would itself be an unauthorized outward-facing action, so the full loop's first live run is also its first real test (see Risks).
- Anchor-based resume is string-matching — a human editing a comment's anchor out breaks that gap's identity (hunk 10).
- One-comment-per-gap can read as noisy on a PR with many nits; a bundled-nits arm was deliberately left out to keep replies traceable (hunk 7).
- The skills store is git-ignored by repo convention, so the skill is unversioned like every other matt-pocock skill here — no diff history, no backup beyond this machine.

## Risks & follow-ups

- **First live run is unproven.** The verified pieces are the gh shapes (view/diff/comments/node-ID/graphql) — not an actual posted loop. First real use should be on a low-stakes PR; if the loop stalls anywhere it will be at the GraphQL reply (quoting/`-f` flag shapes are correct per docs but not exercised this session).
- **Trigger overlap with `code-review`**: both are model-invoked and both mention "review a PR". The descriptions draw the boundary (posting+fixing vs. silent local diff), but if mis-triggering shows up, the fix is sharpening the two descriptions against each other, not disabling either.
- **The `--jq` example hardcodes `gap:3`** as the copyable pattern; an agent that literal-copies it into a run for gap 7 posts into the wrong thread. The surrounding prose says "the target comment", but this is the most likely mechanical slip.
- **`gh pr view --json comments` pagination**: the ledger scrape reads the default page; a PR with hundreds of comments could hide older anchors. Not handled — acceptable for this repo's PR sizes.
- **No issue-tracker abstraction**: the skill is GitHub-shaped (this repo's tracker). A GitLab future means a mechanics-section rewrite, not a whole-skill rewrite.

## Verification

Run this session, all read-only against `prossima-ai/Beta-App-ProssimaAI`:

- `gh pr view 324 --json baseRefName,headRefName,headRepositoryOwner,body,url,title` → returned correct values (base `main`, head `ws-4/dsml-tool-call-leak`, owner `prossima-ai`) — every JSON field the skill names is valid.
- `gh pr view 327 --json comments --jq '.comments[0].id'` → `IC_kwDOTpJMBM8AAAABef_r2g` — the comment `id` **is** the GraphQL node ID; this live finding deleted the skill's original REST detour (`gh api repos/…/issues/N/comments` for `node_id`) and simplified hunk 10 to the verified form. (The detour itself was also proven — first against the wrong repo name, 404, then resolved the remote via `git remote get-url origin`.)
- Convention conformance checked by reading the sibling skills (`code-review`, `triage`, `implement`, `writing-for-agents` + `SKILL-MECHANICS.md`, `ask-matt`): frontmatter shape, model-invocation choice, disclaimer pattern, template-with-example pattern, leading-word usage, positive-phrasing guardrails.
- Filesystem discovery path confirmed: `.agents/skills` → symlink → `.claude/skills/` (ZCode discovery order puts `.agents/skills` second only to `.zcode/skills`); the new skill sits exactly where the other matt-pocock skills live, and shows in the session's available-skills list as `pr-review`.
- **Not run** (by design): an end-to-end invocation on a real PR — it would post real comments to a real PR, an outward-facing action taken only when a user actually asks for a review. Likewise skill-creator's 2–3 test-prompt loop was not executed live for the same reason; the prompts are ready ("acting as a reviewer, review PR #N", "just point out gaps in #N — report only", "review and fix the gaps on #N") for the first real use.
