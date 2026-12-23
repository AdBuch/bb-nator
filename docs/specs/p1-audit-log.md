# p1-audit-log: Audit trail and protection-class declaration

| | |
| --- | --- |
| Feature | [F03](../features/F03-datenschutz-mechanismus.md) |
| Release branch | release/0.2-learning-path |
| Depends on | — |
| Human gate | no (new table; `afterMigrate.sql` change only adds a REVOKE) |

## Goal
Every change to accounts, roles, mentor assignments, tasks and mentor decisions is traceable: who, when, what, why. And every table declares its protection class from [PRIVACY.md](../requirements/PRIVACY.md), enforced by a test, so no one can add personal data without deciding how it is protected.

## Current state
- Tables: `tenant`, `app_user`, `role_assignment`, `mentor_assignment`, demo tables from `V2__demo_learning.sql`, Flyway history.
- `afterMigrate.sql` grants `SELECT, INSERT, UPDATE, DELETE` on all tables to `bbnator_app`.
- RLS pattern: `tenant_id = current_setting('app.tenant_id', true)`, bound per transaction by `TenantScope.bind`.

## Scope
1. Migration `V5__audit_and_protection_classes.sql`:
   - Table `audit_event`: `id BIGSERIAL PK`, `tenant_id TEXT NOT NULL REFERENCES tenant(id)`, `occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `actor_user_id UUID NULL` (NULL = system), `action VARCHAR(64) NOT NULL`, `target_type VARCHAR(40) NOT NULL`, `target_id VARCHAR(64) NOT NULL`, `subject_user_id UUID NULL` (the person the record is about), `reason VARCHAR(500) NULL`, `details JSONB NOT NULL DEFAULT '{}'`, `prev_hash CHAR(64) NULL`, `hash CHAR(64) NOT NULL`. Index on `(tenant_id, id)` and `(tenant_id, subject_user_id)`.
   - RLS enabled and forced with the standard tenant policy.
   - `COMMENT ON TABLE <t> IS 'protection_class=<X>'` for every existing table: `app_user` A, `role_assignment` A, `mentor_assignment` A, `audit_event` A, demo tables B (synthetic), `tenant` `protection_class=none` (technical metadata, no personal data).
2. `afterMigrate.sql`: after the general grant, `REVOKE UPDATE, DELETE, TRUNCATE ON audit_event FROM bbnator_app;`.
3. Application port `AuditTrail` (in a shared `audit` module, domain/application layers free of Spring):
   - `record(AuditEntry entry)` with `actor`, `action`, `targetType`, `targetId`, `subjectUserId`, `reason`, `details` (map of small scalar values).
   - JDBC adapter computes `hash = sha256(prev_hash || canonical JSON of the entry without hash)` where `prev_hash` is the last hash of the tenant, under `pg_advisory_xact_lock(hashtext('audit:' || tenant_id))` in the **same transaction** as the business change.
   - `details` must not contain free text written by users (journal text, evidence text, reasons are the only free text and live in `reason`, max 500).
4. Actions recorded now: `account.created_pending`, `session.login`, `session.logout` (from p1-account-status hooks). Further actions are added by later specs (`account.activated`, `role.granted`, `task.assigned`, `evidence.decided`, …).
5. Read API (roles ADMIN, AUDITOR):
   - `GET /api/v1/audit?subjectUserId=&action=&before=<id>&limit=50` → newest first, cursor by id. Response contains ids and display names of actor/subject, never email.
   - `GET /api/v1/audit/verify` → `{ "ok": true, "checked": n }` or `{ "ok": false, "firstBrokenId": id }`.
6. Architecture/DB test `ProtectionClassDeclarationTest` (Testcontainers PostgreSQL after Flyway): every table in schema `public` except `flyway_schema_history` has a comment matching `^protection_class=(A|B|C|D|none)( .*)?$`. The build fails otherwise.
7. Update `docs/requirements/PRIVACY.md`? **No** (human gate). Instead add a short "How to declare" section to `docs/architecture/MODULE_TEMPLATE.md`.

## Non-goals
- No UI (the `/app/audit` placeholder stays; a list view can follow later).
- No read-access logging for class C/D (no such data yet; f03-visibility).
- No export of the audit trail.

## Security and privacy rules
- Append-only for the runtime role (REVOKE) plus hash chain to detect direct edits by owners.
- Audit writes happen in the same transaction; if the audit insert fails, the business change rolls back.
- No secrets, passwords, LDAP attribute dumps, email addresses or user-written texts except `reason`.

## Acceptance criteria
- **AC1** `bbnator_app` can insert into `audit_event` but `UPDATE`/`DELETE` fail with a permission error (integration test as the runtime role).
- **AC2** Entries of tenant A are invisible when bound to tenant B.
- **AC3** Hash chain: `verify` reports ok on a clean chain and the first broken id after a row is altered by the owner role in the test.
- **AC4** Concurrent writes in one tenant produce a gap-free chain (test with parallel transactions).
- **AC5** First login, login and logout produce the three actions with correct actor and subject.
- **AC6** `ProtectionClassDeclarationTest` fails when a table without comment is added (shown with a test migration in a test-only location, or by asserting the query result on a temporary table).
- **AC7** Only ADMIN and AUDITOR can call the audit API; others get 403.

## Verification
- `cd backend && mvn -B verify`

## Implementation notes
_Filled in by the builder._
