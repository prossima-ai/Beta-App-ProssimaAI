-- Datadog DBM footprint removal (Datadog removal 4/7 — #390). The inverse of
-- the bootstrap that created the monitoring role and schema (spec #283): per
-- database, it closes the monitoring role's sessions, drops the `datadog`
-- schema with its SECURITY DEFINER helpers, and drops every privilege granted
-- to the `datadog` role — then, once, from the LAST database after every other
-- database is clean, the role itself.
--
-- Run as the instance's RDS-managed master user: the schema is owned by it and
-- dropping a role needs CREATEROLE. The application's own user has neither.
--
--   for db in <every database on the instance, rdsadmin excepted>; do
--     psql -v ON_ERROR_STOP=1 -h <endpoint> -U postgres -d "$db" -f drop-datadog-dbm.sql
--   done
--   psql -v ON_ERROR_STOP=1 -v drop_role=1 -h <endpoint> -U postgres -d postgres \
--        -f drop-datadog-dbm.sql
--   for db in <the same databases>; do
--     psql -v ON_ERROR_STOP=1 -h <endpoint> -U postgres -d "$db" -f check-datadog-dbm.sql
--   done
--
-- Idempotent: every statement is guarded on the object existing, so a re-run on
-- a clean database — or on an instance that never had the bootstrap — changes
-- nothing and exits 0.
--
-- Run the agent's destruction (#389) FIRST: nothing may reconnect once the role
-- is gone.
--
-- Order matters. Within a database: sessions, then the schema, then the
-- privileges. DROP ROLE comes last because PostgreSQL refuses it while the role
-- still owns something or holds a privilege in the database it runs in — that
-- refusal is the safety net, not a failure mode. A second guard aborts BEFORE
-- any change if an object outside the schema still depends on the schema or its
-- helpers (CASCADE would take that object with it).

\set ON_ERROR_STOP on

-- -v drop_role=1 on the LAST run only (see above); every other run omits it.
\if :{?drop_role}
\else
  \set drop_role 0
\endif

BEGIN;

-- 0. Guard: nothing outside the schema may depend on it or on its helpers.
DO $$
DECLARE
  dependents integer;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'datadog') THEN
    SELECT count(*) INTO dependents
    FROM pg_catalog.pg_depend d
    WHERE d.deptype = 'n'
      AND (
           (d.refclassid = 'pg_catalog.pg_class'::regclass
              AND d.refobjid = 'datadog'::regnamespace)
        OR (d.refclassid = 'pg_catalog.pg_proc'::regclass
              AND d.refobjid IN (SELECT p.oid FROM pg_catalog.pg_proc p
                                 WHERE p.pronamespace = 'datadog'::regnamespace))
      )
      AND NOT (d.classid = 'pg_catalog.pg_class'::regclass
               AND d.objid IN (SELECT c.oid FROM pg_catalog.pg_class c
                               WHERE c.relnamespace = 'datadog'::regnamespace))
      AND NOT (d.classid = 'pg_catalog.pg_proc'::regclass
               AND d.objid IN (SELECT p.oid FROM pg_catalog.pg_proc p
                               WHERE p.pronamespace = 'datadog'::regnamespace));
    IF dependents > 0 THEN
      RAISE EXCEPTION
        'database %: % object(s) outside the datadog schema depend on it or its helpers - nothing dropped',
        current_database(), dependents;
    END IF;
  END IF;
END
$$;

-- 1. Close any session the monitoring agent still holds in this database.
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE usename = 'datadog' AND pid <> pg_backend_pid();

-- 2. The monitoring schema with its helpers (explain_statement,
--    column_statistics). CASCADE takes the helpers with it; the guard above
--    proved nothing else hangs off them.
DROP SCHEMA IF EXISTS datadog CASCADE;

-- 3. Every privilege granted TO the monitoring role in this database (USAGE on
--    the datadog and public schemas). Explicit REVOKEs, not DROP OWNED: since
--    PostgreSQL 16 only a role holding the privileges OF `datadog` (or a true
--    superuser) may run DROP OWNED BY it, and the RDS master user is neither.
--    These need only what the master already has: ownership of the objects (or
--    of the database, for the public schema) and being the grantor.
DO $$
DECLARE
  r record;
  owned integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'datadog') THEN
    RETURN;
  END IF;

  -- Objects the role OWNS cannot be revoked away, and reassigning them needs
  -- the role's own privileges (same rule as DROP OWNED) - stop here instead.
  -- (A table's implicit row type is not counted: it follows the table.)
  SELECT (SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_roles o ON o.oid = c.relowner
            WHERE o.rolname = 'datadog')
       + (SELECT count(*) FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_roles o ON o.oid = p.proowner
            WHERE o.rolname = 'datadog')
       + (SELECT count(*) FROM pg_catalog.pg_namespace n JOIN pg_catalog.pg_roles o ON o.oid = n.nspowner
            WHERE o.rolname = 'datadog' AND n.nspname <> 'datadog')
       + (SELECT count(*) FROM pg_catalog.pg_type t JOIN pg_catalog.pg_roles o ON o.oid = t.typowner
            WHERE o.rolname = 'datadog' AND t.typname NOT LIKE '\_%'
              AND (t.typrelid = 0 OR EXISTS (SELECT 1 FROM pg_catalog.pg_class c
                                             WHERE c.oid = t.typrelid AND c.relkind = 'c')))
    INTO owned;
  IF owned > 0 THEN
    RAISE EXCEPTION 'database %: the datadog role owns % object(s) here - reassign or drop them first',
      current_database(), owned;
  END IF;

  -- Schema level first: the bootstrap granted USAGE on datadog and public.
  FOR r IN
    SELECT n.nspname FROM pg_catalog.pg_namespace n
    WHERE n.nspacl::text LIKE '%datadog%' AND n.nspname <> 'datadog'
  LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM datadog', r.nspname);
  END LOOP;

  FOR r IN
    SELECT p.oid::regprocedure::text AS sig FROM pg_catalog.pg_proc p
    WHERE p.proacl::text LIKE '%datadog%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM datadog', r.sig);
  END LOOP;

  FOR r IN
    SELECT c.oid::regclass::text AS obj,
           CASE c.relkind WHEN 'S' THEN 'SEQUENCE' WHEN 'F' THEN 'FOREIGN TABLE' ELSE 'TABLE' END AS kind
    FROM pg_catalog.pg_class c
    WHERE c.relacl::text LIKE '%datadog%'
  LOOP
    EXECUTE format('REVOKE ALL ON %s %s FROM datadog', r.kind, r.obj);
  END LOOP;

  FOR r IN
    SELECT t.oid::regtype::text AS obj FROM pg_catalog.pg_type t
    WHERE t.typacl::text LIKE '%datadog%'
  LOOP
    EXECUTE format('REVOKE ALL ON TYPE %s FROM datadog', r.obj);
  END LOOP;

  FOR r IN
    SELECT current_database() AS name FROM pg_catalog.pg_database
    WHERE datname = current_database() AND datacl::text LIKE '%datadog%'
  LOOP
    EXECUTE format('REVOKE ALL ON DATABASE %I FROM datadog', r.name);
  END LOOP;
END
$$;

COMMIT;

-- 4. The role, cluster-wide, exactly once: only from the LAST database, after
--    every other database ran steps 0-3. PostgreSQL refuses if any dependency
--    is left, and ON_ERROR_STOP makes that a non-zero exit.
\if :drop_role
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'datadog') THEN
    DROP ROLE datadog;
  END IF;
END
$$;
\endif
