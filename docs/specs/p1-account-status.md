# p1-account-status: Account status PENDING / ACTIVE / DISABLED

| | |
| --- | --- |
| Feature | [F01](../features/F01-identitaet-anmeldung.md) |
| Release branch | release/0.2-learning-path |
| Depends on | — |
| Human gate | no (new migration, no change to existing RLS policies) |

## Goal
People must be able to sign in for the first time without an admin creating them by hand. A first valid LDAP login creates a role-less **PENDING** account; a BB_LEAD later activates it (p1-user-admin). DISABLED accounts are locked out. This implements the F01 decisions of 2026-11-23.

## Current state
- `app_user` has `active BOOLEAN`; `UserAccount.maySignIn()` requires `active && !roles.isEmpty()`.
- `LdapLocalAccountAuthenticationProvider` binds against LDAP, reads the subject attribute, and rejects users without a local account (generic 401).
- `ActiveAccountFilter` re-checks the local account on every request and ends the session if the account is gone or inactive; refreshes roles.
- `SessionController`: `GET /csrf`, `POST /login`, `GET /me`, `POST /logout` under `/api/v1/session`.
- `BootstrapAdministrator` creates the tenant and one ADMIN at start.

## Scope
1. Migration `V4__account_status.sql` (expand only):
   - `app_user.status VARCHAR(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PENDING','ACTIVE','DISABLED'))`, backfilled `DISABLED` where `active = false`.
   - `app_user.email VARCHAR(254) NULL`, `app_user.updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
   - Keep `active`; the application writes `active = (status = 'ACTIVE')` on every update so an older image still behaves correctly. Dropping `active` is a later contract step.
2. Domain: `AccountStatus { PENDING, ACTIVE, DISABLED }`; `UserAccount` gets `status` and `email` (nullable) instead of `active`.
   - `maySignIn()`: `status != DISABLED` (PENDING may hold a session).
   - `mayUseTraining()`: `status == ACTIVE && !roles.isEmpty()`.
3. Login (`LdapLocalAccountAuthenticationProvider` + a new use case `SignInWithDirectory`):
   - LDAP bind fails → 401 `invalid_credentials` (unchanged). LDAP unreachable → 503 `sign_in_unavailable` (unchanged).
   - Bind succeeds, no local account → create `PENDING` account without roles, idempotent under concurrent logins (unique `(tenant_id, ldap_subject)`; on conflict read the existing row). Session is created.
   - Bind succeeds, account `DISABLED` → 403 `account_disabled`, no session.
   - On every successful bind: update `display_name` and `email` from LDAP attributes `LDAP_DISPLAY_NAME_ATTRIBUTE` (default `cn`) and `LDAP_EMAIL_ATTRIBUTE` (default `mail`). Missing attribute → keep the stored value; display name falls back to the subject.
   - Granted authorities only for `ACTIVE` accounts; a PENDING session has no `ROLE_*` authority.
4. `GET /api/v1/session/me` and the login response add `status` (`PENDING|ACTIVE`) and `email`.
5. `ActiveAccountFilter`: keep sessions of PENDING accounts; end sessions of DISABLED or deleted accounts (as today); when status changes PENDING → ACTIVE, refresh the principal and authorities on the next request.
6. Directory re-check every 15 minutes (`LDAP_RECHECK_MINUTES`, default 15):
   - Store the time of the last check in the HTTP session. On a request after the interval, look the subject up with the manager bind.
   - Entry not found, or matches the optional filter `LDAP_LOCKED_FILTER` (for example an Active Directory "account disabled" filter) → end the session. The local status is **not** changed.
   - LDAP unreachable → keep the session, log a warning without user data, retry after 1 minute.
   - Without `LDAP_MANAGER_DN` the re-check is skipped and a warning is logged once at start.
7. `BootstrapAdministrator` creates the admin with status `ACTIVE`.
8. `.env.example`, `compose.yaml` and `docs/process/LOCAL_DEVELOPMENT.md`: new variables with defaults.
9. Feature doc F01: set the relevant points to "Umgesetzt" under its decision table.

## Non-goals
- No admin API or UI (p1-user-admin).
- No LDAP search/import (f01-ldap-import).
- No login throttling beyond what exists (F01-E open); note it as follow-up.
- No audit entries yet (p1-audit-log adds them; leave a clear hook: `AccountEvents` port with no-op default).

## Security and privacy rules
- The generic 401 must not reveal whether a username exists. 403 `account_disabled` is only returned **after** a successful bind.
- Never log passwords, bind DNs with user input, or LDAP attribute values. Log the local user id only.
- A PENDING account must not reach any endpoint except `/api/v1/session/me` and `/api/v1/session/logout` (verified by test).
- Email is protection class A (technical) and must not appear in application logs.

## Acceptance criteria
- **AC1** Migration applies on an existing database with users; previously inactive users become `DISABLED`, active ones `ACTIVE`.
- **AC2** First login with valid LDAP credentials and no local account returns 200 with `status: PENDING`, `roles: []`; a second login reuses the same account (no duplicate).
- **AC3** Two concurrent first logins for the same subject create exactly one account.
- **AC4** A PENDING session gets 403 on any other API, including `/api/v1/demo/**` and future `/api/v1/admin/**`.
- **AC5** A DISABLED account with the correct password receives 403 `account_disabled` and no session cookie; wrong password still yields the generic 401.
- **AC6** Display name and email are updated from LDAP on login.
- **AC7** After the re-check interval, a session whose LDAP entry was removed ends on the next request; with LDAP down the session continues.
- **AC8** `active` is written consistently with `status` on every change.

## Verification
- `cd backend && mvn -B verify` with new tests in `LdapSignInIntegrationTest` (embedded or containerised test LDAP as already used there) and unit tests for `SignInWithDirectory` and the re-check logic (clock injected, no sleeping).
- `bash scripts/smoke.sh` still passes in demo mode.

## Implementation notes
_Filled in by the builder._
