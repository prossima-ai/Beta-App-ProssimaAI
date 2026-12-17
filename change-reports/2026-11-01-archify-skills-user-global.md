# Change report — archify skills installed user-globally

## 1. Header

| | |
|---|---|
| **Task** | "Read this repo https://github.com/tt-a1i/archify … I want all skills from this also to be there so that I can use it anywhere" |
| **Date** | 2026-11-01 (installed 01:13–01:15 EAT) |
| **Branch** | `ws-4/split-routing` (report location only — no repo files changed) |
| **Range** | No repo diff: sources came from a depth-1 clone of the external repo at `~/.scratch/archify-src/repo` (kept for future update-diffing); destinations are `~/.agents/skills/` (WSL) and its Windows mirror `C:\Users\7CIN\.agents\skills\` |
| **Files touched** | 3 new dirs in `~/.agents/skills/`: `archify` (206 files, 18 MB), `simplify-codebase` (8 files, 40 KB), `test-value` (5 files, 28 KB) |
| **Counts** | +219 files / −0 · 0 modified · 0 deleted · dir count 28 → 31 (Windows mirror verified at 31 within ~1 min) |

## 2. What was asked / what was done

**Asked:** Install every skill from the public `tt-a1i/archify` repo user-globally, alongside the matt-pocock set installed earlier today (report `2026-11-01-matt-pocock-skills-user-global.md`).

**Done:** Cloned the repo to an isolated scratch dir, audited it as untrusted third-party content (all five SKILL.md files read; runtime scripts grepped for network calls; package.json checked for dependencies; license/notices inspected), then installed the **3 portable skills** with the same guarded copy loop as the matt-pocock install. The **2 repo-internal skills were deliberately skipped** (`archify-review`, `archify-tuning` — both `metadata.internal: true`; reasons in §3). The project's own README install table names `~/.agents/skills/` as a sanctioned user-scope location — the destination matches their convention. The clone is retained at `~/.scratch/archify-src/repo` so future versions can be diffed before re-install.

## 3. Walkthrough

All copies are verbatim (`diff -r` clean — §7); each skill gets one entry per the mechanical-diff rule.

**`archify/` (the product, 206 files)** — Apache-2.0, version 3.2.0, `skill-release.json` channel stable. A diagram/explainer engine: `SKILL.md` (137 lines) routes 10 diagram types (architecture, workflow, sequence, dataflow, lifecycle, ERD, class, tree, timeline, waterfall) plus a one-page "explainer" mode. Ships `bin/archify.mjs` CLI + finalize/preview/visual-check scripts, JSON schemas per diagram type, `references/` authoring contracts the agent reads on demand, `examples/` (JSON candidates + rendered HTML) that the authoring flow reads as shape guides, locales, fonts, brand-marks catalog, `LICENSE`/`NOTICE`/`THIRD_PARTY_NOTICES.md`. Zero runtime npm dependencies (devDeps only); **zero direct network calls** found in `bin/`, `scripts/`, `explainer/`; the only network behavior is finalize's bounded update check (≤1/day, cached 24h TTL) reading a version manifest from `tt-a1i.github.io`. Requires Node ≥18 at run time.

**`simplify-codebase/` (8 files)** — generic engineering skill: evidence-backed simplification audits (dead code, duplicate state, redundant layers, ownerless abstractions) with Survey (read-only) vs Change (authorized edits) modes and Focused/Broad scopes. Self-contained: `SKILL.md` + 5 `references/` docs + `LICENSE` + `agents/openai.yaml` (Codex-compat manifest, inert for ZCode).

**`test-value/` (5 files)** — generic: judging test value vs feedback cost (slow/flaky/redundant/brittle tests), test decisions during implementation and pre-commit review. Self-contained: `SKILL.md` + `references/audit.md` + `references/decision-examples.md` + `LICENSE` + `agents/openai.yaml`.

**Skipped — `archify-review` (1 file):** reviews *Archify's own* issues/PRs; its SKILL.md links `../../../REVIEWING.md` and `../../../CONTRIBUTING.md` at the archify repo root — dangling outside that repo. **Skipped — `archify-tuning` (92 KB):** tunes Archify's own diagram-generation experiments against a private `$ARCHIFY_TUNING_HOME` corpus and the repo's `replay.mjs` infrastructure. Both are the archify-repo analogue of this repo's `dust-*` skills. They remain available at `~/.scratch/archify-src/repo/.agents/skills/` if ever wanted.

## 4. Architecture impact

Same discovery topology as the matt-pocock install — user scope `~/.agents/skills` (31 skills now) → every ZCode workspace on this laptop, mirrored to `C:\Users\7CIN\.agents\skills` (verified 31 dirs at 01:15, i.e. the mirror replicated 219 files / 18 MB within about a minute).

```mermaid
flowchart LR
  gh["github.com/tt-a1i/archify<br/>(main, v3.2.0)"] -->|"depth-1 clone (kept)"| clone["~/.scratch/archify-src/repo"]
  clone -->|"guarded copy loop<br/>3 of 5 skills"| wsl["~/.agents/skills (31)"]
  wsl <-->|"observed mirror"| win["C:\\Users\\7CIN\\.agents\\skills (31)"]
  wsl --> z["ZCode sessions, any project:<br/>archify diagrams + 2 engineering skills"]
```

New runtime dependency other skills don't have: `archify` **executes Node CLI code** from inside the skill dir (`bin/archify.mjs`) when the agent authors/validates diagrams, and writes artifacts to `.archify/<type>-<slug>-<timestamp>/` folders in the working directory of whatever project it's used in. The explainer's proactive modes only activate if the user opts in via an `[archify explainer: …]` rules line — silent by default.

## 5. Pros and cons

**Pros**
- Portable skills only: the two repo-internal skills were excluded rather than installed broken (dangling `../../../` links, unusable tuning corpus) — same rationale as excluding `dust-*`.
- Destination is the upstream's own documented install location; the skill is dependency-free and self-contained, so it works in any project with no setup.
- Clone retained → future updates can be `git pull` + `diff -r` + re-review before re-copy, closing the loop on third-party content.
- License hygiene: Apache-2.0 with NOTICE and third-party notices travel inside the installed dir.

**Cons**
- Third-party prompt surface: 219 files of instructions + executable `.mjs` now load into every session's skill list on both OS homes. Audited once at install; not auto-re-reviewed.
- `archify` needs Node ≥18 on the machine where a session runs (fine in WSL; Windows-native sessions need Node installed there too).
- 18 MB added to a location that is mirrored to the Windows filesystem — mirror sync cost on every future change to that dir.
- Two skills skipped against the literal "all skills" wording — a judgment call the user can override.

## 6. Risks & follow-ups

1. **Supply-chain/prompt-injection surface (the main one).** Skills are instructions; `archify` additionally runs code. Today's audit found nothing suspicious, but every future version re-opens the question. Follow-up discipline: before re-installing any update, `git -C ~/.scratch/archify-src/repo pull` → re-read changed SKILL.md/scripts → then re-copy.
2. **Update path is manual.** The skill's own update check only *reports* availability (bounded manifest read); installing is our job. Note it, don't blind-apply.
3. **Windows-native Node.** If a Windows-native agent session invokes `archify`'s CLI, Node must exist on the Windows side; otherwise the diagram flow fails there while still working from WSL.
4. **Artifact folders.** `archify` writes `.archify/` output dirs into the CWD of whatever project it runs in — consider adding `.archify/` to `.gitignore` in repos where it gets used (harvey included).
5. **Skilled-but-skipped pair.** If the user ever works *on* archify itself, the two internal skills belong in that repo's workspace scope, not user scope.

## 7. Verification

```
$ git clone --depth 1 https://github.com/tt-a1i/archify ~/.scratch/archify-src/repo
→ 1189 files checked out
$ find … -name SKILL.md            → 5 found (4 under .agents/skills/, 1 at archify/)
$ grep -rE 'fetch\(|https?\.request|https\.get|net\.connect|WebSocket' archify/{bin,scripts,explainer}
→ (no matches — zero direct network calls in runtime code)
$ cat archify/package.json         → "private": true, no runtime deps, node>=18
$ <copy loop archify simplify-codebase test-value>
copied=3 ; ls ~/.agents/skills | wc -l → 31
$ <diff -r each vs clone>          → VERIFY OK: 3 skills present, byte-identical to clone
$ ls /mnt/c/Users/7CIN/.agents/skills | wc -l   → 31   (at 01:15, mirror confirmed; all 3 new dirs present)
$ counts: archify 206 files/18M · simplify-codebase 8/40K · test-value 5/28K
```

Not run: no execution of the archify CLI (install-only task; first real use will exercise `finalize`); no license-text read of the two generic skills' `LICENSE` files (presence recorded, terms unverified).
