-- Post-check for drop-datadog-dbm.sql (Datadog removal 4/7 — #390). Read-only.
--
-- Run PER DATABASE on the instance, after the drop:
--
--   psql -v ON_ERROR_STOP=1 -h <endpoint> -U <master> -d <database> -f check-datadog-dbm.sql
--
-- Exits non-zero (RAISE under ON_ERROR_STOP) if any trace of the monitoring
-- footprint remains: the schema, the role, a privilege or an object naming the
-- role in this database, or an open session. Prints one line per clean database.
-- The role and the sessions are cluster-wide, so they are reported from every
-- database until the final `drop_role=1` run has happened.

\set ON_ERROR_STOP on

DO $$
DECLARE
  problems text := '';
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'datadog') THEN
    problems := problems || format('schema datadog present in %s; ', current_database());
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'datadog') THEN
    problems := problems || 'role datadog still exists (cluster-wide); ';

    IF EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE relacl::text LIKE '%datadog%')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspacl::text LIKE '%datadog%')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE proacl::text LIKE '%datadog%')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_type WHERE typacl::text LIKE '%datadog%')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_default_acl WHERE defaclacl::text LIKE '%datadog%')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_database
                  WHERE datname = current_database() AND datacl::text LIKE '%datadog%')
    THEN
      problems := problems || format('privileges naming datadog remain in %s; ', current_database());
    END IF;

    IF EXISTS (SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_roles r ON r.oid = c.relowner
               WHERE r.rolname = 'datadog')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_roles r ON r.oid = p.proowner
                  WHERE r.rolname = 'datadog')
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_namespace n JOIN pg_catalog.pg_roles r ON r.oid = n.nspowner
                  WHERE r.rolname = 'datadog')
    THEN
      problems := problems || format('objects owned by datadog remain in %s; ', current_database());
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_stat_activity WHERE usename = 'datadog') THEN
    problems := problems || 'open datadog session(s); ';
  END IF;

  IF problems <> '' THEN
    RAISE EXCEPTION '%', problems;
  END IF;
END
$$;

SELECT format('database %s: no monitoring schema, role, privilege, owner or session',
              current_database());
