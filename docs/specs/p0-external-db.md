# p0-external-db: Run against the company PostgreSQL server

| | |
| --- | --- |
| Feature | F28 |
| Release branch | release/0.2-learning-path |
| Depends on | — |
| Human gate | no (no migration change; runbook only documents roles) |
| Decision | 2026-12-09: PostgreSQL runs on a company server, not in the cluster. |

## Goal
BB-NATOR in the cluster connects to a database the company's DB team operates. The DB team will not hand out superuser or `CREATEROLE`, so everything the migrations assume about roles must be prepared once by them, and the connection must be encrypted and verified.

## Current state
- `V3__identity_tenancy.sql` runs `CREATE ROLE bbnator_app ...` inside a `DO` block that ignores only `duplicate_object`. Without `CREATEROLE` the migration fails if the role does not exist yet.
- `afterMigrate.sql` grants table privileges to `bbnator_app` and, **only if `APP_DB_PASSWORD` is set**, runs `ALTER ROLE bbnator_app WITH LOGIN PASSWORD ...` (needs `CREATEROLE`).
- The JDBC URL is built from `DB_HOST`, `DB_PORT`, `DB_NAME` without TLS parameters.
- Tests use `postgres:17-alpine`.

## Scope
1. **TLS to the database.** New settings, defaults keep local compose working:
   - `DB_SSL_MODE` (default `prefer` locally; the k8s base sets `verify-full`), appended as `sslmode` to the JDBC URL.
   - `DB_SSL_ROOT_CERT` (optional path to the company CA bundle), appended as `sslrootcert`.
   - Same for the Flyway connection (Flyway uses the datasource URL unless `SPRING_FLYWAY_URL` is set; make sure both carry the parameters).
2. **Preconditions check at start** (`DatabasePreconditions`, runs before Flyway):
   - Log the server version; refuse to start below PostgreSQL 15 with a clear message.
   - With the runtime connection: refuse to start if the current role is superuser or has `BYPASSRLS` (today this is only checked in CI).
   - If role `bbnator_app` does not exist and the Flyway user lacks `CREATEROLE`, stop with the message "Rolle bbnator_app fehlt: siehe docs/process/DATABASE_SETUP.md" instead of a raw SQL error.
3. **Runbook** `docs/process/DATABASE_SETUP.md` for the DB team, with the exact SQL and nothing company-specific:
   ```sql
   -- once, as a DB admin
   CREATE ROLE bbnator_owner LOGIN PASSWORD '<secret>' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
   CREATE ROLE bbnator_app   LOGIN PASSWORD '<secret>' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
   CREATE DATABASE bbnator OWNER bbnator_owner;
   \c bbnator
   REVOKE ALL ON SCHEMA public FROM PUBLIC;
   ALTER SCHEMA public OWNER TO bbnator_owner;
   GRANT CONNECT ON DATABASE bbnator TO bbnator_app;
   ```
   plus: TLS required (`hostssl` entries only for the cluster's egress addresses), `APP_DB_PASSWORD` stays **empty** in the cluster (the DB team owns the app role's password), connection limits (owner 2, app 20), backup expectations (see below).
4. **Backup expectations** section in the runbook (the DB team runs backups, BB-NATOR does not):
   - Daily backup with point-in-time recovery, retention per company policy.
   - A restore of the `bbnator` database into a test instance is done once before real data goes in, and after each major PostgreSQL upgrade.
   - Before a production release is promoted, the DB team confirms a fresh backup (checklist item in `PILOT_GATE.md`).
5. `.env.example` and `docs/process/LOCAL_DEVELOPMENT.md`: document `DB_SSL_MODE`, `DB_SSL_ROOT_CERT`.
6. `compose.yaml`: unchanged behaviour; add the two variables with local defaults.

## Non-goals
- No in-cluster PostgreSQL, no operator, no backup CronJob.
- No change to existing migrations.

## Security and privacy rules
- Passwords only via environment/secret; never logged, never in the runbook examples beyond `<secret>`.
- `verify-full` is the only accepted mode when `SESSION_COOKIE_SECURE=true` (production-like); log a warning otherwise.

## Acceptance criteria
- **AC1** With `DB_SSL_MODE=verify-full` and `DB_SSL_ROOT_CERT` the JDBC URLs of datasource and Flyway contain both parameters (unit test of the URL builder).
- **AC2** Startup is refused with a clear message when the runtime role is superuser or `BYPASSRLS` (integration test with a Testcontainers superuser connection).
- **AC3** Startup is refused with the runbook hint when `bbnator_app` is missing and the Flyway user cannot create roles (integration test: owner role without `CREATEROLE`, role not pre-created).
- **AC4** With the roles pre-created as in the runbook, all migrations run as `bbnator_owner` without `CREATEROLE`, and the app works as `bbnator_app` (integration test that executes the runbook SQL against Testcontainers).
- **AC5** Server version below 15 is refused (unit test on the version parser).

## Verification
- `cd backend && mvn -B verify`
- `bash scripts/smoke.sh` (compose, demo) still passes.

## Implementation notes
_Filled in by the builder._
