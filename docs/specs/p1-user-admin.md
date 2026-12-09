# p1-user-admin: User administration and mentor assignment

| | |
| --- | --- |
| Feature | [F01](../features/F01-identitaet-anmeldung.md) |
| Release branch | release/0.2-learning-path |
| Depends on | p1-account-status, p1-audit-log, p1-login-ui |
| Human gate | no |
| Default used | q-activation-role is open; this spec uses the 2026-11-23 decision (BB_LEAD for training roles, ADMIN technical). |

## Goal
The Berufsbildung can turn people who signed in (PENDING) into mentors and apprentices, assign mentors to apprentices, and lock accounts, with every change traceable.

## Current state
- After p1-account-status: `app_user.status`, PENDING accounts appear on first login.
- Tables `role_assignment`, `mentor_assignment` exist (V3) with RLS.
- After p1-audit-log: `AuditTrail.record(...)`.
- Frontend route `/app/verwaltung` is a placeholder.

## Scope
### Permissions
| Action | BB_LEAD | ADMIN |
| --- | --- | --- |
| List users (`id`, display name, subject, status, roles, mentors) | ✓ | ✓ |
| Activate / disable account | ✓ | ✓ |
| Grant/revoke `APPRENTICE`, `MENTOR` | ✓ | – |
| Grant/revoke `BB_LEAD` | – | ✓ |
| Grant/revoke `ADMIN`, `AUDITOR` | – | ✓ |
| Assign mentors to apprentices | ✓ | – |

Guards:
- A change must never bring the number of ACTIVE `ADMIN` users, or of ACTIVE `BB_LEAD` users once there is at least one, down to zero (409 `last_privileged_user`). After bootstrap only the ADMIN exists; the ADMIN's first task is to grant `BB_LEAD` to someone.
- Nobody can disable themselves or remove their own ADMIN/BB_LEAD role (409 `self_change`).
- Activation requires at least one role after the change (409 `no_role`).
- A user cannot hold both `APPRENTICE` and `MENTOR` (409 `role_conflict`).
- Mentor assignment: target must be ACTIVE with `APPRENTICE`; each mentor must be ACTIVE with `MENTOR`; maximum 5 mentors per apprentice.

### API (`/api/v1/admin`, JSON, CSRF required for writes)
- `GET /users?status=PENDING|ACTIVE|DISABLED&q=<text>` → list, sorted PENDING first, then display name. `q` matches display name or subject, case-insensitive.
- `GET /users/{id}` → detail including mentors, apprentices (for mentors) and the last 20 audit events about this user.
- `PATCH /users/{id}` body `{ "status"?: "...", "roles"?: [...], "reason": "..." }` — applies status and the **complete** new role set atomically. `reason` 3–500 characters, required.
- `PUT /users/{id}/mentors` body `{ "mentorIds": [...], "reason": "..." }` — replaces the mentor set.
- Errors: 400 validation (field list), 403 missing permission, 404 unknown id (also for ids of other tenants), 409 rule violations with the codes above.

### Audit actions
`account.activated`, `account.disabled`, `account.reactivated`, `role.granted`, `role.revoked` (one entry per role), `mentor.assigned`, `mentor.unassigned` (one entry per pair). `subject_user_id` = the changed user, `reason` = request reason.

### UI `/app/verwaltung`
- Tabs "Wartend (n)", "Aktiv", "Gesperrt", search field.
- Table: Name, Benutzername, Rollen, Mentorinnen/Mentoren, Status.
- Detail panel: status switch, role checkboxes (only those the caller may change are enabled; others shown read-only), mentor multi-select (BB_LEAD only), required field "Begründung", button "Speichern", history list from the audit events.
- Confirmation dialog when disabling: "Konto sperren? Laufende Sitzungen enden sofort."
- Empty state for "Wartend": "Niemand wartet auf Freigabe."

## Non-goals
- No LDAP search or bulk import (f01-ldap-import).
- No deletion of accounts (retention rules, F05).
- No BB_LEAD read access to training data of apprentices.

## Security and privacy rules
- All checks in the application layer; the UI only mirrors them.
- Changes take effect on the user's next request (ActiveAccountFilter already refreshes roles and ends sessions of disabled users).
- Email addresses appear only in the user detail view, never in the list or in audit events.

## Acceptance criteria
- **AC1** BB_LEAD activates a PENDING user with role APPRENTICE and reason; the user's next request has the role; audit has `account.activated` and `role.granted`.
- **AC2** BB_LEAD cannot grant ADMIN or BB_LEAD (403); ADMIN cannot grant APPRENTICE or MENTOR (403).
- **AC3** The last ACTIVE ADMIN cannot be disabled or lose ADMIN; a user cannot disable themselves.
- **AC4** Activation without any role is rejected; APPRENTICE+MENTOR together are rejected.
- **AC5** Mentor assignment accepts only ACTIVE mentors and ACTIVE apprentices of the same tenant; ids of another tenant give 404.
- **AC6** Disabling a user ends their running session on the next request.
- **AC7** Missing CSRF token on PATCH/PUT gives 403.
- **AC8** UI: a BB_LEAD can do AC1 and the mentor assignment end to end with keyboard only; disabled checkboxes for roles the caller may not change.

## Verification
- `cd backend && mvn -B verify` (integration tests per AC with the runtime role and RLS).
- `cd frontend && npm run test:ci && npm run build` (component tests for the detail panel permission states).

## Implementation notes
_Filled in by the builder._
