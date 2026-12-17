# Change report — UA-T2 (#445): upstream-absorb divergence classification

**Task:** "classify EVERY file in real-diff.txt plus the ourmain-only and scripted-only sets into
exactly one bucket: ENGINEERING(<area>) / RULE_GAP / UNEXPLAINED" — read-only analysis of the
rebrand-script replay vs our main; output three files under `.scratch/upstream-absorb/t2/`.
**Date:** 2026-11-14. **Branch:** main (worktree `/home/dust/dust`), changes UNCOMMITTED, repo code
untouched (only additions under `.scratch/upstream-absorb/t2/` and this report).
**Files created (12):** `parsed.json`, `classify.py`, `classify2.py`, `classify3.py`, `finalize.py`,
`classified.json`, `final-classified.json`, `stats.json`, `review-hunks.txt`, `review-full.txt`,
`divergence-list.tsv`, `rule-gaps.md`, `residual-analysis.md` — ~3,176 lines of scripts/docs plus
JSON artifacts.
**Result fingerprint:** 1,644 paths classified (1,128 real-diff + 417 ourmain-only + 99
scripted-only); buckets: ENGINEERING 940 / RULE_GAP 704 / UNEXPLAINED 0; TSV completeness
machine-verified (missing 0, extra 0).

## What was asked / what was done

Asked: bucket every divergent path between `t2/scripted` (upstream dust @ 64ceec08 re-run through
`scripts/rebrand-uday.py`) and `t2/ourmain` (our main), so UA-T1 learns the script's rule gaps and
UA-T3 gets the operator's engineering-review universe. Done: parsed `name-diff.txt`/`real-diff.txt`
(fixing diff's quoted-bracket-path form), built a brand-normalization compare ladder plus
path/content area rules, hand-read the final 106 residuals, and emitted the three deliverables.

## Walkthrough

> **`parsed.json`** — structured parse of the two inputs.
> **Code:** reg-exp parse of `name-diff.txt` "Files … differ" / "Only in …" lines with quote
> stripping (`'[industry].tsx'`, `'Production Grade'`), yielding differ=1,253 (1,128 real + 125
> whitespace-only), only_our=417, only_scripted=99.
> **Logic:** single source of truth for every later stage; the quote-handling bug first produced
> 0/516 splits and a phantom trailing-quote path — fixed and re-verified (real ⊆ differ, 0 missing).
> **Technical:** asserts inputs completely covered; nothing downstream can silently drop a path.

> **`classify.py` / `classify2.py`** — v1/v2 iterations (superseded, kept for audit).
> **Code:** v1 path-prefix rules only (801 review leftovers); v2 added case-insensitive brand
> normalization, reorder ladder, content detectors (323 → 106 review).
> **Logic:** the iterations document which discovery came when (import reordering, industry
> mangling, OpenSearch/Datadog patterns) — useful when UA-T1 asks "why is X a gap".
> **Technical:** dead code, not imported by the final run.

> **`classify3.py`** — the classifier.
> **Code:** (1) `NORM` — ordered, case-insensitive brand canonicalization applied to BOTH trees:
> mailboxes→`MAILBOX`, any `*.prossimatech.com|*.dust.tt|*.uday.com` host→`HOST`, docs-path
> collapses (`/docs/docs/`→`/docs/`, `/docs/reference`→`/reference`, `/docs/update`→`/update`),
> quoted docs-root→site-root, `https://HOST/static`→`/static`, repo-URL/G1-package/notion-guard
> mappings, then `uday|prossima`→`dust`. (2) Compare ladder: L1 whitespace-stripped lines equal →
> RULE_GAP(brand); L2 sorted lines → RULE_GAP(rename re-sorted imports); L2.5 sorted lines with
> punctuation-stripped sorted tokens (catches within-line `{A, B}`→`{B, A}`); L3 collapsed-whitespace
> equal → RULE_GAP(brand+re-wrap) if normalization fired, else ENGINEERING(formatting). (3) Content
> detectors (18 regexes: opensearch, PRODUCT_NAME/UdayBrand, dueAt/PodTaskPriority, isBuilder,
> POD_URI_HINT, statsd/tracer, DbPool/readiness, StorageFileHandle, …) then path AREA rules (~150).
> (4) Binary files → ENGINEERING(brand-assets) via path. ourmain-only: industry-mirror → RULE_GAP,
> else addition(area); scripted-only: empty dir → RULE_GAP artifact, `inudayry` → RULE_GAP, else
> deleted-upstream(area).
> **Logic:** the normalization ladder encodes the operational definition of RULE_GAP — "differs in
> ways that are purely brand text" — as an equivalence; the detectors encode "which fork
> engineering area does this logic hunk belong to".
> **Technical:** known false-equal risk: host-collapse equates `api.prossimatech.com` with
> `uday.prossimatech.com` — accepted deliberately (deployment host choices are mapping-table work,
> documented in rule-gaps.md §6); reorder detection can in principle mask a pure code move —
> mitigated by sampling; rust `use a::{B, C};` trailing-`;` defeats L2.5 (hand-bucketed).

> **`review-hunks.txt` / `review-full.txt`** — full `diff -w` dumps of the residual review queue
> (125-item and 106-item rounds), read in full.
> **Logic:** the human-eyes pass the task demanded; every one of the 106 got an explicit bucket.
> **Technical:** regenerated after each classifier change so hand decisions match the final run.

> **`finalize.py`** — 100-line override map (all 106 residuals + 5 set-entry fixes) + deliverable
> emission.
> **Code:** applies `OVERRIDES` (31 G3 files, 10 docs-URL, 6 host, 5 industry-ident, 1 P4, 1
> tagline, ~50 ENGINEERING hand buckets with area+evidence notes), asserts zero UNEXPLAINED remain
> and that override paths exist, writes `divergence-list.tsv` (1,644 rows: path<TAB>bucket<TAB>note),
> computes `stats.json`, stores `final-classified.json` (results + one representative hunk per
> RULE_GAP for the doc).
> **Logic:** nothing is hand-bucketed that the ladder already decided; overrides are exactly the
> reviewed residue.
> **Technical:** asserts `len(rows) == 1128+417+99` and set-equality against parsed.json — the
> no-silent-drops guarantee.

> **`divergence-list.tsv`** — DELIVERABLE. 1,644 lines, bucket counts ENGINEERING 940 /
> RULE_GAP 704 / UNEXPLAINED 0.
> **Logic:** every path from both input files appears exactly once with a bucket and an
> area-or-gap note.
> **Technical:** TSV-safe (no tabs in notes); machine-reconciled against inputs.

> **`rule-gaps.md`** — DELIVERABLE. The 704 RULE_GAPs grouped into 10 root causes with counts,
> a representative hunk each, and the concrete UA-T1 fix: format/organize-imports pass (335+125+26
> files), industry guards in the path pass + case-insensitive P0 + identifier spellings (96), prose
> case policy (199), host rewrite table (6+), mailbox retarget R3/R4 + `@dust.com` rule, docs-URL
> path rules (9), 31-file G3 manual-exceptions list, P1/P4 guard policy decision, empty-dir prune
> (55), manifest tagline pair.
> **Logic:** each section is directly actionable in `rebrand_uday_map.json`/`rebrand-uday.py`.
> **Technical:** priority order by file count; states explicitly what cannot be token-mapped.

> **`residual-analysis.md`** — DELIVERABLE. Executive summary: bucket/area tables, top directories,
> full ourmain-only (331 engineering + 86 industry-mirror) and scripted-only (55 empty-dir
> artifacts + 41 real deletions + 3 transform/image-converter/design_docs entries) accounting, and
> the honest bottom line: 940-file UA-T3 review universe; ~120 files are MIXED
> (logic+brand hunks in one file) needing normalization-aware conflict resolution.
> **Logic:** the go/no-go metric for UA-T3 — re-run this diff after UA-T1 fixes and the RULE_GAP
> count should collapse to ≈0.
> **Technical:** names the smaller fork workstreams the task brief didn't list (opensearch-migration
> 45, observability-removal 62, core-deploy-ops 17, project-tasks 16, egress-client, workos-auth,
> connectors-ops) so the review universe is honest.

## Architecture impact

No production code touched — all artifacts live in `.scratch/upstream-absorb/t2/` (analysis) and
`change-reports/` (this report). Consumers: UA-T1 consumes `rule-gaps.md` (mapping/script fixes);
UA-T3 consumes `divergence-list.tsv` + `residual-analysis.md` (review universe + metric).

```mermaid
flowchart LR
  A[name-diff.txt + real-diff.txt] --> B[parsed.json]
  B --> C[classify3.py<br/>norm-ladder + area rules]
  C --> D[classified.json]
  D --> E[review-full.txt<br/>106 hand-bucketed]
  E --> F[finalize.py + OVERRIDES]
  F --> G[divergence-list.tsv]
  F --> H[rule-gaps.md]
  F --> I[residual-analysis.md]
  H --> UA1[UA-T1 script fixes]
  G & I --> UA3[UA-T3 absorb review]
```

## Pros and cons

**Pros:** every input path machine-reconciled (0 missing/extra); zero UNEXPLAINED without
force-fitting (the 106 residue was read, not pattern-guessed); gap causes are each tied to a
concrete script/mapping change; three-tier evidence (TSV row → hunk → doc section).
**Cons:** normalization equates all prossimatech/dust hosts, so a genuinely meaningful host swap
would be mislabeled RULE_GAP (judged acceptable: host text is mapping work either way; flagged in
classify3 comments); L2/L2.5 reorder detection could mask a pure block-move refactor (sampled, none
found); area names for small workstreams are my coinage (e.g. `core-deploy-ops`) and may need
renaming when UA-T3 builds its review checklist; v1/v2 scripts kept as dead code.

## Risks & follow-ups

- The 31 G3 files cannot converge by script — UA-T1 must stand up the manual-exceptions list or
  UA-T3 will see them as conflicts.
- P1/P4 guard policy (notion/tasks links) is an open decision recorded in rule-gaps.md §8.
- `.po` msgstr policy wasn't exercised (no .po file survived into real-diff) — re-verify after
  UA-T1 fixes.
- Re-run `classify3.py` + `finalize.py` after each UA-T1 iteration; the RULE_GAP count is the
  convergence metric (target ≈ 0 minus the manual-exception list).

## Verification

- `wc -l divergence-list.tsv` → 1644; bucket Counter → ENGINEERING 940, RULE_GAP 704, UNEXPLAINED 0.
- Set reconciliation script → `missing: 0 extra: 0` against parsed.json (1,128+417+99).
- parser sanity → real-diff ⊆ differ (0 missing), only_our 417 / only_scripted 99 match task brief
  (415/98 — the extra entries are the two quoted names the brief's count missed).
- Ladder debug → `fsServer.ts` L2.5 verified True after punctuation-strip fix; `data_source.rs`
  verified as the rust trailing-`;` miss and hand-bucketed.
- Override application → finalize.py asserts all override paths exist and no UNEXPLAINED remain
  (passed); samples of auto-brand RULE_GAPs manually inspected (docs/docs URLs, notion guard,
  bun.lock package name, blog host) — all brand-shaped.
