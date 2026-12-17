# Change report — matt-pocock skills installed user-globally

## 1. Header

| | |
|---|---|
| **Task** | "Do option A" — install the 26 generic engineering skills user-globally to `~/.agents/skills/` so every project gets them |
| **Date** | 2026-11-01 |
| **Branch** | `ws-4/split-routing` (report location only — the change itself is outside any git repo) |
| **Range** | No repo diff available to quote: the destination `~/.agents/skills/` is not version-controlled. Source files are tracked in this repo at `.claude/skills/` (surfaced as `.agents/skills/` via a symlink — verified: `.agents/skills -> ../.claude/skills/`, and `.claude/skills/` is plain-tracked, not a submodule; `git ls-files .agents/skills` returns the symlink entry only) |
| **Files touched** | 26 directories created under `/home/dust/.agents/skills/`, 75 files total (each dir: `SKILL.md` + optional supporting files) |
| **Counts** | +75 / −0 · 0 modified · 0 deleted · 2 pre-existing dirs (`change-report`, `kehna-kya-chahte-ho`) verified untouched (copy loop had an explicit `SKIP-EXISTS` guard; it never fired on them because neither name exists in the source set) |

## 2. What was asked / what was done

**Asked:** Add the matt-pocock skills (the set living in this repo's `.agents/skills/`) into other projects — user chose Option A from the two presented: user-global install at `~/.agents/skills/`, available in every workspace, as opposed to per-repo copies committed into each project.

**Done:** A guarded copy loop over `/home/dust/dust/.agents/skills/*/` → `/home/dust/.agents/skills/` with two skip rules — names matching `dust-*` (14 skills, repo-specific: they encode Dust/front codebase conventions like migration tooling, Temporal patterns, MCP-server scaffolding, and are useless or misleading elsewhere) and names already present at the destination (none collided). 26 copied, 14 skipped, then verified: every one of the 28 destination dirs has a `SKILL.md`, and every one of the 26 copies is byte-identical to its repo source (`diff -r`).

## 3. Walkthrough

The change is 75 verbatim file copies — zero bytes modified in flight, proven by the `diff -r` pass in §7. There are no hunks to quote line-by-line: each "hunk" is the source file, which is already tracked and reviewable in this repo. Per the skill's mechanical-diff rule, each copied skill gets one line instead; the set below is exactly the 26 copied dirs — nothing extra, nothing missing.

| Skill | Files | What it does (one line) |
|---|---|---|
| `ask-matt` | 3 | Router: picks which skill/flow fits the situation |
| `code-review` | 2 | Two-axis review (Standards + Spec) of changes since a fixed point |
| `codebase-design` | 4 | Shared vocabulary for designing/deepening modules |
| `diagnosing-bugs` | 3 | Diagnosis loop for hard bugs and perf regressions |
| `domain-modeling` | 4 | Pin down ubiquitous language, record ADRs |
| `grill-me` | 2 | Relentless interview to sharpen a plan/design |
| `grill-with-docs` | 2 | Same, and writes ADRs/glossary as it goes |
| `grilling` | 2 | Stress-test a plan/decision/idea |
| `handoff` | 2 | Compact the conversation into a handoff doc |
| `implement` | 2 | Implement work from a spec or tickets |
| `improve-codebase-architecture` | 3 | Scan for deepening opportunities → HTML report → grill |
| `pr-review` | 1 | Review a PR and drive findings to closed |
| `prototype` | 4 | Throwaway prototype to answer a design question |
| `research` | 2 | Investigate against primary sources, capture as Markdown |
| `resolving-merge-conflicts` | 2 | Resolve an in-progress merge/rebase conflict |
| `setup-matt-pocock-skills` | 7 | One-time per-repo config: tracker, triage labels, doc layout |
| `tdd` | 4 | Red-green-refactor test-first development |
| `teach` | 6 | Teach the user a skill/concept in-workspace |
| `to-questionnaire` | 2 | Turn an unanswerable decision into a questionnaire |
| `to-spec` | 2 | Synthesize the conversation into a spec on the tracker |
| `to-tickets` | 2 | Break a plan into tracer-bullet tickets with blocking edges |
| `triage` | 4 | State machine for issues/PRs: categorise → verify → grill → brief |
| `wait-what` | 2 | Stop and re-pitch a message that didn't land |
| `wayfinder` | 2 | Plan oversized work as a map of decision tickets |
| `wizard` | 3 | Generate an interactive bash wizard for human-only steps |
| `writing-for-agents` | 3 | Writing docs/skills/AGENTS.md for agent consumption |

**Explicitly not copied (14):** `dust-audit-log-event`, `dust-breaking-changes`, `dust-call-agent`, `dust-db-migration`, `dust-elasticsearch`, `dust-llm`, `dust-llm-class-tdd`, `dust-mcp-server`, `dust-react-hook-form-writer`, `dust-swagger`, `dust-temporal`, `dust-test`, `dust-webhook-source`, `dust-writing-react-effects`.

## 4. Architecture impact

ZCode discovers skills in a fixed precedence order (per the `zcode-configuration-guide` skill, loaded this session): user `~/.zcode/skills` (absent on this machine) → user `~/.agents/skills` (**now 28 skills, was 2**) → workspace `.zcode/skills` (absent here) → workspace `.agents/skills` (this repo: 40 via the `.claude/skills` symlink) → enabled plugins. Same-named skills: first in that order wins, the rest are shadowed.

```mermaid
flowchart TD
  subgraph "Before (every non-dust project)"
    A1["~/.agents/skills (2)<br/>change-report, kehna-kya-chahte-ho"] --> A2["Other project sessions:<br/>no engineering skills"]
  end
  subgraph "After"
    B1["~/.agents/skills (28)<br/>2 personal + 26 generic"] --> B2["Every project session:<br/>all 26 available, no repo changes"]
    B1 --> B3["dust repo sessions:<br/>user copies SHADOW the repo's<br/>identical workspace copies"]
  end
  A1 -.->|"copy 26, skip dust-*"| B1
```

- **Other projects:** the 26 skills appear in every workspace opened by this user, with nothing committed to those repos. Discovery happens at session start — already-running sessions don't see them; new ones do.
- **This repo (dust):** the user-scope copies now shadow the workspace copies of the same 26 names. Today that is a no-op — copies are byte-identical — but the effective copy in dust sessions is now the `~/.agents` one.
- **Cross-agent:** `~/.agents/skills/` is the shared convention other coding agents read; anything honoring the agents-home path picks the same 26 up for free.
- **Per-repo state still required:** tracker/label/doc-layout configuration is NOT carried by the skills — each new repo needs `/setup-matt-pocock-skills` run once, or the to-spec/to-tickets/triage flows have nowhere to publish.

## 5. Pros and cons

**Pros**
- One install, every project (§4): no per-repo copying ceremony, nothing to commit in target repos.
- `dust-*` exclusion keeps repo-specific conventions from leaking into unrelated projects where they'd misfire (e.g. `dust-db-migration` tooling paths don't exist elsewhere).
- Copy loop's `SKIP-EXISTS` guard made the operation idempotent and collision-proof; the user's customized global `change-report` (the one backing their standing close-out rule) was provably not overwritten.
- `~/.agents/skills` doubles as the cross-agent location — other agent tooling reads the same dirs.

**Cons**
- No versioning and no update path at the destination: `~/.agents/skills` is not a git repo, and the source set itself has no upstream remote (it was copied into this repo at some point). Updates are manual re-copies.
- Divergence hazard (the shadow rule): if either copy of a name is later edited, the dust repo's workspace copy silently stops being the effective one in dust sessions — user scope wins without any warning.
- Skill-list noise: every project's `/` menu now carries 26 skills even where they're irrelevant.

## 6. Risks & follow-ups

1. **Shadow divergence (the main one).** If a skill is improved in the repo (e.g. a `pr-review` tweak riding a PR) the global copy keeps winning everywhere, including dust. Follow-up: after any repo-side skill change, re-run the same copy loop to re-sync (it won't overwrite — drop the `SKIP-EXISTS` guard or `rm` the stale name first), or invert the flow and treat `~/.agents/skills` as the single source.
2. **No drift detector.** Nothing warns when the two sets diverge. A cheap tripwire would be a diff-and-report one-liner comparing the 26 names in both locations (not built this session).
3. **`~/.zcode/skills` outranks `~/.agents/skills`.** If that directory is ever created with same-named skills, it silently shadows today's install. Currently absent (verified).
4. **Per-repo setup owed.** In each project where the flows will actually run: `/setup-matt-pocock-skills` once (tracker, triage labels, domain docs).
5. **Skills are discovered at session start** — existing sessions must be restarted to see the new set.

## 7. Verification

Commands run this session, with actual results:

```
$ ls ~/.agents/skills/          # pre-flight
change-report  kehna-kya-chahte-ho          (2 dirs — no name collisions possible)
$ ls ~/.zcode/skills/
ls: cannot access '/home/dust/.zcode/skills/': No such file or directory

$ <copy loop: skip dust-*, skip existing>
copied=26 skipped=14
$ ls ~/.agents/skills | wc -l
28                                      # 26 + 2 pre-existing

$ <verify loop: SKILL.md present in all 28; diff -r of each of the 26 vs repo source>
VERIFY OK: all 28 dirs have SKILL.md; all 26 copies byte-identical to repo source

$ find ~/.agents/skills -type f | wc -l
77                                      # 75 copied + 2 pre-existing (1 file each)
```

Not run: no upstream diff (no upstream remote exists for the skill set); no session-restart check that the target project's skill list shows the 26 (requires opening a new session — see risk 5).

## Continued — 2026-11-01: the destination is mirrored to the Windows home (report correction)

The user asked to make the skills available "overall my laptop", naming a Windows-side project (`C:\Users\7CIN\Desktop\harvey`). Investigation of the Windows side corrected this report's architecture picture:

**Facts established (all verified live):**

- `/home/dust/.agents` is a real WSL ext4 directory, **not** a symlink into `/mnt/c` — `readlink -f` self-resolves, and the inode test shows two different filesystems (74600 vs 3659174698049771).
- Yet `C:\Users\7CIN\.agents\skills\` contains the **same 28 directories with matching mtimes**: the two pre-existing skills (`change-report` Oct 22 11:01, `kehna-kya-chahte-ho` Aug 21 21:19) and — decisive — the 26 dirs this task created at 00:45, which appeared on the Windows side within the same minute (checked at 00:54).
- `diff -r` across the two trees: **TREES IDENTICAL**.
- A Windows-native ZCode install exists (`C:\Users\7CIN\.zcode\` with `cli/config.json`, `plugins`, …; no `.zcode\skills` dir — user scope there resolves through `.agents\skills`).

**Conclusion:** an active mirroring mechanism (not identified; plausibly the ZCode client syncing user-scope agent config across the WSL/Windows boundary) replicates `/home/dust/.agents/` ↔ `C:\Users\7CIN\.agents\`. The install therefore already covers BOTH homes:

```mermaid
flowchart LR
  repo[".claude/skills (repo, tracked)<br/>40 skills = 26 generic + 14 dust-*"] -->|"copy loop this task"| wsl["/home/dust/.agents/skills<br/>(WSL user scope, 28)"]
  wsl <-->|"observed mirror, ≤ minutes,<br/>byte-identical, mechanism unconfirmed"| win["C:\\Users\\7CIN\\.agents\\skills<br/>(Windows user scope, 28)"]
  wsl --> wslz["ZCode in WSL<br/>any project incl. /mnt/c/..."]
  win --> winz["Windows-native ZCode<br/>e.g. C:\\Users\\7CIN\\Desktop\\harvey"]
```

**Correction to §4:** "every project on this laptop" now provably includes Windows-native agent sessions, not only WSL workspaces — the harvey project gets the skills whether opened as `/mnt/c/Users/7CIN/Desktop/harvey` from WSL ZCode or as `C:\Users\7CIN\Desktop\harvey` from a Windows-native agent.

**Risk update (extends §6):** the divergence surface is now three physical copies — repo, WSL home, Windows home — with the WSL↔Windows pair auto-synced by a mechanism that was observed but not identified. If that mirror is one-directional or lagging under some conditions, edits on the wrong side could be lost or arrive late. Mitigation stands and simplifies: treat the **repo copies as the single source of truth**; to update any skill, edit there and re-run the copy loop into `~/.agents/skills` only — the mirror handles the Windows side.

**Verification (this continuation):** `date` → Sun Nov 1 00:54:08 EAT 2026; `diff -r /home/dust/.agents/skills /mnt/c/Users/7CIN/.agents/skills` → TREES IDENTICAL; `stat -c '%i'` both skills dirs → distinct inodes (separate filesystems, ruling out the symlink explanation); `readlink -f` both homes → self-resolving.
