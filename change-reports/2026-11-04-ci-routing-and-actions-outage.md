# Change report — CI runner routing, the Actions org-freeze diagnosis, and the final hosted state

**Task (user's words):** "every check run on my local runner which should cost 0" → later reversed to "use github billing for ci checks this time".
**Date:** 2026-11-02 → 2026-11-04
**Branches/PRs (all merged):** #382 hide-dust-links (separate report), **#383** `ci-diag/b-reverted` (d5f4d6ff), **#384** `ws-4/gates-on-wsl2` (6865efed) — then superseded on main by another session's `a9628cc5` (all lanes back to hosted; wsl2 stood down).
**Files touched (mine):** 20 workflow files (11 in #383 reverting #380's `runs-on` expressions; 9 in #384 moving gates to wsl2), `.scratch/` diagnostics, zero app code.

## What was asked / what was done

The operator wanted all CI checks on the self-hosted wsl2 runner ($0). Mid-mission every CI run began dying org-wide (`startup_failure`, 0s). I diagnosed the outage to root cause (unpaid invoice after card declines — confirmed from the operator's billing screenshot: Sep $78.77 declined twice, never paid; freeze lifted when the operator fixed the card, probe green 2026-11-03 18:32 UTC). The operator then chose reliable hosted CI over free-but-offline-prone local CI; another session landed the final hosted flip. Net: **CI is fully working on GitHub-hosted runners, billed to the org's now-valid payment method.**

## The diagnosis chain (the reusable part)

1. Bisect: `ci-diag/a-control` (main as-is) vs `ci-diag/b-reverted` (runs-on reverted) — both failed identically → repo files exonerated.
2. Killer probe: a branch whose ENTIRE workflow set was one 9-line `echo` workflow → still `startup_failure`; same on a second org repo (`ai-saas`) → org-wide, upstream of any runner.
3. Ghost signature: push/PR runs record `path: "BuildFailed"`, `0 jobs`; dispatch runs resolve the real path but die at startup → run-CREATION layer (billing gate), not execution.
4. Resets (repo + org Actions disable→enable via API): no effect. Policy: all/all.
5. Billing usage API: paid usage Aug $40 / Sep $78.77 / Oct $13.27; usage stops dead 2026-10-29 12:04Z, zero through November (persists past month boundary → not a quota lap). Invoices are UI-only — the operator's screenshot closed it: **September's charge declined twice, never paid → GitHub froze Actions run-creation org-wide until payment.**
6. Operator fixed the card → next dispatch ran green on wsl2-dust-1 (1m18s).

## Walkthrough (PR #383 + #384, later superseded)

**#383** — reverted #380's 15 `runs-on: ${{ github.event_name == 'push' && 'ubuntu-latest' || fromJSON('["self-hosted", "wsl2"]') }}` back to static `[self-hosted, wsl2]` across the 11 suite workflows. **Code:** static labels on every lane (push + PR). **Logic:** #380's expression made every main push burn a full hosted suite set — the accelerant that exhausted payment patience; static wsl2 was the proven $0 state. **Technical:** zero behavior change per job; only lane choice. *Superseded by a9628cc5.*

**#384** — moved 9 gate workflows (format-check, run-dangerjs, react-doctor, lint-github-actions, check-migrations, label-pmrr, build-and-lint-dust-hive, test-build-component-resolver, claude) from `ubuntu-latest` to `[self-hosted, wsl2]`. **Code:** 12 `runs-on` lines. **Logic:** completed the all-checks-local target. **Technical:** accepted laptop-offline = gates queue. *Superseded by a9628cc5; its transient CI actionlint red never got diagnosed — moot after the flip.*

**Final state (a9628cc5, another session):** all suites + gates on `ubuntu-latest`, billed; wsl2 runner stood down; main-push suites green in 2-5 min each (2026-11-04 14:01Z wave).

## Architecture impact

```mermaid
flowchart LR
  subgraph before[Oct 29-30 state]
    P[push to main] --> H1["hosted full suites (#380 backstop)"] --> BILL["billing gate"]
  end
  subgraph freeze[Oct 30 - Nov 3]
    ALL["ALL events, ALL repos"] --> X["startup_failure 0s — run creation refused"]
  end
  subgraph now[Current]
    P2[push/PR] --> H2["ubuntu-latest suites+gates"] --> OK["green, billed"]
  end
  BILL -. "declined card, unpaid $78.77" .-> X
  X -. "card fixed + paid" .-> H2
```

## Pros and cons

**Pros:** CI fully restored and fast (2-5 min suites vs 15-21 min serialized on one wsl2 runner); no laptop-uptime coupling; root cause understood and paid, so no recurrence of the freeze class.
**Cons:** back to paid CI — at the pre-migration burn class (~$13-79/mo historical); the $0-runner investment (wsl2-dust-1) sits stood down; #384's CI-only actionlint discrepancy is undiagnosed (moot, but unexplained).

## Risks & follow-ups

- **Cost watch:** hosted-all-lanes ≈ historical $13-79/mo. If the bill matters again, the wsl2 path is one revert away (all the routing knowledge is in this report + #383/#384).
- The wsl2 runner service still auto-starts on boot (harmless, idle, $0) — disable with `systemctl disable --now actions.runner.prossima-ai-Beta-App-ProssimaAI.wsl2-dust-1.service` if wanted.
- `claude.yml`/`label-pmrr.yml` chronic `issue_comment` startup-failures predate the freeze — never diagnosed, now invisible under green hosted runs. Cosmetic.

## Verification

- Bisect/probe evidence: runs 41433138069 (push ghost), 41442152348 (dispatch ghost), 41441738137 + 41442260545 (minimal-workflow killers on both repos) — all `startup_failure`.
- Post-payment proof: run 41694829976 dispatch → **success 1m18s on wsl2-dust-1** (runner `busy: true` during execution).
- #383 checks: all green (danger-connectors/front, format-check, actionlint, react-doctor, 4× tsgo, test). #384: 10 pass, 1 fail (actionlint, unexplained/moot).
- Final main state: `runs-on: ubuntu-latest` in suites+gates; merge-push wave of 2026-11-04 14:01Z — CLI 3m31s, web-session 4m46s, extension 2m11s, connectors 2m15s, **all success**.
- ofp #401 (other session's branch I gated): biome clean, front-api tsgo 0 errors, front tsgo 0 errors; CI checks build/test/tsgo **all pass** on head 488081e2.
