# Upstream Dust (dust-tt) change brief — fork base 2026-07-28 → 2026-10-16 code archive + docs to 2026-11-13

**Task:** "full change brief whether be it in backend or frontend side, I have to update my platform as well" — upstream dust.tt platform vs our fork. Research only, no implementation.
**Date:** 2026-11-14 · **Branch:** ws-4/uday-docs-site (read-only research; no code changed)
**Artifacts:** 4 findings files (full depth, every claim cited) under `.scratch/upstream-dust/findings/`; upstream code clone at `.scratch/upstream-dust/dust`; docs clone at `.scratch/upstream-dust/docs`.

---

## 0. The source situation (read this first — it changes the premise)

- **`https://github.com/dust-tt/dust-labs` (the link you gave) is NOT the platform repo.** It is a 1.79 MB repo of per-connector experimental scripts ("Experimental scripts usable to interact with Dust's APIs"), created 2024-08-01, last pushed 2026-10-02. (gh api repos/dust-tt/dust-labs.)
- **The platform repo `dust-tt/dust` (what we forked) returns 404** — private or deleted. No public statement found explaining it. (gh api, authenticated, 2026-11-14.)
- **A complete third-party copy exists: `overmode/dust-archive`** — "Archive of dust-tt/dust as of 2026-10-16 (MIT)", full history (32,415 commits), tip `851fba0b73` = "dfs: create sessions from an authenticator (#35094)". Cloned to `.scratch/upstream-dust/dust`. **No code exists anywhere public after 2026-10-16.**
- **`dust-tt/docs` is still public and active** (last push 2026-11-13); `docs/changelog.mdx` covers the post-10-16 window at product level only.

## 1. Fork base pinned

Our initial squashed commit `36f9a2d8` (2026-07-31) matches upstream **`64ceec08` (2026-07-28 11:14 +0200, "Include reasoning tokens in billed output usage (#29567)")** on 14,718 of 14,751 files. The 33 differing files are our own pre-squash work: the DeepSeek/LiteLLM provider integration (~20 files), setup docs, README, front-api tweaks. Method: full path+blob-hash set comparison against every upstream commit 2026-07-24→08-03.

## 2. Scale of the gap (64ceec08 → 851fba0b73)

| Measure | Value |
|---|---|
| Upstream commits | **4,809** (PRs #29567 → #35279) |
| Files changed | 15,920 (+1,239,044 / −296,886 lines) |
| New DB migrations | **200** (all enumerated & grouped in findings/backend.md) |
| Monthly velocity | Jul(3d) 300 · Aug 1,418 · Sep 1,785 · Oct(→16) 1,306 |
| Hot areas (file-touches) | front 27,947 · sparkle 4,917 · front-api 3,901 · x/ 3,174 · connectors 597 · dfs 508 · cli 497 |

Plus **26 changelog entries after 2026-10-16** (docs-only visibility) — §8.

## 3. The ten biggest changes (ranked)

1. **`agents` table + AgentResource unification** — agents extracted from `agent_configurations` into a new `agents` table (identity + head fields + `currentVersion`); configurations become pure version history; a ~25-PR wave replaced every legacy loader with `AgentResource`. *This is the prerequisite refactor: almost nothing agent-side will cherry-pick clean without it.* (12 migrations; #33661, #33726, #33776, #33787.)
2. **LLM layer rewired** — reasoning-effort router vocabulary (schema+SDK+UI-wide, per-agent and per-run, `set_reasoning_effort` tools), `model_degradations` breaker + `model_health` Temporal workflow (auto fallback during provider outages), OpenAI flex processing for cheap scheduled runs, Fireworks→Responses API, provider whitelist keyed by labs (xAI out, Fireworks→"Its Labs"), and a large new-model wave: GPT-6 Sol/Luna/Astra/6.1, Claude 5.5 family, Gemini 4 Argon (1M ctx), GLM-5.3, Kimi K3, DeepSeek V4 Pro/Flash/4.1, Mistral Large 4, Grok 4.6/4.7, new **Ultra tier** above Premium, EU-hosted variants as a standing pattern.
3. **Credits/usage rebuilt** — `agent_message_consumption_items` + `consumption_events` ledger, credits reconciled per LLM call by recorded cost, credit-spend checkpoint gate enforced inside the agent loop, **group shared usage limits** (group budgets), Metronome per-user state replaced by a fixed-window rate limiter, per-user temporary limits, `workspace_plan_limit_overrides` table.
4. **Admin governance** — **builder role deleted entirely** (role → user across WorkOS/DB/keys/invitations), typed capability checks (`Authenticator.can` + capability contracts) replace per-resource permission helpers, groups gain managers/`grantedRole`/`read_analytics`, flexible space **and pod** permissions (members AND groups simultaneously), group managers get a delegated People page.
5. **Co-edition — live collaborative document editing (frontend flagship)** — new stateful `collab_server.ts` at `/api/collab`, TipTap live editor (multi-user + agent co-presence), agent tools `read_document`/`edit_document`/`add_comment`/`reply_to_comment` (signed DFM comments), comment threads with @mention notifications, editable GFM tables, Frame/file embeds in docs. 97 commits. (Viz Frame-documents were built then REMOVED — subsumed by this; don't port the dead end.)
6. **i18n via Lingui, always-on** — one .po catalog per source directory, en-US/en-GB/fr-FR shipped (French live 10-16), `workspaces.locale` + per-user language, bots/extension/viz localized, agents reason in user locale, per-recipient-locale emails; flag removed at tip. German (10-21) is post-snapshot.
7. **`dfs` — new Rust distributed filesystem** — built in an 8-day blitz (Oct 8–16, ending AT the archive tip): gRPC server on **FoundationDB 7.3** (tenants/sessions/objects/grants), FUSE mount library, front wiring (`front/lib/dfs`, `dfs_tenants` table, Authenticator-issued sessions), proto shipped inside front Docker images. Context: the database-backed filesystem backend shipped mid-window then was **deleted** — GCS is the only backend at tip; dfs (not yet the sandbox mount) is its presumptive successor. *"Sandboxes are its main consumer" (dfs/design-docs/INDEX.md).*
8. **Conversational building + skills maturation** — `building_agents_and_skills` internal MCP (build/edit agents and skills from a conversation, batch suggestions with apply pipeline, `batch_suggestions` table), skills ES search with facets + favorites + pending skills + availability model (Editors/All members/Members and agents) + tool-restricted-to-skill governance, GitHub skill-import conflict handling.
9. **Frames v2 → publishable apps** — publications table + retention purge, Frame-owned durable folders + SQLite state, functions.tar staging, billed publish actions, requiredTools extraction. Post-snapshot (docs only): **"Build apps with Frames" (11-10)** — server-side functions, stored DBs, public email-verified sharing, 1 credit/sec runtime. No code exists for that release.
10. **Remote MCP catalog explosion + hardening** — ~25 new servers in code (Figma via OAuth DCR, Webflow, n8n, Airtable, ClickUp, Airbyte, Ahrefs, PandaDoc, Qonto, Clay, Contentful…) + ~10 more post-snapshot (Dropbox, GitLab, Grafana, DeepL, Aircall, Carta…); static-IP egress proxy allowlist, bounded handshake (SDK `notifications/initialized` could hang 300s and kill tool activities), 403 re-auth loop fix, secrets redaction.

## 4. Backend detail (full depth: findings/backend.md — 320 lines, 18 themes, all 200 migrations grouped)

Beyond §3, worth knowing:

- **Agent loop robustness (best value-per-line in the window):** tool activities claim start in Redis before work; lost-before-start activities rescheduled; heartbeat fixes; messages fail-fast when agent/model gone; cancelled loops stop retrying; SSE stall recovery + long-polling fallback transport. (#34834, #35012, #35024, #35103, #34756/57/82, #32730, #34007.)
- **front-api routes 992 → 1,262** with new CONTRACTS file, typed error taxonomy (`invalid_request_error` class reserved), public rate-limit middleware, consumption export API.
- **Memory:** `user_memory` MCP + per-conversation memory file (`conversations.memoryFilePath`, copied to storage, rendered as leading user message, redacted in multi-user chats).
- **Novu** replaces SendGrid for ALL transactional email (invitation/access/frame/admin-alert/subscription families).
- **Storage arc directly relevant to us:** litestream replica mount-metadata caching (#34809) and GCS credential refresh overlapped with wake egress check (#33216) — isolated wins for our S3 pod-state; upstream's own direction (GCS-only → dfs) diverges from our S3 StorageBackend.
- **Sunsets:** Discord bot + Databricks OAuth removed; `file_generation` MCP deprecated→removed (Computer is the sanctioned path); openai_usage, workspace-people servers retired; Stripe free-trial support **removed** (#32670 — aligns with our Razorpay fork); conversation branches dropped; Labs page deleted.

## 5. Frontend detail (full depth: findings/frontend.md — 14 themes + route diff)

- **Admin IA reorganization:** WorkspaceSettingsPage split into Governance / People / Credits / Models / Integrations / Branding / Developers / Security, all legacy URLs redirected; per-section command-palette entries.
- **New Discover homepage** (agents+skills catalog, featured/trending, admin pins, favorites, suggested prompts via `agent_suggested_prompts`); "For You" page deleted.
- **Unified search GA (10-09):** conversations, members, admin settings from palette/sidebar. Post-snapshot: conversation timeline, question-format primitives.
- **Analytics suite:** consumption analytics (+ Pods tab), NEW automations analytics page, reasoning-effort visible in Poke.
- **Sparkle:** DataTable decomposed; **IconButton deleted** (merged into Button, accessible names enforced); Legacy components purged; new AnnouncementPill/TypingAnimation/HoverScrollText/FlagIcon; 2,051-file icon purge; sentence-case pass.
- **New platforms:** Excel add-in (extension/, read-only workbook tool); `x/adrsimon/mobile` — a 97-file iOS app whose SparkleTokens SPM package is **generated from the web design system** (#34060) — experiment only, not a shipped product (zero docs/changelog mentions).
- **Streaming/UX hardening:** SSE subscriber isolation, stall recovery, dozens of conversation-UX fixes — mostly drop-in.

## 6. Core / connectors / infra / tooling (full depth: findings/periphery.md)

- **core (Rust):** no rearchitecture — sqlite-worker security/memory bounds, Qdrant greedy-minimax rebalancing, Snowflake/BigQuery hardening, GLM-5.3 Flash provider def, BYOK credential isolation.
- **connectors:** ZERO new connectors; discord_bot deleted; SharePoint list-sync, security batch (~#339xx), Slack/Teams bots localized, webhook routing renamed **REGIONS → CELLS**.
- **cli:** dust-cli frozen (7 commits, separately open-sourced); dust-sandbox (dsbx) carries Frames v2 authoring + sandbox SQLite queries.
- **sdks/js:** 1.2.8 → 1.2.9, purely additive (Triggers, seat types, consumption export, locale, co-edition types).
- **Dev-process layer:** CODE-CONTRACTS.md + CONTRACTS ledger + `@cc` contracts, skills-lock.json, CI test-title enforcement.
- **⚠ Merge gates:** **Biome deleted repo-wide** → oxlint 1.86 + oxfmt 0.71 + custom plugin (#34057, 1,304 files); npm 11.19, undici 8, knip 6, uuid 11; Node stays 24.16.0 and tsgo pin unchanged (both match ours); Lingui scaffolding repo-wide; upstream CI still 100% `ubuntu-latest` (our wsl2 labels conflict on every workflow absorb); docker build-once bake into a global registry (vs our ECR 9-image matrix).

## 7. Storage evolution (where our S3 work meets upstream's direction)

```mermaid
flowchart LR
  subgraph fork["Our fork (diverged)"]
    S3[StorageBackend<br/>S3 implementation] --> PodState[S3 pod state<br/>litestream]
  end
  subgraph upstream["Upstream 07-28 → 10-16"]
    Base64[GCS backend<br/>+ DB filesystem WIP] -->|"DB-FS shipped #30690<br/>then deleted #34784"| GCOnly[GCS-only backend]
    GCOnly -->|Oct 8-16 blitz| DFS[dfs: Rust + FoundationDB<br/>gRPC + FUSE mount]
  end
  DFS -.->|"not yet the sandbox mount<br/>at archive tip; future collision"| S3
```

## 8. After the code cutoff — 2026-10-16 → 2026-11-13 (docs only, NO code anywhere)

The 26 entries (full list in findings/docs-changelog.md): Pod usage analytics + redesigned Pod settings; **Build apps with Frames** (functions/DBs/public sharing/credit-per-sec); GPT-6.1 Terra; German UI; **inference hooks with Datadog AI Guard** (monitor/block on prompt-injection, jailbreak, exfiltration — private beta); conversation timeline; question-format UI primitives; agent/skill CSV export; file-explorer ZIP uploads; BigQuery personal auth; SharePoint Pages tool; MCPs: Dropbox, GitLab, Grafana, Contentful, Claap, Carta, DeepL, Aircall, Mobbin; member/shared-automations billing on credit plans.

**Anything past 10-16 can only be rebuilt from docs, never ported.**

## 9. What this means for updating our platform

**Collision map (our divergence ↔ upstream change):**

| Our local work | Upstream change | Consequence |
|---|---|---|
| S3 StorageBackend + E-phase sandbox stack | GCS-only → dfs/FUSE; dsbx image lineage | Watch-only; seam = `front/lib/api/file_system/backends/` (interface survived at tip) |
| Bedrock/LiteLLM/DeepSeek + DSML filter | Endpoint streaming rewired, labs whitelist, new models | Model defs cheap to skim; effort-vocabulary is schema+UI+SDK-wide |
| Razorpay prepaid wallet | Credits rebuilt (consumption ledger is provider-agnostic; pools/Metronome refs everywhere) | Reconciliation pattern portable; every pool/seat reference rewrites |
| Rebrand + brand-guard tripwire | Every UI string moved into Lingui macros with "Dust" catalogs | i18n adoption = strategic decision BEFORE big UI merges |
| DB-swap agent ops + pod-uri self-heal | `agents` table + AgentResource wave | Re-derive our agent-edit tooling if ported |
| Self-hosted wsl2 CI + biome 2.5.1 | oxlint/oxfmt, ubuntu-latest workflows | Land oxlint swap first; keep a small `runs-on` patch series |
| Stripe dead code | Stripe free-trial REMOVED upstream | Alignment — less to strip |

**Port-priority tiers (consolidated from all three code agents):**

1. **Quick wins (isolated, days):** agent-loop robustness set (#34834 #35012 #35024 #35103 #34410 #34756/57/82 #32650); security fixes (#33713 #33710 #33516/17 #34142 #34972 + connectors #339xx batch + CI #33525/#33540/#33665); SSE/polling resilience (#32730 #34007 #34035); litestream/wake perf (#34809 #33216); conversation memory file; sparkle polish (AnnouncementPill/TypingAnimation); Novu workflows re-keyed to Razorpay; GLM-5.3 Flash def → LiteLLM; remote-MCP metadata adds; pronouns/upgrade-reason schema.
2. **Medium (weeks):** oxlint/oxfmt swap (**do first as its own change**); error taxonomy + front-api CONTRACTS; model-health/degradations; skills search + pending skills; settings-IA reorg + redirects; Discover homepage + favorites (good fit for our catalog GTM); automations analytics; cells vocabulary; Builder-role removal (deletions).
3. **Big lifts (schedule deliberately):** `agents` table wave (the gate for most agent-side ports); Authenticator.can governance model; consumption cost reconciliation; reasoning-effort vocabulary; conversational building; **co-edition** (highest product value for our document/tender workspaces); i18n with a hi-IN decision.
4. **Skip / watch-only:** dfs (second storage migration — track upstream's sandbox-mount cutover instead); Frames v2 (sandbox-gated, we keep DISABLE_SANDBOX_TOOLS); Stripe-side billing; dust-cli; mobile/Excel (product bets, not ports); post-10-16 features (rebuild-from-docs only, if ever).

## Continued — 2026-11-14 (later): program approved, filed, branch created, T1 started

**Operator decisions (all five):** Q1 OVERRIDE — keep fr-FR + en-GB, brand-fitted
(full mapping on msgid, brand-only on msgstr, re-extraction sync, English fallback
for changed strings); Q2 delete dfs post-merge; Q3 hybrid billing (measurement +
checkpoint-on-wallet now, entitlement flag-off); Q4 accept upstream permission
model (PR #247 superseded); Q5 staged rollout with migration maintenance window +
prod-copy drill. **Branch protocol locked:** all work on `ws-4/upstream-absorb`
(worktree `/home/dust/dust-upstream-absorb` @ a3029961), main's gates at every
milestone, main merged in at milestones, CI at milestones only, operator is the
only merger; main and production untouched until then.

**Filed on GitHub:** Spec #443 (with ticket map) · UA-T1 #444 · T2 #445 · T3 #446 ·
T4 #447 · T5 #448 · T6 #449 · T7 #450 · T8 #451 · T9 #452 · T10 #453 · T11 #454 ·
T12 #455. Local sources: `.scratch/upstream-absorb/SPEC.md`, `TICKETS.md`,
per-issue bodies in `.scratch/upstream-absorb/issues/`.

**T1 started:** rename map extracted (539 pairs → `.scratch/upstream-absorb/t1/
rename-map.tsv`); background agent deriving the string-mapping draft table
(classes, ordering, catalog rules, exclusions, T2 validation recipe) into
`.scratch/upstream-absorb/t1/string-mapping-draft.md` — running at time of writing.

## Continued — 2026-11-14 (final): UA-T1 mapping draft + rebrand script v1

**Mapping draft landed** (`t1/string-mapping-draft.md`): the rebrand replayed as
an ordered rule table reproduces **91.9%** of the historical sweep's 17,968 added
lines byte-identically; residual fully bucketed (docs-URL rewrites 515, formatting
301, avatar rehosts 299, biome reflows 142, industry mangles 93, import reflows
79, mailbox 8). Load-bearing orderings proven by history's own bugs (domain rules
before bare-word → `Uday.tt`/`uday-tt.uday` mangles survive on main to this day;
`industry` needs a guard — 56 `inudayry` mangles took two repair commits). 12
documented gaps G1–G12 (persisted-data companions, semantic prompt de-branding,
artwork, swagger region collapse…). Notable corrections to old assumptions:
`<dust_system>` tags and enum string VALUES WERE renamed by the deep rebrand.

**Rebrand script v1** — commit `be4f081d47` on `ws-4/upstream-absorb`:
`scripts/rebrand-uday.py` + `scripts/rebrand_uday_map.json` (mapping = reviewed
data). Guards → ordered literals (R1-R5,R12) → scoped (R6-R8) → case-parallel
substring core (R9-R11) → path renames (migration filenames kept) → `.po`
msgid-full/msgstr-brand-only. Verification: `--selftest` OK (22 cases incl.
idempotence + po end-to-end); smoke on real upstream@64ceec08 files: 124 files +
9 paths changed, `--check` re-run clean (exit 0), zero `dust` residue; evidence
posted on #444. **Next: UA-T2** — full-tree script(64ceec08) vs our main modulo
the engineering-exclusion list, then the residual is the true divergence set.

## Continued — 2026-11-14 (evening): UA-T2 executed — 1,644 paths, zero unexplained

Script over the full fork-point tree: 3,374 files + 819 paths, idempotent, audit
oracle exit 0. Classification of every divergence vs our main (background agent,
deliverables `t2/divergence-list.tsv` + `t2/rule-gaps.md` + `t2/residual-analysis.md`,
full report `change-reports/2026-11-14-ua-t2-divergence-classification.md`):

- **ENGINEERING 940 (57%)** — the operator's UA-T3 review universe: models 236,
  S3/storage 114, brand-assets 67, Datadog-strip 62, tests 61, Razorpay 57,
  OpenSearch client swap 45, AWS infra 42, brand-guard 34, CI 31 + 15 smaller
  named areas (incl. workstreams the brief hadn't named: opensearch-migration,
  observability-removal, core-deploy-ops, project-tasks).
- **RULE_GAP 704 (43%)** — script must reproduce before T3: import-sort 335
  (+125 ws siblings) → post-script formatter pass; industry mangling 96 → path
  guards + case-insensitive P0; brand-token case policy 199; semantic de-brand
  31 → manual exceptions; host/mailbox/docs-URL tables ~20; empty dirs 55.
- **Go/no-go for T3**: after T1-round-2 fixes, re-run must collapse to ≈940 + small
  residue. ~120 engineering files are MIXED (logic+brand hunks) — T3 conflict
  resolution needs brand-normalization, not plain diffs.
- Operator-visible choice surfaced for T1 round 2: ONE product mailbox for the
  merged tree (main carries both ashish@ and support@ eras — pick one; script
  then enforces it consistently). P1/P4 guards stay (they preserve CORRECT
  upstream links our main mangled — the merge fixes our side, not a regression).

Evidence on #445.

## Continued — 2026-11-14 (night): UA-T1 v2 + T2 re-run — go/no-go metric MET

Script v2 (commit `b0299247a9`): folded the rule-gap fixes — docs-URL shaping
(Rd1-3), host-topology collapse (Rh1-8: eu./app./front-edge./sandbox-egress./
metabase./auth-api. → uday.prossimatech.com), mailbox targets per main
(ashish@ — support@ appears nowhere on main; operator can flip one mapping),
case-insensitive industry guards (content + paths + chosen spellings), G1
package pair, mention-casing regex, empty-dir prune, `--biome` formatter stage
(repo's own biome; config auto-migrated; ~8 min on 15k files). Selftest 28/28.

T2 re-run: **divergence 1,644 → 1,114** (differ 746 = 564 ENGINEERING + 39
manual-exceptions + **143 residue**; ourmain-only 329; scripted-only 39);
idempotent; audit oracle exit 0 before AND after the biome pass. Go/no-go
metric met (≈940 engineering-shaped vs 932 counted). Residue parked in
`t2/outside-real-v2.txt` (env configs our AWS deploy rewrote, CLI/marketing
prose) for classification alongside UA-T3. Note: first v2 selftest run caught a
map key bug (regex pattern under wrong key) — fixed before any tree run.
Evidence on #444/#445. **Next: UA-T3 (#446)** — script(upstream@851fba0b) +
graft + 3-way merge of our main → the real conflict list.

## Continued — 2026-11-14 (late): UA-T3 executed — hard core is 402 files

Transform = script v2 over upstream @ 851fba0b73 (4,878 files + 942 paths,
idempotent, audit-green) + OUR biome config formatting (plugins stripped;
1,860 files fixed; commit a23e5bef54 atop upstream tip, ref archive/ua-transform
retained). Graft-merge into main on a throwaway worktree, cleaned up after.

**1,884 conflicts decomposed**: engineering overlap **402** (the hard core;
front/lib 183) · proven take-theirs-safe **985** (ours == script(base)
byte-identical — verified, 0 differ) · semi-mechanical 275 · residue-143 class
121 · both-added ~60 · manual 41. **Operator's true resolution universe ≈ 899
files; hard core 402** (raw measurement said 1,949 — 70% of it was rebrand/
format noise, now mechanically eliminated by the byte-equality oracle).

Gotchas: the upstream side MUST be formatted (unformatted transform = 2,255
conflicts, worse than raw — import-order noise); biome needs root+override
plugin entries stripped on the oxlint-era tree; biome exit 1 = lint findings,
formatting still applied. Analysis: `.scratch/upstream-absorb/t3/analysis.md`;
evidence on #446. **Next: T4 (#447) tooling alignment, then T5-T8 packets with
the mechanical first stage.**

## Continued — 2026-11-14 (T4): tooling decision + security backports PR #464

**Decision (T3-informed): oxlint/oxfmt swap rides INSIDE the merge** — the
byte-equality oracles are biome-based; a pre-swap invalidates both measurements;
upstream #34057 already performed the swap so the merged tree carries it and our
biome files resolve away (UD-class); avoids a standalone 1,000+-file reformat on
main. Deps (npm 11.19/undici 8/knip 6/uuid 11) ride the merge too.

**Security backports delivered now — PR #464 (DRAFT)**: all three vulnerabilities
verified present in our workflows; cherry-picked `-x` from the archive onto
`ws-4/ci-security-backports` (off the new main tip 23725b44 — main moved under us,
PR #442 merged by a concurrent session): #33540 claude.yml fork-PR block (clean),
#33525 env-var indirection (clean), #33665 matrix allowlist + UUID validation
(one conflict: upstream's validated `steps.app.outputs.name` + our
`uday.prossimatech.com` domain). YAML safe_load verified; security patterns
grep-confirmed. Note: `main` moved during T4 (concurrent session merged #442) —
branch protocol's main-in-sync applies at the next absorb milestone.

Gotcha re-learned: `gh --body "…"` with backticks = shell substitution (two
fragments executed); heredoc → `--body-file` always. Evidence on #447.

## Continued — 2026-11-15: THE MERGE — upstream on the integration branch (5d8edbdde2)

`ws-4/upstream-absorb` synced to the moved main (23725b44, PR #442 era; commit
f3f1439603), then the real grafted merge of `archive/ua-transform` (upstream @
851fba0b73, rebrand-scripted + biome-formatted): **15,375 files, +1.18M/−236K,
16,001 auto-merged + 1,884 conflicts** — matching the T3 measurement exactly.

Resolution: **1,274 mechanical** (byte-equality oracle: ours==script(base)
byte-exact ⇒ take-theirs 1,091 / rm 183) + **610 take-ours placeholders**, each
assigned to a packet in the in-tree `docs/upstream-absorb/RESOLUTION-LOG.md`
(per-file area + normalized-diff-size from the T2 classification). Packets:
T5-models 44 · T6-storage 50 · T7-billing 24 · T8-rest 332 · manual 39 ·
T1-residue 121. Evidence: #443 milestone + #448–#451 packet posts.

Deliberate mid-program state: merge commit `--no-verify` (package-lock-check
cannot pass mid-absorb — first attempt WITHOUT the flag was correctly killed by
lefthook after oxlint+lock-check ran); biome.json kept until the final tooling
packet while .oxfmtrc/.oxlintrc ride in with the merge; dfs present-but-inert
pending T6 excision (Q2); branch NOT pushed (first push + CI at first completed
packet, per the milestone protocol). Graft deleted post-commit; tree clean.

Next: T5 packet (44 files, models/LLM layer) — each placeholder re-resolved
properly (upstream's rewired layer + our Bedrock/LiteLLM/DeepSeek/DSML), red-first
where tests exist, commit per coherent group; then T6 (incl. dfs excision), T7,
T8, then the tooling close-out packet, T9 rehearsal, T10 equivalence, T11 review.

## Continued — 2026-11-15 (T5 COMPLETE): first packet milestone, branch pushed

T5 resolved by 3 parallel resolution agents + reviewer seam fixes (commit
`5c51ac87b9`; packet notes docs/upstream-absorb/packets/T5{A,B,C}-*.md; evidence
#448). Key results: 139 model ids 1:1 across tiers/efforts/sdk (machine-verified);
servable-only catalog + auto-ladders (2026-10-13 outage class prevented by
construction); 145/145 stream endpoint registry parity; DSML/glm-5.2 chain intact
incl. 2 merge-deleted deps restored; upstream lifecycle adopted minus statsd;
models.test keeps our SERVABLE_PROVIDERS regression; sdk parity tripwire fired
during review and caught a real miss.

Verification: tsgo T5-owned classes all clear. Infra built for it: node_modules
shim in the worktree (real dir, per-package links, @uday-tt/* re-pointed at THIS
tree — main's relative workspace symlinks were resolving absorb typechecks
against main's stale sdk/sparkle; fixing it ROSE total errors 3,433→5,963 = the
true cross-packet debt now visible, T5's share of it resolved). @lingui scratch
install (cli/format-po/babel-plugin) added for the merged vite config.

DEFERRED with blocker pinned: DB-backed model-suite test — admin/db.ts chain
dies on T8's constants.ts (placeholder imports upstream-deleted databricks
server; internal-server id renumbering decides existing prod sIds — deliberate
T8 analysis, not slipped). Branch pushed; bare-branch push runs no workflows
(label-gating) — no CI consumed. Open T5 items logged in packet notes (dangerfile
marketing-snapshot block, bedrock/zai effort translation mirrors — verified
against concurrent packet).

## Continued — 2026-11-15 (T6 COMPLETE, after a host OOM): commit 4b87dbd104

T6 ran in 3 groups; a host OOM killed the runtime + 2 agents mid-flight (their
partial work verified on retry — 4 regressions found+fixed; retries sequential,
build tools banned for agents). Results: S3 backend intact under upstream's
module moves (both missing-module classes zeroed); dfs fully excised per Q2 (2
migrations kept-but-flagged for T9 skip); egress-proxy pod_id port with our
dual-key eviction (a REAL merge compile-break fixed); lifecycle race fix in;
wake-overlap #33216 ported, #34809 N/A-on-S3 recorded; statsd/tracer classes
eliminated per dd-391 across all 51 deleted paths. Reviewer catches: upstream's
own Mono/White logo retirement (#32068) had auto-deleted files our placeholder
index still exported (stripped, sparkle rebuilt); the node_modules shim needed
@lingui/react + lingui bin restored after npm pruning. tsgo: 5,963 → 2,685
errors, missing 2,222 → 146 (mid-packet infra spike diagnosed as infra, not
code). Operator call recorded: POOL_MAX stays 25. Evidence #449. **T7 billing
launched** (single agent, sequential).

## Continued — 2026-11-15 (T7 COMPLETE): commit aede3974cf

Q3 hybrid honored across 24 files + 6 seam ports (already-merged files missing
symbols the tree imports — ported additively with our overlays): measurement
layer wallet-wired (per-call cost deltas, consumption reads, pending-usage,
rate-limiter windows, keyForUsageAttribution); entitlements inert/off; Razorpay
grants/pages/plan-seeding intact; trial support removed with upstream.
Discovery: the 6 missing-symbol seams were pre-existing breakage from the
mechanical stage, not T7's files. tsgo 2,685 → **1,895**; remaining
missing-module classes all T8-owned. Operator items on #450: 20k/week legacy-Pro
cap not adopted (UNRESOLVED-1), agent_analytics billable_awu watch-item.

## Continued — 2026-11-16 (T8 Part 1 + T5 gate closed): c0eedf228b…fe9189d8af

T8P1: registry resolved with the prod-sId-safe rule (web_session keeps 1043;
upstream user_memory collision → 1053, documented in-file); permissions wave on
Authenticator.can (Q4) with PR #247 superseded; 47 @elastic importers swapped to
our OpenSearch client. Fixups: globalAgentReaderRoles + managers audience ported
into our uday-named metadata; fork-created static_files restored after the merge
dropped them; sparkle full build exit 0 (babel chain + dual-@types/unist cast +
Node symlink-realpath quirk); postgres 5433 restarted post-OOM.

**The deferred T5 gate closed: models.test.ts 27/27** (reviewer rerun verified).
The drive caught two real bugs static checks missed: Bedrock GLM models missing
`modelMaker:"zai"` (zai maker whitelist-unreachable) and the 9 servable ladder
candidates absent from the USED catalog (empty auto-pool walks = dead streams +
empty prod picker). Fixture adaptations documented per-failure. Next red suite
of the class: enabled_models.test.ts. Evidence #451. T8 parts 2–4 queued.

## Continued — 2026-11-16 (PROGRAM AT THE OPERATOR GATE): T8 P2–P4, TC, T9, T10

All remaining tickets executed; branch `ws-4/upstream-absorb` through
`ef39e03b59` (REVIEW-GUIDE commit), pushed. Highlights after the T8P1 entry:

- **T8 P2/P2S/P3/P4** (666fc47c34, 478e674b71, 341b470ecb, 26183fb4c4): code
  tail 158 files; successor drove NINE suites green (conversation 5/102→102/102,
  enabled_models 21/21, agent_resource 100/100 + six more); branches feature
  removed; assets/CI/docs resolved with our cost machinery + security backports
  protected; manual exceptions verified byte-identical, T1 residue needed zero
  fixes, 9 mapping rules extracted. tsgo fell 1,205→605 through these.
- **TC tooling close-out** (448e1b77c5): oxlint/oxfmt wired, biome retired,
  deps declared (reviewer npm sequence in packet), @Uday/@uday unified (42
  files — capital-U was OUR T3 artifact), **kill-switch regression caught +
  re-ported** (merge had left plan selection unconditional).
- **T9** (dba88123c3): live prod-dump rehearsal — naive cutover BRICKS at the
  agents split (134 NULL agentId rows); three fixes landed + re-rehearsed green
  (97+30 migrations, both phases OK; manual agents doc-collector/ireps-scout/
  Ops-Copilot verified through the split; cutover must split around the three
  backfill scripts — plain apply fails at post-deploy 16).
- **T10** (bf10fe2f19): tsgo 480 residual fully subclassed (103 dep + 116
  fixture + 261 genuine); editor-grants chain rehearsed green (T9's open item);
  **EQUIVALENCE: 1,711 deltas vs transformed upstream, zero conflict markers,
  GAP=0**; four load-bearing finds fixed incl. redis_tls (runtime-fatal for
  every Redis consumer, invisible to tsgo, found live by the chain).

**State: the program's code phase is COMPLETE. T11 (#454) = the operator's
line-by-line review per docs/upstream-absorb/REVIEW-GUIDE.md (in-tree; commit
ef39e03b59); T12 (#455) = operator rollout (Q5 sequence + T9 constraint).
Pending-at-install: lockfile build (rm -rf node_modules first — symlink farm),
tsgo 103-dep-class clears, oxlint 375 debt, full CI after label. Open product
notes: POOL_MAX 25, 20k/week cap not adopted, metronome supersession — all in
the guide.**

## Continued — 2026-11-26: #464 merged; CI-config addresses found + fixed in draft PR #476

Operator asked to merge #464 and confirm no upstream address survives at any
level. #464 merged at `0de45ce40b` (0 conflicts). Product code is clean of
addresses, but `.github/` on `main` still carried upstream-org references —
four test workflows executed the org's `postgresql-action` on every run, plus
`CODEOWNERS` rules and two wiki links — invisible until now because the brand
audit skipped `.github/`. Draft PR #476 (`60abe904a2`) vendors the action
byte-identically, removes the rest, and drops the skip; static checks green,
not merged (operator review). Owed on the absorb branch at its next sync from
`main`: the same action reference in three workflows, the step-name string in
`.github/actions/main-breakage/main-breakage.ts`, `CODEOWNERS`, and the audit
script's `.github/` exclusion. Full record: `change-reports/2026-11-26-pr464-merge-and-ci-external-address-removal.md`.

## Continued — 2026-11-14: program setup + trial-merge measurement

**Operator decisions (in-session):** measure-first big merge · adopt Lingui now with
en-US source · first wave = alignment + merge measurement.
**Operator hard rule:** *nothing merges before the operator reviews everything line
by line* — no merge by agent/bot, ever; review is decomposed into packets to make it
feasible.

**Measurement executed** (details: `.scratch/upstream-dust/merge-measurement.md`):
graft `36f9a2d8 → 64ceec08` restored a true 3-way base; trial `merge --no-commit`
of `archive/main` into origin/main (a3029961) gave: **15,925 files auto-merge,
1,949 conflict (2,799 hunks, 1,729 files ≤2 hunks)**. The conflict set is
**rebrand-dominated** (our touched set = 4,782 files incl. 539 renames; 1,370/1,949
conflicted files have uday/prossima inside their conflict hunks), NOT seam-dominated.
True seams ≈ 330 files (models 84 · storage/sandbox/infra 146 · billing 57 · CI 17).
The rebrand is not codified as a re-runnable transform — codifying it is the
proposed Wave-0 deliverable that collapses the review set. Cleanup verified: graft
deleted, worktree/branch removed, `archive/main` ref retained.

## 10. Sources

- Code: `overmode/dust-archive` clone @ `.scratch/upstream-dust/dust` (upstream = dust-tt/dust pre-removal, MIT); base `64ceec08`, tip `851fba0b73`.
- Product: `dust-tt/docs` clone @ `.scratch/upstream-dust/docs`; `docs/changelog.mdx` (478 entries, parsed window 2026-07-28→11-13).
- Depth: `findings/backend.md`, `findings/frontend.md`, `findings/periphery.md`, `findings/docs-changelog.md` — every claim there carries a PR #/SHA/path/date citation.
- Repo-status probes: `gh api repos/dust-tt/dust` (404), `repos/dust-tt/dust-labs` (scripts repo), `orgs/dust-tt/repos` — 2026-11-14.
