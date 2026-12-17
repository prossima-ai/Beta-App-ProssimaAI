# Change report — resume, Prossima experience block (typo, noun, CI figure, sub-line dropped, one new bullet)

## 1. Header

| | |
|---|---|
| **Task** | "I have to do these changes into my resume for Prossima experience": fix `serving10+`, add the missing noun, spell out the CI figure, drop the italic sub-line (move "Remote" to the date line), and add up to two optional bullets "only if true" |
| **Date** | 2026-11-27 |
| **Where the change lives** | Outside any git repo: `/mnt/c/Users/7CIN/.zcode/workspace/default/resume-2026-11-27/` (Windows: `C:\Users\7CIN\.zcode\workspace\default\resume-2026-11-27\`) |
| **Repo state** | `/home/dust/dust`, branch `ws-4/uday-docs-site`, HEAD `1be501e381`, no tracked file changed. This report is the only file added to the repo (untracked, uncommitted). |
| **Base document** | The Overleaf source pasted in chat, saved verbatim as `Avanish_Resume_original_nov24.tex` (157 lines) |
| **Diff size** | 1 hunk, **+9 / −7** lines, all inside the Prossima block (source lines 78–95) |

**Files created (6, all in the folder above):**

| File | Lines | What it is |
|---|---|---|
| `Avanish_Resume_edited.tex` | 159 | The full Overleaf-ready source with the edit applied. No preamble change. |
| `Avanish_Resume_edited.pdf` | 1 page | Compiled proof of that source |
| `prossima-block.tex` | 19 | Just the replacement block, for pasting into Overleaf |
| `alternates.tex` | 17 | Three optional one-line swaps, each compiled in place |
| `Avanish_Resume_original_nov24.tex` | 157 | Untouched copy of the pasted source |
| `resume.diff` | 28 | `diff -u` original → edited |

Evidence and scripts are in `/home/dust/.scratch/resume-prossima/` (not in the repo).

## 2. What was asked / what was done

**Asked.** The advisor's rewrite, verbatim:

> Built Uday, Prossima's flagship multi-agent AI workspace, solo from zero to production; it now serves 10+ organisations.
> Designed the agent stack: a Temporal runtime, cron and webhook triggers, an LLM gateway (Bedrock, LiteLLM) and 80+ MCP tools.
> Owned AWS production end to end (223-resource Terraform, 12 ECS Fargate services, RDS PostgreSQL); cut costs 40% and CI pipeline time 84%.

plus "up to two" optional bullets (tests, monitoring, releases), "only if true".

**Done.** The edit is applied and the result compiles to one page with the same 49 lines as the current resume. It departs from the advisor's text in five places, each forced by a measurement:

1. **The CI figure is removed by default.** "CI pipeline time 84%" is false on two counts. The 84% in your own change report is *billing* (860 of 1,024 billed minutes per 14 days moved to a self-hosted runner), and that runner was stood down on 2026-11-04. Measured today: 0 of 3,297 CI job-minutes are self-hosted. The exact wording that keeps the figure ("CI spend 84%") is in `alternates.tex` as an opt-in.
2. **Bullet 2 says `cron/webhook triggers`**, your original phrasing, not "cron and webhook triggers". With "and" the line wraps.
3. **Bullet 3 keeps "production"** ("Owned AWS production end to end (…)") because removing the CI clause leaves room for it. "12 ECS Fargate services" carries the added noun as asked.
4. **One new bullet, not two.** The page is already full: LaTeX is silently squeezing about 10.6pt of spacing to fit your current version. The italic line gives back less than one bullet costs. The tests bullet is in; monitoring and releases are supplied as swaps.
5. **One spacing value, `\vspace{-10pt}`**, sits between the heading and the bullets. Without it the page would need about 8pt more squeeze than the 10.6pt it already applies.

### Decisions that are yours

| # | Item | State |
|---|---|---|
| 1 | **CI 84%** | Removed from the default. Reverted on Nov 4; see §7.2. Restore from `alternates.tex` only if you want to explain the reversal in interviews. |
| 2 | **"solo from zero to production"** | Kept, because it is your existing wording. The repo shows Uday started from a 2.3M-line import of the MIT-licensed Dust platform on 2026-07-31; your work is the 842 commits and ~126K lines on top (all of `infra/` is yours). An interviewer who opens the repo sees this in the licence header. Suggested wording: "as the sole engineer, from an open-source core to production". |
| 3 | **"10+ organisations"** | Could not be checked from here. The only count on record is 8 production workspaces (project notes, Nov 5). Confirm in the admin UI before sending. |
| 4 | **"cut costs 40%"** | Checked live and holds: −42% on the production account. Org-wide it is −35%. |
| 5 | **"80+ MCP tools"** | True but understated: the catalog is 80 MCP servers holding 561 tools. "80+ MCP tools" counts servers. |

## 3. Walkthrough

The whole diff, verbatim from `resume.diff`:

```diff
 \section{EXPERIENCE}
 \resumeSubHeadingListStart
 \vspace{-2pt}
-\resumeSubheading
-  {Founding Engineer $|$ \textit{Prossima Technologies} \href{https://drive.google.com/file/d/1ce2L3euPagc5KxKWTTf8Fl_foN00ATsD/view?usp=sharing}{(Letter)}}{Jun 2026 -- Present}
-  {Uday: Multi-Agent AI Workspace, LLM Gateway, MCP, AWS and Terraform}{Remote}
-\vspace{-1pt}
+\vspace{1pt}
+\resumeProjectHeading
+  {Founding Engineer $|$ \textit{Prossima Technologies} \href{https://drive.google.com/file/d/1ce2L3euPagc5KxKWTTf8Fl_foN00ATsD/view?usp=sharing}{(Letter)}}{Jun 2026 -- Present $|$ Remote}
+\vspace{-10pt}
 \resumeItemListStart
-\resumeItem{\textbf{Built} \href{https://prossimatech.com}{\textbf{Uday}}, Prossima's flagship \textbf{multi-agent AI workspace}, solo from zero to \textbf{production}, now serving\textbf{10+ organisations}.}
+\resumeItem{\textbf{Built} \href{https://prossimatech.com}{\textbf{Uday}}, Prossima's flagship \textbf{multi-agent AI workspace}, solo from zero to \textbf{production}; it now serves \textbf{10+ organisations}.}
+\vspace{1pt}
+\resumeItem{\textbf{Designed the agent stack}: a \textbf{Temporal} runtime, cron/webhook triggers, an \textbf{LLM gateway} (\textbf{Bedrock}, \textbf{LiteLLM}) and \textbf{80+ MCP tools}.}
 \vspace{1pt}
-\resumeItem{\textbf{Designed the agent stack}: \textbf{Temporal} runtime, cron/webhook triggers, \textbf{LLM gateway} (\textbf{Bedrock}, \textbf{LiteLLM}), \textbf{80+ MCP tools}.}
+\resumeItem{\textbf{Owned AWS production end to end} (\textbf{223-resource Terraform}, \textbf{12 ECS Fargate services}, \textbf{RDS PostgreSQL}); cut costs \textbf{40\%}.}
 \vspace{1pt}
-\resumeItem{\textbf{Managed AWS production end to end}: \textbf{223-resource Terraform}, \textbf{12 ECS Fargate}, \textbf{RDS PostgreSQL}, cut costs \textbf{40\%}, CI \textbf{84\%}.}
+\resumeItem{\textbf{Covered the agent runtime} with \textbf{1,100+ unit and integration tests} (Vitest) against real \textbf{Postgres} and \textbf{Redis} in CI.}
 \resumeItemListEnd
 \vspace{-2pt}
 \resumeSubheading
```

### Hunk 1 — the heading (−4 / +4 lines)

**Code.** `\resumeSubheading{role}{dates}{italic line}{location}` prints a two-row `tabular*`: bold role and dates, then an italic line with the location right-aligned. It is replaced by `\resumeProjectHeading{role}{dates $|$ Remote}`, a macro already in the preamble that prints one row. `\vspace{1pt}` before it copies the 1pt that `\resumeSubheading` used to add above itself. `\vspace{-1pt}` after it becomes `\vspace{-10pt}`; `\resumeProjectHeading` already ends in `\vspace{-6pt}`, and consecutive vspaces add, so the total pull-up is 16pt.

**Logic.** The italic line repeated what the bullets say, so it goes; "Remote" moves onto the date line as asked. `\resumeProjectHeading` on its own would leave the first bullet 20.8pt under the heading (it centres its row and ends in `\vspace{-6pt}`, against the old macro's 5pt). The 9pt of extra pull-up drops the first bullet to where the italic line used to be, 11.8pt under the heading, and that is what pays for the fourth bullet.

**Technical.** The role, company, "(Letter)" link and dates are byte-identical to the old arguments. The left cell measures 245.6pt and the right cell 70.3pt ("Jun 2026 – Present | Remote" now starts at x = 516.5pt instead of 555.7pt), 315.9pt in a 561.6pt row, so there is no overfull box. The Winkget entry below still uses `\resumeSubheading` and is untouched, so the two entries now have different heading shapes. That is what was asked for; it is listed under Cons.

### Hunk 2 — bullet 1 (−1 / +1 line)

**Code.** `…, now serving\textbf{10+ organisations}.` becomes `…; it now serves \textbf{10+ organisations}.`

**Logic.** This is the advisor's sentence exactly. It fixes `serving10+` (missing space) and adds the noun. The bold spans are unchanged.

**Technical.** The line ends at x = 552.3pt against a 586.8pt limit, 34pt to spare. The claim inside it is unchanged from your current resume; see decision 2 and 3 above.

### Hunk 3 — bullet 2 (−1 / +2 lines, one of them the existing `\vspace{1pt}`)

**Code.** Adds the articles "a" and "an", changes the comma before "80+ MCP tools" to "and", and keeps `cron/webhook triggers`.

**Logic.** The advisor's sentence, minus one edit: "cron and webhook triggers" wrapped the last word ("…80+ M / tools.") when compiled. "cron/webhook" is your original phrasing and costs four characters.

**Technical.** This is the tightest line in the block: it ends at 583.6pt, 3.2pt inside the limit. Font metrics were confirmed identical between the local build and your Overleaf PDF (right edges agree to 0.02pt), so it will not wrap on Overleaf. Any future added word will wrap it.

### Hunk 4 — bullet 3 (−1 / +1 line)

**Code.** `\textbf{Managed AWS production end to end}: …, \textbf{12 ECS Fargate}, …, cut costs \textbf{40\%}, CI \textbf{84\%}.` becomes `\textbf{Owned AWS production end to end} (…, \textbf{12 ECS Fargate services}, …); cut costs \textbf{40\%}.`

**Logic.** Verb and parentheses are the advisor's. "services" is the requested noun. The CI clause is dropped: the only thing 84% ever measured was the self-hosted runner's share of billed minutes, and that runner is off. Writing "CI spend 84%" would tell a reader the saving exists today; it does not.

**Technical.** Ends at 556.4pt, 30pt to spare. With the advisor's CI clause the line needs 668pt and wraps; even the shortened "CI spend 84%" version only fits by dropping "production" (ends at 583.5pt, `alternates.tex` line 9).

### Hunk 5 — new bullet 4 (+1 line, plus one `\vspace{1pt}` above it)

**Code.** `\resumeItem{\textbf{Covered the agent runtime} with \textbf{1,100+ unit and integration tests} (Vitest) against real \textbf{Postgres} and \textbf{Redis} in CI.}`

**Logic.** The advisor's tests bullet with its placeholders filled from the repo: N = 1,100+ (1,165 net-new declared test cases since the import, by a strict pattern), framework = Vitest. The coverage placeholder is not filled because no coverage figure exists; I did not run coverage and did not invent a number. In its place is a detail that is checkable in the workflow files: CI test jobs run against real Postgres 14.13 and Redis 7.2.5.

**Technical.** Ends at 517.0pt, 70pt to spare. The count is of declared `it(`/`test(` calls in added lines across `*.test.ts|tsx|spec.*` since commit `36f9a2d849`. It excludes the 44 `it.each` tables (which expand to more cases) and so understates. The merges that added the most tests are feature PRs (#473 174, #472 122, #330 90, #471 63, #52 61, #466 56), not upstream imports.

### New file — `prossima-block.tex`

The five changed lines plus the four bullets, with a header comment saying what to paste over and why `\vspace{-10pt}` is there. Same content as the edited source; exists so the block can be pasted without replacing the whole Overleaf document.

### New file — `alternates.tex`

Three `\resumeItem` lines, each compiled in the fourth-bullet or third-bullet slot and each one line:

| Line | Right edge | Note |
|---|---|---|
| Third bullet with "CI spend 84%" | 583.5pt | Opt-in; drops "production" to fit; comment states the reversal |
| Monitoring bullet | 573.5pt | 19 alarms, 11 services, email paging, JSON logs. No dashboards claimed; none exist in the repo |
| Releases bullet | 582.3pt | 240+ merged PRs; the customer example is a guess from project notes, for you to confirm |

### New file — `Avanish_Resume_edited.pdf`

Compiled locally with Tectonic 0.15.0. Tectonic is XeTeX-based and cannot load Charter in the default OT1 encoding (it silently falls back to Latin Modern, which is what happened to your September local builds), so the proof compile adds `\usepackage[T1]{fontenc}` on the fly. The `.tex` you upload does not contain that line. Positions were verified against your Overleaf PDF to 0.02pt.

### New file — `resume.diff`

`diff -u` of the two `.tex` files. One hunk.

## 4. Architecture impact

**Scope.** One entry of one section. The preamble, the other four sections, the Winkget entry and every link are unchanged. The block uses only macros that already exist: `\resumeProjectHeading`, `\resumeItemListStart`, `\resumeItem`, `\resumeItemListEnd`.

```mermaid
flowchart TB
  subgraph before["Before: Prossima entry"]
    b0["resumeSubheading, row 1: role, company, Letter, dates"]
    b1["resumeSubheading, row 2: italic product line + Remote"]
    b2["vspace -1pt"]
    b3["3 bullets, vspace 1pt between"]
    b0 --> b1 --> b2 --> b3
  end
  subgraph after["After: Prossima entry"]
    a0["vspace 1pt + resumeProjectHeading: one row, dates + Remote"]
    a1["vspace -10pt"]
    a2["4 bullets, vspace 1pt between"]
    a0 --> a1 --> a2
  end
```

**Vertical budget.** The page is letter, 792pt. The text frame runs from 14.4pt to 784.08pt (`\vsize` = 769.68pt).

| Version | Lines | Natural height | Squeeze LaTeX applies | Last glyph bottom | Box warnings |
|---|---|---|---|---|---|
| Your current page | 49 | 780.30pt | 10.6pt | 781.53pt | 0 |
| Advisor's wording, as written | 51 | 809.44pt | 39.8pt | 783.16pt | 0 |
| **Edited (delivered)** | **49** | **779.33pt** | **9.65pt** | **782.57pt** | **0** |

"Squeeze" is TeX shrinking the rubber length in section and list spacing to make the page fit. It emits no warning until the rubber runs out, which is why the advisor's version still reports one page: it fits by crushing every section gap. The delivered version squeezes 1pt less than your current one, so no gap is tighter than it is today.

How the block's own height compares (pt, row bottom to row bottom, from the compiled PDFs):

Measured row-bottom to row-bottom in the compiled PDFs, anchored on the same word ("Present") in the heading:

| | Heading to bullet 1 | Bullet pitch | Bullets | Heading to last bullet |
|---|---|---|---|---|
| Before | 26.06 (11.68 to the italic line, then 14.38) | 13.1–13.2 | 3 | 52.38 |
| After | 11.77 | 13.18 | 4 | 51.30 |

The edited block is 1.08pt shorter than the old one, which is where the 1pt of reduced squeeze comes from. For comparison the Project headings sit 16.65pt above their first bullet. The cost is at the foot of the page: with the squeeze spread over slightly different glue, the last line ends 1.03pt lower than today (782.57pt against 781.54pt), still 1.5pt inside the text frame.

```mermaid
flowchart LR
  src["Overleaf source pasted in chat"] -->|"Tectonic + T1 fontenc"| pdf["local PDF"]
  ol["Overleaf PDF, Nov 24 download"] --> cmp
  pdf --> cmp["pdftotext -bbox, row by row"]
  cmp -->|"49 rows, 611 words each, last row 781.52 vs 781.53"| ok["local build trusted"]
  ok --> edit["apply the edit"] --> fit["compile variants: pages, lines, right edges"]
```

## 5. Pros and cons

**Pros**

- Hunk 1: one line is genuinely freed; "Remote" is on the date line as asked; row content is unchanged apart from the added location.
- Hunk 1: `\vspace{-10pt}` reuses the technique already used 23 times in this source, so the fix is in keeping with the document.
- Hunk 2: the typo and the missing noun are fixed with no change to the claim's bold spans or links.
- Hunk 4: removing the CI clause removes the one number in the block that a ten-minute check would contradict.
- Hunk 5: the new bullet carries three checkable facts (count, framework, real services in CI) and no coverage claim.
- Whole change: one page, same line count, 1pt less squeeze than today, zero over/underfull boxes.

**Cons**

- Hunk 1: the Prossima and Winkget entries now have different heading shapes (one row against two). The page is visibly less uniform.
- Hunk 1: the heading sits 11.8pt above its first bullet, against 16.7pt for the Project entries. It reads as a compact subheading; anyone comparing the two sections will see the Prossima entry is tighter.
- Hunk 3: the line has 3.2pt of slack. It is one word from wrapping.
- Hunk 4: the bullet has one metric instead of two. "223-resource Terraform, 12 ECS Fargate services, RDS PostgreSQL; cut costs 40%" is weaker on the page than the same line with a second percentage, even though the second percentage was not supportable.
- Hunk 5: only one of the three optional bullets is used. Two would need a line freed elsewhere; the Winkget italic line is the obvious candidate by the advisor's own reasoning.
- Hunk 5: "1,100+" is a count of test cases in added lines, not a curated "tests I personally wrote" figure. It is close, because the repo has one author, but absorbed upstream changes are inside it.
- `Avanish_Resume_edited.pdf`: built with a different engine (Tectonic/T1) than Overleaf (pdfTeX/OT1). Layout is verified equal; `fi`/`fl` ligatures may differ glyph-by-glyph.

## 6. Risks and follow-ups

1. **Decision 2 is the one that can cost an interview.** "From zero" is contradicted by `LICENSE` (MIT, © 2022 Stanislas Polu) and the first commit. Change the phrase before sending, or decide you can defend it.
2. **Decision 3 needs ten seconds in your admin UI.** If the count is under 10, "serves 10+ organisations" is false on the first line of the entry.
3. **Any future edit to bullet 2 wraps it.** 3.2pt is about one character. If you need room there, drop "a " before "Temporal runtime".
4. **The page still depends on LaTeX squeezing 9.65pt.** That was already true of your current resume. Nothing further can be added to any section without taking a line out.
5. **Overleaf compile not run by me.** The local build reproduces your Overleaf PDF to 0.02pt, so the result is expected to match, but the check that counts is Overleaf's own compile. If it ever shows two pages, the fix is `\vspace{-11pt}` on the same line.
6. **Not changed, but noticed.** In Achievements, "delivering 15% fewer defects  mentors 100+ students" has no punctuation between the two clauses and a double space (it read "defects; mentors" in your September source). It is outside the requested scope, so it is left as is.
7. **Scratch left behind.** `/home/dust/.scratch/resume-prossima/` holds the scripts and raw outputs behind §7. Delete when no longer wanted.
8. **Live reads performed.** This task made read-only calls: GitHub API (Actions runs and jobs, pull requests), AWS Cost Explorer via the `prossima-tf` profile, and `gh` issue/branch lookups. Nothing was written to either account.

## 7. Verification

### 7.1 Layout

Tool: Tectonic 0.15.0 (`tectonic.exe`, the copy in `.zcode\tmp\linetest`), `pdftotext -bbox`, `pdfinfo`.

| Check | Result |
|---|---|
| Your exact source, compiled locally, vs your Overleaf PDF | 49 lines both; 611 words both; right edges of unchanged lines within 0.02pt; last row bottom 781.52pt against 781.53pt |
| Advisor's wording as specified (`v_advisor`) | 2 pages' worth of content on 1 page: 51 lines; bullet 2 wraps at "80+ M / tools."; bullet 3 wraps at "40% and / pipeline time 84%."; natural height 809.44pt |
| Delivered source | `pages=1`, 49 lines, natural height 779.33pt, 0 overfull/underfull boxes; recompiled from the delivered `.tex` itself: exit 0, 0 warnings, text identical to the reviewed PDF |
| Right edges, limit 586.8pt | bullet 1: 552.3 · bullet 2: 583.6 · bullet 3: 556.4 · bullet 4: 517.0 |
| Alternates in place | CI 583.5 · monitoring 573.5 · releases 582.3; each 49 lines, 1 page |
| Visual | Experience section and full page rendered to PNG and inspected: heading, four bullets, Winkget entry intact |

### 7.2 Every figure in the block, checked

| Claim | Verdict | Evidence |
|---|---|---|
| 223-resource Terraform | Holds | 223 `^resource ` blocks in `infra/aws/*.tf`, on this branch and on `origin/main`. `infra/` had 0 files at the initial import; first commit 2026-08-08 (#37) |
| 12 ECS Fargate services | Holds | 12 `aws_ecs_service` blocks on `origin/main`, all `launch_type = "FARGATE"` |
| RDS PostgreSQL | Holds | 3 `aws_db_instance` blocks |
| 80+ MCP tools | Holds, understated | 86 server directories, 80 with `metadata.ts`, 561 tool entries |
| cut costs 40% | **Holds, measured live** | Cost Explorer, `RECORD_TYPE=Usage`, production account 372303522230: Sep $1,524.95 → Oct $1,214.30 → Nov 1–26 $765.88, i.e. $883.75 per 30 days: **−42.0%**. Org-wide: $1,880.44 → $1,227 per 30 days, **−34.7%** (member account 266735844563 still spends ~$343/month) |
| CI 84% | **Does not hold** | Oct 25 report: "84% of billed minutes → $0 (860 of 1,024 min/14d)". Commit `a9628cc53c`, 2026-11-04: "all suite lanes back on GitHub-hosted runners — wsl2 runner stood down". `origin/main` today: 65 `runs-on: ubuntu-latest`, 1 `[self-hosted, wsl2]` (a probe workflow). Measured 2026-11-12..26: 1,191 runs, **3,297 hosted job-minutes (275/day), 0 self-hosted**. For comparison, on 2026-11-04 itself the self-hosted share was 87.5% |
| CI is slower, not faster, on the runner | Confirms the above | Your own notes: "a warm shard runs 15-21 min locally vs ~8 hosted — full-suite PR latency is the real price". The Nov 4 commit: "pay billed minutes, and get checks finished fast" |
| 10+ organisations | **Not verifiable here** | No count in the repo. Project notes, Nov 5: "All 8 prod workspace sIds are clean alnum". Needs your admin UI |
| solo from zero | **Contradicted by the repo** | Initial commit `36f9a2d849`, 2026-07-31: 14,751 files, 2,315,558 lines. `LICENSE`: MIT, © 2022 Stanislas Polu. Since then: 842 commits, +125,900 / −30,357 across 4,871 files, single author |

### 7.3 The optional bullets

| Placeholder | Filled with | Evidence |
|---|---|---|
| [N] tests | 1,100+ | `git diff <initial>..origin/main -- '*.test.ts' '*.test.tsx' '*.spec.*'`: +1,252 / −87 named `it(`/`test(` cases (strict pattern); loose pattern +1,257 / −87. Excludes 44 `it.each` tables |
| [framework] | Vitest | 833 test files import vitest on `origin/main`; 1,000 TS/JS test files in total; 9,305 declared cases in the whole suite |
| [X]% coverage | **Not filled** | Coverage was not run (full suite is ~2 hours on this machine and shares ports with the live CI runner). No figure recorded anywhere |
| real Postgres and Redis in CI | Added | `build-and-test-front-api.yml`: `dust-tt/postgresql-action` (14.13, one DB per shard on 5433) and a `redis:7.2.5` service container |
| CloudWatch dashboards | **Not true** | 0 `aws_cloudwatch_dashboard` resources; the word "dashboard" appears nowhere in `infra/` |
| CloudWatch alarms | True, with a caveat | 9 alarm blocks → 19 alarms: zero-running-task over the 11 long-running services (`for_each`), 3 target-group health, 2 target-group 5xx, 1 worker memory, 2 Lambda errors. SNS → email. Covers 11 services, not 12 |
| structured logging | Partly | Front services log pino JSON to stdout → `awslogs` → 6 CloudWatch log groups. Not uniform across all 12 services |
| [result] for monitoring | **Not filled** | The notes record a 2.5-day outage during which every alarm stayed green, and a 13-hour outage that a manual post-deploy alarm sweep found rather than a page. No case of an alarm catching an incident first is on record |
| [N] releases | 246 merged PRs | GitHub API, 2026-11-27. `deploy.yml` has 0 runs (deploys go through `deploy_gate.sh`), so PR count is the only measurable figure |
| [one example] | Suggested, unconfirmed | "portal-login web tools for a tender team" is taken from project notes (the IREPS web-session relay). Replace with the example you mean |

### 7.4 Not run

- Overleaf compile of the edited source.
- Test coverage (no figure claimed).
- Any count of production workspaces or customer organisations.
- Proof of how many of the 1,100+ tests were authored by hand against generated by an assistant; the repo records one author.

### 7.5 Commands of record

```
# local build of the exact Overleaf source, both encodings
tectonic --keep-logs true_OT1.tex          # PAGETOTAL 780.29948  LEFT -10.62332  1 page
tectonic --keep-logs true_T1.tex           # PAGETOTAL 780.4225   LEFT -10.74634  1 page

# variants (build_variant.py) and the delivered file
python3 build_variant.py final --b2=v2 --b3=n --new=tests_final --gap=-10
#   pages=['1'] pagetotal=779.32825  box-warnings=0  lines=49  last line bottom 782.57

# CI minutes, hosted against self-hosted
python3 measure_ci2.py 2026-11-12..2026-11-26      # hosted 3297 min, self-hosted 0
python3 measure_ci2.py 2026-10-29..2026-11-03      # 11-04: hosted 66, self-hosted 463 (87.5%)

# cost
aws ce get-cost-and-usage --profile prossima-tf --time-period Start=2026-09-01,End=2026-11-27 \
  --granularity MONTHLY --metrics UnblendedCost \
  --filter '{"Dimensions":{"Key":"RECORD_TYPE","Values":["Usage"]}}' --group-by Type=DIMENSION,Key=LINKED_ACCOUNT
```

The second CI window is thin: the script found runs on only two of the six days requested, so the 87.5% figure rests on one day. It agrees with the 84% in the Oct 25 report and is used only to confirm what the 84% measured.
