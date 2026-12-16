# Datadog removal 7/7 — docs, dead links, operator closeout (#393)

## Header

| | |
|---|---|
| Task | The docs/close-out leg of the Datadog removal (user: *"Firstly remove data dog completely"*) — ticket #393 of epic #386 |
| Date | 2026-12-16 |
| Branch | `ws-4/datadog-removal-393` in worktree `/home/dust/dust-dd393` — PR **#548** (open for review) |
| Range | Rebased onto merged `main` (`f78d7acd4a`, which already carries #544/#545/#546); 4 commits: `1928a79b5a` (links + comments + infra docs), `33ebdb6cdd` (closeout checklist + work history), `94e5976046` (one more dead dashboard link found during PR-body review), `db53cf6237` (fact-check fixes — see the Continued section at the end) |
| Files | 19 touched: 8 poke files, 1 deleted (`CreditStateLogsLink.tsx`), 9 comment rewrites (front ×6, connectors ×2, mailing ×1), `infra/aws/README.md`, `UDAY_REBRAND_CUTOVER.md`, `infra/aws/DATADOG_REMOVAL_CLOSEOUT.md` (new), `AGENTS.md` |
| Live actions in this leg | front-api + front-workers rolled from merged `main` (gate 3/3, stable, healthz 200, CORS 200) — activates the CORS-header and sandbox-egress narrowing from #546. Fleet audited: 11/11 services on plain `awslogs`, zero Datadog refs among 167 env + 112 secret entries. |

## What was asked / what was done

**Asked.** #393: the repo's documentation matches the post-removal state; the
poke admin deep-links (owned here, not in #392) go away; the work-history
record and change report are written; the operator gets a closure checklist
with exact steps (Datadog org, GitHub secrets, Hostinger upload); a final
sweep confirms zero Datadog references outside audit history and product
content.

**Done.** Every dead Datadog *surface* an admin could click is gone (8
deep-links into `app.datadoghq.eu/logs`); every comment that described a
Datadog monitor, sidecar or StatsD client now describes the real current
signal; the infra README's superseded D8 runbook is replaced by the
plain-awslogs state (verified against the live fleet, not assumed); the
operator checklist carries exact UI paths verified against Datadog's own
docs; the work-history entry records the whole epic with its reusable
lessons.

## Walkthrough (grouped; comment-level hunks share one shape)

### 1. Poke admin deep-links (8 files, −201 lines)

All pointed at `https://app.datadoghq.eu/logs?query=…` — an org that is
being closed. Removals, per file:

- `credits/CreditStateLogsLink.tsx` — **deleted** (79 lines): the shared
  component + `buildCreditStateTransitionLogsUrl()` that rendered the
  "logs" link next to each credit-state chip.
- `credits/PokeUsageTab.tsx` — the two `<CreditStateLogsLink … />` (pool +
  programmatic) and the import.
- `credits/PokeMembersUsageTable.tsx` — the per-member link plus the now
  unused `sId` destructuring (caught by the biome hook, not by me — see
  Gotchas).
- `PokeConnectorPermissionsTree.tsx` — the "Datadog logs" button and the
  `DatadogLogo` sparkle import.
- `projects/workflow/view.tsx` — the "Links" row restructured to keep
  Temporal (all runs) only; the `temporalSearchUrl &&` guard moved to wrap
  the whole row so no empty row renders.
- `data_sources/view.tsx` — the biggest one: the "Logs" row (3 links:
  connector, Temporal, Qdrant) becomes a "Links" row with Temporal only;
  the per-activity "Logs" `ContextItem.action` button (a 5-line URL
  concatenation) goes; the row-level `action={…}` prop removal keeps the
  failure text intact.
- `pages/ConversationPage.tsx` — "Sandbox Logs" button +
  `getDatadogSandboxLogsUrl()` + the now unused `ONE_HOUR_MS`.
- `pages/ProductionChecksPage.tsx` — "View logs in Datadog →" row +
  `getDatadogLogsUrl()` + `ONE_DAY_MS`.

**Lens (all hunks):** Code — JSX removals plus their now-unused helpers,
imports and constants. Logic — links into a dying third-party org are
worse than no links; the Temporal links stay because Temporal is still
the execution backend. Technical — no route or API change; pure admin UI;
`datadoghq` grep under `front/components/poke` is now zero.

### 2. Stale comments (9 files)

Every edit follows one pattern: the comment claimed a Datadog monitor /
agent / StatsD client does something; the replacement names the actual
current artifact (the log line to search for, or "no monitor is attached
today"). Two deserve note:

- `front/lib/api/permissions/shadow.ts` — "The literal message is the
  Datadog monitor key" becomes "what a log-based monitor keys on, and
  shadow.test.ts asserts it" (true: the test asserts both message
  literals).
- `front/lib/api/sandbox/db.ts` — the pod-state health contract now says
  **"nothing pages on them today (the monitors that did are gone), so
  they are the signal to alert on"**. This documents a real, pre-existing
  monitoring gap instead of letting the comment imply coverage that no
  longer exists.
- `mailing/20231206-update-route.ts` — found while writing the PR body
  (I had wrongly claimed it was already handled): the "Based on
  https://app.datadoghq.eu/dashboard/…" comment over a Dec 2023 one-off
  email script. The two URL lines are deleted; the commented-out
  workspace list (unrelated history) stays.

### 3. `infra/aws/README.md` (5 sections)

- **Phase D8 section → "Logging — plain `awslogs` on every service".**
  The old section carried a SUPERSEDED banner promising this rewrite.
  New content (all facts from the integrated Terraform, cross-checked
  live): one log group per family `/aws/ecs/<prefix>-<family>` with
  30-day retention; stream prefixes (family name, except
  `workers/` for both worker families via `local.awslogs_stream_prefix`,
  `migrate/`, temporal's `temporal/` + `bootstrap/`); stream shape
  `<prefix>/<container>/<task-id>`; the imported `/ecs/…firelens…` group
  is INERT and deliberately kept (imported groups must never be destroyed
  through Terraform); a 4-line history paragraph pointing at the
  closeout doc. All "where logs land" and rotation runbook content that
  described FireLens/Datadog is gone with the stack it described.
- **ECR repositories 10 → 9** (the `datadog-agent` DBM repo was destroyed
  live by #389).
- **Secrets decision** no longer mentions the single-key
  `prossima-prod-secret-temporal-datadog` (destroyed).
- **Readiness-probe trends rewritten to the truth**: only core-api/oauth
  emit the `readiness_probe` structured log lines; connectors logs a warn
  on ping failure; front-api's `/ready` is drain-only; **no service emits
  probe metrics** — the StatsD client left with #410 and its receiver
  (the agent) with #389. The old text's Datadog-UI query instructions and
  the "(valid only for a future family whose logs route to CloudWatch)"
  aside are replaced by the Logs Insights query over the core/oauth CW
  groups — which is no longer hypothetical, because everything now logs
  to CloudWatch.
- **Dated history entry (2026-08-25)** — keeps the fact the temporal
  FireLens stack became fully managed then, adds "torn out again in
  2026-12 (epic #386)".

### 4. `UDAY_REBRAND_CUTOVER.md`

The credential-rotation advisory no longer lists `DD_API_KEY`, "Datadog
DB passwords" or "Datadog logs" in the audit list — those keys are
revoked, not rotated, and the audit surface is gone. Points at the
closeout doc.

### 5. `infra/aws/DATADOG_REMOVAL_CLOSEOUT.md` (new, the operator checklist)

Six sections: (1) revoke API key — Organization Settings → API Keys →
Revoke, with the 7-day restore window and the `curl …/api/v1/validate`
200→401 pre/post check (value handling spelled out: terminal only, never
chat); client tokens delete immediately; application keys have no
restore. (2) **org closure has no self-service path** — Datadog's
account-management docs verbatim: *"To disable your Datadog organization
account, contact Datadog support"*; ask about plan cancellation in the
same ticket. (3) delete the `DD_API_KEY` GitHub secret (`gh secret
delete`; verified only that one exists and nothing references it) plus
the two `DATADOG_*` entries in the local `.env.aws-prod-d2.local`.
(4) SPA re-upload — points at the #392 thread. (5) extension store
re-release note. (6) the deliberately-kept list. The doc opens with the
live-verification table (which leg, which ticket, which PR) and the
11-service audit result, so "revoking cannot break anything running" is
evidenced.

### 6. `AGENTS.md` work-history entry

The whole epic in the house style: the five legs with what each destroyed,
the ordering/privilege lessons (Terraform SG delete-vs-update; PG16
`DROP OWNED` needs role privileges — catalog-driven REVOKEs instead), the
"never initialized" nuance the review corrected twice, the post-merge
red-X diagnosis (thread-stream flake, check-run annotations via API), the
ECS `logDriver`-vs-`driver` API gotcha, and the broken-reify install
lesson.

## Architecture impact

None at runtime — docs, comments, and admin-UI link removals only. The
readiness section change is the one that alters *understanding*: it
converts an implied monitoring capability into an explicit gap.

```mermaid
flowchart LR
  subgraph poke["poke admin pages (before → after)"]
    chip["credit-state chip"] -->|"logs link"| dd1["app.datadoghq.eu/logs"]
    chip -->|"after: no link"| none1["(Temporal links kept where present)"]
  end
  subgraph ops["operator surface"]
    cl["DATADOG_REMOVAL_CLOSEOUT.md"] --> k1["revoke keys (UI, exact paths)"]
    cl --> k2["org closure → support ticket"]
    cl --> k3["gh secret delete DD_API_KEY"]
    cl --> k4["SPA re-upload (Hostinger)"]
  end
```

## Pros and cons

**Pros**

- The last clickable Datadog surfaces inside the product are gone.
- The README now describes the *real* logging pipeline; an operator can
  find any task's logs by group/prefix without knowing the history.
- The pod-state "nobody pages on this" statement converts a silent
  monitoring regression into documented, actionable debt.
- The closeout checklist is verified against Datadog's live docs rather
  than guessed (the org-closure path surprised me too).
- Work history carries the reusable lessons with their evidence.

**Cons**

- The readiness gap is now explicit but still open — a follow-up ticket
  for probe-metric emission (OTel/CloudWatch embedding) is warranted but
  not filed here.
- The README keeps the inert `temporal_firelens` group as a Terraform
  resource forever (imported-group safety rule) — permanent one-line
  noise, consciously kept.
- `Production Grade/*` and older change reports still mention Datadog —
  audit history, kept on purpose per the ticket's own carve-out.

## Risks & follow-ups

1. **#548 must merge before the checklist's GitHub-secret step** — the
   step is safe only because no workflow references `DD_API_KEY` on
   merged `main` (true since #546; this PR changes nothing there).
2. The operator checklist's Datadog-UI paths reflect Datadog's docs as of
   today; the org-closure one (support ticket) is the least reversible —
   do it last.
3. The SPA tarball hand-over (AC4 of #392) happens in the #392 thread
   from the merged-main build — this PR is not a dependency of it.
4. Probe-metric emission gap (see Pros/Cons) deserves a ticket in the
   standing queue.

## Verification

- **Fleet audit (2026-12-16, ECS API)**: all 11 services — every container
  `logDriver: awslogs` with `awslogs-group/region/stream-prefix` options,
  no `firelensConfiguration`, **zero** Datadog-named entries among 167 env
  + 112 secret refs (sanity counters prove the payload was inspected).
- **Post-merge roll**: `deploy_gate.sh deploy front-api front-workers` —
  core/connectors/front migrations exit 0, both services rolled and
  stable, post-deploy migrate OK; `healthz` 200; CORS preflight with the
  uday origin 200.
- **Pre-commit hooks** on all three commits: green (one iteration: biome
  caught the unused `sId`; one PATH-less retry failed with `npm: not
  found` and was rerun correctly).
- **Rebase onto merged main**: clean, no conflicts.
- **PR #548 CI**: Danger pass, react-doctor pass, audit pass,
  danger-connectors pass, tsgo ×2 pass; remaining jobs pending at write
  time — final numbers in the PR, reported honestly in the summary.
- **Residual sweep** (on this branch): `datadoghq` now appears only in the
  guard tripwire + cors test, `Production Grade/*` history, marketing
  "Trusted by"/logo content, the Datadog MCP-server catalog entry,
  `DATADOG_REMOVAL_CLOSEOUT.md`, the sandbox CLI's defensive header
  filter, and AGENTS.md history. Zero in admin pages, zero wiring.

## Continued — fact-check round (2026-12-16, `db53cf6237`)

A dedicated fact-check reviewer verified every claim in the docs leg against
the code, Terraform, GitHub secrets and docs.datadoghq.com. Verdict: 2 WRONG,
2 IMPRECISE, 2 quick notes, 2 stale comments the sweep had missed — all fixed
in `db53cf6237` (7 files, +25/−22):

1. **Temporal revert date** — README's history said "temporal … 2026-12-15";
   the FireLens→awslogs revert was **2026-11-03** (#388, PR #395). Only the
   secret/SG destruction is Dec 15. Fixed in both the History paragraph and
   the dated 2026-08-25 entry.
2. **Phantom "failure health metric"** — both `sandbox/db.ts` docstrings
   claimed a metric is recorded; no metric call exists (only the
   stable-message `childLogger.error` in `triagePreSleepFailure`). Both now
   describe exactly what the code does and name the message as the alert
   signal.
3. **PG16 attribution** — the blocker is `DROP OWNED`'s privilege rule (run
   as the role or a superuser), not CREATEROLE (the RDS master *has*
   CREATEROLE — that is why it can drop the role). Fixed in AGENTS.md.
4. **Done-state wording** — the CUTOVER advisory now says the vendor keys
   are *to be* revoked (pending closure), not that they are.
5. **Missed stale comments** — `litestream.yml` ("structured fields in
   Datadog" → CloudWatch Logs) and `config.ts` (`WORKER_METRICS_OTEL_URL`
   note now states the operational rule instead of naming the dead agent).
   (The litestream comment ships in the sandbox image; it lands whenever
   the template next rebuilds — comment-only, no urgent rebuild.)
6. **Small precision** — README outcome list gains the drain arm's
   `shutdown`; the closeout validate check accepts `401`/`403`.

Verified clean by the same reviewer (highlights): all log-group names,
retention, stream prefixes and the inert `temporal_firelens` group match the
Terraform; readiness claims match the code; GitHub secret facts hold; all
four Datadog-UI/org-closure claims match docs.datadoghq.com; the 8 link
removals leave zero residue; the AGENTS entry's PR numbers, resource counts
and lockfile deletions check out; the live site still loads the RUM script
(curl-verified — the tarball fixes it on upload).

## Continued — pr-review round (2026-12-16)

A full pr-review run (two-axis code-review sub-agents + PR-surface checks:
claims-vs-diff, test coverage, CI) produced a 7-gap ledger; every gap is a
numbered anchored comment on PR #548 with a fix reply. Fixes, one commit
each:

1. `e25ab0e5ef` — **the change report itself had never been committed**: it
   sat untracked in the main checkout (its header even named this worktree).
   Landed with the header range corrected to the real post-rebase commit
   list. This closes AC2.
2. `ac97a65985` — `.env.aws-prod-d2.local` carries THREE Datadog entries
   (`DD_API_KEY`, `DATADOG_DB_APP_PASSWORD`, `DATADOG_DB_TEMPORAL_PASSWORD`),
   not two; §3 now names all three (AGENTS.md entry corrected too).
3. `fd5eb4d60b` — `core/src/otel_log_format.rs` carried the exact stale-
   comment class this PR rewrites elsewhere ("Datadog Agent batching");
   reworded to the vendor-neutral reason. Closeout §6 retitled "the
   complete residual list" and enumerates every file a repo-wide grep
   matches (45 on the fixed tree), reconciled against the actual grep
   output — AC4's sweep is now re-runnable.
4. `0f00d3286f` — §1 leads with the exposure audit (Datadog Audit Events
   BEFORE revoking — the key sat in pushed git history and two deregistered
   task-defs; revocation closes the only forensic window). The rebrand
   advisory restored the Datadog mention with the same qualifier.
5. `9cd215b95e` — §4 publishes the exact Hostinger steps (AC3 previously
   delegated them to the #392 thread).
6. `3ca56744e4` — README history-entry line re-wrapped (nit).

**Gap 6 (question → resolved):** the Danger check failed because the
fact-check commit touched `front/lib/api/sandbox/image/litestream/
litestream.yml` (comment-only) and the sandbox-image guard fires on any
touch of that directory. Resolved with the author's call: the
`sandbox-image-ack` label is added (the guard's designed acknowledgment).
No image bump or `/poke/kill` is owed NOW — the litestream.yml edit is a
comment and reaches production only if/when the template next rebuilds,
at which point the normal bump + kill process applies (the E5-era rule).

Dropped findings, with reasons: the rebrand-doc edit and the conditional
`workflow/view.tsx` Links row flagged as "scope creep" — the former is
in-epic doc consistency openly declared in the PR body, the latter the
direct consequence of removing the Datadog link (an empty row would
otherwise render); count nits (~9 vs 11 comment hunks, "four lines" vs ~7)
— honest under approximation markers; the 4-doc restatement of the removal
history — house style (each doc serves a different audience and cross-links
the others); no new tests for the poke link removals — no behavioral
contract remains to pin and snapshotting a link's absence is negative
value; the "migration manual" AC is vacuously satisfied (no such steps
exist anywhere on the tree).

Updated verification facts: `gh secret list` re-confirmed (DD_API_KEY
present; DD_CLIENT_TOKEN absent — the PR body's claim holds); the env file
now documented as 3 entries; `git grep -il datadog` on the branch tip =
45 files, all accounted for in closeout §6; all pushed commits are docs +
comment-only (tsgo/biome-irrelevant; the Rust comment change is inspected,
no rust check runs on PR CI). The Danger red X is the one open CI item,
held by Gap 6.
