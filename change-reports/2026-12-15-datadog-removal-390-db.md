# Datadog removal 4/7 — drop the DBM database footprint (#390)

- **Task:** stage 3 of the Datadog removal epic (#386), ticket #390 — "Firstly remove datadog completely" (user, 2026-12-15).
- **Date:** 2026-12-15, 16:05–16:27 IST
- **Branch:** `ws-4/datadog-removal-390-db` → PR #545
- **Range:** `origin/main` (`cb3cf830a6`) … `3a234c3562` (2 commits)
- **Files:** 4 (2 added, 1 deleted, 1 harness added), +470 / −101
- **Live:** executed on production as the instance's master user. All eight databases pass the post-check.

## 1. What was asked / what was done

**Asked.** Drop the monitoring role and schema that the DBM bootstrap created inside every production database, with an idempotent script and a post-check — after the agent that used them is destroyed (#389, done).

**Done.** Three files under `infra/aws/scripts/`: `drop-datadog-dbm.sql`, `check-datadog-dbm.sql`, `test-drop-datadog-dbm.sh`; `init-datadog-dbm.sql` deleted. Executed live in three steps. No application object was touched.

## 2. What existed (read-only probes)

First as the application's user, then as the master user:

| Item | Finding |
|---|---|
| role `datadog` | login role, member of `pg_monitor`, zero open sessions |
| schema `datadog` | present in 7 databases — `dust_api`, `dust_connectors`, `dust_databases_store`, `dust_front`, `dust_oauth`, `postgres`, `temporal`; two functions (`explain_statement`, `column_statistics`), both owned by the master user |
| `temporal_visibility` | role only, no schema |
| privileges naming the role | USAGE on two schemas in each of those 7; owns nothing |
| objects outside the schema depending on it or a helper | 0, in every database |
| application user | `CREATEROLE = false` — cannot drop roles |

## 3. Walkthrough

### `infra/aws/scripts/drop-datadog-dbm.sql` — new

```sql
\if :{?drop_role}
\else
  \set drop_role 0
\endif
BEGIN;
DO $$ … RAISE EXCEPTION '… object(s) outside the datadog schema depend on it …' $$;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename = 'datadog' …;
DROP SCHEMA IF EXISTS datadog CASCADE;
DO $$ … owned guard … REVOKE ALL ON SCHEMA / FUNCTION / TABLE / SEQUENCE / TYPE / DATABASE … FROM datadog $$;
COMMIT;
\if :drop_role
DO $$ … DROP ROLE datadog $$;
\endif
```

- **Code:** a psql script, one transaction per database. Step 0 counts normal dependencies on the schema and its functions from objects *outside* the schema and raises if any exist. Step 1 closes the role's sessions. Step 2 drops the schema (cascade takes the two helpers). Step 3 reads the catalogs and revokes every privilege granted to the role — schemas, functions, relations, standalone types, the database — after refusing if the role still owns anything. With `-v drop_role=1`, step 4 drops the role.
- **Logic:** the order is forced by PostgreSQL itself. `DROP ROLE` is refused while the role still holds a privilege or owns an object in the database it runs in, so running it last is what makes the script safe; the two guards turn a silent cascade into a loud stop before any change.
- **Technical:** everything is `IF EXISTS`-guarded, so a re-run on a clean database — or one that never had the bootstrap — is a no-op. Step 3 is deliberately **not** `DROP OWNED BY`: since PostgreSQL 16 that needs the privileges *of* the role or a true superuser, and the RDS master is neither (the first live attempt proved it, see §5). The revokes need only ownership and being the grantor, which the master has.

### `infra/aws/scripts/check-datadog-dbm.sql` — new

```sql
DO $$ … problems := … ; IF problems <> '' THEN RAISE EXCEPTION '%', problems; END IF; END $$;
SELECT format('database %s: no monitoring schema, role, privilege, owner or session', current_database());
```

- **Code:** one read-only block per database that raises if the schema exists, the role exists, any ACL or owner names the role, or a session is open; otherwise prints one clean line.
- **Logic:** it is the executable form of the ticket's acceptance ("no monitoring role, no monitoring schema, no orphaned grants on any database"). Under `\set ON_ERROR_STOP on`, the raise becomes a non-zero exit, so it can gate.
- **Technical:** the role and sessions are cluster-wide, so they are reported from every database until the final run — which is why the drop is split into "every database" and "once, last".

### `infra/aws/scripts/test-drop-datadog-dbm.sh` — new

- **Code:** creates a non-superuser role with `CREATEROLE` that owns a scratch database, recreates the footprint with the original bootstrap (read from `git` history: the parent of the commit that deleted the file), runs both scripts against it in ten cases, tears everything down.
- **Logic:** the shape of the role is the point. A real superuser may do more than the RDS master can, so a superuser run proves too little — the first version of this harness passed while the script failed in production.
- **Technical:** needs a local PostgreSQL reachable as a superuser for setup only (defaults: `test:test` on 5433); two lines of the bootstrap are filtered (an extension that needs a preloaded library, a predefined-role grant that needs a superuser). 22 checks.

| Case | Proves |
|---|---|
| T1 | the original bootstrap recreates role, schema, functions, grants |
| T2 | the check fails on a dirty database, naming what is there |
| T3 | drop without `drop_role`: schema and privileges gone, role kept |
| T4 | the check still fails, naming the role |
| T5 | drop with `drop_role=1` removes the role — by a `CREATEROLE` non-superuser |
| T6 | the check passes, prints the clean line |
| T7 | re-running both modes is a no-op |
| T8 | a database the role never touched: drop and check pass |
| T9 | a dependent object outside the schema → abort before any change (schema and view both intact) |
| T10 | an object the role owns → abort before any change (schema and table both intact) |

### `infra/aws/scripts/init-datadog-dbm.sql` — deleted

The bootstrap this ticket undoes (101 lines). It also named the secret #389 destroyed. Nothing referenced it.

## 4. Architecture impact

```mermaid
flowchart LR
  subgraph databases["8 databases on prossima-prod-db-primary"]
    direction TB
    d1[dust_api] --- s[datadog schema\n2 helper functions]
    d2[dust_connectors] --- s
    d3[dust_databases_store] --- s
    d4[dust_front] --- s
    d5[dust_oauth] --- s
    d6[postgres] --- s
    d7[temporal] --- s
    d8[temporal_visibility]
  end
  role[role datadog\npg_monitor] -. USAGE on 2 schemas .-> s
```

After: no schema, no role, no privilege naming it, in any database. `pg_stat_statements` and its parameters in `rds.tf` stay — general query-statistics tooling, not the monitoring surface being removed.

The application never used any of these objects: its own user has no access to the `datadog` schema and the functions were called only by the agent.

## 5. The live run

1. **Pre-check, read-only, as master.** Confirmed §2 and 0 dependents everywhere.
2. **First attempt failed on the first database — nothing changed.** `DROP OWNED BY datadog` → `permission denied to drop objects. DETAIL: Only roles with privileges of role "datadog" may drop objects owned by it.` The `DROP SCHEMA` of the same transaction rolled back. (The command also first had to be split: a one-off task's command override is capped at 8 KB.)
3. **Fix** (`3a234c3562`): explicit revokes + owned-object guard; harness re-pointed at a non-superuser master.
4. **Step 1:** all 8 databases — `DROP SCHEMA` in 7 (`drop cascades to 2 other objects` each), skipped in `temporal_visibility`; privileges revoked; each `COMMIT`.
5. **Step 2:** `DROP ROLE` from `postgres` — `roles named datadog: 0`.
6. **Step 3:** post-check clean in all 8; `open datadog sessions: 0`.

**Lesson.** Test privileged database scripts as the role that will run them. A superuser session hides what PostgreSQL 16+ denies everyone else (`DROP OWNED`, `REASSIGN OWNED`, and `DROP ROLE` without admin option).

## 6. Pros and cons

**Pros**
- The unused `pg_monitor` + `SECURITY DEFINER` surface is gone from every database — one fewer way to read query plans without table privileges.
- Re-runnable, guarded, and proven against the original bootstrap by a committed harness.
- Zero application impact: no restart, no task-definition change, no application object.

**Cons**
- Not reversible by re-running the script. Recreating the footprint needs the old bootstrap (in git history) and new passwords — which is the intent.
- The one-off task registers and deregisters task-definition revisions `prossima-prod-dd390-oneoff:1…7`; they stay describable (inactive) and reference the master secret by ARN, never by value.

## 7. Risks & follow-ups

- **#392:** browser SDK + `NEXT_PUBLIC_DATADOG_*` build args + the cost-dashboard node that still names the agent.
- **#393:** README / manual passages, work-history entry, operator checklist (close the Datadog organisation; delete the `DD_API_KEY` GitHub secret once no workflow references it).
- `prossima-prod-dd390-oneoff` revisions and the five `prossima-prod-diag*` families are inactive leftovers; harmless, cleanup candidates.

## 8. Verification

| Gate | Result |
|---|---|
| `test-drop-datadog-dbm.sh` (as superuser — obsolete shape) | 17 passed |
| first live attempt | **failed** on database 1 (`DROP OWNED` refused); transaction rolled back |
| `test-drop-datadog-dbm.sh` (as non-superuser master, after the fix) | **22 passed, 0 failed** |
| pre-commit hooks | green on both commits |
| PR CI | audit, danger ×2, react-doctor — green; others skipped (no matching paths) |
| live pre-check | 7 databases with the footprint, 1 role-only; 0 dependents; 0 sessions |
| live step 1 | 8/8 committed (`temporal_visibility`: nothing to drop) |
| live step 2 | `roles named datadog: 0` |
| live step 3 | `no monitoring schema, role, privilege, owner or session` ×8; `open datadog sessions: 0` |
| services after | 11 services, each at its desired count |
| `/api/healthz`, app page | 200, 200 |
| alarms in ALARM | none |

Not run: an application-level query test beyond the health endpoint (the dropped objects were not reachable by the application's user).

**Scripts (untracked, `.scratch/aws-cost-400/`):** `dd390_run.py` (one-off task runner: registers `prossima-prod-dd390-oneoff`, runs, reads logs, deregisters; `relog <task-id>` re-reads), `dd390_probe.sh`, `dd390_pre.sh`, `dd390_step{1,2,3}.sh` (the SQL embedded in quoted heredocs). Outputs under `~/.cache/cost400/raw/dd390_*`.
